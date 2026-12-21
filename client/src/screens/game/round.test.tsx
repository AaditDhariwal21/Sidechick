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

/** Ana already sent "Dinner out?" to Ben and "I'm out." to Cy this round. */
const sentAlready = (g: PlayerView) => {
  g.self.used.targets = ["p2", "p3"];
  g.history = [
    { round: 4, from: "p1", to: "p2", card: { kind: "activity", activity: "food" }, outcome: "pending" },
    { round: 4, from: "p1", to: "p3", card: { kind: "breakup" }, outcome: "pending" },
    // Not this round's, and not Ana's own: no mark for either.
    { round: 3, from: "p1", to: "p4", card: { kind: "activity", activity: "art" }, outcome: "accepted" },
    { round: 3, from: "p5", to: "p1", card: { kind: "activity", activity: "games" }, outcome: "rejected" },
  ];
};

test("each player you sent a card shows its small picture on their photo, from what the server keeps", () => {
  // Drawn from the server's view, so a refresh or reconnect shows the same.
  show(room("send", sentAlready));
  const mark = (id: string) => player(id).querySelector("[data-sent-mark]");
  expect(player("p2").disabled).toBe(true);
  expect(mark("p2")?.textContent).toBe(", sent Dinner out?");
  expect(mark("p3")?.textContent).toBe(", sent I'm out.");
  // Inside the print, on the picture's corner, not over the name.
  expect(mark("p2")?.parentElement?.tagName).toBe("FIGURE");
  for (const id of ["p4", "p5", "p6"]) expect(mark(id)).toBeNull();
});

