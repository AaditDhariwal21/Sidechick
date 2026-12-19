// Runtime checks for everything a phone sends. The types tie each check to the
// payload declared in shared/protocol.ts.

import { ACTIVITIES, AVATAR_OPTIONS, GAME_CONFIG, type RequestName, type Requests } from "@sidechick/shared";
import { z } from "zod";

const choice = (options: number) => z.int().min(0).max(options - 1);

const avatar = z.strictObject({
  color: choice(AVATAR_OPTIONS.color),
  backdrop: choice(AVATAR_OPTIONS.backdrop),
  hair: choice(AVATAR_OPTIONS.hair),
  eyes: choice(AVATAR_OPTIONS.eyes),
  mouth: choice(AVATAR_OPTIONS.mouth),
  details: choice(AVATAR_OPTIONS.details),
});

/** Long enough for any real ID, token, code or name. Rooms check the rest. */
const text = z.string().max(100);

const card = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("activity"), activity: z.enum(ACTIVITIES) }),
  z.strictObject({ kind: z.literal("proposal") }),
  z.strictObject({ kind: z.literal("breakup") }),
]);

const nothing = z.strictObject({});

export const MESSAGES: { [K in RequestName]: z.ZodType<Requests[K]["payload"]> } = {
  "room:create": z.strictObject({ name: text, avatar }),
  "room:check": z.strictObject({ code: text }),
  "room:join": z.strictObject({ code: text, name: text, avatar, token: text.optional() }),
  "room:rejoin": z.strictObject({ code: text, token: text }),
  "room:leave": nothing,
  "lobby:start": nothing,
  "lobby:addBots": z.strictObject({ count: z.int().min(1).max(GAME_CONFIG.maxPlayers) }),
  "game:send": z.strictObject({ to: text, card }),
  "game:answer": z.strictObject({ from: text, accept: z.boolean() }),
  "game:ready": z.strictObject({ ready: z.boolean() }),
  "game:end": nothing,
  "reveal:next": z.strictObject({ step: z.int() }),
  "room:playAgain": nothing,
};
