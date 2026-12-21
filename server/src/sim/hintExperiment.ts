// EXPERIMENT, simulator only: the "not your partner" hint, A against B.
//   A: current rules. B: current rules plus the hint (see hint.ts).
// Both variants play the same seeds, so each game is compared with its twin.
//
// From the repo root:
//   npx tsx --conditions=@sidechick/source server/src/sim/hintExperiment.ts
// Options: --games 1000 --seed 1 --size "11,12"

import { parseArgs } from "node:util";
import type { PlayerId, Role } from "@sidechick/shared";
import { suspicion } from "../bots/committed.js";
import { pairKey } from "../engine/lookups.js";
import type { GameState } from "../engine/state.js";
import { getPlayerView } from "../engine/view.js";
import { chooseHints, HINT, isHintMoment } from "./hint.js";
import { runGame } from "./runGame.js";

/** One measure in one game: how many counted, and the total. */
interface Tally {
  count: number;
  sum: number;
}

const ROLES: Role[] = ["committed", "sidechick", "heartbreaker"];

interface GameMeasures {
  wins: Record<Role, Tally>;
  /** Hinted players whose named player was their top suspect (shared on ties). */
  topSuspect: Tally;
  /** Hinted players linked with their named player at the start of the hint round. */
  linkedAtHint: Tally;
  /** Hinted players still linked with their named player at the end. */
  linkedAtEnd: Tally;
  /** True pairs that ever linked: the round of their first link. */
  firstLinkRound: Tally;
  /** True pairs: whether they ever linked. */
  everLinked: Tally;
}

const none = (): Tally => ({ count: 0, sum: 0 });

/** Plays one game and measures it. The hint is worked out in A too, but not given. */
export function measureGame(playerCount: number, seed: number, hint: boolean): GameMeasures {
  const measures: GameMeasures = {
    wins: { committed: none(), sidechick: none(), heartbreaker: none() },
    topSuspect: none(),
    linkedAtHint: none(),
    linkedAtEnd: none(),
    firstLinkRound: none(),
    everLinked: none(),
  };
  let hints = new Map<PlayerId, PlayerId>();
  const firstLinked = new Map<string, number>();

  const onState = (state: GameState) => {
    for (const [key, r] of Object.entries(state.relationships)) {
      if (r.linked && !firstLinked.has(key)) firstLinked.set(key, state.round);
    }
    if (!isHintMoment(state) || hints.size > 0) return;
    hints = chooseHints(state);
    for (const [id, named] of hints) {
      measures.topSuspect.count += 1;
      measures.topSuspect.sum += topSuspectShare(state, id, named);
      measures.linkedAtHint.count += 1;
      if (state.relationships[pairKey(id, named)]?.linked) measures.linkedAtHint.sum += 1;
    }
  };

  const end = runGame(playerCount, seed, { hint, onState });

  for (const verdict of end.reveal?.verdicts ?? []) {
    measures.wins[verdict.role].count += 1;
    if (verdict.won) measures.wins[verdict.role].sum += 1;
  }
  for (const [id, named] of hints) {
    measures.linkedAtEnd.count += 1;
    if (end.relationships[pairKey(id, named)]?.linked) measures.linkedAtEnd.sum += 1;
  }
  for (const player of end.players) {
    if (player.role !== "committed" || player.partnerId === null || player.id > player.partnerId) continue;
    const round = firstLinked.get(pairKey(player.id, player.partnerId));
    measures.everLinked.count += 1;
    if (round === undefined) continue;
    measures.everLinked.sum += 1;
    measures.firstLinkRound.count += 1;
    measures.firstLinkRound.sum += round;
  }
  return measures;
}

/**
 * 1 if the named player is the bot's own first choice before the hint (most
 * evidence, then the higher meter), shared out evenly when several tie.
 */
function topSuspectShare(state: GameState, id: PlayerId, named: PlayerId): number {
  const view = getPlayerView(state, id);
  if (!view) return 0;
  const score = suspicion(view);
  const meter = (other: PlayerId) =>
    view.meters.find((m) => m.players.includes(other) && m.players.includes(id))?.meter ?? 0;
  const others = view.players.filter((p) => p.active && p.id !== id).map((p) => p.id);
  const bestScore = Math.max(...others.map(score));
  const bestMeter = Math.max(...others.filter((o) => score(o) === bestScore).map(meter));
  const top = others.filter((other) => score(other) === bestScore && meter(other) === bestMeter);
  return top.includes(named) ? 1 / top.length : 0;
}

