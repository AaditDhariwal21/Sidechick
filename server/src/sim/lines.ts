// Experiments only: plays with other link and heartbreak lines.

import { GAME_CONFIG } from "@sidechick/shared";

export interface Lines {
  linkLine: number;
  heartbreakLine: number;
}

/**
 * Runs `play` with these lines, then puts the shipped ones back. The override
 * exists only in this process's memory. `play` must be synchronous.
 */
export function withLines<T>(lines: Lines, play: () => T): T {
  const config: Lines = GAME_CONFIG;
  const { linkLine, heartbreakLine } = config;
  Object.assign(config, { linkLine: lines.linkLine, heartbreakLine: lines.heartbreakLine });
  try {
    return play();
  } finally {
    Object.assign(config, { linkLine, heartbreakLine });
  }
}
