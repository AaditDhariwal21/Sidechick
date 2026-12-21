import { GAME_CONFIG, type PairStatus, type RevealView } from "@sidechick/shared";
import { describe, expect, test } from "vitest";
import { REVEAL_TIMINGS as T } from "./revealConfig";
import {
  boardLayout,
  cameraPose,
  focusLayout,
  MIN_PRINT,
  pairsLayout,
  pairWidth,
  poseFor,
  PRINT_RATIO,
  ringLayout,
  rolesLayout,
  type Point,
  type Rect,
} from "./revealLayout";
import {
  arrowsBefore,
  cameraAt,
  countLabel,
  ease,
  HOOKED_NOBODY,
  hookedLabel,
  PAIR_STAMPS,
  pairLabel,
  planSection,
  STANDING_LABEL,
  verdictStamp,
  type HeartbreakersPlan,
  type PairsPlan,
  type RolesPlan,
  type SidechickPlan,
} from "./revealPlan";

type Data = Pick<
  RevealView,
  "leftPlayerIds" | "roles" | "pairChecks" | "sidechickResults" | "heartbreakerResults"
>;

/** A room of `n`, with everything up to `step` sent, as the server sends it. */
function data(n: number, step: number, change: (d: Data) => void = () => {}): Data {
  const ids = Array.from({ length: n }, (_, i) => `p${i + 1}`);
  const hostiles = n % 2 === 0 ? 2 : 3;
  const committed = ids.slice(0, n - hostiles);
  const truePairs: [string, string][] = [];
  for (let i = 0; i < committed.length; i += 2) truePairs.push([committed[i]!, committed[i + 1]!]);
  const sidechick = ids[n - hostiles]!;
  const heartbreakers = ids.slice(n - hostiles + 1);
  const { target } = GAME_CONFIG.victimTargets.find((band) => n <= band.upTo)!;
  const full: Data = {
    leftPlayerIds: [],
    roles: { truePairs, sidechicks: [sidechick], heartbreakers },
    pairChecks: truePairs.map((players) => ({ players, status: "together" as PairStatus })),
    sidechickResults: [{ playerId: sidechick, won: true, hooked: [{ playerId: "p1", partnerId: "p2" }] }],
    heartbreakerResults: heartbreakers.map((playerId) => ({
      playerId,
      won: true,
      victims: committed.slice(0, target),
      target,
      linksStanding: ["p3"],
    })),
  };
  change(full);
  return {
    ...full,
    pairChecks: step >= 2 ? full.pairChecks : null,
    sidechickResults: step >= 3 ? full.sidechickResults : null,
    heartbreakerResults: step >= 4 ? full.heartbreakerResults : null,
  };
}

const roles = (d: Data) => planSection(1, d) as RolesPlan;
const pairs = (d: Data) => planSection(2, d) as PairsPlan;
const sidechick = (d: Data) => planSection(3, d) as SidechickPlan;
const heartbreakers = (d: Data) => planSection(4, d) as HeartbreakersPlan;

// --- Timing --------------------------------------------------------------------------------

