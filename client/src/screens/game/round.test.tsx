import type { PlayerView, RoomView } from "@sidechick/shared";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { GameProvider } from "../../state/context";
import { createSession } from "../../state/session";
import { createGameStore } from "../../state/store";
import {
  AVATAR,
  fakeMemory,
  fakeWire,
  sampleGame,
  sampleView,
  type FakeWire,
} from "../../state/testing";
import { Game } from "./Game";

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
vi.stubGlobal("CSS", { escape: (text: string) => text });

afterEach(cleanup);

/** Six players; p1 (Ana) is this phone. */
function room(
  stage: RoomView["stage"],
  change: (game: PlayerView) => void = () => {},
  over: Partial<RoomView> = {},
): RoomView {
  const game = sampleGame("committed", 4);
  game.phase = stage === "send" || stage === "accept" || stage === "discussion" ? stage : "send";
  game.self.hand = ["food", "movies", "art"];
  change(game);
  return sampleView({
    stage,
    game,
    players: game.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: AVATAR,
      connected: true,
      isBot: false,
    })),
    timing: { startedAt: 0, endsAt: 30_000, flipEndsAt: stage === "discussion" ? 0 : null },
    serverNow: 1000,
    ...over,
  });
}

function show(view: RoomView, wire: FakeWire = fakeWire()) {
  const store = createGameStore({ view });
  const session = createSession(wire, store, fakeMemory());
  const result = render(
    <GameProvider store={store} session={session}>
      <Game view={view} />
    </GameProvider>,
  );
  const update = (next: RoomView) =>
    result.rerender(
      <GameProvider store={store} session={session}>
        <Game view={next} />
      </GameProvider>,
    );
  return { wire, update };
}

const card = (key: string) =>
  document.querySelector(`[data-card="${key}"]`) as HTMLElement | null;
const player = (id: string) =>
  document.querySelector(`[data-player="${id}"]`) as HTMLButtonElement;
const settle = () => act(() => Promise.resolve());

// --- Send -------------------------------------------------------------------------

test("a card leaves the hand at once, and a refused one comes back with the reason", async () => {
  const wire = fakeWire();
  wire.answers["game:send"] = { ok: false, error: "target_already_used" };
  show(room("send"), wire);

  fireEvent.click(card("food")!);
  expect(screen.getByText("Now tap a player")).toBeTruthy();
  fireEvent.click(player("p2"));
  // Gone at once, before the server has answered.
  expect(card("food")).toBeNull();
  expect(player("p2").disabled).toBe(true);

  await settle();
  expect(wire.asked).toEqual([
    { name: "game:send", payload: { to: "p2", card: { kind: "activity", activity: "food" } } },
  ]);
  expect(card("food")).not.toBeNull();
  expect(player("p2").disabled).toBe(false);
  expect(screen.getByText(/That card didn't go. You've already sent them a card/)).toBeTruthy();
});

test("taps while a card is on its way are ignored", async () => {
  const wire = fakeWire();
  show(room("send"), wire);
  fireEvent.click(card("food")!);
  fireEvent.click(player("p2"));
  fireEvent.click(player("p2"));
  fireEvent.click(card("movies")!);
  fireEvent.click(player("p3"));
  await settle();
  expect(wire.asked).toHaveLength(1);
});

test("special cards dim players they cannot go to", () => {
  show(
    room("send", (g) => {
      g.self.links = ["p3"];
      g.meters = [{ players: ["p1", "p2"], meter: 40 }];
    }),
  );
  fireEvent.click(card("breakup")!);
  expect(["p2", "p3", "p4"].map((id) => player(id).disabled)).toEqual([true, false, true]);
  fireEvent.click(card("proposal")!);
  expect(["p2", "p3", "p4"].map((id) => player(id).disabled)).toEqual([false, true, true]);
});

test("special cards are locked before round 4, and spring open in it", () => {
  const { update } = show(room("send", (g) => (g.round = 3)));
  expect(card("proposal")!.getAttribute("aria-disabled")).toBe("true");
  update(room("send"));
  expect(card("proposal")!.getAttribute("aria-disabled")).toBeNull();
  expect(card("proposal")!.className).toContain("is-unlocking");
});

test("with nothing left to send, it says so calmly", () => {
  show(
    room("send", (g) => {
      g.self.used = {
        activities: ["food", "movies", "art"],
        targets: ["p2", "p3", "p4"],
        proposal: true,
        breakup: true,
      };
    }),
  );
  expect(screen.getByText("Nothing more to send this round")).toBeTruthy();
  expect(screen.getByText(/Every card is out/)).toBeTruthy();
});

test("a player whose phone is away is marked, and can still be picked", () => {
  const view = room("send");
  view.players[1]!.connected = false;
  show(view);
  expect(within(player("p2")).getByText("Reconnecting…")).toBeTruthy();
  fireEvent.click(card("food")!);
  expect(player("p2").disabled).toBe(false);
});

