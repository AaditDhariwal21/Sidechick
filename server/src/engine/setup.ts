import { ACTIVITIES, GAME_CONFIG, type Activity, type ErrorCode, type PlayerId, type Role } from "@sidechick/shared";
import { dealHands } from "./deal.js";
import { createRng, type Rng } from "./rng.js";
import { compositionFor } from "./rules.js";
import { fail, ok, type PlayerState, type Result } from "./state.js";

export interface NewPlayer {
  id: PlayerId;
  name: string;
}

export function createGame(players: readonly NewPlayer[], seed: number): Result {
  const error = checkPlayers(players);
  if (error) return fail(error);

  const rng = createRng(seed);
  const withRoles = assignRoles(players, rng);
  const dealt = dealHands(withRoles, rng);

  return ok({
    rngState: rng.state,
    round: 1,
    phase: "send",
    players: dealt,
    relationships: {},
    cards: [[]],
    reveal: null,
  });
}

function checkPlayers(players: readonly NewPlayer[]): ErrorCode | null {
  if (players.length < GAME_CONFIG.minPlayers || players.length > GAME_CONFIG.maxPlayers) {
    return "invalid_player_count";
  }
  if (players.some((player) => player.id === "")) return "invalid_player_id";
  if (players.some((player) => player.name.trim() === "")) return "invalid_name";
  if (new Set(players.map((player) => player.id)).size !== players.length) {
    return "duplicate_player_id";
  }
  const names = players.map((player) => nameKey(player.name));
  if (new Set(names).size !== names.length) return "duplicate_name";
  return null;
}

/**
 * Two names with the same key are duplicates. "Sam" and " sam " would be
 * impossible to tell apart in the room.
 */
export const nameKey = (name: string): string => name.trim().toLowerCase();

/** Random roles, random true pairs and complementary favorites. */
function assignRoles(players: readonly NewPlayer[], rng: Rng): PlayerState[] {
  const composition = compositionFor(players.length);
  const order = rng.shuffle(players.map((player) => player.id));

  const roles = new Map<PlayerId, Role>();
  const sidechicks = order.splice(0, composition.sidechick);
  const heartbreakers = order.splice(0, composition.heartbreaker);
  for (const id of sidechicks) roles.set(id, "sidechick");
  for (const id of heartbreakers) roles.set(id, "heartbreaker");

  // What is left of the shuffled order is Committed, so neighbours make random pairs.
  const committed = order;
  const combos = rng.shuffle(favoriteCombos());
  const partners = new Map<PlayerId, PlayerId>();
  const favorites = new Map<PlayerId, Activity>();

  for (let i = 0; i + 1 < committed.length; i += 2) {
    const first = committed[i] as PlayerId;
    const second = committed[i + 1] as PlayerId;
    const combo = rng.shuffle(combos[i / 2] as [Activity, Activity]);
    partners.set(first, second);
    partners.set(second, first);
    favorites.set(first, combo[0] as Activity);
    favorites.set(second, combo[1] as Activity);
    roles.set(first, "committed");
    roles.set(second, "committed");
  }

  return players.map(({ id, name }) => ({
    id,
    name,
    role: roles.get(id) as Role,
    active: true,
    partnerId: partners.get(id) ?? null,
    favorite: favorites.get(id) ?? null,
    hand: [],
    victims: [],
  }));
}

/** Every unordered pair of two different activity types. */
function favoriteCombos(): [Activity, Activity][] {
  return ACTIVITIES.flatMap((first, i) =>
    ACTIVITIES.slice(i + 1).map((second): [Activity, Activity] => [first, second]),
  );
}
