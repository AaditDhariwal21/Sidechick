// npm run demo: one scripted phone and seven bots play a full game over a real
// socket, with short phases. Prints what that phone saw. Development only.

import { GAME_CONFIG, ROOM_CONFIG, type Card, type PlayerId, type RevealView, type RoomView, type SentCard } from "@sidechick/shared";
import { autoplay, nameIn } from "../net/script.testing.js";
import { QUICK, TestServer, type Phone } from "../net/testing.js";

const BOTS = 7;

const label = (card: Card) =>
  card.kind === "activity"
    ? GAME_CONFIG.activities[card.activity].name
    : `"${GAME_CONFIG.specialCards[card.kind].line}"`;

function logRound(view: RoomView, name: (id: PlayerId) => string): void {
  const { round, history, board, self, meters } = view.game!;
  const now = history.filter((c) => c.round === round);
  const line = (c: SentCard, other: PlayerId) => `${label(c.card)} ${name(other)} (${c.outcome})`;
  const sent = now.filter((c) => c.from === view.playerId).map((c) => line(c, c.to));
  const got = now.filter((c) => c.to === view.playerId).map((c) => line(c, c.from));
  const mine = board?.find((row) => row.playerId === view.playerId)?.changes ?? [];
  console.log(`\nRound ${round}`);
  console.log(`  sent     ${sent.join(", ") || "nothing"}`);
  console.log(`  received ${got.join(", ") || "nothing"}`);
  console.log(`  my row   ${mine.map((c) => `${name(c.playerId)} ${c.change > 0 ? "+" : ""}${c.change} (${c.meter})`).join(", ") || "no change"}`);
  console.log(`  links    ${self.links.map(name).join(", ") || "none"}; ${meters.length} meters above 0 in the room`);
}

function logReveal(reveal: RevealView, name: (id: PlayerId) => string): void {
  const names = (ids: PlayerId[]) => ids.map(name).join(", ") || "nobody";
  const result = (won: boolean | null) => (won === null ? "left the game" : won ? "WIN" : "LOSE");
  console.log(`\nReveal step ${reveal.step}`);
  if (reveal.step === 1) {
    for (const [a, b] of reveal.roles.truePairs) console.log(`  true pair     ${name(a)} + ${name(b)}`);
    console.log(`  Sidechick     ${names(reveal.roles.sidechicks)}`);
    console.log(`  Heartbreaker  ${names(reveal.roles.heartbreakers)}`);
  }
  if (reveal.step === 2) {
    for (const { players, status } of reveal.pairChecks!) console.log(`  ${players.map(name).join(" + ")}: ${status}`);
  }
  if (reveal.step === 3) {
    for (const r of reveal.sidechickResults!) console.log(`  ${name(r.playerId)} hooked ${names(r.hooked.map((h) => h.playerId))}: ${result(r.won)}`);
  }
  if (reveal.step === 4) {
    for (const r of reveal.heartbreakerResults!) console.log(`  ${name(r.playerId)} broke ${r.victims.length}/${r.target} (${names(r.victims)}): ${result(r.won)}`);
  }
  if (reveal.personal) {
    const { verdict, finalMap } = reveal.personal;
    console.log(`  my verdict    ${verdict ? `${result(verdict.won)}, ${verdict.reason}` : "none"}`);
    console.log(`  final links   ${finalMap.links.map(([a, b]) => `${name(a)}-${name(b)}`).join(", ") || "none"}`);
  }
}

/** Logs each stage once, from what the phone received. */
function narrate(phone: Phone): void {
  const play = phone.onView;
  let last = "";
  phone.onView = (view) => {
    play?.(view);
    const { game } = view;
    const moment = `${view.stage}:${game?.round}:${game?.reveal?.step}`;
    if (moment === last) return;
    last = moment;
    const name = nameIn(phone);
    if (view.stage === "countdown") console.log("Countdown (no roles sent yet)");
    if (view.stage === "roleReveal" && game) {
      const { role, favorites } = game.self;
      const clue = favorites ? `, likes ${favorites.own}, partner likes ${favorites.partner}` : "";
      console.log(`Role reveal: I am ${role}${clue}`);
    }
    if (view.stage === "discussion") logRound(view, name);
    if (view.stage === "finale") console.log(`\nRound 10 is over, results hidden. "${ROOM_CONFIG.finaleLine}"`);
    if (game?.reveal) logReveal(game.reveal, name);
  };
}

async function main(): Promise<void> {
  const server = await TestServer.open({ timings: QUICK, botsEnabled: true });
  try {
    const phone = await server.phone();
    const avatar = { color: 0, backdrop: 0, hair: 0, eyes: 0, mouth: 0, details: 0 };
    const { code } = await phone.sit("room:create", { name: "Demo", avatar });
    await phone.act("lobby:addBots", { count: BOTS });
    console.log(`Room ${code} at ${server.url}: 1 phone and ${BOTS} bots`);

    autoplay(phone, 2026);
    narrate(phone);
    await phone.act("lobby:start", {});
    await phone.until((view) => view.game?.reveal?.step === 5, 60_000);
    await phone.act("room:playAgain", {});
    await phone.until((view) => view.stage === "lobby");

    console.log(`\nBack in the lobby with ${phone.view.players.length} players.`);
    if (phone.problems.length > 0) throw new Error(`Problems: ${phone.problems.join("; ")}`);
    console.log(`Checked ${phone.views.length} messages for leaks: none found.`);
  } finally {
    await server.close();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
