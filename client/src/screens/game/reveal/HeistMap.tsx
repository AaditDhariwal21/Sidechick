// The final reveal: the heist map. The lights come up on a corkboard with an
// area for each section. Within a section everything plays by itself, on every
// phone at once; the host's Next moves the camera on to the next area. After
// End game the same board shows the roles only, with no wins or losses.

import type { PlayerId, RevealView, RoomView } from "@sidechick/shared";
import { useReducedMotion } from "motion/react";
import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { people, type Person } from "../../../game/players";
import { REVEAL_TIMINGS } from "../../../game/revealConfig";
import {
  arrowPart,
  arrowPath,
  boardLayout,
  cameraPose,
  cameraTransform,
  poseFor,
  type BoardLayout,
} from "../../../game/revealLayout";
import {
  ARROW_NOTES,
  arrowsBefore,
  cameraAt,
  PANEL_TITLES,
  planSection,
  type ArrowId,
  type Draw,
  type PanelId,
  type Section,
  type SectionPlan,
} from "../../../game/revealPlan";
import { serverTime } from "../../../net/clock";
import { useGame, useSession } from "../../../state/context";
import { errorMessage } from "../../../state/messages";
import { Button } from "../../../ui/Button";
import { AfterGame } from "../Ended";
import { useNotices } from "../GameShell";
import { Beat, ClockProvider, FINISHED, useElapsed, useStartedAt, type Clock } from "./clock";
import {
  HeartbreakerPanel,
  PairsPanel,
  RolesPanel,
  SidechickPanel,
  type Cast,
} from "./panels";

type Data = Pick<
  RevealView,
  "leftPlayerIds" | "roles" | "pairChecks" | "sidechickResults" | "heartbreakerResults"
>;

/** What this phone has been sent: the reveal so far, or End game's roles. */
function revealData(view: RoomView, ended: boolean): Data | null {
  if (ended)
    return view.endedEarly
      ? {
          ...view.endedEarly,
          pairChecks: null,
          sidechickResults: null,
          heartbreakerResults: null,
        }
      : null;
  return view.game?.reveal ?? null;
}

export function HeistMap({ view, ended = false }: { view: RoomView; ended?: boolean }) {
  const data = revealData(view, ended);
  if (!data) return null;
  const step = (ended ? 1 : Math.min(4, view.game?.reveal?.step ?? 1)) as Section;
  return <Board view={view} data={data} step={step} ended={ended} />;
}

function Board({
  view,
  data,
  step,
  ended,
}: {
  view: RoomView;
  data: Data;
  step: Section;
  ended: boolean;
}) {
  const offset = useGame((state) => state.offset);
  const reduced = useReducedMotion() ?? false;
  const screen = useRef<HTMLDivElement>(null);
  const size = useSize(screen);
  const startedAt = useStartedAt(view.sectionStartedAt, step, offset);

  // Each section reached so far. Later ones have no data, so no plan.
  const plans = useMemo(
    () =>
      ([1, 2, 3, 4] as const)
        .filter((section) => section <= step)
        .map((section) => planSection(section, data))
        .filter((plan): plan is SectionPlan => plan !== null),
    [data, step],
  );
  const plan = plans.at(-1)!;
  const elapsed = useElapsed(startedAt, offset, plan);
  const clock: Clock = { elapsed, startedAt, offset };
  const done = elapsed >= plan.doneAt;

  const all = people(view);
  const cast: Cast = {
    person: (id: PlayerId): Person =>
      all.get(id) ?? { id, name: "Someone", avatar: NOBODY, away: false },
    left: new Set(data.leftPlayerIds),
  };
  const heartbreakers = data.roles.heartbreakers.length;
  const wide = (size?.width ?? 0) >= 600;
  // The board keeps clear of the bar at the bottom: its measured height, or
  // a fair guess before it is measured.
  const barBox = useRef<HTMLDivElement>(null);
  const measured = useBarHeight(barBox);
  const bar = measured || (ended ? (wide ? 112 : 176) : 88);
  const layout = useMemo(
    () => size && boardLayout({ ...size, bar }, heartbreakers),
    [size, bar, heartbreakers],
  );
  const cork = size ? Math.max(size.width, size.height) : 0;
  const world = useRef<HTMLDivElement>(null);
  useCamera(world, layout, plan, startedAt, offset, reduced);

  const clockFor = (section: Section) => (section === step ? clock : FINISHED);

  return (
    <section className="reveal-screen" aria-label={ended ? "Who was who" : "The reveal"} data-section={step}>
      <div ref={screen} className="reveal-view">
        {layout && (
          <div ref={world} className="reveal-world">
            {/* The cork runs a screen past the areas, so a wide screen never sees its edge. */}
            <div
              className="reveal-cork"
              style={{
                left: layout.bounds.x - cork,
                top: layout.bounds.y - cork,
                width: layout.bounds.w + 2 * cork,
                height: layout.bounds.h + 2 * cork,
              }}
            />
            {!ended && (
              <Arrows layout={layout} plan={plan} clock={clock} step={step} heartbreakers={heartbreakers} />
            )}
            {(Object.keys(layout.panels) as PanelId[])
              .filter((id) => !ended || id === "roles")
              .map((id) => (
                <Panel
                  key={id}
                  id={id}
                  layout={layout}
                  title={panelTitle(id, heartbreakers)}
                >
                  {plans.map((section) => (
                    <ClockProvider key={section.section} value={clockFor(section.section)}>
                      <PanelContent id={id} plan={section} layout={layout} cast={cast} />
                    </ClockProvider>
                  ))}
                </Panel>
              ))}
          </div>
        )}
        {step === 1 && (
          <ClockProvider value={clock}>
            <Beat at={0} className="reveal-lights" style={{ "--dur": `${REVEAL_TIMINGS.lightsUp}ms` } as CSSProperties} />
          </ClockProvider>
        )}
      </div>
      <Bar view={view} step={step} done={done} ended={ended} box={barBox} />
    </section>
  );
}

