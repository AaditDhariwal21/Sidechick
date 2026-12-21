import {
  GAME_CONFIG,
  type Activity,
  type PlayerView,
  type Role,
  type RoomView,
  type SentCard,
} from "@sidechick/shared";
import { describe, expect, test } from "vitest";
import { AVATAR, sampleGame, sampleView } from "../state/testing";
import { boardEntries, signed } from "./board";
import { historySummary, historyWith } from "./history";
import { activePlayers, byName, metersOf } from "./players";
import { canSendAnything, handCards, sendTargets } from "./sending";
import { NOTE_OPTIONS, NOTE_TAGS, notedPlayers, withTag } from "./yourNotes";

// Six players: p1 is this phone. Names Ana, Ben, Cy, Di, Ed, Flo.
function roomWith(change: (game: PlayerView) => void, over: Partial<RoomView> = {}) {
  const game = sampleGame("committed", 4);
  game.self.hand = ["food", "movies", "art"];
  change(game);
  return sampleView({
    stage: "send",
    game,
    players: game.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: AVATAR,
      connected: true,
      isBot: false,
    })),
    ...over,
  });
}

const keys = (view: RoomView, inFlight = null as Parameters<typeof handCards>[1]) =>
  handCards(view, inFlight).map((c) => `${c.key}${c.locked ? " (locked)" : ""}`);

describe("the hand", () => {
  test("activities not sent yet, then both special cards", () => {
    expect(keys(roomWith(() => {}))).toEqual(["food", "movies", "art", "proposal", "breakup"]);
  });

  test("special cards are locked before the unlock round", () => {
    const view = roomWith((g) => (g.round = 3));
    expect(keys(view)).toEqual(["food", "movies", "art", "proposal (locked)", "breakup (locked)"]);
  });

  test("a card sent is gone, and so is a card on its way", () => {
    const view = roomWith((g) => {
      g.self.used = { activities: ["food"], targets: ["p2"], proposal: true, breakup: false };
    });
    expect(keys(view)).toEqual(["movies", "art", "breakup"]);
    expect(keys(view, { key: "art", to: "p3" })).toEqual(["movies", "breakup"]);
  });

  test("a refused card comes back: it is back once nothing is on its way", () => {
    const view = roomWith(() => {});
    const sending = { key: "movies", to: "p2" } as const;
    expect(keys(view, sending)).not.toContain("movies");
    expect(sendTargets(view, null, sending).find((t) => t.id === "p2")?.used).toBe(true);
    // The server said no: nothing is in flight any more.
    expect(keys(view, null)).toContain("movies");
    expect(sendTargets(view, null, null).find((t) => t.id === "p2")?.used).toBe(false);
  });
});

describe("who a card can go to", () => {
  const view = roomWith((g) => {
    g.meters = [
      { players: ["p1", "p2"], meter: 40 },
      { players: ["p3", "p1"], meter: 70 },
      { players: ["p4", "p5"], meter: 90 },
    ];
    g.self.links = ["p3"];
    g.self.used.targets = ["p6"];
  });
  const blocked = (card: Parameters<typeof sendTargets>[1]) =>
    sendTargets(view, card, null)
      .filter((t) => t.blocked)
      .map((t) => t.name);

  test("everyone else, alphabetical, with your meter and links", () => {
    const targets = sendTargets(view, null, null);
    expect(targets.map((t) => [t.name, t.meter, t.linked, t.used])).toEqual([
      ["Ben", 40, false, false],
      ["Cy", 70, true, false],
      ["Di", 0, false, false],
      ["Ed", 0, false, false],
      ["Flo", 0, false, true],
    ]);
  });

  test("an activity can go to anyone not sent a card yet", () => {
    expect(blocked({ kind: "activity", activity: "food" })).toEqual(["Flo"]);
  });

  test('"You and me?" only to someone not linked at the link line or above', () => {
    expect(blocked({ kind: "proposal" })).toEqual(["Cy", "Di", "Ed", "Flo"]);
  });

  test('"I\'m out." only to someone linked', () => {
    expect(blocked({ kind: "breakup" })).toEqual(["Ben", "Di", "Ed", "Flo"]);
  });

  test("players who left are not there at all", () => {
    const gone = roomWith((g) => (g.players[1]!.active = false));
    expect(sendTargets(gone, null, null).map((t) => t.name)).not.toContain("Ben");
  });

  test("a player whose phone is away can still be sent a card", () => {
    const away = roomWith(() => {}, {});
    away.players[1]!.connected = false;
    const ben = sendTargets(away, { kind: "activity", activity: "food" }, null).find(
      (t) => t.name === "Ben",
    );
    expect(ben).toMatchObject({ away: true, blocked: false, used: false });
  });

  test("whether anything can still be sent", () => {
    const view = roomWith(() => {});
    const targets = sendTargets(view, null, null);
    expect(canSendAnything(handCards(view, null), targets)).toBe(true);
    const done = roomWith((g) => {
      g.round = 2;
      g.self.used.activities = ["food", "movies", "art"];
    });
    // Only the locked special cards are left.
    expect(canSendAnything(handCards(done, null), sendTargets(done, null, null))).toBe(false);
    const everyoneUsed = roomWith((g) => (g.self.used.targets = ["p2", "p3", "p4", "p5", "p6"]));
    expect(
      canSendAnything(handCards(everyoneUsed, null), sendTargets(everyoneUsed, null, null)),
    ).toBe(false);
  });
});