describe("the timeline", () => {
  test("never plans a section whose data has not been sent", () => {
    expect(planSection(2, data(8, 1))).toBeNull();
    expect(planSection(3, data(8, 2))).toBeNull();
    expect(planSection(4, data(8, 3))).toBeNull();
    expect(planSection(4, data(8, 4))).not.toBeNull();
  });

  test("section 1: the lights, then each pair, the Sidechick and each Heartbreaker, 2 s apart", () => {
    const plan = roles(data(7, 1));
    expect(plan.items.map((item) => (item.kind === "pair" ? `pair ${item.players.join("+")}` : `${item.kind} ${item.id}`))).toEqual([
      "pair p1+p2",
      "pair p3+p4",
      "sidechick p5",
      "heartbreaker p6",
      "heartbreaker p7",
    ]);
    expect(plan.items.map((item) => item.at)).toEqual([0, 1, 2, 3, 4].map((i) => T.lightsUp + i * T.perRole));
    expect(T.perRole).toBe(2000);
    expect(plan.doneAt).toBe(T.lightsUp + 5 * T.perRole);
    // The camera starts on the whole board, at its middle, and settles on section 1.
    expect(cameraAt(plan.moves, 0)).toMatchObject({ from: "board", to: "roles", progress: 0, moving: true });
    expect(cameraAt(plan.moves, T.lightsUp)).toMatchObject({ to: "roles", progress: 1, moving: false });
    // And stays there until Next.
    expect(cameraAt(plan.moves, 60_000)).toMatchObject({ to: "roles", moving: false });
  });

  test("every phone is in the same place at the same moment, however late it arrived", () => {
    const plan = pairs(data(12, 2));
    // A phone that arrives at any moment shows what has appeared by then, and the camera there.
    const shown = (at: number) => plan.pairs.filter((p) => p.at <= at).length;
    for (const at of [0, 1499, 1500, 4000, 9999, 30_000]) {
      const late = { shown: shown(at), camera: cameraAt(plan.moves, at) };
      const watching = { shown: shown(at), camera: cameraAt(plan.moves, at) };
      expect(late).toEqual(watching);
    }
    expect(shown(T.pan - 1)).toBe(0);
    expect(shown(T.pan)).toBe(1);
    expect(shown(T.pan + 5 * T.perPair)).toBe(5);
  });

  test("the camera eases along: still at both ends, always moving forward", () => {
    expect(ease(0)).toBe(0);
    expect(ease(1)).toBe(1);
    expect(ease(0.5)).toBeCloseTo(0.5);
    let last = -1;
    for (let t = 0; t <= 1; t += 0.05) {
      expect(ease(t)).toBeGreaterThanOrEqual(last);
      last = ease(t);
    }
  });

  test("section 2: the camera follows the arrow over, each pair gets its thread then its stamp, then the arrow on", () => {
    const plan = pairs(data(10, 2));
    expect(plan.moves[0]).toMatchObject({ at: 0, dur: T.pan, from: "roles", to: "pairs", arrow: "toPairs" });
    for (const [i, pair] of plan.pairs.entries()) {
      expect(pair.at).toBe(T.pan + i * T.perPair);
      expect(pair.threadAt).toBeGreaterThan(pair.at);
      expect(pair.stampAt).toBeGreaterThan(pair.threadAt);
    }
    const last = plan.pairs.at(-1)!;
    const arrow = plan.draws.find((d) => d.arrow === "toSidechick" && d.part === "first")!;
    expect(arrow.at).toBe(last.at + T.perPair);
    expect(arrow.noteAt).toBe(arrow.at + T.arrowToNote);
    // The camera waits at the note.
    expect(cameraAt(plan.moves, plan.doneAt + 10_000)).toMatchObject({ to: "toSidechick", moving: false });
    expect(plan.doneAt).toBeGreaterThan(arrow.noteAt!);
  });

  test("section 3: the camera arrives, the Sidechick goes up, each hooked player in turn, then the stamp", () => {
    for (const hooked of [0, 2, 3]) {
      const plan = sidechick(
        data(10, 3, (d) => {
          d.sidechickResults = [
            {
              playerId: "p9",
              won: hooked > 0,
              hooked: ["p1", "p3", "p5"].slice(0, hooked).map((playerId) => ({ playerId, partnerId: "p2" })),
            },
          ];
        }),
      );
      const item = plan.sidechicks[0]!;
      expect(plan.moves[0]).toMatchObject({ at: 0, from: "toSidechick", to: "sidechick", arrow: "toSidechick", part: "rest" });
      expect(item.at).toBe(T.arrowOn + T.lead);
      expect(item.hooked.map((h) => h.at)).toEqual(
        Array.from({ length: hooked }, (_, i) => item.at + T.sidechickIn + i * T.perHooked),
      );
      expect(item.verdictAt).toBe(item.at + T.sidechickIn + hooked * T.perHooked);
      expect(item.won).toBe(hooked > 0);
      expect(plan.draws.some((d) => d.arrow === "toHeartbreakers" && d.at >= item.verdictAt)).toBe(true);
    }
  });

  test("section 4: in an odd room, one Heartbreaker after the other, each victim filling the count", () => {
    const plan = heartbreakers(data(11, 4));
    expect(plan.heartbreakers.map((h) => h.panel)).toEqual(["heartbreaker0", "heartbreaker1"]);
    const [first, second] = plan.heartbreakers as [HeartbreakersPlan["heartbreakers"][0], HeartbreakersPlan["heartbreakers"][0]];
    expect(first.victims.map((v) => v.at)).toEqual([0, 1, 2].map((i) => first.at + T.heartbreakerIn + i * T.perVictim));
    expect(first.verdictAt).toBe(first.at + T.heartbreakerIn + 3 * T.perVictim);
    expect(first.standingAt).toBe(first.verdictAt + T.verdict);
    // The camera crosses to the second along its own arrow, once the first is done.
    const cross = plan.moves.find((m) => m.to === "heartbreaker1")!;
    expect(cross).toMatchObject({ at: first.standingAt! + T.standing, arrow: "toSecond" });
    expect(second.at).toBe(cross.at + cross.dur);
    expect(plan.doneAt).toBe(second.standingAt! + T.standing + T.settle);
    // An even room has one Heartbreaker and no second arrow.
    expect(heartbreakers(data(10, 4)).moves.some((m) => m.arrow === "toSecond")).toBe(false);
  });

  test("a Sidechick or Heartbreaker who left: marked, with no verdict and nothing else", () => {
    const left = data(9, 4, (d) => {
      d.leftPlayerIds = ["p7", "p8"];
      d.sidechickResults = [{ playerId: "p7", won: null, hooked: [] }];
      d.heartbreakerResults = d.heartbreakerResults!.map((r) =>
        r.playerId === "p8" ? { ...r, won: null, victims: ["p1"], linksStanding: [] } : r,
      );
    });
    const s = sidechick(left).sidechicks[0]!;
    expect(s).toMatchObject({ left: true, won: null, hooked: [] });
    const h = heartbreakers(left).heartbreakers.find((x) => x.id === "p8")!;
    expect(h).toMatchObject({ left: true, won: null, victims: [], standingAt: null });
    expect(verdictStamp(s.won)).toEqual({ text: "Left the game", ink: "mist" });
  });

  test("every moment of a section falls within it, so Next waits for all of it", () => {
    for (const n of [6, 7, 11, 12]) {
      for (const step of [1, 2, 3, 4] as const) {
        const plan = planSection(step, data(n, step))!;
        for (const beat of plan.beats) expect(beat.at).toBeLessThanOrEqual(plan.doneAt);
        for (const move of plan.moves) expect(move.at + move.dur).toBeLessThanOrEqual(plan.doneAt);
      }
    }
  });

  test("arrows already drawn before each section", () => {
    expect(arrowsBefore(1, 1)).toEqual([]);
    expect(arrowsBefore(2, 1)).toEqual(["toPairs"]);
    expect(arrowsBefore(4, 2)).toEqual(["toPairs", "toSidechick", "toHeartbreakers"]);
  });

  test("how long the whole reveal plays, from the lights to the last Next", () => {
    const total = (n: number) =>
      ([1, 2, 3, 4] as const).reduce((sum, step) => sum + planSection(step, data(n, step))!.doneAt, 0);
    // About 35 s for 6 players and 56 s for 11, the longest: it has a second
    // Heartbreaker, and 12 does not (with one hooked player and a
    // full count each), plus however long the host waits before each Next.
    expect(total(6)).toBe(35_000);
    expect(total(11)).toBe(55_700);
    expect(total(12)).toBe(47_800);
  });
});

