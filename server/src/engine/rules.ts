// Lookups that depend on the number of players the game started with.

import { GAME_CONFIG, type Composition, type Role } from "@sidechick/shared";

function bandFor<T extends { upTo: number }>(bands: readonly T[], playerCount: number): T {
  const band = bands.find((candidate) => playerCount <= candidate.upTo);
  // Only a broken config can get here: createGame checks the player count.
  if (!band) throw new Error(`No config band for ${playerCount} players`);
  return band;
}

export function compositionFor(playerCount: number): Composition {
  const { even, odd } = GAME_CONFIG.hostileRoles;
  const { sidechick, heartbreaker } = playerCount % 2 === 0 ? even : odd;
  return {
    committed: playerCount - sidechick - heartbreaker,
    sidechick,
    heartbreaker,
  };
}

export function handSizeFor(playerCount: number, role: Role): number {
  if (role === "sidechick") return GAME_CONFIG.sidechickHandSize;
  return bandFor(GAME_CONFIG.handSizes, playerCount).size;
}

export function victimTargetFor(playerCount: number): number {
  return bandFor(GAME_CONFIG.victimTargets, playerCount).target;
}
