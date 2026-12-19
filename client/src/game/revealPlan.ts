// The final reveal as a timeline. Each section is planned from the server's
// data for that section alone, so a phone can never show or work out anything
// the host has not reached. Every phone plans the same way and plays from the
// same server time, so they stay in sync, and one that returns mid-section
// lands where the others are.

import type { PairStatus, PlayerId, RevealView } from "@sidechick/shared";
import { REVEAL_TIMINGS, type RevealTimings } from "./revealConfig";

/** The areas of the board. Odd rooms have a second Heartbreaker area. */
export type PanelId =
  | "roles"
  | "pairs"
  | "sidechick"
  | "heartbreaker0"
  | "heartbreaker1";

/** The arrows between areas, in the order they draw. */
export type ArrowId = "toPairs" | "toSidechick" | "toHeartbreakers" | "toSecond";

/** What the camera looks at: an area, an arrow's paper note, or the whole board. */
export type Focus = PanelId | ArrowId | "board";

/**
 * Which stretch of an arrow: all of it, or for an arrow with words, up to its
 * note and then the rest.
 */
export type ArrowPart = "whole" | "first" | "rest";

export interface Move {
  at: number;
  dur: number;
  from: Focus;
  to: Focus;
  /** The camera follows this stretch of an arrow as it draws. */
  arrow?: ArrowId;
  part?: ArrowPart;
}

export interface Draw {
  arrow: ArrowId;
  part: ArrowPart;
  at: number;
  dur: number;
  /** When its paper note goes up. Only the two arrows with words have one. */
  noteAt: number | null;
}

/** Where a sound will play, later. Nothing plays yet. */
export type Cue =
  | "lights"
  | "pin"
  | "heart"
  | "thread"
  | "snap"
  | "stamp"
  | "heartbreak"
  | "arrow"
  | "note";

export interface Beat {
  at: number;
  cue: Cue;
}

interface Timeline {
  moves: Move[];
  draws: Draw[];
  beats: Beat[];
  /** From here the section has finished, and the host's Next is ready. */
  doneAt: number;
}

export type RoleItem =
  | { kind: "pair"; players: [PlayerId, PlayerId]; at: number }
  | { kind: "sidechick" | "heartbreaker"; id: PlayerId; at: number };

export interface RolesPlan extends Timeline {
  section: 1;
  items: RoleItem[];
}

export interface PairItem {
  players: [PlayerId, PlayerId];
  status: PairStatus;
  at: number;
  threadAt: number;
  stampAt: number;
}

export interface PairsPlan extends Timeline {
  section: 2;
  pairs: PairItem[];
}

export interface SidechickItem {
  id: PlayerId;
  left: boolean;
  /** Null for a Sidechick who left: no verdict. */
  won: boolean | null;
  at: number;
  hooked: { id: PlayerId; at: number }[];
  /** WIN or LOSE, or "left the game". */
  verdictAt: number;
}

export interface SidechickPlan extends Timeline {
  section: 3;
  sidechicks: SidechickItem[];
}

export interface HeartbreakerItem {
  id: PlayerId;
  panel: "heartbreaker0" | "heartbreaker1";
  left: boolean;
  won: boolean | null;
  target: number;
  at: number;
  victims: { id: PlayerId; at: number }[];
  verdictAt: number;
  standing: PlayerId[];
  /** Null when no link of theirs is standing, or they left. */
  standingAt: number | null;
}

export interface HeartbreakersPlan extends Timeline {
  section: 4;
  heartbreakers: HeartbreakerItem[];
}

export type SectionPlan = RolesPlan | PairsPlan | SidechickPlan | HeartbreakersPlan;

export type Section = SectionPlan["section"];

/**
 * One section's timeline, from the data the server has sent for it. Null if
 * that data has not arrived, which is the case for any section the host has not
 * reached.
 */
export function planSection(
  section: Section,
  reveal: Pick<
    RevealView,
    | "leftPlayerIds"
    | "roles"
    | "pairChecks"
    | "sidechickResults"
    | "heartbreakerResults"
  >,
  T: RevealTimings = REVEAL_TIMINGS,
): SectionPlan | null {
  const left = new Set(reveal.leftPlayerIds);
  switch (section) {
    case 1:
      return planRoles(reveal.roles, T);
    case 2:
      return reveal.pairChecks && planPairs(reveal.pairChecks, T);
    case 3:
      return reveal.sidechickResults && planSidechick(reveal.sidechickResults, left, T);
    case 4:
      return (
        reveal.heartbreakerResults &&
        planHeartbreakers(reveal.heartbreakerResults, left, T)
      );
  }
}

