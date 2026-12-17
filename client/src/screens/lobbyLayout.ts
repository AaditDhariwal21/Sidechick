// The lobby's grid: a place for every possible player, filled as they arrive,
// as large as the space allows without scrolling.

import { PHOTO_RATIO } from "../ui/layout";

export const LOBBY_GAP = { x: 10, y: 16 };
const MAX_TILE = 230;

export interface LobbyGrid {
  columns: number;
  /** A print's width, in pixels. */
  tile: number;
}

export function lobbyLayout(
  width: number,
  height: number,
  places: number,
): LobbyGrid {
  let best: LobbyGrid = { columns: 4, tile: 0 };
  for (let columns = 3; columns <= 8; columns++) {
    const rows = Math.ceil(places / columns);
    const across = (width - (columns - 1) * LOBBY_GAP.x) / columns;
    const down = (height - (rows - 1) * LOBBY_GAP.y) / rows / PHOTO_RATIO;
    const tile = Math.floor(Math.min(across, down, MAX_TILE));
    if (tile > best.tile) best = { columns, tile };
  }
  return best;
}
