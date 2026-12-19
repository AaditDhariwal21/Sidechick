import type { RevealData, RevealStep, RoomView } from "@sidechick/shared";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { REVEAL_TIMINGS as T } from "../../../game/revealConfig";
import { GameProvider } from "../../../state/context";
import { createSession } from "../../../state/session";
import { createGameStore } from "../../../state/store";
import { AVATAR, fakeMemory, fakeWire, sampleGame, sampleView } from "../../../state/testing";
import { Game } from "../Game";

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
vi.stubGlobal("CSS", { escape: (text: string) => text });
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const NAMES = ["Ana", "Ben", "Cy", "Di", "Ed", "Flo", "Gus", "Hal"];
const PLAYERS = NAMES.map((name, i) => ({
  id: `p${i + 1}`,
  name,
  avatar: AVATAR,
  connected: true,
  isBot: false,
}));

/** An 8-player game: three true pairs, a Sidechick (p7) and a Heartbreaker (p8). */
function game(change: (d: RevealData) => void = () => {}): RevealData {
  const data: RevealData = {
    leftPlayerIds: [],
    roles: { truePairs: [["p1", "p2"], ["p3", "p4"], ["p5", "p6"]], sidechicks: ["p7"], heartbreakers: ["p8"] },
    pairChecks: [
      { players: ["p1", "p2"], status: "together" },
      { players: ["p3", "p4"], status: "split_up" },
      { players: ["p5", "p6"], status: "never_linked" },
    ],
    sidechickResults: [{ playerId: "p7", won: true, hooked: [{ playerId: "p3", partnerId: "p4" }] }],
    heartbreakerResults: [
      { playerId: "p8", won: true, victims: ["p4", "p5", "p6"], target: 3, linksStanding: ["p2"] },
    ],
    finalMap: { meters: [], links: [["p1", "p2"]] },
    verdicts: [],
  };
  change(data);
  return data;
}

/** What the server sends at `step`. */
function viewAt(
  step: RevealStep,
  data: RevealData,
  { since = 600_000, host = true }: { since?: number; host?: boolean } = {},
): RoomView {
  const g = sampleGame("committed", 10);
  g.phase = "ended";
  g.players = NAMES.map((name, i) => ({
    id: `p${i + 1}`,
    name,
    active: !data.leftPlayerIds.includes(`p${i + 1}`),
  }));
  g.reveal = {
    step,
    leftPlayerIds: data.leftPlayerIds,
    roles: data.roles,
    pairChecks: step >= 2 ? data.pairChecks : null,
    sidechickResults: step >= 3 ? data.sidechickResults : null,
    heartbreakerResults: step >= 4 ? data.heartbreakerResults : null,
    personal: null,
  };
  return sampleView({
    stage: "reveal",
    game: g,
    players: PLAYERS,
    hostId: host ? "p1" : "p2",
    serverNow: Date.now(),
    sectionStartedAt: Date.now() - since,
  });
}

function show(view: RoomView) {
  const wire = fakeWire();
  const store = createGameStore({ view });
  const result = render(
    <GameProvider store={store} session={createSession(wire, store, fakeMemory())}>
      <Game view={view} />
    </GameProvider>,
  );
  const update = (next: RoomView) => {
    store.setState({ view: next });
    result.rerender(
      <GameProvider store={store} session={createSession(wire, store, fakeMemory())}>
        <Game view={next} />
      </GameProvider>,
    );
  };
  return { wire, update };
}

const count = (selector: string) => document.querySelectorAll(selector).length;
const texts = (selector: string) =>
  [...document.querySelectorAll(selector)].map((e) => e.textContent?.trim());

