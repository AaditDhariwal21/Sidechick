// Countdowns follow the server's clock, not the phone's, which may be minutes
// out. Every message from the server says what time it is there.

/**
 * How far the server's clock is ahead of this phone's, in milliseconds, from a
 * message stamped `serverNow` that arrived at `receivedAt` on this phone.
 */
export const clockOffset = (serverNow: number, receivedAt: number) =>
  serverNow - receivedAt;

/** The server's time now, as best this phone can tell. */
export const serverTime = (offset: number, phoneNow = Date.now()) =>
  phoneNow + offset;

/** Whole seconds left until `endsAt`, a server time. Never below 0. */
export function secondsLeft(
  endsAt: number,
  offset: number,
  phoneNow = Date.now(),
): number {
  return Math.max(0, Math.ceil((endsAt - serverTime(offset, phoneNow)) / 1000));
}

/** How far through a timed stage the server is, from 0 to 1. */
export function progress(
  timing: { startedAt: number; endsAt: number },
  offset: number,
  phoneNow = Date.now(),
): number {
  const length = timing.endsAt - timing.startedAt;
  if (length <= 0) return 1;
  const done = (serverTime(offset, phoneNow) - timing.startedAt) / length;
  return Math.min(1, Math.max(0, done));
}