const NOBODY: Person["avatar"] = { color: 0, backdrop: 0, hair: 0, eyes: 0, mouth: 0, details: 0 };

function panelTitle(id: PanelId, heartbreakers: number): string {
  if (heartbreakers > 1 && id === "heartbreaker0") return "Heartbreaker 1 of 2";
  if (heartbreakers > 1 && id === "heartbreaker1") return "Heartbreaker 2 of 2";
  return PANEL_TITLES[id];
}

function Panel({
  id,
  layout,
  title,
  children,
}: {
  id: PanelId;
  layout: BoardLayout;
  title: string;
  children: ReactNode;
}) {
  const rect = layout.panels[id]!;
  return (
    <div
      className={`reveal-panel ${layout.compact ? "is-compact" : ""}`}
      style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
      data-panel={id}
    >
      <h2 className="reveal-title">{title}</h2>
      {children}
    </div>
  );
}

/** Whatever this section puts in this area. */
function PanelContent({
  id,
  plan,
  layout,
  cast,
}: {
  id: PanelId;
  plan: SectionPlan;
  layout: BoardLayout;
  cast: Cast;
}) {
  const rect = { ...layout.panels[id]!, x: 0, y: 0 };
  const compact = layout.compact;
  if (plan.section === 1 && id === "roles")
    return <RolesPanel plan={plan} rect={rect} compact={compact} cast={cast} />;
  if (plan.section === 2 && id === "pairs")
    return <PairsPanel plan={plan} rect={rect} compact={compact} cast={cast} />;
  if (plan.section === 3 && id === "sidechick")
    return <SidechickPanel plan={plan} rect={rect} compact={compact} cast={cast} />;
  if (plan.section === 4) {
    const item = plan.heartbreakers.find((h) => h.panel === id);
    if (item) return <HeartbreakerPanel item={item} rect={rect} compact={compact} cast={cast} />;
  }
  return null;
}

// --- Arrows between the areas ----------------------------------------------------------

function Arrows({
  layout,
  plan,
  clock,
  step,
  heartbreakers,
}: {
  layout: BoardLayout;
  plan: SectionPlan;
  clock: Clock;
  step: Section;
  heartbreakers: number;
}) {
  const drawn = arrowsBefore(step, heartbreakers);
  const still = (arrow: ArrowId): Draw => ({
    arrow,
    part: "whole",
    at: 0,
    dur: 0,
    noteAt: ARROW_NOTES[arrow] ? 0 : null,
  });
  return (
    <>
      <ClockProvider value={FINISHED}>
        {drawn.map((arrow) => (
          <ArrowLine key={arrow} layout={layout} draw={still(arrow)} />
        ))}
      </ClockProvider>
      <ClockProvider value={clock}>
        {plan.draws.map((draw) => (
          <ArrowLine key={`${draw.arrow}-${draw.part}`} layout={layout} draw={draw} />
        ))}
      </ClockProvider>
    </>
  );
}

