// Surface generation: one landable world at a time — terrain in the
// planet's palette, craters, rocks, glowing sample nodes, and a lander pad.

import { makeRng, hashString } from "./rng.js";

export const SURFACE_WIDTH = 1700;
export const SURFACE_HEIGHT = 1250;

export function buildSurface(planet, seed) {
  const rng = makeRng(seed * 31 + hashString(planet.id));
  const lander = { x: SURFACE_WIDTH / 2, y: SURFACE_HEIGHT / 2 + 180 };
  const craters = [];
  for (let i = 0; i < 16; i++) {
    craters.push({ x: rng.range(80, SURFACE_WIDTH - 80), y: rng.range(80, SURFACE_HEIGHT - 80), r: rng.range(28, 95) });
  }
  const rocks = [];
  for (let i = 0; i < 46; i++) {
    const x = rng.range(50, SURFACE_WIDTH - 50);
    const y = rng.range(50, SURFACE_HEIGHT - 50);
    if (Math.hypot(x - lander.x, y - lander.y) < 110) continue;
    rocks.push({ x, y, r: rng.range(8, 24), a: rng.range(0, Math.PI * 2) });
  }
  const speckles = [];
  for (let i = 0; i < 900; i++) {
    speckles.push({ x: rng.range(0, SURFACE_WIDTH), y: rng.range(0, SURFACE_HEIGHT), r: rng.range(0.8, 2.6) });
  }
  const samples = [];
  const count = rng.int(3, 5);
  for (let i = 0; i < count; i++) {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 60; tries++) {
      x = rng.range(120, SURFACE_WIDTH - 120);
      y = rng.range(120, SURFACE_HEIGHT - 120);
      const clearOfLander = Math.hypot(x - lander.x, y - lander.y) > 240;
      // Keep nodes clear of rocks: a node inside a rock's push-out zone
      // could never be driven over, which playtesting caught.
      const clearOfRocks = rocks.every((rock) => Math.hypot(x - rock.x, y - rock.y) > rock.r + 55);
      if (clearOfLander && clearOfRocks) break;
    }
    samples.push({ x, y, taken: false, pulse: rng.range(0, Math.PI * 2) });
  }
  return { planet, lander, craters, rocks, speckles, samples, collected: 0 };
}