describe("the board", () => {
  const view = roomWith((g) => {
    g.phase = "discussion";
    g.board = [
      { playerId: "p1", changes: [{ playerId: "p2", change: -20, meter: 50 }] },
      {
        playerId: "p2",
        changes: [
          { playerId: "p1", change: -20, meter: 50 },
          { playerId: "p3", change: 30, meter: 30 },
          { playerId: "p4", change: 10, meter: 100 },
          { playerId: "p5", change: 10, meter: 20 },
          { playerId: "p6", change: -10, meter: 0 },
        ],
      },
      { playerId: "p3", changes: [] },
    ];
  });

  test("up to three changes per row, in the server's order, and the rest counted", () => {
    const [, ben] = boardEntries(view);
    expect(ben?.lines.map((l) => [l.other.name, l.change, l.from, l.to])).toEqual([
      ["Ana", -20, 70, 50],
      ["Cy", 30, 0, 30],
      ["Di", 10, 90, 100],
    ]);
    expect(ben?.more).toBe(2);
  });

  test("your own row comes first, whatever your name", () => {
    expect(boardEntries(view).map((row) => row.person.id)).toEqual(["p1", "p2", "p3"]);
    const asCy = { ...view, playerId: "p3" };
    expect(boardEntries(asCy).map((row) => row.person.id)).toEqual(["p3", "p1", "p2"]);
  });

  test("rows with no change, and no rows before the round is resolved", () => {
    expect(boardEntries(view)[2]).toMatchObject({ lines: [], more: 0 });
    expect(boardEntries(roomWith(() => {}))).toEqual([]);
  });

  test("amounts always carry their sign", () => {
    expect([10, 20, 30, -10, -20, 5].map(signed)).toEqual([
      "+10",
      "+20",
      "+30",
      "−10",
      "−20",
      "+5",
    ]);
  });

  test("a player's meters with everyone, highest first", () => {
    const meters = roomWith((g) => {
      g.meters = [
        { players: ["p2", "p3"], meter: 20 },
        { players: ["p2", "p1"], meter: 60 },
        { players: ["p5", "p2"], meter: 20 },
      ];
    });
    expect(metersOf(meters, "p2").map((m) => `${m.person.name} ${m.meter}`)).toEqual([
      "Ana 60",
      "Cy 20",
      "Ed 20",
      "Di 0",
      "Flo 0",
    ]);
    expect(activePlayers(meters)).toHaveLength(6);
  });
});

