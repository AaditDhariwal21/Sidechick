// Sizes for the game screen, worked out from the space there is, not from what
// kind of device it is.

/** A print is this many times as tall as it is wide: border, picture and name. */
export const PHOTO_RATIO = 1.19;
/**
 * The meter row's height, inside the print's paper frame under the name. A
 * tile is this much taller than its print would be.
 */
export const METER = 22;
const GAP = { x: 10, y: 14 };
/** Phone-sized grids switch from 3 to 4 columns at this width. */
const FOUR_COLUMNS = 356;
/** Wider than this, the grid fits as many players as it can without scrolling. */
const ROOMY = 600;
const TILE = { min: 92, max: 250 };

export const tileHeight = (width: number) => METER + width * PHOTO_RATIO;

export interface GridLayout {
  columns: number;
  tile: number;
  gap: typeof GAP;
}

/**
 * Phones: 3 or 4 columns, scrolling, and sized so that when it scrolls part of
 * the next row shows. Anything roomier: the largest prints that fit everyone.
 */
export function gridLayout(
  width: number,
  height: number,
  players: number,
): GridLayout {
  const across = (columns: number) => (width - (columns - 1) * GAP.x) / columns;
  const rowsFor = (columns: number) => Math.ceil(players / columns);
  const fits = (columns: number, tile: number) =>
    rowsFor(columns) * tileHeight(tile) + (rowsFor(columns) - 1) * GAP.y <=
    height;

  if (width >= ROOMY) {
    let best: GridLayout | null = null;
    for (let columns = 3; columns <= 10; columns++) {
      let tile = Math.min(TILE.max, across(columns));
      const rows = rowsFor(columns);
      tile = Math.min(
        tile,
        ((height - (rows - 1) * GAP.y) / rows - METER) / PHOTO_RATIO,
      );
      if (
        tile >= TILE.min &&
        fits(columns, tile) &&
        (!best || tile > best.tile)
      )
        best = { columns, tile, gap: GAP };
    }
    if (best) return best;
    // Too small a window for everyone: scroll, like a phone.
    const columns = Math.max(
      3,
      Math.floor((width + GAP.x) / (TILE.min * 1.2 + GAP.x)),
    );
    return { columns, tile: across(columns), gap: GAP };
  }

  const columns = width >= FOUR_COLUMNS ? 4 : 3;
  let tile = across(columns);
  const visible = (t: number) => (height + GAP.y) / (tileHeight(t) + GAP.y);
  const scrolls = visible(tile) < rowsFor(columns);
  // If a row ends close to the bottom edge, nobody would guess there is more.
  // Shrink the prints a little until about half of the next row shows.
  if (scrolls) {
    const part = visible(tile) % 1;
    if (part < 0.3 || part > 0.75) {
      const target = Math.ceil(visible(tile) - 0.3) + 0.45;
      const shrunk = ((height + GAP.y) / target - GAP.y - METER) / PHOTO_RATIO;
      tile = Math.max(tile * 0.82, Math.min(tile, shrunk));
    }
  }
  return { columns, tile, gap: GAP };
}

/**
 * Cards grow with the space, up to a point. On a 360 px phone a card is 80 px,
 * so a hand of 7 takes about 85% of the width.
 */
export function cardWidth(width: number, height: number): number {
  return Math.round(
    Math.min(150, Math.max(80, Math.min(width * 0.222, height * 0.14))),
  );
}

export const CARD_RATIO = 7 / 5;

/** The hand's own strip of screen: tall enough for a lifted card to show in full. */
export const handHeight = (card: number) => Math.round(card * CARD_RATIO + 14);