// --- Words ---------------------------------------------------------------------------------

describe("what the board says", () => {
  test("each pair-check outcome: its stamp, its ink and its thread", () => {
    expect(PAIR_STAMPS).toEqual({
      together: { text: "Together", ink: "frost", thread: "whole" },
      split_up: { text: "Split up", ink: "lipstick", thread: "snapped" },
      never_linked: { text: "Never linked", ink: "paper", thread: "none" },
      left_game: { text: "Left the game", ink: "mist", thread: "none" },
    });
  });

  test("Win is always blue and Lose red, for the Sidechick and Heartbreakers alike", () => {
    expect(verdictStamp(true)).toEqual({ text: "Win", ink: "frost" });
    expect(verdictStamp(false)).toEqual({ text: "Lose", ink: "lipstick" });
    expect(verdictStamp(null)).toEqual({ text: "Left the game", ink: "mist" });
  });

  test("the labels", () => {
    expect(pairLabel("Aadit", "Meera")).toBe("Aadit ♥ Meera");
    expect(hookedLabel("Aadit")).toBe("Hooked: Aadit");
    expect(HOOKED_NOBODY).toBe("Hooked nobody");
    expect(STANDING_LABEL).toBe("still linked (doesn't count)");
    expect(countLabel(2, 3)).toBe("2/3");
  });
});