/** A ratio over games, with a 95% margin that treats each game as one sample. */
interface Estimate {
  value: number;
  margin: number;
  /** Each game's contribution, for paired differences. */
  parts: number[];
}

function estimate(tallies: Tally[]): Estimate | null {
  const count = tallies.reduce((total, t) => total + t.count, 0);
  if (count === 0) return null;
  const value = tallies.reduce((total, t) => total + t.sum, 0) / count;
  const average = count / tallies.length;
  const parts = tallies.map((t) => (t.sum - value * t.count) / average);
  return { value, margin: 1.96 * standardError(parts), parts };
}

function standardError(parts: number[]): number {
  const n = parts.length;
  const mean = parts.reduce((a, b) => a + b, 0) / n;
  const variance = parts.reduce((total, x) => total + (x - mean) ** 2, 0) / (n - 1);
  return Math.sqrt(variance / n);
}

/** B − A, paired game by game. */
function difference(a: Estimate, b: Estimate): { value: number; margin: number } {
  const parts = b.parts.map((x, i) => x - (a.parts[i] ?? 0));
  return { value: b.value - a.value, margin: 1.96 * standardError(parts) };
}

const percent = (e: { value: number; margin: number } | null, signed = false) =>
  e === null
    ? "-"
    : `${signed && e.value >= 0 ? "+" : ""}${(100 * e.value).toFixed(1)}% ± ${(100 * e.margin).toFixed(1)}`;
const rounds = (e: { value: number; margin: number } | null, signed = false) =>
  e === null ? "-" : `${signed && e.value >= 0 ? "+" : ""}${e.value.toFixed(2)} ± ${e.margin.toFixed(2)}`;

function main(): void {
  const { values } = parseArgs({
    options: {
      games: { type: "string", default: "1000" },
      seed: { type: "string", default: "1" },
      size: { type: "string", default: "11,12" },
    },
  });
  const games = Number(values.games);
  const seed = Number(values.seed);
  const sizes = values.size.split(",").map(Number);

  console.log(`${games} games per room size, seed ${seed}, the same seeds for A and B.`);
  console.log(`A: current rules. B: plus the hint (${HINT.minPlayers}+ players, round ${HINT.round}).`);
  console.log("Each figure: value ± 95% margin, counting each game as one sample.\n");

  for (const size of sizes) {
    const a: GameMeasures[] = [];
    const b: GameMeasures[] = [];
    for (let i = 0; i < games; i++) {
      const gameSeed = (seed + i) >>> 0;
      a.push(measureGame(size, gameSeed, false));
      b.push(measureGame(size, gameSeed, true));
    }
    const row = (
      label: string,
      pick: (m: GameMeasures) => Tally,
      show: typeof percent,
    ) => {
      const ea = estimate(a.map(pick));
      const eb = estimate(b.map(pick));
      const diff = ea && eb ? difference(ea, eb) : null;
      console.log(`  ${label.padEnd(34)}${show(ea).padEnd(18)}${show(eb).padEnd(18)}${show(diff, true)}`);
    };
    console.log(`${size} players${size < HINT.minPlayers ? " (no hint at this size: B is the same game as A)" : ""}`);
    console.log(`  ${"".padEnd(34)}${"A".padEnd(18)}${"B".padEnd(18)}B − A`);
    for (const role of ROLES) row(`${role} win rate`, (m) => m.wins[role], percent);
    if (size >= HINT.minPlayers) {
      row("named was their top suspect", (m) => m.topSuspect, percent);
      row(`linked to named at round ${HINT.round}`, (m) => m.linkedAtHint, percent);
      row("linked to named at the end", (m) => m.linkedAtEnd, percent);
    }
    row("true pairs that ever linked", (m) => m.everLinked, percent);
    row("round of a true pair's first link", (m) => m.firstLinkRound, rounds);
    console.log("");
  }
}

if (process.argv[1]?.endsWith("hintExperiment.ts")) main();
