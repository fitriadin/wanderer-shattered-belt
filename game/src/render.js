// Rendering: the space sector (parallax starfield, nebula, planets with
// terminator shading, the ship and its engine trail), planet surfaces,
// the fog-of-war minimap, and floating feedback text. Canvas 2D only.

import { SECTOR_WIDTH, SECTOR_HEIGHT } from "./sector.js";
import { SURFACE_WIDTH, SURFACE_HEIGHT } from "./surface.js";

export function cameraFor(game, viewW, viewH) {
  if (game.mode === "surface" && game.rover) {
    return clampCamera(game.rover.x - viewW / 2, game.rover.y - viewH / 2, viewW, viewH, SURFACE_WIDTH, SURFACE_HEIGHT);
  }
  const lead = 0.35;
  const cx = game.ship.x + game.ship.vx * lead - viewW / 2;
  const cy = game.ship.y + game.ship.vy * lead - viewH / 2;
  return clampCamera(cx, cy, viewW, viewH, SECTOR_WIDTH, SECTOR_HEIGHT);
}

function clampCamera(x, y, viewW, viewH, worldW, worldH) {
  return {
    x: Math.max(-80, Math.min(Math.max(-80, worldW - viewW + 80), x)),
    y: Math.max(-80, Math.min(Math.max(-80, worldH - viewH + 80), y)),
  };
}

