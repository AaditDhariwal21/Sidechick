// Many games at one room size, tallied by role.

import { GAME_CONFIG, type Role } from "@sidechick/shared";
import { emptyStats, tallyHeartbreakers, type HeartbreakerStats } from "./heartbreakers.js";
import { runGame, type GameOptions } from "./runGame.js";

export interface SizeResult {
  playerCount: number;
  games: number;
  /** `players` is how many verdicts that role had, over all games. */
  roles: Record<Role, { players: number; wins: number }>;
  heartbreakers: HeartbreakerStats;
}

/** Game number i uses seed + i, so any failure can be replayed on its own. */
export function simulate(
  playerCount: number,
  games: number,
  seed: number,
  options: GameOptions = {},
): SizeResult {
  const roles: SizeResult["roles"] = {
    committed: { players: 0, wins: 0 },
    sidechick: { players: 0, wins: 0 },
    heartbreaker: { players: 0, wins: 0 },
  };
  const heartbreakers = emptyStats();

  for (let i = 0; i < games; i++) {
    const gameSeed = (seed + i) >>> 0;
    try {
      const state = runGame(playerCount, gameSeed, options);
      for (const verdict of state.reveal?.verdicts ?? []) {
        roles[verdict.role].players += 1;
        if (verdict.won) roles[verdict.role].wins += 1;
      }
      tallyHeartbreakers(heartbreakers, state);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      const { linkLine, heartbreakLine } = GAME_CONFIG;
      throw new Error(
        `Game failed with seed ${gameSeed} and ${playerCount} players: ${reason}\n` +
          `Replay it: npm run simulate '--' --size ${playerCount} --games 1 --seed ${gameSeed}` +
          ` --link-line ${linkLine} --heartbreak-line ${heartbreakLine}`,
        { cause: error },
      );
    }
  }
  return { playerCount, games, roles, heartbreakers };
}

export const TABLE_HEADER = "Players  Committed  Sidechick  Heartbreaker";

export function formatRow({ playerCount, roles }: SizeResult): string {
  const rate = ({ players, wins }: { players: number; wins: number }) =>
    players === 0 ? "-" : `${((100 * wins) / players).toFixed(1)}%`;
  return [
    String(playerCount).padStart(7),
    rate(roles.committed).padStart(9),
    rate(roles.sidechick).padStart(9),
    rate(roles.heartbreaker).padStart(12),
  ].join("  ");
}
