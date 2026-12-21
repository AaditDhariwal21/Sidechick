// The discussion board: one row per player still in the game, showing this
// round's meter changes in the order the server gives them.

import type { PlayerId, RoomView } from "@sidechick/shared";
import { byName, people, type Person } from "./players";

/** At most this many changes show on a row. The rest are counted. */
export const SHOWN_CHANGES = 3;

export interface BoardLine {
  other: Person;
  change: number;
  /** The meter before this round's change. */
  from: number;
  /** The meter after it. */
  to: number;
}

export interface BoardEntry {
  person: Person;
  lines: BoardLine[];
  /** Changes not shown on the row. */
  more: number;
}

/** You first, then everyone else, alphabetical. Empty before the round is resolved. */
export function boardEntries(view: RoomView): BoardEntry[] {
  const rows = view.game?.board;
  if (!rows) return [];
  const all = people(view);
  const entries = rows.flatMap((row) => {
    const person = all.get(row.playerId);
    if (!person) return [];
    const lines = row.changes.flatMap((c) => {
      const other = all.get(c.playerId);
      return other
        ? [{ other, change: c.change, from: c.meter - c.change, to: c.meter }]
        : [];
    });
    return [
      {
        person,
        lines: lines.slice(0, SHOWN_CHANGES),
        more: Math.max(0, lines.length - SHOWN_CHANGES),
      },
    ];
  });
  const others = (entry: BoardEntry) => Number(!isMine(view, entry.person.id));
  return entries.sort((x, y) => others(x) - others(y) || byName(x.person, y.person));
}

/** Always with its sign: "+10", "−20". A true minus, so it reads as one. */
export const signed = (n: number) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`);

export const isMine = (view: RoomView, id: PlayerId) => view.playerId === id;