// --- Accept -----------------------------------------------------------------------

function inbox(g: PlayerView) {
  g.inbox = [
    { from: "p3", card: { kind: "breakup" }, response: null, automatic: false },
    { from: "p2", card: { kind: "activity", activity: "games" }, response: null, automatic: false },
    { from: "p5", card: { kind: "proposal" }, response: "accepted", automatic: true },
    { from: "p4", card: { kind: "activity", activity: "art" }, response: null, automatic: false },
  ];
}

test("every incoming card, alphabetical by sender, with the breakup among them", () => {
  show(room("accept", inbox));
  const senders = screen
    .getAllByRole("article")
    .map((a) => a.getAttribute("aria-label"));
  expect(senders).toEqual(["From Ben", "From Cy", "From Di", "From Ed"]);

  const breakup = screen.getByRole("article", { name: "From Cy" });
  expect(breakup.textContent).toContain("Cy is out. Your link is over.");
  expect(within(breakup).queryAllByRole("button")).toEqual([]);
  // Not quieter, louder or different in shape from any other card.
  expect(breakup.className).toBe(screen.getByRole("article", { name: "From Ben" }).className);

  const both = screen.getByRole("article", { name: "From Ed" });
  expect(both.textContent).toContain("You both asked");
  expect(within(both).queryAllByRole("button")).toEqual([]);

  // Only the two that need a tap are counted.
  expect(screen.getByText("2 cards left to answer")).toBeTruthy();
  expect(screen.getByText("Cards you don’t answer count as rejected.")).toBeTruthy();
});

test("an answer shows at once, stays in place, and is final", async () => {
  const wire = fakeWire();
  show(room("accept", inbox), wire);
  fireEvent.click(screen.getByRole("button", { name: "Accept Ben's card" }));
  const ben = screen.getByRole("article", { name: "From Ben" });
  expect(ben.textContent).toContain("Accepted");
  expect(ben.className).toContain("is-answered");
  expect(screen.getAllByRole("article")[0]).toBe(ben);
  expect(screen.getByText("1 card left to answer")).toBeTruthy();
  await settle();
  expect(wire.asked).toEqual([{ name: "game:answer", payload: { from: "p2", accept: true } }]);
  expect(within(ben).queryAllByRole("button")).toEqual([]);
});

test("a refused answer is taken back, with the reason", async () => {
  const wire = fakeWire();
  wire.answers["game:answer"] = { ok: false, error: "wrong_phase" };
  show(room("accept", inbox), wire);
  fireEvent.click(screen.getByRole("button", { name: "Reject Di's card" }));
  await settle();
  expect(screen.getByRole("button", { name: "Reject Di's card" })).toBeTruthy();
  expect(screen.getByText("Too late: the game has moved on.")).toBeTruthy();
});

test("no incoming cards: a friendly empty state", () => {
  show(room("accept"));
  expect(screen.getByText("No cards this time")).toBeTruthy();
  expect(screen.getByText("Nothing for you this round")).toBeTruthy();
});

// --- Discussion ---------------------------------------------------------------------

function resolved(g: PlayerView) {
  g.meters = [
    { players: ["p1", "p2"], meter: 50 },
    { players: ["p2", "p3"], meter: 30 },
  ];
  g.board = [
    {
      playerId: "p1",
      changes: [
        { playerId: "p2", change: 20, meter: 50 },
        { playerId: "p3", change: -10, meter: 0 },
        { playerId: "p4", change: 10, meter: 10 },
        { playerId: "p5", change: 10, meter: 10 },
      ],
    },
    { playerId: "p2", changes: [{ playerId: "p1", change: 20, meter: 50 }] },
    { playerId: "p3", changes: [] },
  ];
  g.history = [
    { round: 4, from: "p1", to: "p2", card: { kind: "proposal" }, outcome: "accepted" },
    { round: 4, from: "p2", to: "p1", card: { kind: "activity", activity: "food" }, outcome: "rejected" },
    { round: 2, from: "p2", to: "p1", card: { kind: "breakup" }, outcome: "applied" },
  ];
}

const discussion = (over: Partial<RoomView> = {}) =>
  room("discussion", resolved, {
    ready: { ready: 4, needed: 6, you: false },
    ...over,
  });

test("the board: a row per player, signed changes, and the rest counted", () => {
  show(discussion());
  const rows = screen.getAllByRole("button", { name: /open meters and history/ });
  expect(rows).toHaveLength(3);
  expect(rows[0]!.className).toContain("is-mine");
  expect(rows[1]!.className).not.toContain("is-mine");
  expect(rows[0]!.textContent).toContain("+20");
  expect(rows[0]!.textContent).toContain("−10");
  expect(rows[0]!.textContent).toContain("+1 more");
  expect(rows[2]!.textContent).toContain("No change this round");
  // Never who sent what, or links, on the board.
  expect(document.body.textContent).not.toMatch(/You and me|sent|linked/);
});

