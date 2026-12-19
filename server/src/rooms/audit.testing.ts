// Test helper only. Excluded from the build.

import type { RoomView } from "@sidechick/shared";

const ROOM_KEYS = ["botsAllowed", "code", "countdownStopped", "endedEarly", "game", "hostId", "playerId", "players", "ready", "sectionStartedAt", "serverNow", "stage", "timing", "waitingForHost"];
const PLAYER_KEYS = ["avatar", "connected", "id", "isBot", "name"];
const GAME_KEYS = ["board", "composition", "history", "inbox", "meters", "phase", "playerId", "players", "reveal", "round", "self"];
const SELF_KEYS = ["favorites", "hand", "links", "partnerLeft", "role", "used", "victimProgress"];

const SECRET_KEY = /"(role|favorites?|partner\w*|hand|links|victims?|victimProgress|token|seed|rng\w*|beforeResults|verdicts?)":/;
const SECRET_WORD = /committed|sidechick|heartbreaker/;

const keys = (value: object) => Object.keys(value).sort().join();

/**
 * Everything wrong with one message as it left the server, judged only from what
 * the phone received. Empty when nothing is there that should not be.
 */
export function auditView(view: RoomView): string[] {
  const problems: string[] = [];
  const check = (fine: boolean, problem: string) => {
    if (!fine) problems.push(`${view.stage}: ${problem}`);
  };

  check(keys(view) === ROOM_KEYS.join(), `unexpected room fields ${keys(view)}`);
  for (const p of view.players) check(keys(p) === PLAYER_KEYS.join(), `unexpected player fields ${keys(p)}`);

  const { game, endedEarly, ...room } = view;
  const noGame = ["lobby", "countdown", "endedEarly"].includes(view.stage);
  check((game === null) === noGame, "the game view is present or missing at the wrong time");
  check((endedEarly === null) === (view.stage !== "endedEarly"), "roles are present or missing at the wrong time");
  if (endedEarly) check(keys(endedEarly) === "leftPlayerIds,roles", "more than roles after End game");
  const showing = view.stage === "reveal" || view.stage === "endedEarly";
  check((view.sectionStartedAt !== null) === showing, "a section start time outside the results");
  if (!game) {
    check(!SECRET_WORD.test(JSON.stringify(room)), "a role is named before the role reveal");
    return problems;
  }

  check(keys(game) === GAME_KEYS.join(), `unexpected game fields ${keys(game)}`);
  check(keys(game.self) === SELF_KEYS.join(), `unexpected private fields ${keys(game.self)}`);
  check(game.playerId === view.playerId, "this is someone else's game view");

  // Outside their own section and the reveal, nothing may name a secret.
  const { self: _self, reveal, composition: _public, ...rest } = game;
  const open = JSON.stringify({ ...view, game: rest });
  check(!SECRET_KEY.test(open), `secret field ${SECRET_KEY.exec(open)?.[0]}`);
  check(!SECRET_WORD.test(open), "someone's role is named");

  const step = reveal?.step ?? 0;
  check((view.stage === "reveal") === step > 0, "the reveal is present or missing at the wrong time");
  check(!reveal?.pairChecks === step < 2, "section 2 at the wrong step");
  check(!reveal?.sidechickResults === step < 3, "section 3 at the wrong step");
  check(!reveal?.heartbreakerResults === step < 4, "section 4 at the wrong step");
  check(!reveal?.personal === step < 5, "the personal screen at the wrong step");
  check((reveal?.personal?.verdict?.playerId ?? view.playerId) === view.playerId, "someone else's verdict");

  const resolved = view.stage === "discussion" || step === 5;
  check((game.board !== null) === resolved, "the board is present or missing at the wrong time");
  check(view.stage === "accept" || game.inbox.length === 0, "incoming cards outside the accept phase");
  check(
    !game.inbox.some((c) => c.card.kind === "breakup" && (c.response !== null || c.automatic)),
    "an answer to a breakup",
  );
  for (const card of game.history) {
    const mine = card.from === view.playerId;
    check(mine || card.to === view.playerId, "a card between two other players");
    if (card.round < game.round || resolved) continue;
    check(mine, "an incoming card before the round was resolved");
    check(card.outcome === "pending" || card.outcome === "void", "an answer before the round was resolved");
  }
  return problems;
}
