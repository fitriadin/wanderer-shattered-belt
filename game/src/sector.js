// Sector generation: the five planets, three chartable sites, the hidden
// Meridian Spire, drifting asteroids, and the decorative starfield.

import { makeRng } from "./rng.js";

export const SECTOR_WIDTH = 3600;
export const SECTOR_HEIGHT = 2600;

const PLANET_DEFS = [
  {
    id: "aurelia",
    name: "Aurelia",
    kind: "planet",
    klass: "Temperate terrestrial",
    x: 860,
    y: 760,
    radius: 86,
    palette: { hi: "#9fe8d8", mid: "#2f9e8f", low: "#14524e", glow: "rgba(94,234,212,0.35)" },
    landable: true,
    finding:
      "Cloud bands over shallow seas. Soil spectra read rich and strange — the Meridian team called worlds like this 'gardens'.",
    rewards: { data: 1 },
    surface: { ground: "#1d4a44", ground2: "#27635a", rock: "#3d7a6e", accent: "#7ef0d4", name: "Aurelia lowlands" },
  },
  {
    id: "kestrel",
    name: "Kestrel",
    kind: "planet",
    klass: "Ringed rocky world",
    x: 1580,
    y: 640,
    radius: 74,
    ringed: true,
    palette: { hi: "#ffe3b3", mid: "#d99a4e", low: "#7a4a1e", glow: "rgba(251,191,36,0.30)" },
    landable: true,
    finding:
      "A bright ring of shattered moons circles the equator. Something down there glints in regular rows — too regular to be geology.",
    rewards: { data: 1, samples: 1 },
    surface: { ground: "#5a3d22", ground2: "#6f4d2c", rock: "#8a643c", accent: "#ffd28a", name: "Kestrel ringfall plains" },
  },
  {
    id: "brumal",
    name: "Brumal",
    kind: "planet",
    klass: "Ice world",
    x: 2980,
    y: 880,
    radius: 80,
    palette: { hi: "#eaf7ff", mid: "#8fc7e8", low: "#3d6f9e", glow: "rgba(186,230,253,0.35)" },
    landable: true,
    finding:
      "Water ice a kilometre deep under a cracked white shell. The scoops drank deep — the tanks will not run dry tonight.",
    rewards: { fuel: 35 },
    surface: { ground: "#7fa8c9", ground2: "#94bddd", rock: "#cfe7f7", accent: "#ffffff", name: "Brumal ice shelf" },
  },
  {
    id: "pyre",
    name: "Pyre",
    kind: "planet",
    klass: "Volcanic world",
    x: 1250,
    y: 1080,
    radius: 78,
    palette: { hi: "#ffb37e", mid: "#d95f33", low: "#6e2413", glow: "rgba(248,113,113,0.32)" },
    landable: true,
    finding:
      "Rivers of cooling basalt braid the night side. The crust sings with heat — dangerous, and worth every sample.",
    rewards: { samples: 2 },
    surface: { ground: "#40231c", ground2: "#54302a", rock: "#7a4636", accent: "#ff9a5c", name: "Pyre basalt fields" },
  },
  {
    id: "ondine",
    name: "Ondine",
    kind: "planet",
    klass: "Ocean world",
    x: 2520,
    y: 1980,
    radius: 92,
    palette: { hi: "#a5e3ff", mid: "#2e7fd9", low: "#173f74", glow: "rgba(96,165,250,0.35)" },
    landable: true,
    finding:
      "One ocean, no shores. Plankton blooms trace slow spirals visible from orbit — the log will need a new word for blue.",
    rewards: { data: 1 },
    surface: { ground: "#1c3d63", ground2: "#26507f", rock: "#3f6d9e", accent: "#8fd0ff", name: "Ondine reef platform" },
  },
];