test("the card on its way marks its player at once", async () => {
  const wire = fakeWire();
  show(room("send"), wire);
  fireEvent.click(card("movies")!);
  fireEvent.click(player("p4"));
  expect(player("p4").querySelector("[data-sent-mark]")?.textContent).toBe(", sent Movie night?");
  await settle();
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

test("the accept phase's Cards you sent lists your cards, each Waiting, with no stamps and nothing about who sent you cards", () => {
  show(
    room("accept", (g) => {
      inbox(g);
      sentAlready(g);
    }),
  );
  // Above the cards sent to you, not over them.
  const button = screen.getByRole("button", { name: "Cards you sent" });
  const first = screen.getAllByRole("article")[0]!;
  expect(button.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  fireEvent.click(button);
  const dialog = screen.getByRole("dialog", { name: "Cards you sent" });
  expect(within(dialog).getAllByRole("listitem").map((l) => l.getAttribute("aria-label"))).toEqual([
    "Dinner out? to Ben: waiting",
    "I'm out. to Cy: waiting",
  ]);
  expect(dialog.textContent).toContain("Waiting");
  expect(dialog.textContent).not.toMatch(/Accepted|Rejected|Link over/);
  expect(dialog.querySelector(".sent-stamp")).toBeNull();
  // Di and Ed sent Ana cards; she sent them none: they are not in it.
  expect(dialog.textContent).not.toMatch(/\b(Di|Ed)\b/);
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("the accept phase's panel closes by itself when the phase ends", () => {
  const { update } = show(room("accept", sentAlready));
  fireEvent.click(screen.getByRole("button", { name: "Cards you sent" }));
  expect(screen.getByRole("dialog", { name: "Cards you sent" })).toBeTruthy();
  update(
    room("discussion", (g) => {
      resolved(g);
    }),
  );
  expect(screen.queryByRole("dialog", { name: "Cards you sent" })).toBeNull();
});

test("no Cards you sent in the accept phase if you sent nothing", () => {
  show(room("accept", inbox));
  expect(screen.queryByRole("button", { name: "Cards you sent" })).toBeNull();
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
    {
      playerId: "p2",
      changes: [
        { playerId: "p1", change: 20, meter: 50 },
        { playerId: "p3", change: -10, meter: 0 },
        { playerId: "p4", change: 10, meter: 10 },
        { playerId: "p5", change: 10, meter: 10 },
      ],
    },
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

test("the board: your row, then one per player, signed changes, and the rest counted", () => {
  show(discussion());
  const rows = screen.getAllByRole("button", { name: /open meters and history/ });
  expect(rows.map((row) => row.getAttribute("data-row"))).toEqual(["p1", "p2", "p3"]);
  expect(rows[0]!.className).toContain("is-mine");
  expect(rows[1]!.className).not.toContain("is-mine");
  expect(rows[0]!.textContent).toContain("+20");
  expect(rows[0]!.textContent).toContain("−10");
  expect(rows[0]!.textContent).toContain("+1 more");
  expect(rows[2]!.textContent).toContain("No change this round");
  // Never who sent what, or links, on the board. ("Cards you sent" is only the
  // name of the button that opens your own cards.)
  expect(document.body.textContent!.replace("Cards you sent", "")).not.toMatch(
    /You and me|sent|linked/,
  );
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
  // Two sections, each with its heading.
  expect(screen.getByRole("heading", { name: "Their meters" })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Your history with Ben" })).toBeTruthy();
  expect(dialog.textContent).toContain("Only you can see this.");
  const text = dialog.textContent ?? "";
  expect(text).toContain("You sent 1 (1 accepted) · They sent 2 (0 accepted)");
  // Newest round first, two rows a round, no amounts, no arrows.
  expect(
    within(dialog).getAllByRole("heading", { level: 4 }).map((h) => h.textContent),
  ).toEqual(["Round 4", "Round 3", "Round 2", "Round 1"]);
  expect(text).toContain('You sent "You and me?" — Accepted');
  expect(text).toContain("They sent Food — Rejected");
  expect(text).toContain('They sent "I\'m out." — Link over');
  expect(text).not.toMatch(/[←-⇿➔-➿]/u);
  expect(text).not.toMatch(/[+−]\d/);

  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("your own row shows only your public meters, with everyone", () => {
  show(discussion());
  fireEvent.click(screen.getByRole("button", { name: /^Ana \(you\)/ }));
  const dialog = screen.getByRole("dialog");
  expect(screen.getByRole("heading", { name: "Your meters" })).toBeTruthy();
  expect(within(dialog).getAllByRole("meter").map((m) => m.getAttribute("aria-label"))).toEqual(
    ["Ben", "Cy", "Di", "Ed", "Flo"].map((name) => `Meter with ${name}`),
  );
  expect(dialog.textContent).not.toContain("history");
  // No note on yourself.
  expect(within(dialog).queryByRole("group")).toBeNull();
});

test("history rows: the card's own picture, a mark for the answer, and yours look different", () => {
  show(discussion());
  fireEvent.click(screen.getByRole("button", { name: /^Ben: open/ }));
  const rows = [...document.querySelectorAll("[data-history] [data-entry]")];
  const row = (words: string) => rows.find((r) => r.textContent!.startsWith(words))!;
  const mine = row('You sent "You and me?"');
  const theirs = row("They sent Food");
  // The tick, the cross, and no mark for a card with no answer: each beside the
  // card's picture.
  expect(mine.querySelectorAll("svg")).toHaveLength(2);
  expect(mine.querySelector(".text-frost")?.textContent).toContain("Accepted");
  expect(theirs.querySelectorAll("svg")).toHaveLength(2);
  expect(theirs.querySelector(".text-lipstick")?.textContent).toContain("Rejected");
  expect(row('They sent "I\'m out."').querySelectorAll("svg")).toHaveLength(1);
  expect([mine, theirs].map((r) => r.getAttribute("data-entry"))).toEqual(["mine", "theirs"]);
  expect(mine.className).not.toBe(theirs.className);
});

// --- Your Notes -------------------------------------------------------------

const openNotes = () => {
  fireEvent.click(screen.getByRole("button", { name: "Your Notes" }));
  return screen.getByRole("dialog", { name: "Your Notes" });
};
const pill = (name: string) =>
  screen.getByRole("button", { name: new RegExp(`^Your note on ${name}: `) });
const lists = () => screen.queryAllByRole("listbox");
const choose = (name: string, option: string) => {
  fireEvent.click(pill(name));
  fireEvent.click(within(lists()[0]!).getByRole("option", { name: option }));
};

test.each(["send", "accept", "discussion"] as const)(
  "Your Notes opens in the %s phase: everyone else, alphabetical, and nothing is sent",
  (stage) => {
    const { wire } = show(stage === "discussion" ? discussion() : room(stage));
    const panel = openNotes();
    expect(panel.textContent).toContain("Only you can see this.");
    // One pill each, empty at first.
    expect(
      within(panel).getAllByRole("button", { name: /^Your note on/ }).map((b) => b.getAttribute("aria-label")),
    ).toEqual(["Ben", "Cy", "Di", "Ed", "Flo"].map((name) => `Your note on ${name}: none`));
    expect(pill("Cy").textContent).toBe("—");
    // Names lead to the player's panel only in the discussion.
    expect(within(panel).queryAllByRole("button", { name: /open meters/ })).toHaveLength(
      stage === "discussion" ? 5 : 0,
    );
    // Set, replaced, cleared. The list closes each time.
    choose("Cy", "Partner?");
    expect(pill("Cy").textContent).toBe("Partner?");
    expect(lists()).toHaveLength(0);
    choose("Cy", "Sidechick");
    expect(pill("Cy").textContent).toBe("Sidechick");
    expect(pill("Ben").textContent).toBe("—");
    choose("Cy", "Clear");
    expect(pill("Cy").textContent).toBe("—");
    expect(wire.asked).toEqual([]);
  },
);

test("the list follows your role, with Clear at the end, but the button is the same for everyone", () => {
  const seen = (["committed", "sidechick", "heartbreaker"] as const).map((role) => {
    show(room("send", (g) => (g.self = { ...sampleGame(role).self, hand: g.self.hand })));
    const button = screen.getByRole("button", { name: "Your Notes" }).outerHTML;
    openNotes();
    fireEvent.click(pill("Ben"));
    const words = screen.getAllByRole("option").map((o) => o.textContent);
    cleanup();
    return { button, words };
  });
  expect(new Set(seen.map((s) => s.button)).size).toBe(1);
  expect(seen.map((s) => s.words)).toEqual([
    ["Partner?", "Not my partner", "Sidechick", "Heartbreaker", "Clear"],
    ["Committed", "Heartbreaker", "Clear"],
    ["Committed", "Sidechick", "Heartbreaker", "Clear"],
  ]);
});

test("each tag has a pill of its own color, and the empty one is neutral", () => {
  show(room("send"));
  openNotes();
  const looks = [pill("Ben").className];
  for (const tag of ["Partner?", "Not my partner", "Sidechick", "Heartbreaker"]) {
    choose("Ben", tag);
    looks.push(pill("Ben").className);
  }
  expect(new Set(looks).size).toBe(5);
});

test("one list at a time: a tap outside, or Escape, only closes it", () => {
  show(discussion());
  const panel = openNotes();
  choose("Ben", "Sidechick");
  const outside = [
    () => fireEvent.click(pill("Cy")),
    () => fireEvent.click(pill("Ben")),
    // Not even Ben's panel, or closing the notes.
    () => fireEvent.click(within(panel).getByRole("button", { name: /^Ben: open/ })),
    () => fireEvent.click(panel.parentElement!),
    () => fireEvent.keyDown(document.activeElement!, { key: "Escape" }),
  ];
  for (const tap of outside) {
    fireEvent.click(pill("Ben"));
    expect(lists()).toHaveLength(1);
    expect(pill("Ben").getAttribute("aria-expanded")).toBe("true");
    tap();
    expect(lists()).toHaveLength(0);
    expect(screen.getByRole("dialog", { name: "Your Notes" })).toBe(panel);
    expect(pill("Ben").textContent).toBe("Sidechick");
  }
  // The next tap counts again.
  fireEvent.click(pill("Cy"));
  expect(lists()).toHaveLength(1);
  expect(lists()[0]!.getAttribute("aria-label")).toBe("Your note on Cy");
});

test("a scroll that is still settling does not close the list", () => {
  show(room("send"));
  const panel = openNotes();
  fireEvent.click(pill("Ben"));
  fireEvent.scroll(within(panel).getByRole("list", { name: "Players" }).parentElement!);
  expect(lists()).toHaveLength(1);
});

test("the list by keyboard: it opens on the tag you have, and the arrows go round", () => {
  show(room("send"));
  openNotes();
  choose("Ben", "Heartbreaker");
  fireEvent.click(pill("Ben"));
  const at = () => document.activeElement!.textContent;
  expect(at()).toBe("Heartbreaker");
  fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
  expect(at()).toBe("Clear");
  fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
  expect(at()).toBe("Partner?");
  fireEvent.keyDown(document.activeElement!, { key: "ArrowUp" });
  expect(at()).toBe("Clear");
  fireEvent.keyDown(document.activeElement!, { key: "Escape" });
  expect(document.activeElement).toBe(pill("Ben"));
});

test("the notes list and the player's panel are the same notes", () => {
  show(discussion());
  const panel = openNotes();
  choose("Ben", "Heartbreaker");
  // From the list to the player's panel, with the same tag and the history.
  fireEvent.click(within(panel).getByRole("button", { name: /^Ben: open/ }));
  expect(screen.getAllByRole("dialog")).toHaveLength(1);
  expect(screen.getByRole("heading", { name: "Your history with Ben" })).toBeTruthy();
  expect(pill("Ben").textContent).toBe("Heartbreaker");
  choose("Ben", "Not my partner");
  fireEvent.keyDown(window, { key: "Escape" });
  openNotes();
  expect(pill("Ben").textContent).toBe("Not my partner");
  fireEvent.keyDown(window, { key: "Escape" });
  // Nowhere else.
  expect(document.body.textContent).not.toContain("Not my partner");
});

// --- Cards you sent ---------------------------------------------------------

/** The discussion while its results screen shows. Ana sent four cards in round 4. */
const results = (change: (g: PlayerView) => void = () => {}) =>
  room(
    "discussion",
    (g) => {
      resolved(g);
      g.players[3]!.active = false;
      g.history.push(
        { round: 4, from: "p1", to: "p3", card: { kind: "breakup" }, outcome: "applied" },
        { round: 4, from: "p1", to: "p4", card: { kind: "activity", activity: "movies" }, outcome: "void" },
        { round: 4, from: "p1", to: "p5", card: { kind: "activity", activity: "art" }, outcome: "rejected" },
        // Last round's: not this round's results.
        { round: 3, from: "p1", to: "p6", card: { kind: "activity", activity: "food" }, outcome: "accepted" },
      );
      change(g);
    },
    {
      ready: { ready: 4, needed: 6, you: false },
      timing: { startedAt: 0, endsAt: Date.now() + 66_000, flipEndsAt: Date.now() + 6000 },
    },
  );

test("after the accept phase: each card you sent, who it went to, and its stamp", () => {
  show(results());
  expect(screen.getByRole("heading", { name: "Cards you sent" })).toBeTruthy();
  const list = screen.getByRole("list", { name: "Cards you sent" });
  expect(within(list).getAllByRole("listitem").map((line) => line.getAttribute("aria-label"))).toEqual([
    "You and me? to Ben: accepted",
    "I'm out. to Cy: the link is over",
    "Movie night? to Di: they left the game",
    "Paint night? to Ed: rejected",
  ]);
  expect(list.textContent).toContain("Accepted");
  expect(list.textContent).toContain("Link over");
  expect(list.textContent).toContain("Left");
  expect(list.textContent).toContain("Rejected");
  // Nothing about the cards sent to you: Ben's "Dinner out?" is not here.
  expect(document.body.textContent).not.toContain("Dinner out?");
  expect(document.body.textContent).not.toContain("Flo");
  // The discussion's timer waits: it shows its full time.
  expect(screen.getByRole("timer").textContent).toBe("1:00");
});

const onResults = () => screen.queryByRole("button", { name: "Skip to the board" }) !== null;

test("only Skip to the board skips, on this phone only: not a tap elsewhere, nor a key", () => {
  const wire = fakeWire();
  show(results(), wire);
  expect(document.body.textContent).not.toMatch(/tap anywhere/i);
  fireEvent.click(screen.getByRole("heading", { name: "Cards you sent" }));
  fireEvent.click(document.body);
  for (const key of ["Escape", "Enter", " "]) fireEvent.keyDown(window, { key });
  expect(onResults()).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Skip to the board" }));
  expect(screen.getByRole("button", { name: "End discussion" })).toBeTruthy();
  expect(wire.asked).toEqual([]);
});

test("closing a panel there never skips: a tap outside, the X or Escape; then the timer does", () => {
  vi.useFakeTimers({ now: Date.now() });
  try {
    show(results());
    for (const opener of ["Your role", "Your Notes"]) {
      const closings = [
        () => fireEvent.click(screen.getByRole("dialog").parentElement!),
        () => fireEvent.click(screen.getByRole("button", { name: "Close" })),
        () => fireEvent.keyDown(document.activeElement!, { key: "Escape" }),
      ];
      for (const close of closings) {
        fireEvent.click(screen.getByRole("button", { name: opener }));
        expect(screen.getByRole("dialog")).toBeTruthy();
        close();
        expect(screen.queryByRole("dialog")).toBeNull();
        expect(onResults()).toBe(true);
      }
    }
    act(() => vi.advanceTimersByTime(5900));
    expect(onResults()).toBe(true);
    act(() => vi.advanceTimersByTime(200));
    expect(screen.getByRole("button", { name: "End discussion" })).toBeTruthy();
  } finally {
    vi.useRealTimers();
  }
});

test("a menu or panel opened there stays open when the board takes over", () => {
  vi.useFakeTimers({ now: Date.now() });
  try {
    show(results());
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    expect(screen.getByRole("menu")).toBeTruthy();
    act(() => vi.advanceTimersByTime(6000));
    expect(screen.getByRole("button", { name: "End discussion" })).toBeTruthy();
    expect(screen.getByRole("menu")).toBeTruthy();
  } finally {
    vi.useRealTimers();
  }
});

test("with nothing sent: a short message, then the board", () => {
  vi.useFakeTimers({ now: Date.now() });
  try {
    show(results((g) => (g.history = g.history.filter((c) => c.from !== "p1"))));
    expect(screen.getByText("You didn’t send any cards")).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Cards you sent" })).toBeNull();
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByRole("button", { name: "End discussion" })).toBeTruthy();
    // And no "Cards you sent" on the board.
    expect(screen.queryByRole("button", { name: "Cards you sent" })).toBeNull();
  } finally {
    vi.useRealTimers();
  }
});

test("the board's Cards you sent opens this round's list again, closed by Escape or a tap outside", () => {
  show(results((g) => g.history.splice(3)));
  fireEvent.click(screen.getByRole("button", { name: "Skip to the board" }));
  fireEvent.click(screen.getByRole("button", { name: "Cards you sent" }));
  const dialog = screen.getByRole("dialog", { name: "Cards you sent" });
  expect(within(dialog).getAllByRole("listitem").map((l) => l.getAttribute("aria-label"))).toEqual([
    "You and me? to Ben: accepted",
  ]);
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Cards you sent" }));
  fireEvent.click(screen.getByRole("dialog").parentElement!);
  expect(screen.queryByRole("dialog")).toBeNull();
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
      // Long enough ago that every role is up.
      sectionStartedAt: Date.now() - 60_000,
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
  // The true pair, with Ben marked as gone; each hostile role under its print.
  expect(screen.getByText("Ana ♥ Ben")).toBeTruthy();
  expect(document.querySelector('[data-print="p2"]')?.textContent).toContain("left the game");
  expect(document.querySelector('[data-print="p1"]')?.textContent).not.toContain("left the game");
  const roleOf = (id: string) =>
    document.querySelector(`[data-print="${id}"]`)?.parentElement?.querySelector("[data-role-label]")?.textContent;
  expect(roleOf("p3")).toBe("Sidechick");
  expect(roleOf("p4")).toBe("Heartbreaker");
  expect(text).toContain("The host ended the game, so nobody wins.");
  expect(text).not.toMatch(/Win|Lose/);
  expect(screen.getByRole("button", { name: "Play again" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Leave" })).toBeTruthy();
});

test("End game: Play again and Leave come once the roles are all up", () => {
  vi.useFakeTimers({ now: Date.now() });
  try {
    show(
      sampleView({
        stage: "endedEarly",
        sectionStartedAt: Date.now(),
        endedEarly: {
          leftPlayerIds: [],
          roles: { truePairs: [["p1", "p2"]], sidechicks: ["p3"], heartbreakers: ["p4"] },
        },
      }),
    );
    expect(screen.queryByRole("button", { name: "Play again" })).toBeNull();
    // The lights, then three reveals of two seconds.
    act(() => vi.advanceTimersByTime(2200 + 3 * 2000 + 50));
    expect(screen.getByRole("button", { name: "Play again" })).toBeTruthy();
  } finally {
    vi.useRealTimers();
  }
});
