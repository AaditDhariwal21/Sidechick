import type { PlayerView, RoomView, SentCard } from "@sidechick/shared";
import { describe, expect, test } from "vitest";
import { AVATAR, sampleGame, sampleView } from "../state/testing";
import { boardEntries, signed } from "./board";
import { historyWith, mineLine, theirsLine } from "./history";
import { activePlayers, metersOf } from "./players";
import { canSendAnything, handCards, sendTargets } from "./sending";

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
      {
        playerId: "p1",
        changes: [
          { playerId: "p2", change: -20, meter: 50 },
          { playerId: "p3", change: 30, meter: 30 },
          { playerId: "p4", change: 10, meter: 100 },
          { playerId: "p5", change: 10, meter: 20 },
          { playerId: "p6", change: -10, meter: 0 },
        ],
      },
      { playerId: "p2", changes: [{ playerId: "p1", change: -20, meter: 50 }] },
      { playerId: "p3", changes: [] },
    ];
  });

  test("up to three changes per row, in the server's order, and the rest counted", () => {
    const [mine] = boardEntries(view);
    expect(mine?.lines.map((l) => [l.other.name, l.change, l.from, l.to])).toEqual([
      ["Ben", -20, 70, 50],
      ["Cy", 30, 0, 30],
      ["Di", 10, 90, 100],
    ]);
    expect(mine?.more).toBe(2);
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

describe("history wording", () => {
  const card = (over: Partial<SentCard>): SentCard => ({
    round: 1,
    from: "p1",
    to: "p2",
    card: { kind: "activity", activity: "movies" },
    outcome: "accepted",
    ...over,
  });

  test("you to them", () => {
    expect(mineLine(card({}))).toBe("You sent Movies, accepted");
    expect(mineLine(card({ outcome: "rejected" }))).toBe("You sent Movies, rejected");
    expect(mineLine(card({ card: { kind: "proposal" } }))).toBe('You sent "You and me?", accepted');
    expect(mineLine(card({ card: { kind: "breakup" }, outcome: "applied" }))).toBe("You're out");
    expect(mineLine(undefined)).toBe("You sent —");
  });

  test("them to you", () => {
    const theirs = card({ from: "p2", to: "p1", card: { kind: "activity", activity: "food" } });
    expect(theirsLine("Ben", theirs)).toBe("Ben sent Food, you accepted");
    expect(theirsLine("Ben", { ...theirs, outcome: "rejected" })).toBe("Ben sent Food, you rejected");
    expect(theirsLine("Ben", { ...theirs, card: { kind: "breakup" }, outcome: "applied" })).toBe(
      "They're out",
    );
    expect(theirsLine("Ben", undefined)).toBe("Ben sent —");
  });

  test("never an amount", () => {
    const lines = [
      mineLine(card({})),
      mineLine(card({ card: { kind: "breakup" } })),
      theirsLine("Ben", card({ card: { kind: "proposal" }, outcome: "rejected" })),
    ];
    for (const line of lines) expect(line).not.toMatch(/\d/);
  });

  test("two lines per round, newest first, for every round so far", () => {
    const game = sampleGame("committed", 3);
    game.history = [
      card({ round: 1 }),
      card({ round: 3, from: "p2", to: "p1", outcome: "rejected" }),
      // Someone else's card in your history never shows here.
      card({ round: 2, to: "p3" }),
    ];
    expect(historyWith(game, "p2", "Ben")).toEqual([
      { round: 3, mine: "You sent —", theirs: "Ben sent Movies, you rejected" },
      { round: 2, mine: "You sent —", theirs: "Ben sent —" },
      { round: 1, mine: "You sent Movies, accepted", theirs: "Ben sent —" },
    ]);
  });
});
