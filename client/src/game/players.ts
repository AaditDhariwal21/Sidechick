// Who is in the game, as this phone may show them. Everything comes from the
// server's view: nothing here works anything out that the view does not say.

import type { Avatar, PlayerId, PlayerView, RoomView } from "@sidechick/shared";

const NATURAL: Intl.CollatorOptions = { numeric: true, sensitivity: "base" };

/**
 * Alphabetical by name, as a person would do it: whatever the case, and with
 * numbers by their value, so "Bot 2" comes before "Bot 10". The one order for
 * every list of players: the send grid, the accept list, the board and Your
 * Notes. Names that differ only by case or accents, or by "1" and "01", still
 * always come in the same order.
 */
export const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, undefined, NATURAL) || a.name.localeCompare(b.name);

export interface Person {
  id: PlayerId;
  name: string;
  avatar: Avatar;
  /** Lost their connection, and may come back before the round ends. */
  away: boolean;
}

const NOBODY: Avatar = { color: 0, backdrop: 0, hair: 0, eyes: 0, mouth: 0, details: 0 };

/** Everyone who started the game, by id, with their look and connection. */
export function people(view: RoomView): Map<PlayerId, Person> {
  const looks = new Map(view.players.map((p) => [p.id, p]));
  const game = view.game;
  const listed = game?.players ?? view.players;
  return new Map(
    listed.map(({ id, name }) => {
      const seen = looks.get(id);
      return [
        id,
        {
          id,
          name,
          avatar: seen?.avatar ?? NOBODY,
          away: seen ? !seen.connected && !seen.isBot : false,
        },
      ];
    }),
  );
}

/** The players still in the game, alphabetical. */
export function activePlayers(view: RoomView): Person[] {
  const all = people(view);
  return (view.game?.players ?? [])
    .filter((p) => p.active)
    .flatMap((p) => all.get(p.id) ?? [])
    .sort(byName);
}

/** The public meter between two players. 0 until it moves. */
export function meterBetween(
  game: PlayerView,
  a: PlayerId,
  b: PlayerId,
): number {
  return (
    game.meters.find(
      ({ players: [x, y] }) => (x === a && y === b) || (x === b && y === a),
    )?.meter ?? 0
  );
}

/** Everyone a player shares a meter with, highest first, then by name. */
export function metersOf(view: RoomView, id: PlayerId) {
  const game = view.game;
  if (!game) return [];
  return activePlayers(view)
    .filter((p) => p.id !== id)
    .map((person) => ({ person, meter: meterBetween(game, id, person.id) }))
    .sort((x, y) => y.meter - x.meter || byName(x.person, y.person));
}