describe("alphabetical order", () => {
  const sorted = (...names: string[]) =>
    names
      .map((name) => ({ name }))
      .sort(byName)
      .map((p) => p.name);

  test("upper and lower case mix", () => {
    expect(sorted("bob", "Cara", "alice", "Dan")).toEqual(["alice", "bob", "Cara", "Dan"]);
    // Plain code order would put every capital first.
    expect(sorted("Zed", "amy")).toEqual(["amy", "Zed"]);
  });

  test("names that differ only by case or accent always come in the same order", () => {
    expect(sorted("SAM", "sam", "Sam")).toEqual(sorted("sam", "Sam", "SAM"));
    expect(sorted("Jose", "José", "Jon")).toEqual(sorted("José", "Jon", "Jose"));
    // Case only settles a tie: it never beats the next letter.
    expect(sorted("sama", "SAM", "sam").at(-1)).toBe("sama");
  });

  test("numbers count by their value", () => {
    const bots = ["Bot 10", "Bot 2", "Bot 11", "Bot 1", "Bot 9"];
    expect(sorted(...bots)).toEqual(["Bot 1", "Bot 2", "Bot 9", "Bot 10", "Bot 11"]);
    expect(sorted("Riya10", "Riya2")).toEqual(["Riya2", "Riya10"]);
  });

  test("numbered names in mixed case, and among names without numbers", () => {
    expect(sorted("BOT 10", "bot 9", "Bot 2", "bOT 1")).toEqual(["bOT 1", "Bot 2", "bot 9", "BOT 10"]);
    expect(sorted("riya10", "Zed", "Bot 2", "Riya", "ana", "Bot 11", "Riya2", "bot")).toEqual([
      "ana",
      "bot",
      "Bot 2",
      "Bot 11",
      "Riya",
      "Riya2",
      "riya10",
      "Zed",
    ]);
    // The same number written two ways still has one order.
    expect(sorted("Bot 01", "Bot 1")).toEqual(sorted("Bot 1", "Bot 01"));
  });

  test("every list with numbered names, on the board after your own row", () => {
    const view = roomWith((g) => {
      const names = ["Bot 9", "Bot 10", "Bot 2", "bot 11", "Riya10", "Riya2"];
      g.players.forEach((p, i) => (p.name = names[i]!));
      g.board = g.players.map((p) => ({ playerId: p.id, changes: [] }));
    });
    const others = ["Bot 2", "Bot 10", "bot 11", "Riya2", "Riya10"];
    expect(sendTargets(view, null, null).map((t) => t.name)).toEqual(others);
    expect(notedPlayers(view).map((p) => p.name)).toEqual(others);
    expect(boardEntries(view).map((row) => row.person.name)).toEqual(["Bot 9", ...others]);
  });

  test("you are C; B, F and A come out A, B, F, on the send grid, the board (after your own row) and Your Notes", () => {
    const view = roomWith((g) => {
      const names = ["Cy", "ben", "Flo", "Ana", "Ed", "di"];
      g.players.forEach((p, i) => (p.name = names[i]!));
      g.board = g.players.map((p) => ({ playerId: p.id, changes: [] }));
    });
    const others = ["Ana", "ben", "di", "Ed", "Flo"];
    expect(sendTargets(view, null, null).map((t) => t.name)).toEqual(others);
    expect(boardEntries(view).map((row) => row.person.name)).toEqual(["Cy", ...others]);
    expect(notedPlayers(view).map((p) => p.name)).toEqual(others);
  });
});

