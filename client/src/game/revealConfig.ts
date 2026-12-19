// Every timing of the final reveal, in milliseconds from the start of its
// section. Each phone plays its section from the server's start time, so these
// are the only numbers that decide where every phone is at any moment.

export const REVEAL_TIMINGS = {
  /** The lights come up: the dark room becomes the corkboard. */
  lightsUp: 2200,
  /** Section 1: each true pair, then the Sidechick, then each Heartbreaker. */
  perRole: 2000,
  /** The camera moving from section 1 to section 2, along its arrow. */
  pan: 1500,
  /**
   * An arrow with words draws itself to the next area, the camera following
   * it as far as its paper note, where it waits for Next. Next takes the camera
   * the rest of the way.
   */
  arrowToNote: 1400,
  arrowOn: 1000,
  /** The note going up, before Next is ready. */
  note: 900,
  /** After the camera arrives in an area, before its first thing shows. */
  lead: 300,
  /** Section 2: each true pair's check. */
  perPair: 1800,
  /** Within a pair: when its thread shows, then its stamp. */
  pairThread: 350,
  pairStamp: 900,
  /** Section 3: the Sidechick is pinned up. */
  sidechickIn: 1100,
  /** Section 3: each Committed still linked to the Sidechick. */
  perHooked: 1400,
  /** Section 4: a Heartbreaker is pinned up, with the count at 0. */
  heartbreakerIn: 1200,
  /** Section 4: each victim, as the count fills. */
  perVictim: 1400,
  /** A WIN or LOSE stamp, or "left the game", and a moment to take it in. */
  verdict: 1500,
  /** Section 4: the Heartbreaker's links still standing, all together. */
  standing: 1300,
  /** After the last thing in a section, before the host's Next is ready. */
  settle: 500,
} as const;

export type RevealTimings = Record<keyof typeof REVEAL_TIMINGS, number>;
