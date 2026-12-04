// HUD and panels: resource figures, objective, the captain's log,
// discovery card, and the title / pause / help / victory overlays.
// All values come straight from game state — nothing is faked for show.

import { objectiveText, rewardLines, missionClock } from "./state.js";

const el = (id) => document.getElementById(id);

export function refreshHud(game) {
  const r = game.resources;
  el("fuel-num").textContent = `${Math.ceil(r.fuel)}%`;
  el("hull-num").textContent = `${Math.ceil(r.hull)}%`;
  el("fuel-bar").style.width = `${Math.max(0, r.fuel)}%`;
  el("hull-bar").style.width = `${Math.max(0, r.hull)}%`;
  el("fuel-bar").className = `bar-fill${r.fuel < 25 ? " danger" : ""}`;
  el("hull-bar").className = `bar-fill hull${r.hull < 30 ? " danger" : ""}`;
  el("samples-num").textContent = String(r.samples);
  el("data-num").textContent = String(r.data);
  el("score-num").textContent = String(r.score);
  el("objective").textContent = objectiveText(game);
  el("clock").textContent = missionClock(game);
  const speed = Math.round(Math.hypot(game.ship.vx, game.ship.vy));
  const heading = Math.round(((game.ship.angle * 180) / Math.PI + 360) % 360);
  el("ship-readout").textContent =
    game.mode === "surface" && game.rover
      ? `Rover battery ${Math.ceil(game.rover.battery)}% · hull repairing`
      : `Speed ${speed} m/s · heading ${heading}°`;
  el("flare-banner").hidden = game.flare.phase === "calm";
  if (game.flare.phase === "warning") el("flare-banner").textContent = "⚠ SOLAR FLARE INBOUND — shelter beside a planet";
  if (game.flare.phase === "sweep") el("flare-banner").textContent = "⚠ FLARE SWEEPING THE SECTOR — stay in a planet's shadow";
  refreshPrompt(game);
}

export function refreshPrompt(game) {
  const prompt = el("prompt");
  const scanBtn = el("btn-scan");
  const landBtn = el("btn-land");
  let text = "";
  let canScan = false;
  let canLand = false;
  if (game.mode === "flight") {
    const near = nearestSite(game);
    if (near && near.dist < near.site.scanRadius) {
      if (!near.site.charted) {
        text = game.scan ? `Scanning ${near.site.name}…` : `Press E to scan ${near.site.name}`;
        canScan = true;
      } else if (near.site.landable) {
        text = `${near.site.name} charted — press E to land`;
        canLand = true;
      } else {
        text = `${near.site.name} — already charted`;
      }
    }
  } else if (game.mode === "surface" && game.rover) {
    const d = Math.hypot(game.rover.x - game.surface.lander.x, game.rover.y - game.surface.lander.y);
    text = d < 70 ? "Press E to launch back to orbit" : "Collect glowing sample nodes — E at the lander to launch";
    canLand = d < 70;
  }
  prompt.textContent = text;
  prompt.hidden = !text;
  scanBtn.hidden = !canScan;
  landBtn.hidden = !canLand;
  landBtn.textContent = game.mode === "surface" ? "Launch (E)" : "Land (E)";
}

export function nearestSite(game) {
  let best = null;
  const all = [...game.sector.sites];
  if (game.sector.spire.revealed) all.push(game.sector.spire);
  for (const site of all) {
    const dist = Math.hypot(game.ship.x - site.x, game.ship.y - site.y);
    if (!best || dist < best.dist) best = { site, dist };
  }
  return best;
}

export function renderLog(game) {
  const box = el("log-entries");
  box.innerHTML = game.log
    .map((entry) => `<div class="log-entry ${entry.kind}"><span class="log-time">${entry.t}</span> ${escapeHtml(entry.text)}</div>`)
    .join("");
  box.scrollTop = box.scrollHeight;
}

export function showDiscovery(game, site) {
  const card = el("discovery-card");
  el("disc-name").textContent = site.name;
  el("disc-class").textContent = site.klass;
  el("disc-finding").textContent = site.finding;
  const gained = rewardLines(site.rewards || {});
  el("disc-rewards").innerHTML = gained.length
    ? gained.map((line) => `<span class="reward-chip">${line}</span>`).join("")
    : `<span class="reward-chip">Charted</span>`;
  el("disc-land").hidden = !site.landable;
  el("disc-progress").textContent = objectiveText(game);
  card.hidden = false;
}

export function hideDiscovery() {
  el("discovery-card").hidden = true;
}

export function showScreen(name) {
  for (const id of ["title-screen", "pause-screen", "help-screen", "victory-screen", "gameover-screen"]) {
    el(id).hidden = id !== name;
  }
  el("hud").hidden = name === "title-screen";
}

export function fillVictory(game) {
  const s = game.finalStats;
  el("victory-stats").innerHTML = `
    <div class="stat"><span>Mission time</span><strong>${s.time}</strong></div>
    <div class="stat"><span>Samples</span><strong>${s.samples}</strong></div>
    <div class="stat"><span>Data cores</span><strong>${s.data}</strong></div>
    <div class="stat"><span>Time bonus</span><strong>+${s.timeBonus}</strong></div>
    <div class="stat"><span>Final score</span><strong>${s.score}</strong></div>
    <div class="stat"><span>Rank</span><strong>${s.rank}</strong></div>`;
  el("victory-log").innerHTML = game.log
    .map((entry) => `<div class="log-entry ${entry.kind}"><span class="log-time">${entry.t}</span> ${escapeHtml(entry.text)}</div>`)
    .join("");
}

export function fillGameOver(game) {
  el("gameover-reason").textContent = game.endReason;
  el("gameover-stats").textContent = `Sites charted ${game.chartedCount}/8 · Samples ${game.resources.samples} · Score ${game.resources.score}`;
}

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
