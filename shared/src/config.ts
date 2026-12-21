// Every rule number and rule text lives here. Logic reads these values and
// never repeats them. Sources: docs/GameDesignBrief.md and docs/DECISIONS.md.

export const ACTIVITIES = [
  "movies",
  "games",
  "food",
  "travel",
  "fitness",
  "shopping",
  "clubbing",
  "art",
] as const;

export type Activity = (typeof ACTIVITIES)[number];

/** "You and me?" can be sent when the pair's meter is at or above this. */
export const LINK_LINE = 40;

/** A breakup can give a Heartbreaker a victim when the meter is at or above this. */
export const HEARTBREAK_LINE = 70;

/** Steps 1-4 are the reveal's sections. The last is the personal screen. */
export const FINAL_REVEAL_STEP = 5;

export interface GameConfig {
  /** `name` is used for favorites, `line` is printed on the card. */
  readonly activities: Readonly<
    Record<Activity, { readonly name: string; readonly line: string }>
  >;
  readonly specialCards: {
    readonly proposal: { readonly line: string };
    readonly breakup: { readonly line: string };
  };
  readonly minPlayers: number;
  readonly maxPlayers: number;
  readonly rounds: number;
  /** First round in which the special cards can be sent. */
  readonly unlockRound: number;
  readonly phaseSeconds: {
    readonly send: number;
    readonly accept: number;
    readonly discussion: number;
  };
  readonly meter: { readonly min: number; readonly max: number };
  /** Meter change for each kind of card. */
  readonly points: {
    readonly activity: number;
    readonly proposal: number;
    readonly breakup: number;
  };
  readonly linkLine: number;
  readonly heartbreakLine: number;
  /** How many of each special card a player gets per round. */
  readonly specialCardsPerRound: {
    readonly proposal: number;
    readonly breakup: number;
  };
  /** By player count: the first band with `upTo` at or above it applies. */
  readonly handSizes: readonly { readonly upTo: number; readonly size: number }[];
  readonly sidechickHandSize: number;
  /** Heartbreaker victim target, banded like `handSizes`. */
  readonly victimTargets: readonly { readonly upTo: number; readonly target: number }[];
  /** Hostile roles for even and odd player counts. Everyone else is Committed. */
  readonly hostileRoles: {
    readonly even: { readonly sidechick: number; readonly heartbreaker: number };
    readonly odd: { readonly sidechick: number; readonly heartbreaker: number };
  };
}

export const GAME_CONFIG: GameConfig = {
  activities: {
    movies: { name: "Movies", line: "Movie night?" },
    games: { name: "Games", line: "Gaming session?" },
    food: { name: "Food", line: "Dinner out?" },
    travel: { name: "Travel", line: "Weekend trip?" },
    fitness: { name: "Fitness", line: "Gym today?" },
    shopping: { name: "Shopping", line: "Shopping spree?" },
    clubbing: { name: "Clubbing", line: "Wanna go clubbing?" },
    art: { name: "Art", line: "Paint night?" },
  },
  specialCards: {
    proposal: { line: "You and me?" },
    breakup: { line: "I'm out." },
  },
  minPlayers: 6,
  maxPlayers: 12,
  rounds: 10,
  unlockRound: 4,
  phaseSeconds: { send: 30, accept: 30, discussion: 150 },
  meter: { min: 0, max: 100 },
  points: { activity: 10, proposal: 20, breakup: -20 },
  linkLine: LINK_LINE,
  heartbreakLine: HEARTBREAK_LINE,
  specialCardsPerRound: { proposal: 1, breakup: 1 },
  handSizes: [
    { upTo: 9, size: 3 },
    { upTo: 10, size: 4 },
    { upTo: 12, size: 5 },
  ],
  sidechickHandSize: 2,
  victimTargets: [
    { upTo: 9, target: 2 },
    { upTo: 12, target: 3 },
  ],
  hostileRoles: {
    even: { sidechick: 1, heartbreaker: 1 },
    odd: { sidechick: 1, heartbreaker: 2 },
  },
};
