// Boot and game loop: flight physics with course steering, the scan →
// discovery loop, landing and rover driving, asteroid and solar-flare
// hazards, fuel/hull stakes, and the win/lose transitions.

import { createGame, addLog, chartSite, finishVictory, finishGameOver, TOTAL_SITES } from "./state.js";
import { SECTOR_WIDTH, SECTOR_HEIGHT, updateComet } from "./sector.js";
import { buildSurface, SURFACE_WIDTH, SURFACE_HEIGHT } from "./surface.js";
import { drawSpace, drawSurface, drawMinimap, cameraFor } from "./render.js";
import { refreshHud, renderLog, showDiscovery, hideDiscovery, showScreen, fillVictory, fillGameOver, nearestSite } from "./hud.js";
import { createInput } from "./input.js";
import { stageScene } from "./scenes.js";
import * as sound from "./sound.js";

const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") || 7);
const sceneName = params.get("scene");
const sceneMode = Boolean(sceneName);

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const minimap = document.getElementById("minimap");
const minimapCtx = minimap.getContext("2d");

let game = createGame(seed);
game.muted = localStorage.getItem("wanderer-muted") === "1";
sound.setMuted(game.muted);

let viewW = 1280;
let viewH = 720;
let lastCam = { x: 0, y: 0 };
let logRenderedFor = -1;
let sceneFrozenAt = 12.5;

