// From the repo root:
//   npm run simulate                              1000 games at every size, seed 1
//   npm run simulate '--' --size 8 --seed 5       PowerShell (the quotes matter)
//   npm run simulate -- --size 8 --seed 5         other shells
// --size also takes a list in quotes, such as "6,9,12". --link-line and
// --heartbreak-line try other lines for this run only.

import { parseArgs } from "node:util";
import { GAME_CONFIG } from "@sidechick/shared";
import { formatStats } from "./heartbreakers.js";
import { withLines } from "./lines.js";
import { formatRow, simulate, TABLE_HEADER } from "./simulate.js";

function wholeNumber(name: string, text: string, min: number, max: number): number {
  const value = Number(text);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`--${name} must be a whole number from ${min} to ${max}, not "${text}"`);
  }
  return value;
}

function main(): void {
  const { values } = parseArgs({
    options: {
      games: { type: "string", default: "1000" },
      size: { type: "string" },
      seed: { type: "string", default: "1" },
      "link-line": { type: "string", default: String(GAME_CONFIG.linkLine) },
      "heartbreak-line": { type: "string", default: String(GAME_CONFIG.heartbreakLine) },
    },
  });

  const { minPlayers, maxPlayers, meter } = GAME_CONFIG;
  const lines = {
    linkLine: wholeNumber("link-line", values["link-line"], meter.min, meter.max),
    heartbreakLine: wholeNumber("heartbreak-line", values["heartbreak-line"], meter.min, meter.max),
  };
  const games = wholeNumber("games", values.games, 1, 1_000_000);
  const seed = wholeNumber("seed", values.seed, 0, 4294967295);
  const sizes =
    values.size === undefined
      ? Array.from({ length: maxPlayers - minPlayers + 1 }, (_, i) => minPlayers + i)
      : values.size.split(",").map((size) => wholeNumber("size", size, minPlayers, maxPlayers));

  console.log(`${games} games per room size, seed ${seed}.`);
  console.log(`Link line ${lines.linkLine}, heartbreak line ${lines.heartbreakLine}.`);
  console.log("Win rate: the share of players in that role who won.\n");
  console.log(TABLE_HEADER);
  const details = withLines(lines, () =>
    sizes.map((size) => {
      const result = simulate(size, games, seed);
      console.log(formatRow(result));
      return formatStats(size, result.heartbreakers);
    }),
  );
  console.log(`\nHeartbreakers\n${details.join("\n")}`);
  console.log("\nNo invariant failures.");
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  // PowerShell drops a bare `--`, which leaves npm passing on only the values.
  if (error instanceof Error && "code" in error && error.code === "ERR_PARSE_ARGS_UNEXPECTED_POSITIONAL") {
    console.error("In PowerShell, quote the separator: npm run simulate '--' --size 8");
  }
  process.exitCode = 1;
}
