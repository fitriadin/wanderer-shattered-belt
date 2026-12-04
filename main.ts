// WANDERER hand-in program (program/v1): copies this repository's game/
// and screenshots/ into the output directory, then writes dossier.json
// there with the vendored make.fun library. Standard library only, and
// fully deterministic: two runs write identical bytes.

import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ? resolve(process.env.MAKEFUN_OUTPUT_DIR) : "/output";

// The gate's caps for this bounty (RULES.txt): dossier text 160 KiB,
// at most 4 screenshots of 256 KiB, game/ within 993 entries / 48 MiB.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function clearContents(dir: string): void {
  // The grader mounts the output directory itself; removing that mount
  // point would fail, so only its entries are removed, one by one.
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function copyTree(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  const names = readdirSync(from).sort();
  for (const name of names) {
    const src = join(from, name);
    const dst = join(to, name);
    if (statSync(src).isDirectory()) copyTree(src, dst);
    else copyFileSync(src, dst);
  }
}

function main(): void {
  // Fail loudly on a malformed repository instead of handing in a
  // dossier the gate would reject for a missing page or screenshot.
  const indexHtml = join(repoDir, "game", "index.html");
  if (!existsSync(indexHtml)) throw new Error(`missing ${indexHtml}`);
  const shots = readdirSync(join(repoDir, "screenshots")).filter((n) => /\.(png|jpe?g)$/i.test(n));
  if (shots.length < 3 || shots.length > 4) throw new Error(`expected 3-4 screenshots, found ${shots.length}`);

  if (!existsSync(outputDir)) mkdirSync(outputDir, { recursive: true });
  clearContents(outputDir);
  copyTree(join(repoDir, "game"), join(outputDir, "game"));
  copyTree(join(repoDir, "screenshots"), join(outputDir, "screenshots"));
  const dossier = buildDossier(outputDir, CAPS);
  if (dossier.length > 1572864) throw new Error(`dossier is ${dossier.length} bytes, over the 1.5 MiB cap`);
  writeFileSync(join(outputDir, "dossier.json"), dossier);
}

main();
