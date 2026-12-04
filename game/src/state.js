// Game state: resources, charting progress, the captain's log, scoring,
// and the win / lose conditions of the survey.

import { buildSector } from "./sector.js";

export const TOTAL_SITES = 8;

export function createGame(seed) {
  const sector = buildSector(seed);
  return {
    seed,
    mode: "title", // title | flight | surface | victory | gameover
    paused: false,
    helpOpen: false,
    cardSite: null,
    time: 0,
    sector,
    ship: {
      x: 420,
      y: 1180,
      vx: 0,
      vy: 0,
      angle: -0.4,
      thrusting: false,
      boosting: false,
      course: null,
      invulnerable: 0,
    },
    rover: null,
    surface: null,
    resources: { fuel: 100, hull: 100, samples: 0, data: 0, score: 0 },
    chartedCount: 0,
    scan: null, // { site, progress }
    flare: { phase: "calm", timer: 55, x: -400, hit: false },
    particles: [],
    floats: [],
    log: [],
    visited: new Set(),
    visitedCells: new Set(),
    muted: false,
    endReason: "",
    finalStats: null,
  };
}

export function missionClock(game) {
  const s = Math.floor(game.time);
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export function addLog(game, text, kind = "note") {
  game.log.push({ t: missionClock(game), text, kind });
  if (game.log.length > 220) game.log.splice(0, game.log.length - 220);
}

export function objectiveText(game) {
  if (game.sector.spire.revealed && !game.sector.spire.charted) {
    return "Reach the Meridian Spire";
  }
  return `Chart the Shattered Belt — ${game.chartedCount}/${TOTAL_SITES}`;
}

export function rewardLines(rewards) {
  const lines = [];
  if (rewards.fuel) lines.push(`+${rewards.fuel} Fuel`);
  if (rewards.samples) lines.push(`+${rewards.samples} Sample${rewards.samples > 1 ? "s" : ""}`);
  if (rewards.data) lines.push(`+${rewards.data} Data core${rewards.data > 1 ? "s" : ""}`);
  return lines;
}

export function applyRewards(game, rewards) {
  const r = game.resources;
  if (rewards.fuel) r.fuel = Math.min(100, r.fuel + rewards.fuel);
  if (rewards.samples) {
    r.samples += rewards.samples;
    r.score += rewards.samples * 40;
  }
  if (rewards.data) {
    r.data += rewards.data;
    r.score += rewards.data * 60;
  }
}

export function chartSite(game, site) {
  if (site.charted) return false;
  site.charted = true;
  applyRewards(game, site.rewards || {});
  game.resources.score += site.kind === "spire" ? 500 : 150;
  if (site.kind !== "spire") {
    game.chartedCount += 1;
  }
  const gained = rewardLines(site.rewards || {}).join(", ");
  addLog(game, `Charted ${site.name} (${site.klass}).${gained ? ` Gained ${gained}.` : ""}`, "discovery");
  if (game.chartedCount >= TOTAL_SITES && !game.sector.spire.revealed) {
    game.sector.spire.revealed = true;
    addLog(game, "All eight sites charted. A signal answers from the far dark — the Meridian Spire is revealed!", "milestone");
  }
  return true;
}

export function rankForScore(score) {
  if (score >= 2100) return "Master Cartographer";
  if (score >= 1600) return "Seasoned Surveyor";
  if (score >= 1100) return "Belt Runner";
  return "Drifter";
}

export function finishVictory(game) {
  const timeBonus = Math.max(0, 900 - Math.floor(game.time)) * 1;
  game.resources.score += timeBonus;
  game.finalStats = {
    time: missionClock(game),
    samples: game.resources.samples,
    data: game.resources.data,
    score: game.resources.score,
    rank: rankForScore(game.resources.score),
    timeBonus,
  };
  game.mode = "victory";
  addLog(game, `Survey complete. The Spire is charted and the Belt has a map again. Rank: ${game.finalStats.rank}.`, "milestone");
  const best = Number(localStorage.getItem("wanderer-best") || 0);
  if (game.resources.score > best) localStorage.setItem("wanderer-best", String(game.resources.score));
}

export function finishGameOver(game, reason) {
  game.endReason = reason;
  game.mode = "gameover";
  addLog(game, reason, "hazard");
}
