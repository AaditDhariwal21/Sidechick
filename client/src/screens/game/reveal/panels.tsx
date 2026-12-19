// The four areas of the reveal board. Each draws its own section from that
// section's plan only, at the moments the plan gives.

import type { PlayerId } from "@sidechick/shared";
import type { CSSProperties, ReactNode } from "react";
import type { Person } from "../../../game/players";
import {
  focusLayout,
  hostileWidth,
  pairsLayout,
  pairWidth,
  PRINT_RATIO,
  rolesLayout,
  stampSize,
  type Point,
  type Rect,
} from "../../../game/revealLayout";
import {
  countLabel,
  HOOKED_NOBODY,
  hookedLabel,
  LEFT_TAG,
  PAIR_STAMPS,
  pairLabel,
  STANDING_LABEL,
  verdictStamp,
  type HeartbreakerItem,
  type Ink,
  type PairsPlan,
  type RolesPlan,
  type SidechickPlan,
} from "../../../game/revealPlan";
import { Photo } from "../../../ui/Photo";
import { Stamp } from "../../../ui/Stamp";
import { hang, looseEnds, Pin, Strand } from "../../../ui/Thread";
import { Beat, useClock } from "./clock";

export interface Cast {
  person(id: PlayerId): Person;
  left: Set<PlayerId>;
}

const TILTS = [-3, 2, -1.5, 3, -2, 1.5];
const tilt = (i: number) => TILTS[i % TILTS.length]!;
const heightOf = (w: number) => w * PRINT_RATIO;

/** A print pinned to the board, `w` wide, with its top-left corner at x, y. */
function Print({
  cast,
  id,
  x,
  y,
  w,
  turn = 0,
  children,
}: {
  cast: Cast;
  id: PlayerId;
  x: number;
  y: number;
  w: number;
  turn?: number;
  children?: ReactNode;
}) {
  const person = cast.person(id);
  const gone = cast.left.has(id);
  return (
    <div className="reveal-print" style={{ left: x, top: y, width: w }} data-print={id}>
      <Photo name={person.name} avatar={person.avatar} tilt={turn} className={gone ? "is-left" : ""} />
      <svg aria-hidden className="reveal-print-pin" style={{ top: heightOf(w) * 0.045 }}>
        <Pin x={8} y={8} scale={Math.min(1, Math.max(0.7, w / 110))} />
      </svg>
      {gone && <span className="reveal-left-tag">{LEFT_TAG}</span>}
      {children}
    </div>
  );
}

/** Where a thread is pinned on a print: the middle of its top edge. */
const topPin = (x: number, y: number, w: number): Point => ({
  x: x + w / 2,
  y: y + heightOf(w) * 0.045,
});

/** Low on a print, at the corner facing `toward`, clear of the name. */
const bottomPin = (x: number, y: number, w: number, toward: number): Point => ({
  x: x + w * (toward < x + w / 2 ? 0.1 : 0.9),
  y: y + heightOf(w) * 0.93,
});

/** A thread that draws itself from `a` to `b`, from the beat's moment. */
function Thread({ a, b, slack, id, draw = 650 }: { a: Point; b: Point; slack: number; id: string; draw?: number }) {
  const d = hang(a, b, slack);
  return (
    <>
      <mask id={id} maskUnits="userSpaceOnUse" x="-4000" y="-4000" width="8000" height="8000">
        <path
          d={d}
          pathLength={1}
          className="reveal-draw"
          stroke="white"
          strokeWidth="16"
          fill="none"
          style={{ "--dur": `${draw}ms` } as CSSProperties}
        />
      </mask>
      <g mask={`url(#${id})`}>
        <Strand d={d} />
      </g>
      <Pin {...a} />
      <Pin {...b} />
    </>
  );
}

