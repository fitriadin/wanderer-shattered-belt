// Screenshot scenes: deterministic staging of real game state through
// the game's own code paths (charting, landing, collecting, finishing),
// so the four dossier screenshots show genuine play, not a mock-up.

import { chartSite, addLog, finishVictory } from "./state.js";
import { buildSurface } from "./surface.js";

export function stageScene(game, scene, helpers) {
  game.time = 0;
  addLog(game, "Survey begun. The Wanderer drops into the Shattered Belt with full tanks and a blank chart.", "note");
  if (scene === "map") return stageMap(game, helpers);
  if (scene === "scan") return stageScan(game, helpers);
  if (scene === "surface") return stageSurface(game, helpers);
  if (scene === "victory") return stageVictory(game, helpers);
  return false;
}

function advanceClock(game, seconds) {
  game.time += seconds;
}

function chartQuietly(game, id, atSeconds) {
  game.time = atSeconds;
  const site = game.sector.sites.find((s) => s.id === id);
  chartSite(game, site);
  return site;
}

function markVisited(game, x, y, radius = 700) {
  for (let gx = x - radius; gx < x + radius; gx += 300) {
    for (let gy = y - radius; gy < y + radius; gy += 300) {
      game.visitedCells.add(`${Math.floor(gx / 300)},${Math.floor(gy / 300)}`);
    }
  }
}

function seedTrail(game) {
  const ship = game.ship;
  for (let i = 0; i < 26; i++) {
    const back = i * 7;
    game.particles.push({
      x: ship.x - Math.cos(ship.angle) * (16 + back) + Math.sin(i * 2.4) * 3,
      y: ship.y - Math.sin(ship.angle) * (16 + back) + Math.cos(i * 1.9) * 3,
      vx: 0,
      vy: 0,
      r: 3.2,
      life: 1 - i / 30,
      maxLife: 1,
      colour: "#5eead4",
    });
  }
}

function stageMap(game, helpers) {
  chartQuietly(game, "aurelia", 42);
  chartQuietly(game, "derelict", 118);
  chartQuietly(game, "pyre", 196);
  game.time = 228;
  addLog(game, "Course plotted for Kestrel's ring. Fuel margins are healthy; the Belt is opening up.", "note");
  game.resources.fuel = 72;
  game.resources.hull = 88;
  game.resources.samples = 5;
  const ship = game.ship;
  ship.x = 1290;
  ship.y = 778;
  ship.vx = 110;
  ship.vy = -30;
  ship.angle = Math.atan2(ship.vy, ship.vx);
  ship.thrusting = true;
  const kestrel = game.sector.sites.find((s) => s.id === "kestrel");
  ship.course = { x: kestrel.x, y: kestrel.y };
  markVisited(game, 860, 760);
  markVisited(game, 1290, 800);
  markVisited(game, 560, 1980, 500);
  seedTrail(game);
  game.mode = "flight";
  helpers.showGame();
  return true;
}

function stageScan(game, helpers) {
  chartQuietly(game, "aurelia", 40);
  chartQuietly(game, "brumal", 132);
  const kestrel = chartQuietly(game, "kestrel", 214);
  game.time = 214;
  game.resources.fuel = 81;
  game.resources.hull = 94;
  game.resources.samples = 3;
  const ship = game.ship;
  ship.x = kestrel.x - 120;
  ship.y = kestrel.y + 66;
  ship.vx = 14;
  ship.vy = -8;
  ship.angle = -0.5;
  markVisited(game, 1560, 700);
  markVisited(game, kestrel.x, kestrel.y);
  game.mode = "flight";
  helpers.showGame();
  helpers.openDiscovery(kestrel);
  return true;
}

function stageSurface(game, helpers) {
  const aurelia = chartQuietly(game, "aurelia", 44);
  chartQuietly(game, "derelict", 120);
  game.time = 168;
  game.resources.fuel = 78;
  game.resources.hull = 91;
  game.surface = buildSurface(aurelia, game.seed);
  game.mode = "surface";
  const lander = game.surface.lander;
  const first = game.surface.samples[0];
  game.rover = { x: 610, y: 810, angle: -0.7, battery: 76, vx: 0, vy: 0 };
  first.taken = true;
  game.surface.collected = 1;
  game.resources.samples += 1;
  game.resources.score += 40;
  addLog(game, "Touched down on Aurelia. Hull repairs underway; rover deployed from the lander.", "note");
  addLog(game, "Sample collected on Aurelia — crystalline soil, warm to the touch. +1 Sample.", "discovery");
  game.floats.push({ x: first.x, y: first.y - 8, text: "+1 Sample", colour: "#7ef0d4", life: 1.5 });
  for (let i = 0; i < 10; i++) {
    game.particles.push({
      x: first.x + Math.cos(i * 0.9) * 14,
      y: first.y + Math.sin(i * 0.9) * 14,
      vx: 0,
      vy: 0,
      r: 2.4,
      life: 0.8,
      maxLife: 1,
      colour: "#7ef0d4",
    });
  }
  markVisited(game, aurelia.x, aurelia.y);
  helpers.showGame();
  return true;
}

function stageVictory(game, helpers) {
  const order = ["aurelia", "derelict", "pyre", "kestrel", "shatter", "brumal", "ondine", "comet"];
  order.forEach((id, i) => chartQuietly(game, id, 40 + i * 52));
  game.time = 452;
  game.resources.samples = 9;
  game.resources.fuel = 34;
  game.resources.hull = 76;
  addLog(game, "The Spire's hum fills the hull. Charting it now — the survey ends where the Meridian's began.", "note");
  game.time = 486;
  chartSite(game, game.sector.spire);
  finishVictory(game);
  helpers.showGame();
  helpers.showVictory();
  return true;
}
