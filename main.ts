// Solmere Vale - an original open-world adventure for the make.fun
// best-open-world-game bounty. Explore an island vale on foot or by
// sail-driven windcart: nine landmarks, eight quests, five Sky Shards,
// a full map, minimap, compass and quest tracker. Runs fully offline
// from static files; serve locally with `node serve.ts` and open the
// printed address, or open game/index.html through any static server.
//
// This entrypoint copies game/ and screenshots/ into the output
// directory and writes dossier.json using the kit's buildDossier helper.

import {
  cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const rootDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const gameDir = join(rootDir, "game");
const screenshotsDir = join(rootDir, "screenshots");

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

async function main(): Promise<void> {
  // Fail loudly before copying anything if a capture from shots.json is
  // missing or over the per-screenshot byte cap, instead of letting the
  // dossier build discover it later with a less specific error.
  const shots = JSON.parse(readFileSync(join(rootDir, "shots.json"), "utf8"));
  for (const shot of shots) {
    const shotPath = join(screenshotsDir, shot.name);
    if (!existsSync(shotPath)) {
      console.error(`Solmere Vale: missing screenshot ${shot.name} (pose ${shot.query}).`);
      process.exitCode = 1;
      return;
    }
    const bytes = statSync(shotPath).size;
    if (bytes > CAPS.screenshots.max_bytes) {
      console.error(
        `Solmere Vale: screenshot ${shot.name} is ${bytes} bytes, over the ${CAPS.screenshots.max_bytes} cap.`);
      process.exitCode = 1;
      return;
    }
  }

  mkdirSync(outputDir, { recursive: true });
  cpSync(gameDir, join(outputDir, "game"), { recursive: true });
  if (existsSync(screenshotsDir)) {
    cpSync(screenshotsDir, join(outputDir, "screenshots"), { recursive: true });
  } else {
    mkdirSync(join(outputDir, "screenshots"), { recursive: true });
  }

  let dossier: unknown;
  try {
    // Build from the output copy, exactly as the gate rebuilds it, and
    // write the returned bytes verbatim: buildDossier already returns
    // the finished dossier.json document, not an object to serialise.
    dossier = await buildDossier(outputDir, CAPS);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Solmere Vale: failed to build dossier.json: ${message}`);
    console.error("Check that screenshots/ holds the four captures from shots.json.");
    process.exitCode = 1;
    return;
  }

  if (typeof dossier === "string" || dossier instanceof Uint8Array) {
    writeFileSync(join(outputDir, "dossier.json"), dossier);
  } else if (!existsSync(join(outputDir, "dossier.json"))) {
    console.error("Solmere Vale: buildDossier returned no dossier and wrote no dossier.json.");
    process.exitCode = 1;
    return;
  }
  const countFiles = (dir: string): number =>
    readdirSync(dir, { withFileTypes: true }).reduce(
      (sum, entry) => sum + (entry.isDirectory() ? countFiles(join(dir, entry.name)) : 1), 0);
  const dossierBytes = statSync(join(outputDir, "dossier.json")).size;
  console.log(
    `Solmere Vale: ${countFiles(join(outputDir, "game"))} game files, ` +
    `${shots.length} screenshots and dossier.json (${dossierBytes} bytes) written to ${outputDir}`);
}

main().catch((err) => {
  console.error(`Solmere Vale: unexpected failure: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
});