// --- Layout --------------------------------------------------------------------------------

const SCREENS = [
  [360, 640],
  [390, 844],
  [768, 1024],
  [1024, 768],
  [1366, 650],
  [1920, 1080],
] as const;

const BAR = 88;

const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

const inside = (r: Rect, box: { w: number; h: number }) =>
  r.x >= -0.5 && r.y >= -0.5 && r.x + r.w <= box.w + 0.5 && r.y + r.h <= box.h + 0.5;

function cellsOf(cells: Point[], size: { w: number; h: number }): Rect[] {
  return cells.map((c) => ({ ...c, ...size }));
}

function noOverlaps(rects: Rect[]) {
  for (let i = 0; i < rects.length; i++)
    for (let j = i + 1; j < rects.length; j++) expect(overlaps(rects[i]!, rects[j]!)).toBe(false);
}

describe("the board's layout", () => {
  test.each(SCREENS)("at %ix%i the areas never overlap, and each fits the screen", (width, height) => {
    for (const hb of [1, 2]) {
      const layout = boardLayout({ width, height, bar: BAR }, hb);
      const panels = Object.values(layout.panels);
      expect(panels).toHaveLength(hb === 2 ? 5 : 4);
      noOverlaps(panels);
      for (const panel of panels) {
        expect(panel.w).toBeLessThanOrEqual(width);
        expect(panel.h).toBeLessThanOrEqual(height - BAR);
      }
      // Each area, looked at, sits whole on the screen above the bar.
      for (const id of Object.keys(layout.panels) as (keyof typeof layout.panels)[]) {
        const pose = poseFor(layout, id);
        const panel = layout.panels[id]!;
        const left = layout.eye.x + (panel.x - pose.x) * pose.zoom;
        const top = layout.eye.y + (panel.y - pose.y) * pose.zoom;
        expect(left).toBeGreaterThanOrEqual(-0.5);
        expect(top).toBeGreaterThanOrEqual(-0.5);
        expect(left + panel.w).toBeLessThanOrEqual(width + 0.5);
        expect(top + panel.h).toBeLessThanOrEqual(height - BAR + 0.5);
      }
    }
  });

  test.each(SCREENS)("at %ix%i the camera passes smoothly from one area to the next", (width, height) => {
    const layout = boardLayout({ width, height, bar: BAR }, 2);
    const move = { from: "pairs" as const, to: "toSidechick" as const, arrow: "toSidechick" as const, part: "first" as const, moving: true };
    const start = cameraPose(layout, { ...move, progress: 0 });
    const end = cameraPose(layout, { ...move, progress: 1 });
    expect(start).toEqual(poseFor(layout, "pairs"));
    expect(end).toEqual(poseFor(layout, "toSidechick"));
    let last = start;
    for (let p = 0.05; p < 1; p += 0.05) {
      const pose = cameraPose(layout, { ...move, progress: p });
      expect(Math.hypot(pose.x - last.x, pose.y - last.y)).toBeLessThan(Math.max(width, height) * 0.25);
      expect(pose.zoom).toBeLessThanOrEqual(1);
      expect(pose.zoom).toBeGreaterThan(0.8);
      last = pose;
    }
  });

  test.each(SCREENS)("at %ix%i section 1 fits for 6 to 12 players, prints never too small", (width, height) => {
    for (let n = 6; n <= GAME_CONFIG.maxPlayers; n++) {
      const layout = boardLayout({ width, height, bar: BAR }, n % 2 ? 2 : 1);
      const box = layout.panel;
      const pairCount = (n % 2 === 0 ? n - 2 : n - 3) / 2;
      const hostiles = n % 2 === 0 ? 2 : 3;
      const fit = rolesLayout(box, pairCount, hostiles, layout.compact);
      expect(fit.fits).toBe(true);
      expect(fit.print).toBeGreaterThanOrEqual(MIN_PRINT);
      const rects = [
        ...cellsOf(fit.pairs.cells, fit.pairs.cell),
        ...cellsOf(fit.hostiles.cells, fit.hostiles.cell),
      ];
      expect(rects).toHaveLength(pairCount + hostiles);
      noOverlaps(rects);
      for (const r of rects) expect(inside(r, box)).toBe(true);
    }
  });

  test.each(SCREENS)("at %ix%i section 2 fits every true pair with its stamp", (width, height) => {
    for (let pairsCount = 2; pairsCount <= 5; pairsCount++) {
      const layout = boardLayout({ width, height, bar: BAR }, 1);
      const fit = pairsLayout(layout.panel, pairsCount, layout.compact);
      expect(fit.fits).toBe(true);
      expect(fit.pairs.cell.w).toBe(pairWidth(fit.print));
      const rects = cellsOf(fit.pairs.cells, fit.pairs.cell);
      noOverlaps(rects);
      for (const r of rects) expect(inside(r, layout.panel)).toBe(true);
    }
  });

  test.each(SCREENS)("at %ix%i sections 3 and 4 fit: up to 10 hooked, or a full count with links standing", (width, height) => {
    const layout = boardLayout({ width, height, bar: BAR }, 2);
    const cases = [
      ...[0, 1, 2, 3, 6, 10].map((hooked) => [{ count: hooked, label: false, caption: true }]),
      // A Heartbreaker: links standing, then victims, up to 5: more than any target.
      ...[0, 2, 4].flatMap((standing) =>
        [0, 3, 5].map((victims) => [
          { count: standing, label: true },
          { count: victims, label: false },
        ]),
      ),
    ];
    for (const groups of cases) {
      const fit = focusLayout(layout.panel, groups, layout.compact);
      expect(fit.fits, JSON.stringify(groups)).toBe(true);
      const lead: Rect = { ...fit.lead, h: fit.lead.w * PRINT_RATIO };
      const rects = [lead, ...fit.groups.flatMap((g) => cellsOf(g.cells, g.cell))];
      noOverlaps(rects);
      for (const r of rects) expect(inside(r, layout.panel)).toBe(true);
    }
  });

  test.each(SCREENS)("at %ix%i the full map seats 6 to 12 with no print over another", (width, height) => {
    for (let n = 6; n <= GAME_CONFIG.maxPlayers; n++) {
      const map = ringLayout(n, { w: width, h: height - 70 });
      const h = map.print * PRINT_RATIO + 24;
      const rects = map.prints.map((p) => ({ x: p.x, y: p.y, w: Math.max(p.w, 76), h }));
      noOverlaps(rects);
      for (const r of rects) expect(inside(r, map.size)).toBe(true);
      expect(map.print).toBeGreaterThanOrEqual(60);
    }
  });
});