function resize() {
  const dpr = sceneMode ? 1 : Math.min(1.5, window.devicePixelRatio || 1);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  canvas.style.width = `${viewW}px`;
  canvas.style.height = `${viewH}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", resize);
resize();

const input = createInput(canvas, {
  onAction: () => primaryAction(),
  onPause: () => togglePause(),
  onHelp: () => toggleHelp(),
  onMute: () => toggleMute(),
  onCanvasClick: (sx, sy) => plotCourse(sx, sy),
});

function plotCourse(sx, sy) {
  if (game.mode !== "flight" || game.paused || game.cardSite) return;
  const cam = cameraFor(game, viewW, viewH);
  game.ship.course = {
    x: Math.max(20, Math.min(SECTOR_WIDTH - 20, sx + cam.x)),
    y: Math.max(20, Math.min(SECTOR_HEIGHT - 20, sy + cam.y)),
  };
  sound.playClick();
}

function startSurvey() {
  sound.initSound();
  sound.playClick();
  game.mode = "flight";
  addLog(game, "Survey begun. The Wanderer drops into the Shattered Belt with full tanks and a blank chart.", "note");
  addLog(game, "Objective: chart all eight sites, then find the Meridian Spire.", "milestone");
  showScreen(null);
  document.getElementById("hud").hidden = false;
  renderLog(game);
}

function restart(newSeed) {
  const muted = game.muted;
  game = createGame(newSeed);
  game.muted = muted;
  logRenderedFor = -1;
  hideDiscovery();
  startSurvey();
}

function togglePause() {
  if (game.mode !== "flight" && game.mode !== "surface") return;
  if (game.helpOpen) {
    toggleHelp();
    return;
  }
  game.paused = !game.paused;
  showScreen(game.paused ? "pause-screen" : null);
  if (!game.paused) document.getElementById("hud").hidden = false;
}

function toggleHelp() {
  game.helpOpen = !game.helpOpen;
  showScreen(game.helpOpen ? "help-screen" : null);
  if (!game.helpOpen && (game.mode === "flight" || game.mode === "surface")) {
    document.getElementById("hud").hidden = false;
  }
}

function toggleMute() {
  game.muted = !game.muted;
  sound.setMuted(game.muted);
  localStorage.setItem("wanderer-muted", game.muted ? "1" : "0");
  document.getElementById("btn-mute").textContent = game.muted ? "Unmute (M)" : "Mute (M)";
}

function primaryAction() {
  if (game.mode === "title") {
    startSurvey();
    return;
  }
  if (game.cardSite) {
    closeDiscovery();
    return;
  }
  if (game.paused || game.helpOpen) return;
  if (game.mode === "flight") flightAction();
  else if (game.mode === "surface") surfaceAction();
}

function flightAction() {
  const near = nearestSite(game);
  if (!near || near.dist >= near.site.scanRadius) return;
  const site = near.site;
  if (!site.charted) {
    if (!game.scan) {
      game.scan = { site, progress: 0, pingAt: 0 };
      addLog(game, `Scan started on ${site.name}. Holding position in the scan ring.`, "note");
      renderLog(game);
    }
    return;
  }
  if (site.landable) landOn(site);
  else {
    addLog(game, `${site.name} is already charted. The chart holds; moving on.`, "note");
    renderLog(game);
  }
}

function landOn(site) {
  game.surface = buildSurface(site, game.seed);
  game.mode = "surface";
  game.scan = null;
  game.rover = { x: game.surface.lander.x + 40, y: game.surface.lander.y + 26, angle: -0.6, battery: 100, vx: 0, vy: 0 };
  addLog(game, `Touched down on ${site.name}. Hull repairs underway; rover deployed from the lander.`, "note");
  sound.playLaunch();
  renderLog(game);
}

function surfaceAction() {
  const d = Math.hypot(game.rover.x - game.surface.lander.x, game.rover.y - game.surface.lander.y);
  if (d >= 70) return;
  const planet = game.surface.planet;
  addLog(game, `Launched from ${planet.name} with ${game.surface.collected} surface sample${game.surface.collected === 1 ? "" : "s"} aboard.`, "note");
  game.ship.x = planet.x + planet.radius + 60;
  game.ship.y = planet.y + 40;
  game.ship.vx = 40;
  game.ship.vy = -20;
  game.mode = "flight";
  game.surface = null;
  game.rover = null;
  sound.playLaunch();
  renderLog(game);
}

function openDiscovery(site) {
  game.cardSite = site;
  showDiscovery(game, site);
}

function closeDiscovery() {
  game.cardSite = null;
  hideDiscovery();
}

function completeScan(site) {
  game.scan = null;
  chartSite(game, site);
  sound.playDiscovery();
  renderLog(game);
  if (site.kind === "spire") {
    finishVictory(game);
    sound.playVictory();
    fillVictory(game);
    showScreen("victory-screen");
    document.getElementById("hud").hidden = false;
    renderLog(game);
    return;
  }
  openDiscovery(site);
}

function updateFlight(dt) {
  const ship = game.ship;
  const r = game.resources;
  updateComet(game.sector, dt);

  const thrust = input.thrustVector();
  let ax = 0;
  let ay = 0;
  ship.thrusting = false;
  ship.boosting = false;

  if (thrust.active) {
    ship.course = null;
    const len = Math.hypot(thrust.x, thrust.y) || 1;
    ax = (thrust.x / len) * 190;
    ay = (thrust.y / len) * 190;
    ship.thrusting = true;
  } else if (ship.course) {
    const dx = ship.course.x - ship.x;
    const dy = ship.course.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 26) {
      ship.course = null;
    } else {
      const desired = Math.atan2(dy, dx);
      let diff = desired - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      ship.angle += Math.max(-2.6 * dt, Math.min(2.6 * dt, diff * 4 * dt));
      // brake as we approach so the course marker is a destination, not a flyby
      const targetSpeed = Math.min(240, 40 + dist * 0.55);
      const speed = Math.hypot(ship.vx, ship.vy);
      if (Math.abs(diff) < 1.1 && speed < targetSpeed + 30) {
        ax = Math.cos(ship.angle) * 190;
        ay = Math.sin(ship.angle) * 190;
        ship.thrusting = true;
      }
    }
  }

  if (ship.thrusting && input.boosting() && r.fuel > 0) {
    ax *= 1.9;
    ay *= 1.9;
    ship.boosting = true;
  }

  if (ship.thrusting && r.fuel > 0) {
    ship.vx += ax * dt;
    ship.vy += ay * dt;
    r.fuel -= dt * (ship.boosting ? 1.9 : 0.62);
    spawnTrail(dt);
  } else if (ship.thrusting && r.fuel <= 0) {
    ship.thrusting = false;
  }

  const damp = Math.pow(0.55, dt);
  ship.vx *= damp;
  ship.vy *= damp;
  const speed = Math.hypot(ship.vx, ship.vy);
  const maxSpeed = ship.boosting ? 380 : 265;
  if (speed > maxSpeed) {
    ship.vx = (ship.vx / speed) * maxSpeed;
    ship.vy = (ship.vy / speed) * maxSpeed;
  }
  if (speed > 12 && !ship.course) ship.angle = Math.atan2(ship.vy, ship.vx);
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(16, Math.min(SECTOR_WIDTH - 16, ship.x));
  ship.y = Math.max(16, Math.min(SECTOR_HEIGHT - 16, ship.y));
  if (ship.invulnerable > 0) ship.invulnerable -= dt;

  sound.setEngineHum(ship.thrusting ? (ship.boosting ? 1 : 0.55) : 0);

  // fog-of-war visited cells
  game.visitedCells.add(`${Math.floor(ship.x / 300)},${Math.floor(ship.y / 300)}`);

  updateAsteroids(dt);
  updateScan(dt);
  updateFlare(dt);
  updateParticles(dt);
  updateFloats(dt);

  if (r.fuel < 25 && !game.lowFuelWarned) {
    game.lowFuelWarned = true;
    addLog(game, "Fuel below 25%. Brumal's ice, the comet, and the derelict can refill the tanks — plan the route.", "hazard");
    sound.playAlarm();
    renderLog(game);
  }
  if (r.fuel >= 40) game.lowFuelWarned = false;
  if (r.fuel <= 0) {
    r.fuel = 0;
    finishGameOver(game, "Fuel exhausted. The Wanderer drifts silent in the Belt, her chart unfinished.");
    fillGameOver(game);
    showScreen("gameover-screen");
  }
  if (r.hull <= 0) {
    r.hull = 0;
    finishGameOver(game, "Hull breached. The Wanderer breaks apart over the Shattered Belt.");
    fillGameOver(game);
    showScreen("gameover-screen");
  }
}

function spawnTrail(dt) {
  const ship = game.ship;
  const n = ship.boosting ? 3 : 2;
  for (let i = 0; i < n; i++) {
    game.particles.push({
      x: ship.x - Math.cos(ship.angle) * 15 + (Math.random() - 0.5) * 4,
      y: ship.y - Math.sin(ship.angle) * 15 + (Math.random() - 0.5) * 4,
      vx: -ship.vx * 0.25 + (Math.random() - 0.5) * 14,
      vy: -ship.vy * 0.25 + (Math.random() - 0.5) * 14,
      r: ship.boosting ? 3.6 : 2.8,
      life: 0.7,
      maxLife: 0.7,
      colour: ship.boosting ? "#38bdf8" : "#5eead4",
    });
  }
  if (game.particles.length > 420) game.particles.splice(0, game.particles.length - 420);
}

function updateAsteroids(dt) {
  const ship = game.ship;
  for (const rock of game.sector.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.angle += rock.spin * dt;
    if (rock.x < 20 || rock.x > SECTOR_WIDTH - 20) rock.vx *= -1;
    if (rock.y < 20 || rock.y > SECTOR_HEIGHT - 20) rock.vy *= -1;
    rock.x = Math.max(20, Math.min(SECTOR_WIDTH - 20, rock.x));
    rock.y = Math.max(20, Math.min(SECTOR_HEIGHT - 20, rock.y));
    const dist = Math.hypot(ship.x - rock.x, ship.y - rock.y);
    if (dist < rock.radius + 13 && ship.invulnerable <= 0) {
      game.resources.hull -= 7;
      ship.invulnerable = 1.1;
      const push = Math.atan2(ship.y - rock.y, ship.x - rock.x);
      ship.vx = Math.cos(push) * 150;
      ship.vy = Math.sin(push) * 150;
      addLog(game, `Asteroid strike! Hull at ${Math.max(0, Math.ceil(game.resources.hull))}%. The Belt bites back.`, "hazard");
      sound.playThud();
      renderLog(game);
    }
  }
}

function updateScan(dt) {
  if (!game.scan) return;
  const { site } = game.scan;
  const dist = Math.hypot(game.ship.x - site.x, game.ship.y - site.y);
  if (dist > site.scanRadius + 12) {
    addLog(game, `Scan of ${site.name} interrupted — drifted out of the ring.`, "hazard");
    game.scan = null;
    renderLog(game);
    return;
  }
  game.scan.progress += dt / 3;
  game.scan.pingAt -= dt;
  if (game.scan.pingAt <= 0) {
    sound.playScanPing(game.scan.progress);
    game.scan.pingAt = 0.45;
  }
  if (game.scan.progress >= 1) completeScan(site);
}

function updateFlare(dt) {
  const flare = game.flare;
  flare.timer -= dt;
  if (flare.phase === "calm" && flare.timer <= 0) {
    flare.phase = "warning";
    flare.timer = 5;
    addLog(game, "Solar flare inbound. Shelter beside a planet or take the burn in the open.", "hazard");
    sound.playAlarm();
    renderLog(game);
  } else if (flare.phase === "warning" && flare.timer <= 0) {
    flare.phase = "sweep";
    flare.x = -220;
    flare.hit = false;
  } else if (flare.phase === "sweep") {
    flare.x += dt * 420;
    const ship = game.ship;
    if (!flare.hit && Math.abs(ship.x - flare.x) < 150) {
      const sheltered = game.sector.sites.some(
        (s) => s.kind === "planet" && Math.hypot(ship.x - s.x, ship.y - s.y) < s.radius + 70,
      );
      flare.hit = true;
      if (sheltered) {
        addLog(game, "The flare breaks over the planet's shadow. The Wanderer rides it out untouched.", "note");
      } else {
        game.resources.hull -= 10;
        addLog(game, `Flare strike in open space! Hull at ${Math.max(0, Math.ceil(game.resources.hull))}%.`, "hazard");
        sound.playThud();
      }
      renderLog(game);
    }
    if (flare.x > SECTOR_WIDTH + 240) {
      flare.phase = "calm";
      flare.timer = 62;
    }
  }
}

function updateSurface(dt) {
  const rover = game.rover;
  const surface = game.surface;
  const move = input.thrustVector();
  const speedCap = rover.battery > 0 ? 150 : 70;
  if (move.active) {
    const len = Math.hypot(move.x, move.y) || 1;
    rover.vx = (move.x / len) * speedCap;
    rover.vy = (move.y / len) * speedCap;
    rover.angle = Math.atan2(move.y, move.x);
    rover.battery = Math.max(0, rover.battery - dt * 1.1);
  } else {
    rover.vx *= Math.pow(0.001, dt);
    rover.vy *= Math.pow(0.001, dt);
  }
  rover.x += rover.vx * dt;
  rover.y += rover.vy * dt;
  rover.x = Math.max(18, Math.min(SURFACE_WIDTH - 18, rover.x));
  rover.y = Math.max(18, Math.min(SURFACE_HEIGHT - 18, rover.y));
  for (const rock of surface.rocks) {
    const dist = Math.hypot(rover.x - rock.x, rover.y - rock.y);
    if (dist < rock.r + 12 && dist > 0.01) {
      rover.x = rock.x + ((rover.x - rock.x) / dist) * (rock.r + 12);
      rover.y = rock.y + ((rover.y - rock.y) / dist) * (rock.r + 12);
    }
  }
  const landerDist = Math.hypot(rover.x - surface.lander.x, rover.y - surface.lander.y);
  if (landerDist < 80) rover.battery = Math.min(100, rover.battery + dt * 22);
  game.resources.hull = Math.min(100, game.resources.hull + dt * 1.4);
  for (const node of surface.samples) {
    if (node.taken) continue;
    if (Math.hypot(rover.x - node.x, rover.y - node.y) < 24) {
      node.taken = true;
      surface.collected += 1;
      game.resources.samples += 1;
      game.resources.score += 40;
      game.floats.push({ x: node.x, y: node.y - 10, text: "+1 Sample", colour: surface.planet.surface.accent, life: 1.6 });
      addLog(game, `Sample collected on ${surface.planet.name} — ${surface.collected} of ${surface.samples.length} nodes here. +1 Sample.`, "discovery");
      sound.playSample();
      renderLog(game);
    }
  }
  updateParticles(dt);
  updateFloats(dt);
}

function updateParticles(dt) {
  for (const p of game.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
}

function updateFloats(dt) {
  for (const f of game.floats) f.life -= dt;
  game.floats = game.floats.filter((f) => f.life > 0);
}

function frame(nowMs) {
  requestAnimationFrame(frame);
  const now = nowMs / 1000;
  if (sceneMode) {
    drawSceneFrame();
    return;
  }
  const dt = Math.min(0.05, frame.last ? now - frame.last : 0.016);
  frame.last = now;
  if ((game.mode === "flight" || game.mode === "surface") && !game.paused && !game.helpOpen && !game.cardSite) {
    game.time += dt;
    if (game.mode === "flight") updateFlight(dt);
    else updateSurface(dt);
  }
  drawFrame(now);
}

function drawFrame(now) {
  if (game.mode === "surface") {
    lastCam = drawSurface(ctx, game, viewW, viewH, now);
  } else {
    lastCam = drawSpace(ctx, game, viewW, viewH, now);
  }
  if (game.mode !== "title") {
    refreshHud(game);
    drawMinimap(minimapCtx, game, minimap.width, minimap.height);
    if (logRenderedFor !== game.log.length) {
      renderLog(game);
      logRenderedFor = game.log.length;
    }
  }
}

function drawSceneFrame() {
  if (game.mode === "surface") drawSurface(ctx, game, viewW, viewH, sceneFrozenAt);
  else drawSpace(ctx, game, viewW, viewH, sceneFrozenAt);
  refreshHud(game);
  drawMinimap(minimapCtx, game, minimap.width, minimap.height);
  if (logRenderedFor !== game.log.length) {
    renderLog(game);
    logRenderedFor = game.log.length;
  }
}

// --- wiring ---------------------------------------------------------------

document.getElementById("btn-start").addEventListener("click", startSurvey);
document.getElementById("btn-resume").addEventListener("click", togglePause);
document.getElementById("btn-restart").addEventListener("click", () => restart(seed));
document.getElementById("btn-to-title").addEventListener("click", () => location.reload());
document.getElementById("btn-help-close").addEventListener("click", toggleHelp);
document.getElementById("btn-again").addEventListener("click", () => restart(seed + 1 + Math.floor(Math.random() * 1000)));
document.getElementById("btn-victory-title").addEventListener("click", () => location.reload());
document.getElementById("btn-retry").addEventListener("click", () => restart(seed));
document.getElementById("btn-gameover-title").addEventListener("click", () => location.reload());
document.getElementById("disc-continue").addEventListener("click", closeDiscovery);
document.getElementById("disc-land").addEventListener("click", () => {
  const site = game.cardSite;
  closeDiscovery();
  if (site) landOn(site);
});
document.getElementById("btn-scan").addEventListener("click", () => {
  sound.initSound();
  flightAction();
});
document.getElementById("btn-land").addEventListener("click", () => primaryAction());
document.getElementById("btn-pause").addEventListener("click", togglePause);
document.getElementById("btn-help").addEventListener("click", toggleHelp);
document.getElementById("btn-mute").addEventListener("click", toggleMute);
document.getElementById("seed-line").textContent = `Sector seed ${seed} · Best score ${localStorage.getItem("wanderer-best") || 0}`;
document.getElementById("btn-mute").textContent = game.muted ? "Unmute (M)" : "Mute (M)";

// Exposed for headless playtests: the same state the player sees.
window.__wanderer = {
  get game() {
    return game;
  },
  startSurvey,
  flightAction,
  surfaceAction,
  primaryAction,
  chartSite: (id) => {
    const site = id === "spire" ? game.sector.spire : game.sector.sites.find((s) => s.id === id);
    return completeScan(site);
  },
  landOn: (id) => landOn(game.sector.sites.find((s) => s.id === id)),
  teleport: (x, y) => {
    game.ship.x = x;
    game.ship.y = y;
    game.ship.vx = 0;
    game.ship.vy = 0;
  },
};

if (sceneMode) {
  stageScene(game, sceneName, {
    showGame: () => {
      showScreen(null);
      document.getElementById("hud").hidden = false;
    },
    openDiscovery,
    showVictory: () => {
      fillVictory(game);
      showScreen("victory-screen");
      document.getElementById("hud").hidden = false;
    },
  });
  renderLog(game);
  document.body.dataset.sceneReady = "1";
} else {
  showScreen("title-screen");
  renderLog(game);
}
requestAnimationFrame(frame);