function ArrowLine({ layout, draw }: { layout: BoardLayout; draw: Draw }) {
  const arrow = layout.arrows[draw.arrow];
  if (!arrow) return null;
  const stretch = arrowPart(arrow, draw.part);
  const d = arrowPath(stretch);
  // Only the stretch that reaches the next area has the head.
  const head = draw.part === "first" ? null : arrowHead(stretch.control, stretch.to);
  const note = ARROW_NOTES[draw.arrow];
  const timing = { "--dur": `${draw.dur}ms` } as CSSProperties;
  return (
    <>
      <Beat at={draw.at} className="reveal-arrow">
        <svg aria-hidden className="reveal-arrow-svg">
          <path d={d} pathLength={1} className="reveal-arrow-line reveal-draw" style={timing} />
          {head && <path d={head} className="reveal-arrow-head" style={timing} />}
        </svg>
      </Beat>
      {note && draw.noteAt !== null && (
        <Beat
          at={draw.noteAt}
          className="reveal-item reveal-pin-in reveal-arrow-pin"
          style={{ left: arrow.note.x, top: arrow.note.y }}
        >
          <p className="reveal-arrow-note" data-arrow-note>
            {note}
          </p>
        </Beat>
      )}
    </>
  );
}

/** A marker arrowhead at `to`, pointing the way the line arrives. */
function arrowHead(control: { x: number; y: number }, to: { x: number; y: number }): string {
  const angle = Math.atan2(to.y - control.y, to.x - control.x);
  const size = 16;
  const wing = (turn: number) => ({
    x: to.x - size * Math.cos(angle + turn),
    y: to.y - size * Math.sin(angle + turn),
  });
  const a = wing(0.5);
  const b = wing(-0.5);
  return `M${a.x} ${a.y} L${to.x} ${to.y} L${b.x} ${b.y}`;
}

// --- The camera -------------------------------------------------------------------------

/**
 * Moves the board under the screen, by the same clock as everything else. With
 * reduced motion it cuts from one place to the next instead.
 */
function useCamera(
  world: RefObject<HTMLDivElement | null>,
  layout: BoardLayout | null,
  plan: SectionPlan,
  startedAt: number,
  offset: number,
  reduced: boolean,
) {
  useLayoutEffect(() => {
    const element = world.current;
    if (!element || !layout) return;
    let frame = 0;
    const end = Math.max(0, ...plan.moves.map((m) => m.at + m.dur));
    const draw = () => {
      const now = serverTime(offset) - startedAt;
      const camera = cameraAt(plan.moves, now);
      const pose = reduced
        ? poseFor(layout, camera.moving && camera.progress < 0.5 ? camera.from : camera.to)
        : cameraPose(layout, camera);
      element.style.transform = cameraTransform(layout, pose);
      if (now < end) frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [world, layout, plan, startedAt, offset, reduced]);
}

function useSize(ref: RefObject<HTMLDivElement | null>) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const read = () => {
      const width = element.clientWidth || window.innerWidth;
      const height = element.clientHeight || window.innerHeight;
      setSize((was) => (was && was.width === width && was.height === height ? was : { width, height }));
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

/** The bar's height, rounded up, kept up to date. 0 until measured. */
function useBarHeight(ref: RefObject<HTMLDivElement | null>) {
  const [height, setHeight] = useState(0);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const read = () => setHeight(Math.ceil(element.offsetHeight));
    read();
    const observer = new ResizeObserver(read);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return height;
}

// --- Next, or who controls it --------------------------------------------------------------

function Bar({
  view,
  step,
  done,
  ended,
  box,
}: {
  view: RoomView;
  step: Section;
  done: boolean;
  ended: boolean;
  box: RefObject<HTMLDivElement | null>;
}) {
  const session = useSession();
  const notices = useNotices();
  // The step Next was tapped on: a second tap there does nothing.
  // It is kept in a ref too, so two taps before React draws again still send one.
  const [tapped, setTapped] = useState<number | null>(null);
  const sent = useRef<number | null>(null);
  const isHost = view.hostId === view.playerId;

  if (ended)
    return (
      <div ref={box} className={`reveal-bar is-ended ${done ? "is-done" : ""}`}>
        <p className="reveal-bar-note">The host ended the game, so nobody wins.</p>
        {/* Its room is kept from the start, so the board does not move when it comes. */}
        <div className="reveal-after" style={done ? undefined : { visibility: "hidden" }} aria-hidden={!done}>
          <AfterGame view={view} />
        </div>
      </div>
    );

  const next = async () => {
    if (sent.current === step) return;
    sent.current = step;
    setTapped(step);
    const error = await session.revealNext(step);
    if (error && error !== "stale_step") {
      sent.current = null;
      setTapped(null);
      notices.say(errorMessage(error));
    }
  };

  return (
    <div ref={box} className="reveal-bar">
      {isHost ? (
        <div className="reveal-next">
          <Button onClick={() => void next()} disabled={!done || tapped === step}>
            Next
          </Button>
        </div>
      ) : (
        <p className="reveal-bar-note">Host controls the reveal</p>
      )}
    </div>
  );
}