describe("secrecy", () => {
  test("no section shows before the host reaches it, even with every section's time long past", () => {
    const data = game();
    show(viewAt(1, data));
    expect(count("[data-pair-label]")).toBe(3);
    expect(count("[data-role-label]")).toBe(2);
    for (const later of ["[data-pair-check]", "[data-hooked]", "[data-verdict]", "[data-count]", "[data-victim]", "[data-standing]"])
      expect(count(later)).toBe(0);
    expect(document.body.textContent).not.toMatch(/Together|Split up|Never linked|Win|Lose|Hooked/);
    cleanup();

    show(viewAt(2, data));
    expect(texts("[data-pair-check]")).toEqual(["Together", "Split up", "Never linked"]);
    for (const later of ["[data-hooked]", "[data-verdict]", "[data-count]", "[data-victim]"])
      expect(count(later)).toBe(0);
    cleanup();

    show(viewAt(3, data));
    expect(texts("[data-hooked]")).toEqual(["Hooked: Cy"]);
    expect(texts("[data-verdict]")).toEqual(["Win"]);
    for (const later of ["[data-count]", "[data-victim]", "[data-standing]"]) expect(count(later)).toBe(0);
    cleanup();

    show(viewAt(4, data));
    expect(texts("[data-verdict]")).toEqual(["Win", "Win"]);
    expect(count("[data-victim]")).toBe(3);
  });

  test("within a section, each thing waits for its moment", () => {
    vi.useFakeTimers({ now: Date.now() });
    show(viewAt(2, game(), { since: 0 }));
    expect(count("[data-pair-check]")).toBe(0);
    act(() => vi.advanceTimersByTime(T.pan + T.pairStamp + 10));
    expect(texts("[data-pair-check]")).toEqual(["Together"]);
    act(() => vi.advanceTimersByTime(T.perPair));
    expect(texts("[data-pair-check]")).toEqual(["Together", "Split up"]);
  });
});

describe("in sync", () => {
  test("a phone that arrives mid-section shows what the others show by then", () => {
    // Two pairs up, the third not yet.
    show(viewAt(1, game(), { since: T.lightsUp + 1 * T.perRole + 10 }));
    expect(texts("[data-pair-label]")).toEqual(["Ana ♥ Ben", "Cy ♥ Di"]);
    expect(count("[data-role-label]")).toBe(0);
  });

  test("what already happened shows without its animation; what is happening joins part way", () => {
    // The clock stands still, so the check does not depend on how busy the machine is.
    vi.useFakeTimers({ now: Date.now() });
    show(viewAt(1, game(), { since: T.lightsUp + 2 * T.perRole + 200 }));
    const items = [...document.querySelectorAll("[data-pair-label]")].map((e) => e.closest(".reveal-item")!);
    // The latest started 200 ms ago: it plays on from there.
    expect((items.at(-1) as HTMLElement).style.getPropertyValue("--delay")).toBe("-200ms");
  });
});