describe("history with one player", () => {
  const card = (over: Partial<SentCard>): SentCard => ({
    round: 1,
    from: "p1",
    to: "p2",
    card: { kind: "activity", activity: "movies" },
    outcome: "accepted",
    ...over,
  });
  const theirs = { from: "p2", to: "p1" };
  const history = (round: number, ...cards: SentCard[]) => {
    const game = sampleGame("committed", round);
    game.history = cards;
    return game;
  };
  const line = (sent: SentCard) => {
    const [round] = historyWith(history(1, sent), "p2");
    const { who, sent: found } = round!.entries.find((e) => e.sent)!;
    return [who, found!.name, found!.result.text, found!.result.mark, found!.result.ink];
  };

  test.each(Object.entries(GAME_CONFIG.activities))("%s goes by its name", (activity, { name }) => {
    const sent = card({ card: { kind: "activity", activity: activity as Activity } });
    expect(line(sent)).toEqual(["You sent", name, "Accepted", "tick", "frost"]);
    expect(line({ ...sent, ...theirs, outcome: "rejected" })).toEqual([
      "They sent",
      name,
      "Rejected",
      "cross",
      "lipstick",
    ]);
  });

  test("special cards go by their line", () => {
    expect(line(card({ card: { kind: "proposal" }, outcome: "rejected" }))).toEqual([
      "You sent",
      '"You and me?"',
      "Rejected",
      "cross",
      "lipstick",
    ]);
    expect(line(card({ ...theirs, card: { kind: "breakup" }, outcome: "applied" }))).toEqual([
      "They sent",
      '"I\'m out."',
      "Link over",
      null,
      "paper",
    ]);
  });

  test("a card that didn't count, and one with no answer yet", () => {
    expect(line(card({ outcome: "void" }))).toEqual(["You sent", "Movies", "Didn't count", null, "mist"]);
    expect(line(card({ outcome: "pending" }))).toEqual(["You sent", "Movies", "Waiting", null, "mist"]);
  });

  test("never an amount", () => {
    const outcomes: SentCard["outcome"][] = ["accepted", "rejected", "applied", "void", "pending"];
    for (const outcome of outcomes)
      expect(line(card({ outcome })).join(" ")).not.toMatch(/\d/);
  });

  test("grouped by round, newest first, yours before theirs, for every round so far", () => {
    const game = history(
      3,
      card({ round: 1 }),
      card({ round: 3, ...theirs, outcome: "rejected" }),
      card({ round: 3, card: { kind: "activity", activity: "food" } }),
      // Someone else's card in your history never shows here.
      card({ round: 2, to: "p3" }),
    );
    expect(
      historyWith(game, "p2").map((r) => [
        r.round,
        ...r.entries.map((e) => `${e.who} ${e.sent ? `${e.sent.name}, ${e.sent.result.text}` : "—"}`),
      ]),
    ).toEqual([
      [3, "You sent Food, Accepted", "They sent Movies, Rejected"],
      [2, "You sent —", "They sent —"],
      [1, "You sent Movies, Accepted", "They sent —"],
    ]);
  });

  test("the summary counts what was sent and accepted, both ways", () => {
    const game = history(
      6,
      card({ round: 1 }),
      card({ round: 2 }),
      card({ round: 3, outcome: "rejected" }),
      card({ round: 4, card: { kind: "proposal" } }),
      card({ round: 5, card: { kind: "breakup" }, outcome: "applied" }),
      card({ round: 1, ...theirs }),
      card({ round: 2, ...theirs, outcome: "void" }),
      card({ round: 2, to: "p3" }),
    );
    expect(historySummary(game, "p2")).toEqual(["You sent 5 (3 accepted)", "They sent 2 (1 accepted)"]);
    expect(historySummary(game, "p4")).toEqual(["You sent 0", "They sent 0"]);
  });
});

describe("Your Notes", () => {
  const words = (role: Role) => NOTE_OPTIONS[role].map((tag) => NOTE_TAGS[tag]);

  test("the tags for each role", () => {
    expect(words("committed")).toEqual(["Partner?", "Not my partner", "Sidechick", "Heartbreaker"]);
    // One Sidechick at most, so nobody else can be one.
    expect(words("sidechick")).toEqual(["Committed", "Heartbreaker"]);
    expect(words("heartbreaker")).toEqual(["Committed", "Sidechick", "Heartbreaker"]);
  });

  test("one tag per player: set, replaced, cleared", () => {
    const empty = { game: "ABCD:p1", tags: {} };
    const one = withTag(empty, "p2", "partner");
    expect(one.tags).toEqual({ p2: "partner" });
    const both = withTag(withTag(one, "p2", "sidechick"), "p3", "partner");
    expect(both.tags).toEqual({ p2: "sidechick", p3: "partner" });
    // Choosing the tag it already has changes nothing.
    expect(withTag(both, "p2", "sidechick").tags).toEqual(both.tags);
    expect(withTag(both, "p2", null).tags).toEqual({ p3: "partner" });
    expect(withTag(empty, "p2", null).tags).toEqual({});
    expect(empty.tags).toEqual({});
  });
});
