import { ROOM_TIMINGS, type RoomTimings } from "@sidechick/shared";

/**
 * Room timings, with any of them replaced from SIDECHICK_TIMINGS: JSON such as
 * {"send":5000,"accept":5000}, in milliseconds. For browser tests and
 * development only. Anything unreadable is ignored.
 */
export function timingsFrom(raw: string | undefined): RoomTimings {
  if (!raw) return ROOM_TIMINGS;
  let given: unknown;
  try {
    given = JSON.parse(raw);
  } catch {
    return ROOM_TIMINGS;
  }
  if (typeof given !== "object" || given === null) return ROOM_TIMINGS;
  const timings = { ...ROOM_TIMINGS };
  for (const key of Object.keys(timings) as (keyof RoomTimings)[]) {
    const value = (given as Record<string, unknown>)[key];
    if (typeof value === "number" && Number.isFinite(value) && value >= 0) timings[key] = value;
  }
  return timings;
}