describe("Next", () => {
  test("only the host has it, only once the section has played, and a double tap sends one", async () => {
    vi.useFakeTimers({ now: Date.now() });
    const { wire } = show(viewAt(1, game(), { since: 0 }));
    const next = screen.getByRole("button", { name: "Next" }) as HTMLButtonElement;
    expect(next.disabled).toBe(true);
    // The lights, then three pairs, a Sidechick and a Heartbreaker.
    act(() => vi.advanceTimersByTime(T.lightsUp + 5 * T.perRole - 100));
    expect(next.disabled).toBe(true);
    act(() => vi.advanceTimersByTime(200));
    expect(next.disabled).toBe(false);
    await act(async () => {
      fireEvent.click(next);
      fireEvent.click(next);
    });
    expect(wire.asked).toEqual([{ name: "reveal:next", payload: { step: 1 } }]);
  });

  test("other phones are told who controls it; a new host gets the button", () => {
    const data = game();
    const { update } = show(viewAt(2, data, { host: false }));
    expect(screen.getByText("Host controls the reveal")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
    update({ ...viewAt(2, data, { host: false }), hostId: "p1" });
    expect(screen.getByRole("button", { name: "Next" })).toBeTruthy();
    expect(screen.queryByText("Host controls the reveal")).toBeNull();
  });
});

describe("every outcome", () => {
  test("the pair check: a whole thread, a snapped one, none, and a pair someone left", () => {
    const data = game((d) => {
      d.leftPlayerIds = ["p6"];
      d.pairChecks[2]!.status = "left_game";
    });
    show(viewAt(2, data));
    expect(texts("[data-pair-check]")).toEqual(["Together", "Split up", "Left the game"]);
    // A drawn thread for Together, two loose ends for Split up, nothing for the rest.
    expect(count(".reveal-strings mask")).toBe(1);
    expect(count(".reveal-snap path")).toBeGreaterThan(0);
    expect(document.querySelector('[data-print="p6"]')?.textContent).toContain("left the game");
  });

  test("a pair that was never linked: a neutral stamp and no thread", () => {
    show(viewAt(2, game((d) => (d.pairChecks = [{ players: ["p1", "p2"], status: "never_linked" }]))));
    expect(texts("[data-pair-check]")).toEqual(["Never linked"]);
    expect(count(".reveal-strings mask")).toBe(0);
    expect(count(".reveal-snap")).toBe(0);
  });

  test.each([
    [0, [], "Lose"],
    [2, ["Hooked: Ana", "Hooked: Cy"], "Win"],
    [3, ["Hooked: Ana", "Hooked: Cy", "Hooked: Ed"], "Win"],
  ])("the Sidechick hooking %i: a thread and a note each, then the stamp", (n, notes, stamp) => {
    const hooked = ["p1", "p3", "p5"].slice(0, n).map((playerId) => ({ playerId, partnerId: "p2" }));
    show(viewAt(3, game((d) => (d.sidechickResults = [{ playerId: "p7", won: n > 0, hooked }]))));
    expect(texts("[data-hooked]")).toEqual(notes);
    expect(count(".reveal-strings mask")).toBe(n + 1); // and Together's, from section 2
    expect(texts("[data-verdict]")).toEqual([stamp]);
    expect(count("[data-hooked-nobody]")).toBe(n === 0 ? 1 : 0);
  });

  test("a Sidechick who left: marked, with no verdict", () => {
    show(
      viewAt(
        3,
        game((d) => {
          d.leftPlayerIds = ["p7"];
          d.sidechickResults = [{ playerId: "p7", won: null, hooked: [] }];
        }),
      ),
    );
    expect(texts("[data-verdict]")).toEqual(["Left the game"]);
    expect(count("[data-hooked-nobody]")).toBe(0);
    expect(document.body.textContent).not.toMatch(/Win|Lose/);
  });

  test("a Heartbreaker winning: every victim with a broken heart, the full count, then links standing", () => {
    show(viewAt(4, game()));
    expect(count("[data-victim]")).toBe(3);
    expect(count(".reveal-broken")).toBe(3);
    expect(screen.getByLabelText("3 of 3 hearts broken")).toBeTruthy();
    expect(texts("[data-verdict]").at(-1)).toBe("Win");
    expect(texts("[data-standing]")).toEqual(["still linked (doesn't count)"]);
  });

  test("a Heartbreaker losing, with the count part full and no links standing", () => {
    show(
      viewAt(
        4,
        game((d) => {
          d.heartbreakerResults = [{ playerId: "p8", won: false, victims: ["p4"], target: 3, linksStanding: [] }];
        }),
      ),
    );
    expect(screen.getByLabelText("1 of 3 hearts broken")).toBeTruthy();
    expect(texts("[data-verdict]").at(-1)).toBe("Lose");
    expect(count("[data-standing]")).toBe(0);
  });

  test("the count fills one victim at a time", () => {
    vi.useFakeTimers({ now: Date.now() });
    show(viewAt(4, game(), { since: 0 }));
    const first = T.arrowOn + T.lead + T.heartbreakerIn;
    act(() => vi.advanceTimersByTime(first + 10));
    expect(screen.getByLabelText("1 of 3 hearts broken")).toBeTruthy();
    act(() => vi.advanceTimersByTime(T.perVictim));
    expect(screen.getByLabelText("2 of 3 hearts broken")).toBeTruthy();
    expect(count("[data-verdict]")).toBe(1); // only the Sidechick's, from section 3
  });

  test("two Heartbreakers in an odd room, each in their own area", () => {
    const data = game((d) => {
      d.roles.heartbreakers = ["p8", "p6"];
      d.heartbreakerResults = [
        { playerId: "p8", won: true, victims: ["p4", "p5", "p1"], target: 3, linksStanding: [] },
        { playerId: "p6", won: false, victims: [], target: 3, linksStanding: ["p2"] },
      ];
    });
    show(viewAt(4, data));
    expect(document.querySelector('[data-panel="heartbreaker0"]')?.textContent).toContain("Heartbreaker 1 of 2");
    expect(document.querySelector('[data-panel="heartbreaker1"] [data-verdict]')?.textContent).toBe("Lose");
    expect(document.querySelector('[data-panel="heartbreaker0"] [data-verdict]')?.textContent).toBe("Win");
  });

  test("a Heartbreaker who left: marked, with no count and no verdict", () => {
    show(
      viewAt(
        4,
        game((d) => {
          d.leftPlayerIds = ["p8"];
          d.heartbreakerResults = [{ playerId: "p8", won: null, victims: ["p4"], target: 3, linksStanding: [] }];
        }),
      ),
    );
    expect(count("[data-count]")).toBe(0);
    expect(count("[data-victim]")).toBe(0);
    expect(document.querySelector('[data-panel="heartbreaker0"] [data-verdict]')?.textContent).toBe("Left the game");
  });
});
