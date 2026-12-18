// "I'm out." is seen by its receiver from the accept phase, and by nobody else
// before the round is resolved. It still takes effect only then.

import type { InboxCard, PlayerView } from "@sidechick/shared";
import { describe, expect, test } from "vitest";
import type { GameState } from "./state.js";
import { accept, activity, atRound, breakUp, END_ACCEPT, END_SEND, fixedGame, refusal, reject, run, withPair, withVictims } from "./testing.js";
import { getPlayerView } from "./view.js";

const EVERYONE = ["ann", "bo", "cat", "dan", "eve", "fay", "sid", "hal"];

function view(state: GameState, id: string): PlayerView {
  const result = getPlayerView(state, id);
  if (!result) throw new Error(`No view for ${id}`);
  return result;
}

const breakupFrom = (from: string): InboxCard => ({
  from,
  card: { kind: "breakup" },
  response: null,
  automatic: false,
});

/** Hal, a Heartbreaker, is linked with Cat at the heartbreak line and ends it. */
function sending(round = 4): GameState {
  let state = atRound(fixedGame(), round);
  state = withPair(state, "cat", "hal", 70, true);
  state = withPair(state, "ann", "bo", 40);
  return run(state, breakUp("hal", "cat"), activity("ann", "bo"));
}
const accepting = (round = 4) => run(sending(round), END_SEND);

/** Every card anyone but `id` could read in their view. */
const seenBy = (state: GameState, id: string) => {
  const own = view(state, id);
  return [...own.inbox.map((c) => c.card.kind), ...own.history.map((c) => `${c.from}>${c.to}`)];
};

describe("in the send phase", () => {
  test("only the sender sees the breakup", () => {
    const state = sending();
    expect(view(state, "hal").history.map((c) => `${c.from}>${c.to} ${c.card.kind}`)).toEqual([
      "hal>cat breakup",
    ]);
    for (const id of EVERYONE.filter((id) => id !== "hal")) {
      expect(view(state, id).inbox).toEqual([]);
      expect(seenBy(state, id)).not.toContain("hal>cat");
    }
  });
});

describe("in the accept phase", () => {
  test("the receiver sees it among their cards, with nothing to answer", () => {
    expect(view(accepting(), "cat").inbox).toEqual([breakupFrom("hal")]);
  });

  test("nobody else sees it", () => {
    for (const id of EVERYONE.filter((id) => id !== "cat" && id !== "hal")) {
      expect(view(accepting(), id).inbox.some((c) => c.card.kind === "breakup")).toBe(false);
      expect(seenBy(accepting(), id)).not.toContain("hal>cat");
    }
  });

  test("it says nothing about the sender's role or a heartbreak", () => {
    const card = view(accepting(), "cat").inbox[0];
    expect(Object.keys(card ?? {}).sort()).toEqual(["automatic", "card", "from", "response"]);
    // A Committed player's breakup looks exactly the same.
    const plain = run(
      withPair(atRound(fixedGame(), 4), "ann", "cat", 70, true),
      breakUp("ann", "cat"),
      END_SEND,
    );
    expect(view(plain, "cat").inbox).toEqual([breakupFrom("ann")]);
  });

  test("it changes nothing until the round is resolved", () => {
    const before = view(sending(), "cat");
    const during = view(accepting(), "cat");
    expect(during.meters).toEqual(before.meters);
    expect(during.self.links).toEqual(["hal"]);
    expect(view(accepting(), "hal").self.links).toEqual(["cat"]);
    expect(view(accepting(), "hal").self.victimProgress?.victims).toEqual([]);
    expect(during.board).toBeNull();
  });

  test("it cannot be answered", () => {
    expect(refusal(accepting(), accept("cat", "hal"))).toBe("no_such_card");
    expect(refusal(accepting(), reject("cat", "hal"))).toBe("no_such_card");
  });

  test("it does not count as a card left to answer", () => {
    const state = run(accepting(), accept("bo", "ann"));
    expect(view(state, "cat").inbox.filter((c) => c.response === null && c.card.kind !== "breakup")).toEqual([]);
  });
});

describe("once the round is resolved", () => {
  test("it takes effect as before: -20, no link, and a victim", () => {
    const state = run(accepting(), END_ACCEPT);
    expect(view(state, "cat").self.links).toEqual([]);
    expect(view(state, "cat").meters).toContainEqual({ players: ["cat", "hal"], meter: 50 });
    expect(view(state, "hal").self.victimProgress?.victims).toEqual(["cat"]);
    expect(view(state, "cat").inbox).toEqual([]);
    expect(view(state, "cat").history.map((c) => `${c.from}>${c.to} ${c.outcome}`)).toEqual([
      "hal>cat applied",
    ]);
  });
});

describe("two players ending it with each other", () => {
  const both = () =>
    run(
      withPair(atRound(fixedGame(), 4), "ann", "bo", 60, true),
      breakUp("ann", "bo"),
      breakUp("bo", "ann"),
      END_SEND,
    );

  test("each sees the other's card", () => {
    expect(view(both(), "ann").inbox).toEqual([breakupFrom("bo")]);
    expect(view(both(), "bo").inbox).toEqual([breakupFrom("ann")]);
  });

  test("it still counts once", () => {
    expect(view(run(both(), END_ACCEPT), "ann").meters).toContainEqual({
      players: ["ann", "bo"],
      meter: 40,
    });
  });
});

describe("round 10", () => {
  test("the receiver sees it in the accept phase, and the result stays hidden after", () => {
    const state = withVictims(accepting(10), "hal", []);
    expect(view(state, "cat").inbox).toEqual([breakupFrom("hal")]);
    const over = run(state, END_ACCEPT);
    expect(over.phase).toBe("ended");
    // Until the reveal, the view is the one from before the results.
    const hidden = view(over, "cat");
    expect(hidden.inbox).toEqual([]);
    expect(hidden.self.links).toEqual(["hal"]);
    expect(hidden.meters).toEqual(view(state, "cat").meters);
  });
});