test("End discussion shows the count, and a second tap takes it back", async () => {
  const wire = fakeWire();
  const { update } = show(discussion(), wire);
  expect(screen.getByText("4/6")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "End discussion" }));
  await settle();
  update(discussion({ ready: { ready: 5, needed: 6, you: true } }));
  const undo = screen.getByRole("button", { name: "Ready! Tap to undo" });
  expect(undo.getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(undo);
  await settle();
  expect(wire.asked.map((a) => a.payload)).toEqual([{ ready: true }, { ready: false }]);
});

test("a player's detail: public meters, then private history marked as yours alone", () => {
  show(discussion());
  fireEvent.click(screen.getByRole("button", { name: /^Ben: open/ }));
  const dialog = screen.getByRole("dialog");
  expect(dialog.textContent).toContain("Ben's meters with everyone");
  expect(dialog.textContent).toContain("Only you can see this.");
  const text = dialog.textContent ?? "";
  // Newest round first, two lines a round, no amounts.
  expect(text.indexOf("Round 4")).toBeLessThan(text.indexOf("Round 2"));
  expect(text).toContain('You sent "You and me?", accepted');
  expect(text).toContain("Ben sent Food, you rejected");
  expect(text).toContain("They're out");
  expect(text).not.toMatch(/[+−]\d/);

  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("your own row shows only your public meters", () => {
  show(discussion());
  fireEvent.click(screen.getByRole("button", { name: /^Ana \(you\)/ }));
  const dialog = screen.getByRole("dialog");
  expect(dialog.textContent).toContain("Your meters with everyone");
  expect(dialog.textContent).not.toContain("history");
});

test("the flip: each card you sent, with its result, before the board", () => {
  show(
    discussion({
      timing: { startedAt: 0, endsAt: Date.now() + 30_000, flipEndsAt: Date.now() + 3000 },
    }),
  );
  expect(screen.getByText("How your cards did")).toBeTruthy();
  expect(screen.getByLabelText("Ben: Accepted")).toBeTruthy();
});

// --- Leaving and the host -----------------------------------------------------------

test("everyone hears who left; only a stranded partner hears about their pair", () => {
  const { update } = show(room("send"));
  update(
    room("send", (g) => {
      g.players[1]!.active = false;
      g.self.partnerLeft = true;
    }),
  );
  expect(screen.getByText("Ben left the game.")).toBeTruthy();
  expect(
    screen.getByText("Your true pair left the game. You can stay and play or leave."),
  ).toBeTruthy();
  // Gone from the grid too.
  expect(document.querySelector('[data-player="p2"]')).toBeNull();
});

test("a new host is told", () => {
  const { update } = show(room("send", () => {}, { hostId: "p2" }));
  expect(screen.queryByText("You're the host now.")).toBeNull();
  update(room("send", () => {}, { hostId: "p1" }));
  expect(screen.getByText("You're the host now.")).toBeTruthy();
});

test("the menu: Leave for everyone, End game for the host, each asked first", async () => {
  const wire = fakeWire();
  const { update } = show(room("send", () => {}, { hostId: "p2" }), wire);
  fireEvent.click(screen.getByRole("button", { name: "Menu" }));
  expect(screen.getAllByRole("menuitem").map((m) => m.textContent)).toEqual(["Leave game"]);

  update(room("send", () => {}, { hostId: "p1" }));
  expect(screen.getAllByRole("menuitem").map((m) => m.textContent)).toEqual([
    "Leave game",
    "End game",
  ]);
  fireEvent.click(screen.getByRole("menuitem", { name: "End game" }));
  expect(wire.asked).toEqual([]);
  fireEvent.click(screen.getByRole("button", { name: "End game" }));
  await settle();
  expect(wire.asked.map((a) => a.name)).toEqual(["game:end"]);
});

test("End game: roles and true pairs, no winners, then Play again or Leave", () => {
  show(
    sampleView({
      stage: "endedEarly",
      endedEarly: {
        leftPlayerIds: ["p2"],
        roles: { truePairs: [["p1", "p2"]], sidechicks: ["p3"], heartbreakers: ["p4"] },
      },
      players: ["Ana", "Ben", "Cy", "Di"].map((name, i) => ({
        id: `p${i + 1}`,
        name,
        avatar: AVATAR,
        connected: true,
        isBot: false,
      })),
    }),
  );
  const text = document.body.textContent ?? "";
  expect(text).toContain("True pair: Ana and Ben (left the game)");
  expect(text).toContain("Sidechick: Cy");
  expect(text).not.toMatch(/Win|Lose/);
  expect(screen.getByRole("button", { name: "Play again" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Leave" })).toBeTruthy();
});