const SITE_DEFS = [
  {
    id: "derelict",
    name: "Meridian Derelict",
    kind: "station",
    klass: "Abandoned survey station",
    x: 560,
    y: 1980,
    radius: 46,
    landable: false,
    finding:
      "The station's tanks still hold refined volatiles, and its last log entry ends mid-sentence: 'the Spire is not a—'.",
    rewards: { fuel: 40, data: 1 },
  },
  {
    id: "shatter",
    name: "The Shatter Cluster",
    kind: "cluster",
    klass: "Asteroid cluster",
    x: 2150,
    y: 1350,
    radius: 120,
    landable: false,
    finding:
      "A moon that died young. Its fragments carry ore veins bright enough to read by — and edges sharp enough to respect.",
    rewards: { samples: 2 },
  },
  {
    id: "comet",
    name: "Comet Lissajous",
    kind: "comet",
    klass: "Periodic comet",
    x: 3200,
    y: 420,
    radius: 30,
    landable: false,
    finding:
      "Ancient ice older than the Belt itself, shedding a tail of dust and old sunlight. The spectroscope is still humming.",
    rewards: { data: 1, fuel: 10 },
  },
];

export function buildSector(seed) {
  const rng = makeRng(seed * 7919 + 13);
  const sites = [...PLANET_DEFS, ...SITE_DEFS].map((def) => ({
    ...def,
    charted: false,
    scanRadius: def.radius + 78,
    orbitPhase: rng.range(0, Math.PI * 2),
    orbitSpeed: rng.range(0.02, 0.05),
  }));

  const spire = {
    id: "spire",
    name: "The Meridian Spire",
    kind: "spire",
    klass: "Lost Meridian monument",
    x: 3320,
    y: 2280,
    radius: 52,
    scanRadius: 150,
    landable: false,
    charted: false,
    revealed: false,
    finding:
      "A needle of black glass a kilometre tall, humming at 41 hertz. The Meridian Survey built it to be found. We found it.",
    rewards: { data: 2 },
  };

  const asteroids = [];
  const cluster = sites.find((s) => s.id === "shatter");
  for (let i = 0; i < 30; i++) {
    const a = rng.range(0, Math.PI * 2);
    const d = rng.range(30, 230);
    asteroids.push(makeAsteroid(rng, cluster.x + Math.cos(a) * d, cluster.y + Math.sin(a) * d * 0.7));
  }
  for (const site of sites) {
    if (site.kind !== "planet") continue;
    for (let i = 0; i < 3; i++) {
      const a = rng.range(0, Math.PI * 2);
      const d = site.radius + rng.range(150, 260);
      asteroids.push(makeAsteroid(rng, site.x + Math.cos(a) * d, site.y + Math.sin(a) * d));
    }
  }

  const stars = [];
  for (let i = 0; i < 420; i++) {
    stars.push({
      x: rng.range(0, SECTOR_WIDTH),
      y: rng.range(0, SECTOR_HEIGHT),
      r: rng.range(0.6, 2.2),
      layer: rng.pick([0.25, 0.5, 0.8]),
      tw: rng.range(0, Math.PI * 2),
    });
  }

  const nebulas = [];
  const nebulaColours = ["rgba(45,90,160,0.16)", "rgba(20,120,110,0.13)", "rgba(110,70,160,0.11)", "rgba(160,90,40,0.09)"];
  for (let i = 0; i < 9; i++) {
    nebulas.push({
      x: rng.range(0, SECTOR_WIDTH),
      y: rng.range(0, SECTOR_HEIGHT),
      r: rng.range(260, 560),
      colour: nebulaColours[i % nebulaColours.length],
    });
  }

  return { sites, spire, asteroids, stars, nebulas, cometAngle: 0.6 };
}

function makeAsteroid(rng, x, y) {
  const points = [];
  const n = rng.int(7, 10);
  const base = rng.range(10, 26);
  for (let i = 0; i < n; i++) {
    points.push({ a: (i / n) * Math.PI * 2, d: base * rng.range(0.65, 1.25) });
  }
  return {
    x,
    y,
    vx: rng.range(-7, 7),
    vy: rng.range(-7, 7),
    radius: base,
    points,
    spin: rng.range(-0.4, 0.4),
    angle: rng.range(0, Math.PI * 2),
  };
}

export function updateComet(sector, dt) {
  sector.cometAngle += dt * 0.018;
  const comet = sector.sites.find((s) => s.id === "comet");
  comet.x = 1900 + Math.cos(sector.cometAngle) * 1280;
  comet.y = 1250 + Math.sin(sector.cometAngle) * 880;
  return comet;
}