export function drawSpace(ctx, game, viewW, viewH, now) {
  const cam = cameraFor(game, viewW, viewH);
  ctx.fillStyle = "#04070f";
  ctx.fillRect(0, 0, viewW, viewH);

  for (const neb of game.sector.nebulas) {
    const x = neb.x - cam.x * 0.55;
    const y = neb.y - cam.y * 0.55;
    if (x < -neb.r || y < -neb.r || x > viewW + neb.r || y > viewH + neb.r) continue;
    const g = ctx.createRadialGradient(x, y, 0, x, y, neb.r);
    g.addColorStop(0, neb.colour);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - neb.r, y - neb.r, neb.r * 2, neb.r * 2);
  }

  for (const star of game.sector.stars) {
    const x = star.x - cam.x * star.layer;
    const y = star.y - cam.y * star.layer;
    const sx = ((x % viewW) + viewW) % viewW;
    const sy = ((y % viewH) + viewH) % viewH;
    const tw = 0.65 + 0.35 * Math.sin(now * 1.7 + star.tw);
    ctx.globalAlpha = tw * (0.35 + star.layer * 0.6);
    ctx.fillStyle = "#dbeafe";
    ctx.beginPath();
    ctx.arc(sx, sy, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  drawSectorGrid(ctx, cam, viewW, viewH);
  drawFlareBand(ctx, game);
  drawCourseLine(ctx, game);
  for (const site of game.sector.sites) drawSite(ctx, game, site, now);
  if (game.sector.spire.revealed) drawSpire(ctx, game.sector.spire, now);
  for (const rock of game.sector.asteroids) drawAsteroid(ctx, rock);
  drawParticles(ctx, game);
  drawShip(ctx, game, now);
  drawScanRing(ctx, game, now);
  ctx.restore();

  drawFloats(ctx, game, cam);
  drawEdgeMarkers(ctx, game, cam, viewW, viewH);
  return cam;
}

function drawSectorGrid(ctx, cam, viewW, viewH) {
  ctx.strokeStyle = "rgba(94,234,212,0.055)";
  ctx.lineWidth = 1;
  const step = 300;
  const x0 = Math.floor(cam.x / step) * step;
  const y0 = Math.floor(cam.y / step) * step;
  ctx.beginPath();
  for (let x = x0; x < cam.x + viewW + step; x += step) {
    ctx.moveTo(x, cam.y - 40);
    ctx.lineTo(x, cam.y + viewH + 40);
  }
  for (let y = y0; y < cam.y + viewH + step; y += step) {
    ctx.moveTo(cam.x - 40, y);
    ctx.lineTo(cam.x + viewW + 40, y);
  }
  ctx.stroke();
  ctx.strokeStyle = "rgba(94,234,212,0.22)";
  ctx.strokeRect(0, 0, SECTOR_WIDTH, SECTOR_HEIGHT);
}

function drawFlareBand(ctx, game) {
  const flare = game.flare;
  if (flare.phase === "calm") return;
  if (flare.phase === "warning") {
    ctx.fillStyle = "rgba(251,191,36,0.05)";
    ctx.fillRect(0, 0, SECTOR_WIDTH, SECTOR_HEIGHT);
    return;
  }
  const g = ctx.createLinearGradient(flare.x - 190, 0, flare.x + 190, 0);
  g.addColorStop(0, "rgba(251,146,60,0)");
  g.addColorStop(0.5, "rgba(251,146,60,0.30)");
  g.addColorStop(1, "rgba(251,146,60,0)");
  ctx.fillStyle = g;
  ctx.fillRect(flare.x - 190, 0, 380, SECTOR_HEIGHT);
  ctx.strokeStyle = "rgba(251,191,36,0.55)";
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(flare.x, 0);
  ctx.lineTo(flare.x, SECTOR_HEIGHT);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawCourseLine(ctx, game) {
  const ship = game.ship;
  if (!ship.course) return;
  ctx.strokeStyle = "rgba(94,234,212,0.55)";
  ctx.lineWidth = 1.6;
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(ship.course.x, ship.course.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = "#5eead4";
  ctx.beginPath();
  ctx.arc(ship.course.x, ship.course.y, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(ship.course.x - 14, ship.course.y);
  ctx.lineTo(ship.course.x + 14, ship.course.y);
  ctx.moveTo(ship.course.x, ship.course.y - 14);
  ctx.lineTo(ship.course.x, ship.course.y + 14);
  ctx.stroke();
}

function drawSite(ctx, game, site, now) {
  // orbit ring + scan ring
  ctx.strokeStyle = "rgba(148,197,255,0.14)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.scanRadius, 0, Math.PI * 2);
  ctx.stroke();
  const shipNear = Math.hypot(game.ship.x - site.x, game.ship.y - site.y) < site.scanRadius;
  if (shipNear && !site.charted) {
    ctx.strokeStyle = "rgba(94,234,212,0.65)";
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(site.x, site.y, site.scanRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (site.kind === "planet") drawPlanet(ctx, site, now);
  else if (site.kind === "station") drawStation(ctx, site, now);
  else if (site.kind === "comet") drawComet(ctx, site, now);
  else if (site.kind === "cluster") drawClusterMark(ctx, site, now);

  // name label + charted tick
  ctx.font = "600 15px 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = site.charted ? "#5eead4" : "#e2e8f0";
  const label = site.charted ? `✓ ${site.name}` : site.name;
  ctx.fillText(label, site.x, site.y - site.radius - 16);
  ctx.font = "12px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = "rgba(203,213,225,0.8)";
  ctx.fillText(site.charted ? "charted" : "uncharted — scan with E", site.x, site.y - site.radius - 1);
}

function drawPlanet(ctx, planet, now) {
  const { x, y, radius: r, palette } = planet;
  const glow = ctx.createRadialGradient(x, y, r * 0.7, x, y, r * 1.7);
  glow.addColorStop(0, palette.glow);
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(x - r * 1.7, y - r * 1.7, r * 3.4, r * 3.4);

  if (planet.ringed) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.32);
    ctx.strokeStyle = "rgba(255,220,160,0.5)";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.75, r * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,235,200,0.28)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 2.05, r * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const body = ctx.createRadialGradient(x - r * 0.38, y - r * 0.38, r * 0.1, x, y, r);
  body.addColorStop(0, palette.hi);
  body.addColorStop(0.55, palette.mid);
  body.addColorStop(1, palette.low);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // surface detail: a few soft blotches that drift slowly
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  for (let i = 0; i < 4; i++) {
    const bx = x + Math.sin(now * 0.05 + i * 1.7 + planet.orbitPhase) * r * 0.45;
    const by = y + Math.cos(now * 0.04 + i * 2.3) * r * 0.35;
    ctx.beginPath();
    ctx.ellipse(bx, by, r * 0.34, r * 0.14, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // terminator shading
  const shade = ctx.createLinearGradient(x - r, y, x + r, y);
  shade.addColorStop(0, "rgba(0,0,0,0)");
  shade.addColorStop(0.72, "rgba(0,0,0,0.08)");
  shade.addColorStop(1, "rgba(0,0,0,0.5)");
  ctx.fillStyle = shade;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();

  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
}

function drawStation(ctx, site, now) {
  ctx.save();
  ctx.translate(site.x, site.y);
  ctx.rotate(now * 0.08);
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-44, 0);
  ctx.lineTo(44, 0);
  ctx.moveTo(0, -20);
  ctx.lineTo(0, 20);
  ctx.stroke();
  ctx.fillStyle = "#334155";
  ctx.fillRect(-14, -10, 28, 20);
  ctx.fillStyle = "#f59e0b";
  ctx.fillRect(-52, -6, 12, 12);
  ctx.fillRect(40, -6, 12, 12);
  ctx.restore();
  const blink = Math.sin(now * 3) > 0.4;
  if (blink) {
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.arc(site.x, site.y - 34, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawComet(ctx, site, now) {
  const tailAngle = Math.atan2(site.y - 1250, site.x - 1900);
  for (let i = 1; i <= 7; i++) {
    const d = i * 16;
    ctx.globalAlpha = 0.5 - i * 0.06;
    ctx.fillStyle = "#bae6fd";
    ctx.beginPath();
    ctx.arc(site.x + Math.cos(tailAngle) * d, site.y + Math.sin(tailAngle) * d, 12 - i * 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const g = ctx.createRadialGradient(site.x - 5, site.y - 5, 2, site.x, site.y, 20);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.6, "#a5d8f5");
  g.addColorStop(1, "#4d7fa8");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(site.x, site.y, 18 + Math.sin(now * 2) * 1.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawClusterMark(ctx, site, now) {
  ctx.strokeStyle = "rgba(251,191,36,0.35)";
  ctx.setLineDash([4, 9]);
  ctx.beginPath();
  ctx.arc(site.x, site.y, 150 + Math.sin(now * 0.8) * 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawSpire(ctx, spire, now) {
  const pulse = 0.5 + 0.5 * Math.sin(now * 2.2);
  const glow = ctx.createRadialGradient(spire.x, spire.y, 4, spire.x, spire.y, 130);
  glow.addColorStop(0, `rgba(251,191,36,${0.30 + pulse * 0.12})`);
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(spire.x - 130, spire.y - 130, 260, 260);
  ctx.save();
  ctx.translate(spire.x, spire.y);
  ctx.fillStyle = "#0b1220";
  ctx.strokeStyle = "#fbbf24";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -64);
  ctx.lineTo(15, 30);
  ctx.lineTo(6, 52);
  ctx.lineTo(-6, 52);
  ctx.lineTo(-15, 30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#fde68a";
  ctx.beginPath();
  ctx.arc(0, -18, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.font = "700 16px 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "#fde68a";
  ctx.fillText("✦ THE MERIDIAN SPIRE", spire.x, spire.y - 78);
}

function drawAsteroid(ctx, rock) {
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.rotate(rock.angle);
  ctx.fillStyle = "#5b4a3a";
  ctx.strokeStyle = "#8a7358";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  rock.points.forEach((p, i) => {
    const px = Math.cos(p.a) * p.d;
    const py = Math.sin(p.a) * p.d;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "rgba(251,191,36,0.5)";
  ctx.beginPath();
  ctx.arc(rock.radius * 0.25, -rock.radius * 0.15, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, game) {
  for (const p of game.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = a * 0.75;
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (0.5 + a * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawShip(ctx, game, now) {
  const ship = game.ship;
  if (game.mode === "surface") return;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.invulnerable > 0 && Math.floor(now * 14) % 2 === 0) ctx.globalAlpha = 0.45;
  if (ship.thrusting) {
    const flame = ship.boosting ? 30 : 20;
    const flick = Math.sin(now * 34) * 3;
    const g = ctx.createLinearGradient(-14, 0, -14 - flame - flick, 0);
    g.addColorStop(0, "rgba(94,234,212,0.95)");
    g.addColorStop(0.5, "rgba(56,189,248,0.55)");
    g.addColorStop(1, "rgba(56,189,248,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-13, -5);
    ctx.lineTo(-14 - flame - flick, 0);
    ctx.lineTo(-13, 5);
    ctx.closePath();
    ctx.fill();
  }
  // hull: a survey dart with twin survey fins
  ctx.fillStyle = "#e2e8f0";
  ctx.strokeStyle = "#0f766e";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-6, -8);
  ctx.lineTo(-14, -14);
  ctx.lineTo(-10, 0);
  ctx.lineTo(-14, 14);
  ctx.lineTo(-6, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#14b8a6";
  ctx.beginPath();
  ctx.arc(6, 0, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f59e0b";
  ctx.fillRect(-12, -13, 5, 4);
  ctx.fillRect(-12, 9, 5, 4);
  ctx.restore();
}

function drawScanRing(ctx, game, now) {
  if (!game.scan) return;
  const { progress } = game.scan;
  const ship = game.ship;
  ctx.strokeStyle = "rgba(94,234,212,0.35)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "#5eead4";
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, 34, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
  ctx.stroke();
  const ping = (now % 0.9) / 0.9;
  ctx.globalAlpha = 0.5 * (1 - ping);
  ctx.strokeStyle = "#5eead4";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, 34 + ping * 70, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.font = "600 13px 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "#99f6e4";
  ctx.fillText(`SCANNING ${Math.round(progress * 100)}%`, ship.x, ship.y - 46);
}

function drawEdgeMarkers(ctx, game, cam, viewW, viewH) {
  const targets = game.sector.sites.filter((s) => !s.charted);
  if (game.sector.spire.revealed && !game.sector.spire.charted) targets.push(game.sector.spire);
  ctx.font = "600 12px 'Segoe UI', system-ui, sans-serif";
  for (const t of targets) {
    const sx = t.x - cam.x;
    const sy = t.y - cam.y;
    if (sx > 30 && sx < viewW - 30 && sy > 30 && sy < viewH - 30) continue;
    const cx = Math.max(26, Math.min(viewW - 26, sx));
    const cy = Math.max(26, Math.min(viewH - 26, sy));
    const dist = Math.round(Math.hypot(t.x - game.ship.x, t.y - game.ship.y));
    ctx.fillStyle = t.kind === "spire" ? "#fbbf24" : "#5eead4";
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.atan2(sy - cy, sx - cx));
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-6, -6);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.textAlign = "center";
    ctx.fillText(`${dist}m`, cx, cy + 20);
  }
}

export function drawSurface(ctx, game, viewW, viewH, now) {
  const surface = game.surface;
  const pal = surface.planet.surface;
  const cam = cameraFor(game, viewW, viewH);
  ctx.fillStyle = pal.ground;
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  ctx.fillStyle = pal.ground2;
  for (let i = 0; i < 7; i++) {
    const bx = ((i * 263 + 120) % SURFACE_WIDTH) + 60;
    const by = ((i * 391 + 80) % SURFACE_HEIGHT) + 40;
    ctx.beginPath();
    ctx.ellipse(bx, by, 190, 90, i, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  for (const s of surface.speckles) {
    ctx.fillRect(s.x, s.y, s.r * 2, s.r * 2);
  }
  for (const c of surface.craters) {
    ctx.fillStyle = "rgba(0,0,0,0.30)";
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.20)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r, Math.PI * 0.9, Math.PI * 1.9);
    ctx.stroke();
  }
  for (const rock of surface.rocks) {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.a);
    ctx.fillStyle = pal.rock;
    ctx.beginPath();
    ctx.moveTo(-rock.r, rock.r * 0.6);
    ctx.lineTo(-rock.r * 0.3, -rock.r);
    ctx.lineTo(rock.r, -rock.r * 0.4);
    ctx.lineTo(rock.r * 0.7, rock.r * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // sample nodes
  for (const node of surface.samples) {
    if (node.taken) continue;
    const pulse = 0.6 + 0.4 * Math.sin(now * 3 + node.pulse);
    const g = ctx.createRadialGradient(node.x, node.y, 1, node.x, node.y, 26);
    g.addColorStop(0, pal.accent);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = 0.55 * pulse + 0.3;
    ctx.fillStyle = g;
    ctx.fillRect(node.x - 26, node.y - 26, 52, 52);
    ctx.globalAlpha = 1;
    ctx.fillStyle = pal.accent;
    ctx.save();
    ctx.translate(node.x, node.y);
    ctx.rotate(now * 0.8 + node.pulse);
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
  }
  drawLander(ctx, surface, now);
  drawRover(ctx, game, now);
  drawParticles(ctx, game);
  ctx.restore();
  drawFloats(ctx, game, cam);
  // surface banner
  ctx.font = "700 17px 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillStyle = "#f1f5f9";
  ctx.fillText(`${surface.planet.name} — ${pal.name}`, 18, 134);
  ctx.font = "13px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = "rgba(226,232,240,0.85)";
  ctx.fillText("Drive over glowing nodes to collect samples. Return to the lander and press E to launch.", 18, 154);
  return cam;
}

function drawLander(ctx, surface, now) {
  const { x, y } = surface.lander;
  ctx.fillStyle = "rgba(15,23,42,0.55)";
  ctx.beginPath();
  ctx.ellipse(x, y + 10, 46, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 18, y + 6);
  ctx.lineTo(x - 30, y + 22);
  ctx.moveTo(x + 18, y + 6);
  ctx.lineTo(x + 30, y + 22);
  ctx.stroke();
  ctx.fillStyle = "#e2e8f0";
  ctx.strokeStyle = "#0f766e";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, y - 26);
  ctx.lineTo(x + 16, y + 8);
  ctx.lineTo(x - 16, y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#14b8a6";
  ctx.beginPath();
  ctx.arc(x, y - 6, 5, 0, Math.PI * 2);
  ctx.fill();
  if (Math.sin(now * 3.4) > 0.2) {
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.arc(x, y - 30, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.font = "600 12px 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "#e2e8f0";
  ctx.fillText("LANDER", x, y + 40);
}

function drawRover(ctx, game, now) {
  const rover = game.rover;
  ctx.save();
  ctx.translate(rover.x, rover.y);
  ctx.rotate(rover.angle);
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(-13, -11, 9, 5);
  ctx.fillRect(-13, 6, 9, 5);
  ctx.fillRect(5, -11, 9, 5);
  ctx.fillRect(5, 6, 9, 5);
  ctx.fillStyle = "#fbbf24";
  ctx.strokeStyle = "#92400e";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-12, -8, 24, 16, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(2, -4, 8, 8);
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-6, -6);
  ctx.lineTo(-12, -16);
  ctx.stroke();
  ctx.fillStyle = Math.sin(now * 4) > 0 ? "#f87171" : "#7f1d1d";
  ctx.beginPath();
  ctx.arc(-12, -16, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFloats(ctx, game, cam) {
  ctx.font = "700 16px 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = "center";
  for (const f of game.floats) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = f.colour;
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y - (1.6 - f.life) * 26);
  }
  ctx.globalAlpha = 1;
}

export function drawMinimap(ctx, game, w, h) {
  ctx.fillStyle = "#060b16";
  ctx.fillRect(0, 0, w, h);
  const sx = w / SECTOR_WIDTH;
  const sy = h / SECTOR_HEIGHT;
  // fog of war: dim cells the ship has not visited
  const cell = 300;
  for (let gx = 0; gx < SECTOR_WIDTH; gx += cell) {
    for (let gy = 0; gy < SECTOR_HEIGHT; gy += cell) {
      const key = `${Math.floor(gx / cell)},${Math.floor(gy / cell)}`;
      if (!game.visitedCells.has(key)) {
        ctx.fillStyle = "rgba(10,16,30,0.82)";
        ctx.fillRect(gx * sx, gy * sy, cell * sx, cell * sy);
      }
    }
  }
  for (const site of game.sector.sites) {
    const x = site.x * sx;
    const y = site.y * sy;
    ctx.fillStyle = site.charted ? "#5eead4" : "rgba(226,232,240,0.75)";
    ctx.beginPath();
    ctx.arc(x, y, site.kind === "planet" ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
    if (site.charted) {
      ctx.strokeStyle = "#5eead4";
      ctx.beginPath();
      ctx.arc(x, y, 6.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  if (game.sector.spire.revealed) {
    const x = game.sector.spire.x * sx;
    const y = game.sector.spire.y * sy;
    ctx.fillStyle = "#fbbf24";
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();
  }
  const px = game.ship.x * sx;
  const py = game.ship.y * sy;
  ctx.fillStyle = "#ffffff";
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(game.ship.angle);
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, -4);
  ctx.lineTo(-4, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "rgba(94,234,212,0.4)";
  ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
}