function planRoles(roles: RevealView["roles"], T: RevealTimings): RolesPlan {
  const order: Omit<RoleItem, "at">[] = [
    ...roles.truePairs.map((players) => ({ kind: "pair" as const, players })),
    ...roles.sidechicks.map((id) => ({ kind: "sidechick" as const, id })),
    ...roles.heartbreakers.map((id) => ({ kind: "heartbreaker" as const, id })),
  ];
  const items = order.map(
    (item, i) => ({ ...item, at: T.lightsUp + i * T.perRole }) as RoleItem,
  );
  return {
    section: 1,
    items,
    moves: [{ at: 0, dur: T.lightsUp, from: "board", to: "roles" }],
    draws: [],
    beats: [
      { at: 0, cue: "lights" },
      ...items.map((item) => ({
        at: item.at,
        cue: item.kind === "pair" ? ("heart" as const) : ("pin" as const),
      })),
    ],
    doneAt: T.lightsUp + items.length * T.perRole,
  };
}

/**
 * The arrow with words, drawing itself all the way to the next area. The camera
 * follows it as far as its paper note and waits there for Next.
 */
function arrowTo(
  arrow: ArrowId,
  from: Focus,
  at: number,
  T: RevealTimings,
): Pick<Timeline, "moves" | "draws" | "beats"> & { end: number } {
  const noteAt = at + T.arrowToNote;
  return {
    moves: [{ at, dur: T.arrowToNote, from, to: arrow, arrow, part: "first" }],
    draws: [
      { arrow, part: "first", at, dur: T.arrowToNote, noteAt },
      { arrow, part: "rest", at: noteAt, dur: T.arrowOn, noteAt: null },
    ],
    beats: [
      { at, cue: "arrow" },
      { at: noteAt, cue: "note" },
    ],
    end: noteAt + Math.max(T.arrowOn, T.note),
  };
}

/** After Next: the camera follows the arrow on from its note into the area. */
const arrive = (arrow: ArrowId, to: PanelId, T: RevealTimings): Move => ({
  at: 0,
  dur: T.arrowOn,
  from: arrow,
  to,
  arrow,
  part: "rest",
});

function planPairs(
  checks: NonNullable<RevealView["pairChecks"]>,
  T: RevealTimings,
): PairsPlan {
  const pairs = checks.map(({ players, status }, i) => {
    const at = T.pan + i * T.perPair;
    return {
      players,
      status,
      at,
      threadAt: at + T.pairThread,
      stampAt: at + T.pairStamp,
    };
  });
  const next = arrowTo("toSidechick", "pairs", T.pan + pairs.length * T.perPair, T);
  return {
    section: 2,
    pairs,
    moves: [
      { at: 0, dur: T.pan, from: "roles", to: "pairs", arrow: "toPairs", part: "whole" },
      ...next.moves,
    ],
    draws: [{ arrow: "toPairs", part: "whole", at: 0, dur: T.pan, noteAt: null }, ...next.draws],
    beats: [
      { at: 0, cue: "arrow" },
      ...pairs.flatMap((p) => [
        { at: p.at, cue: "pin" as const },
        ...(PAIR_STAMPS[p.status].thread === "none"
          ? []
          : [
              {
                at: p.threadAt,
                cue: PAIR_STAMPS[p.status].thread === "whole" ? ("thread" as const) : ("snap" as const),
              },
            ]),
        { at: p.stampAt, cue: "stamp" as const },
      ]),
      ...next.beats,
    ],
    doneAt: next.end + T.settle,
  };
}

function planSidechick(
  results: NonNullable<RevealView["sidechickResults"]>,
  left: Set<PlayerId>,
  T: RevealTimings,
): SidechickPlan {
  let clock = T.arrowOn + T.lead;
  const sidechicks = results.map((result): SidechickItem => {
    const at = clock;
    const gone = left.has(result.playerId) || result.won === null;
    const hooked = gone
      ? []
      : result.hooked.map((h, i) => ({
          id: h.playerId,
          at: at + T.sidechickIn + i * T.perHooked,
        }));
    const verdictAt = at + T.sidechickIn + hooked.length * T.perHooked;
    clock = verdictAt + T.verdict;
    return { id: result.playerId, left: gone, won: gone ? null : result.won, at, hooked, verdictAt };
  });
  const next = arrowTo("toHeartbreakers", "sidechick", clock, T);
  return {
    section: 3,
    sidechicks,
    moves: [arrive("toSidechick", "sidechick", T), ...next.moves],
    draws: next.draws,
    beats: [
      ...sidechicks.flatMap((s) => [
        { at: s.at, cue: "pin" as const },
        ...s.hooked.map((h) => ({ at: h.at, cue: "thread" as const })),
        { at: s.verdictAt, cue: "stamp" as const },
      ]),
      ...next.beats,
    ],
    doneAt: next.end + T.settle,
  };
}