/** A heart, whole or broken. How to play shows it too. */
export function HeartIcon({ broken = false, style, className = "" }: { broken?: boolean; style?: CSSProperties; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} style={style}>
      <path
        d="M12 21.5 C3.5 15.5 1.5 11.2 3.6 7.9 C5.7 4.7 10 5.2 12 8.6 C14 5.2 18.3 4.7 20.4 7.9 C22.5 11.2 20.5 15.5 12 21.5 Z"
        className="fill-lipstick stroke-night"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {broken && (
        <path
          d="M12.6 8.2 L10.6 11.8 L13.4 13.9 L11.2 17.6 L12 21.5"
          fill="none"
          className="stroke-night"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

function BoardStamp({ text, ink }: { text: string; ink: Ink }) {
  return (
    <Stamp ink={ink} className="reveal-stamp">
      {text}
    </Stamp>
  );
}

/** Stamps are set by the size of the prints they sit with. */
const stampStyle = (w: number, extra?: CSSProperties) =>
  ({ "--stamp-size": `${stampSize(w)}px`, ...extra }) as CSSProperties;

// --- Section 1: who was who -----------------------------------------------------------

export function RolesPanel({ plan, rect, compact, cast }: { plan: RolesPlan; rect: Rect; compact: boolean; cast: Cast }) {
  const pairs = plan.items.flatMap((item) => (item.kind === "pair" ? [item] : []));
  const hostiles = plan.items.flatMap((item) => (item.kind === "pair" ? [] : [item]));
  const layout = rolesLayout(rect, pairs.length, hostiles.length, compact);
  const w = layout.print;
  const h = heightOf(w);
  const across = pairWidth(w);
  return (
    <>
      {pairs.map((item, i) => {
        const cell = layout.pairs.cells[i]!;
        const [a, b] = item.players;
        return (
          <Beat
            key={a}
            at={item.at}
            className="reveal-item reveal-pin-in"
            style={{ left: cell.x, top: cell.y, width: across, height: h + layout.caption }}
          >
            <Print cast={cast} id={a} x={0} y={0} w={w} turn={tilt(i * 2)} />
            <Print cast={cast} id={b} x={across - w} y={0} w={w} turn={tilt(i * 2 + 1)} />
            <HeartIcon
              className="reveal-heart"
              style={{ left: across / 2, top: h * 0.4, width: Math.max(22, w * 0.34) }}
            />
            <p className="reveal-caption" style={{ top: h + 8 }} data-pair-label>
              {pairLabel(cast.person(a).name, cast.person(b).name)}
            </p>
          </Beat>
        );
      })}
      {hostiles.map((item, i) => {
        const cell = layout.hostiles.cells[i]!;
        const cellW = layout.hostiles.cell.w;
        const big = hostileWidth(w);
        return (
          <Beat
            key={item.id}
            at={item.at}
            className="reveal-item reveal-pin-in"
            style={{ left: cell.x, top: cell.y, width: cellW, height: heightOf(big) + layout.tag }}
          >
            <Print cast={cast} id={item.id} x={(cellW - big) / 2} y={0} w={big} turn={tilt(i + 3)} />
            <p className="reveal-tag" style={{ top: heightOf(big) + 6 }} data-role-label>
              {item.kind === "sidechick" ? "Sidechick" : "Heartbreaker"}
            </p>
          </Beat>
        );
      })}
    </>
  );
}

// --- Section 2: the pair check ---------------------------------------------------------

export function PairsPanel({ plan, rect, compact, cast }: { plan: PairsPlan; rect: Rect; compact: boolean; cast: Cast }) {
  const layout = pairsLayout(rect, plan.pairs.length, compact);
  const w = layout.print;
  const h = heightOf(w);
  const across = pairWidth(w);
  return (
    <>
      {plan.pairs.map((pair, i) => {
        const cell = layout.pairs.cells[i]!;
        const [a, b] = pair.players;
        return (
          <Beat
            key={a}
            at={pair.at}
            className="reveal-item reveal-pin-in"
            style={{ left: cell.x, top: cell.y, width: across, height: h }}
          >
            <Print cast={cast} id={a} x={0} y={0} w={w} turn={tilt(i * 2)} />
            <Print cast={cast} id={b} x={across - w} y={0} w={w} turn={tilt(i * 2 + 1)} />
          </Beat>
        );
      })}
      <svg aria-hidden className="reveal-strings">
        {plan.pairs.map((pair, i) => {
          const cell = layout.pairs.cells[i]!;
          const a = topPin(cell.x, cell.y, w);
          const b = topPin(cell.x + across - w, cell.y, w);
          const kind = PAIR_STAMPS[pair.status].thread;
          if (kind === "none") return null;
          return (
            <Beat key={pair.players[0]} at={pair.threadAt} as="g" className={kind === "snapped" ? "reveal-snap" : ""}>
              {kind === "whole" ? (
                <Thread a={a} b={b} slack={0.2} id={`pair-${pair.players[0]}`} />
              ) : (
                <>
                  {looseEnds(a, b).map((d) => (
                    <Strand key={d} d={d} />
                  ))}
                  <Pin {...a} />
                  <Pin {...b} />
                </>
              )}
            </Beat>
          );
        })}
      </svg>
      {plan.pairs.map((pair, i) => {
        const cell = layout.pairs.cells[i]!;
        const stamp = PAIR_STAMPS[pair.status];
        return (
          <Beat
            key={pair.players[0]}
            at={pair.stampAt}
            className="reveal-item reveal-stamp-in"
            style={stampStyle(w, { left: cell.x + across / 2, top: cell.y + h + 4 })}
          >
            <div className={`-translate-x-1/2 ${i % 2 ? "rotate-3" : "-rotate-4"}`} data-pair-check>
              <BoardStamp text={stamp.text} ink={stamp.ink}  />
            </div>
          </Beat>
        );
      })}
    </>
  );
}

// --- Section 3: the Sidechick -----------------------------------------------------------

export function SidechickPanel({ plan, rect, compact, cast }: { plan: SidechickPlan; rect: Rect; compact: boolean; cast: Cast }) {
  // There is one Sidechick in every room size.
  const item = plan.sidechicks[0];
  if (!item) return null;
  const layout = focusLayout(rect, [{ count: item.hooked.length, label: false, caption: true }], compact);
  const lead = layout.lead;
  const leadH = heightOf(lead.w);
  const w = layout.print;
  const group = layout.groups[0]!;
  const spots = item.hooked.map((_, i) => {
    const cell = group.cells[i]!;
    return { x: cell.x + (group.cell.w - w) / 2, y: cell.y };
  });
  const stamp = verdictStamp(item.won);
  return (
    <>
      <Beat at={item.at} className="reveal-item reveal-pin-in" style={{ left: lead.x, top: lead.y, width: lead.w, height: leadH }}>
        <Print cast={cast} id={item.id} x={0} y={0} w={lead.w} turn={-2} />
      </Beat>
      {item.hooked.map((hooked, i) => (
        <Beat
          key={hooked.id}
          at={hooked.at}
          className="reveal-item reveal-pin-in"
          style={{ left: spots[i]!.x, top: spots[i]!.y, width: w, height: heightOf(w) + layout.label }}
        >
          <Print cast={cast} id={hooked.id} x={0} y={0} w={w} turn={tilt(i)} />
          <p className="reveal-caption" style={{ top: heightOf(w) + 6 }} data-hooked>
            {hookedLabel(cast.person(hooked.id).name)}
          </p>
        </Beat>
      ))}
      <svg aria-hidden className="reveal-strings">
        {item.hooked.map((hooked, i) => {
          const to = topPin(spots[i]!.x, spots[i]!.y, w);
          return (
            <Beat key={hooked.id} at={hooked.at} as="g">
              <Thread
                a={bottomPin(lead.x, lead.y, lead.w, to.x)}
                b={to}
                slack={0.06}
                id={`hooked-${hooked.id}`}
              />
            </Beat>
          );
        })}
      </svg>
      {item.hooked.length === 0 && !item.left && (
        <Beat
          at={item.verdictAt}
          className="reveal-item reveal-pin-in"
          style={{ left: rect.w / 2, top: group.top + 8 }}
        >
          <p className="reveal-note -translate-x-1/2 -rotate-2" data-hooked-nobody>
            {HOOKED_NOBODY}
          </p>
        </Beat>
      )}
      <Beat
        at={item.verdictAt}
        className="reveal-item reveal-stamp-in"
        style={stampStyle(w * 1.25, besideLead(lead, leadH, rect.w, "right"))}
      >
        <div className="-rotate-6" data-verdict>
          <BoardStamp text={stamp.text} ink={stamp.ink} />
        </div>
      </Beat>
    </>
  );
}

/** A spot beside the large print: on the side asked for if there is room. */
function besideLead(
  lead: { x: number; y: number; w: number },
  leadH: number,
  width: number,
  side: "left" | "right",
): CSSProperties {
  const room = side === "right" ? width - (lead.x + lead.w) : lead.x;
  const top = lead.y + leadH * 0.55;
  if (room >= 96)
    return side === "right"
      ? { left: lead.x + lead.w + 6, top }
      : { right: width - lead.x + 6, top };
  // Not enough room: over the print's lower corner.
  return side === "right" ? { left: lead.x + lead.w * 0.45, top } : { right: width - lead.x - lead.w * 0.55, top };
}

// --- Section 4: the Heartbreakers ----------------------------------------------------------

export function HeartbreakerPanel({ item, rect, compact, cast }: { item: HeartbreakerItem; rect: Rect; compact: boolean; cast: Cast }) {
  const clock = useClock();
  const layout = focusLayout(
    rect,
    [
      { count: item.standing.length, label: true },
      { count: item.victims.length, label: false },
    ],
    compact,
  );
  const lead = layout.lead;
  const leadH = heightOf(lead.w);
  const w = layout.print;
  const [standing, victims] = layout.groups as [typeof layout.groups[0], typeof layout.groups[0]];
  const spot = (group: typeof standing, i: number) => {
    const cell = group.cells[i]!;
    return { x: cell.x + (group.cell.w - w) / 2, y: cell.y };
  };
  const counted = item.victims.filter((v) => v.at <= clock.elapsed).length;
  const stamp = verdictStamp(item.won);
  return (
    <>
      <Beat at={item.at} className="reveal-item reveal-pin-in" style={{ left: lead.x, top: lead.y, width: lead.w, height: leadH }}>
        <Print cast={cast} id={item.id} x={0} y={0} w={lead.w} turn={2} />
      </Beat>
      {!item.left && (
        <Beat at={item.at} className="reveal-item reveal-pin-in" style={besideLead(lead, leadH * 0.2, rect.w, "right")}>
          <p className="reveal-count" aria-label={`${counted} of ${item.target} hearts broken`} data-count>
            <span className="reveal-count-number">{countLabel(counted, item.target)}</span>
            <span className="reveal-count-words">hearts broken</span>
          </p>
        </Beat>
      )}
      {item.victims.map((victim, i) => {
        const at = spot(victims, i);
        return (
          <Beat
            key={victim.id}
            at={victim.at}
            className="reveal-item reveal-pin-in"
            style={{ left: at.x, top: at.y, width: w, height: heightOf(w) }}
          >
            <Print cast={cast} id={victim.id} x={0} y={0} w={w} turn={tilt(i)}>
              <HeartIcon broken className="reveal-broken" style={{ width: Math.max(26, w * 0.4) }} />
            </Print>
            <span className="sr-only" data-victim>
              {`Heart broken: ${cast.person(victim.id).name}`}
            </span>
          </Beat>
        );
      })}
      <Beat
        at={item.verdictAt}
        className="reveal-item reveal-stamp-in"
        style={stampStyle(w * 1.25, besideLead(lead, leadH, rect.w, "left"))}
      >
        <div className="rotate-6" data-verdict>
          <BoardStamp text={stamp.text} ink={stamp.ink} />
        </div>
      </Beat>
      {item.standingAt !== null && (
        <>
          <Beat
            at={item.standingAt}
            className="reveal-item reveal-pin-in"
            style={{ left: rect.w / 2, top: standing.bottom + 8 }}
          >
            <p className="reveal-note -translate-x-1/2 rotate-1" data-standing>
              {STANDING_LABEL}
            </p>
          </Beat>
          {item.standing.map((id, i) => {
            const at = spot(standing, i);
            return (
              <Beat
                key={id}
                at={item.standingAt!}
                className="reveal-item reveal-pin-in"
                style={{ left: at.x, top: at.y, width: w, height: heightOf(w) }}
              >
                <Print cast={cast} id={id} x={0} y={0} w={w} turn={tilt(i + 2)} />
                <span className="sr-only">{`Still linked: ${cast.person(id).name}`}</span>
              </Beat>
            );
          })}
          <svg aria-hidden className="reveal-strings">
            {item.standing.map((id, i) => {
              const at = spot(standing, i);
              const to = topPin(at.x, at.y, w);
              return (
                <Beat key={id} at={item.standingAt!} as="g">
                  <Thread a={bottomPin(lead.x, lead.y, lead.w, to.x)} b={to} slack={0.05} id={`standing-${item.id}-${id}`} />
                </Beat>
              );
            })}
          </svg>
        </>
      )}
    </>
  );
}