function planHeartbreakers(
  results: NonNullable<RevealView["heartbreakerResults"]>,
  left: Set<PlayerId>,
  T: RevealTimings,
): HeartbreakersPlan {
  const moves: Move[] = [arrive("toHeartbreakers", "heartbreaker0", T)];
  const draws: Draw[] = [];
  const beats: Beat[] = [];
  let clock = T.arrowOn + T.lead;
  const heartbreakers = results.slice(0, 2).map((result, k): HeartbreakerItem => {
    const panel = k === 0 ? "heartbreaker0" : "heartbreaker1";
    if (k > 0) {
      // On to the second Heartbreaker, along a plain arrow.
      moves.push({ at: clock, dur: T.pan, from: "heartbreaker0", to: panel, arrow: "toSecond", part: "whole" });
      draws.push({ arrow: "toSecond", part: "whole", at: clock, dur: T.pan, noteAt: null });
      beats.push({ at: clock, cue: "arrow" });
      clock += T.pan;
    }
    const at = clock;
    const gone = left.has(result.playerId) || result.won === null;
    const victims = gone
      ? []
      : result.victims.map((id, i) => ({
          id,
          at: at + T.heartbreakerIn + i * T.perVictim,
        }));
    const verdictAt = at + T.heartbreakerIn + victims.length * T.perVictim;
    const standing = gone ? [] : result.linksStanding;
    const standingAt = standing.length > 0 ? verdictAt + T.verdict : null;
    clock = standingAt === null ? verdictAt + T.verdict : standingAt + T.standing;
    beats.push(
      { at, cue: "pin" },
      ...victims.map((v) => ({ at: v.at, cue: "heartbreak" as const })),
      { at: verdictAt, cue: "stamp" },
      ...(standingAt === null ? [] : [{ at: standingAt, cue: "thread" as const }]),
    );
    return {
      id: result.playerId,
      panel,
      left: gone,
      won: gone ? null : result.won,
      target: result.target,
      at,
      victims,
      verdictAt,
      standing,
      standingAt,
    };
  });
  return { section: 4, heartbreakers, moves, draws, beats, doneAt: clock + T.settle };
}

// --- Where the camera is -----------------------------------------------------------

/** Slow at both ends, like a camera on a dolly. Matches the arrows' CSS easing. */
export const ease = (p: number) =>
  p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;

export interface CameraState {
  from: Focus;
  to: Focus;
  /** Eased, from 0 to 1. */
  progress: number;
  arrow?: ArrowId;
  part?: ArrowPart;
  /** Still moving at this moment. */
  moving: boolean;
}

/** Where the camera is `elapsed` ms into a section, on every phone alike. */
export function cameraAt(moves: Move[], elapsed: number): CameraState {
  const first = moves[0];
  if (!first) return { from: "roles", to: "roles", progress: 1, moving: false };
  let current = first;
  for (const move of moves) if (move.at <= elapsed) current = move;
  if (elapsed < first.at)
    return { from: first.from, to: first.from, progress: 1, moving: false };
  const raw = current.dur <= 0 ? 1 : (elapsed - current.at) / current.dur;
  const done = raw >= 1;
  return {
    from: current.from,
    to: current.to,
    progress: done ? 1 : ease(Math.max(0, raw)),
    arrow: current.arrow,
    part: current.part,
    moving: !done,
  };
}

/** The arrows already drawn before this section began. */
export function arrowsBefore(section: Section, heartbreakers: number): ArrowId[] {
  const all: ArrowId[] = ["toPairs", "toSidechick", "toHeartbreakers"];
  const drawn = all.slice(0, Math.max(0, section - 1));
  return section > 4 && heartbreakers > 1 ? [...drawn, "toSecond"] : drawn;
}

// --- What the board says -------------------------------------------------------------

export type Ink = "frost" | "lipstick" | "paper" | "mist";

/** Each pair-check outcome: its stamp, and what the thread between them does. */
export const PAIR_STAMPS: Record<
  PairStatus,
  { text: string; ink: Ink; thread: "whole" | "snapped" | "none" }
> = {
  together: { text: "Together", ink: "frost", thread: "whole" },
  split_up: { text: "Split up", ink: "lipstick", thread: "snapped" },
  never_linked: { text: "Never linked", ink: "paper", thread: "none" },
  left_game: { text: "Left the game", ink: "mist", thread: "none" },
};

/** A Sidechick's or a Heartbreaker's stamp. Null `won`: they left the game. */
export function verdictStamp(won: boolean | null): { text: string; ink: Ink } {
  if (won === null) return { text: "Left the game", ink: "mist" };
  return won ? { text: "Win", ink: "frost" } : { text: "Lose", ink: "lipstick" };
}

export const LEFT_TAG = "left the game";
export const HOOKED_NOBODY = "Hooked nobody";
export const STANDING_LABEL = "still linked (doesn't count)";
export const hookedLabel = (name: string) => `Hooked: ${name}`;
export const pairLabel = (a: string, b: string) => `${a} ♥ ${b}`;
export const countLabel = (count: number, target: number) => `${count}/${target}`;

/** The paper notes on the two arrows with words. */
export const ARROW_NOTES: Partial<Record<ArrowId, string>> = {
  toSidechick: "Together… but were you faithful?",
  toHeartbreakers: "And what about all those heartbreaks?",
};

export const PANEL_TITLES: Record<PanelId, string> = {
  roles: "Who was who",
  pairs: "Who stayed together?",
  sidechick: "The Sidechick",
  heartbreaker0: "The Heartbreaker",
  heartbreaker1: "The other Heartbreaker",
};
