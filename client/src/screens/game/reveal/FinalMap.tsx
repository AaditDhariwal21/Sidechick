// The full final map, opened from your result: the corkboard with everyone on
// it, labelled with their role, and a thread for every link standing at the
// end. Tapping someone brings their links forward and lists their final meters,
// highest first. True partners sit side by side, so their thread is short.

import type { PlayerId, RoomView } from "@sidechick/shared";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { byName, people, type Person } from "../../../game/players";
import { PRINT_RATIO, ringLayout } from "../../../game/revealLayout";
import { LEFT_TAG } from "../../../game/revealPlan";
import { Meter } from "../../../ui/Meter";
import { Photo } from "../../../ui/Photo";
import { ROLE_NAMES } from "../../../ui/roles";
import { hang, Pin, Strand } from "../../../ui/Thread";
import { useSize } from "../../../ui/useSize";

interface Seat {
  person: Person;
  role: keyof typeof ROLE_NAMES;
  left: boolean;
}

export function FinalMap({ view, onClose }: { view: RoomView; onClose(): void }) {
  const reveal = view.game?.reveal;
  const map = reveal?.personal?.finalMap;
  const titleId = useId();
  const close = useRef<HTMLButtonElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const size = useSize(area);
  const [chosen, setChosen] = useState<PlayerId | null>(null);
  const players = view.game?.players.length ?? 0;
  // On a phone the hint lies over the bottom of the map: the ring fits above
  // it. Measured with nobody chosen, so choosing someone moves nothing.
  const side = useRef<HTMLElement>(null);
  const [cover, setCover] = useState(0);
  useLayoutEffect(() => {
    const element = side.current;
    if (!element || chosen !== null) return;
    setCover(getComputedStyle(element).position === "absolute" ? element.offsetHeight : 0);
  }, [size.width, size.height, chosen]);

  // A map larger than the screen opens on its middle.
  useLayoutEffect(() => {
    const element = area.current;
    if (!element) return;
    element.scrollLeft = (element.scrollWidth - element.clientWidth) / 2;
    element.scrollTop = (element.scrollHeight - element.clientHeight) / 2;
  }, [size.width, size.height, players]);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    close.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      opener?.focus?.();
    };
  }, [onClose]);

  if (!reveal || !map) return null;
  const all = people(view);
  const left = new Set(reveal.leftPlayerIds);
  const seat = (id: PlayerId, role: Seat["role"]): Seat[] => {
    const person = all.get(id);
    return person ? [{ person, role, left: left.has(id) }] : [];
  };
  // Partners next to each other, then the Sidechick and the Heartbreakers.
  const seats: Seat[] = [
    ...reveal.roles.truePairs.flatMap(([a, b]) => [...seat(a, "committed"), ...seat(b, "committed")]),
    ...reveal.roles.sidechicks.flatMap((id) => seat(id, "sidechick")),
    ...reveal.roles.heartbreakers.flatMap((id) => seat(id, "heartbreaker")),
  ];
  const room = { w: size.width, h: Math.max(0, size.height - cover) };
  const ring = ringLayout(seats.length, room);
  const overflows = ring.size.w > room.w + 1 || ring.size.h > room.h + 1;
  const spot = new Map(seats.map((s, i) => [s.person.id, ring.prints[i]!]));
  const involves = (pair: readonly PlayerId[]) => chosen !== null && pair.includes(chosen);
  const linkedTo = new Set(
    map.links.filter(involves).map(([a, b]) => (a === chosen ? b : a)),
  );
  const picked = seats.find((s) => s.person.id === chosen) ?? null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="final-map"
    >
      <header className="final-map-head">
        <h2 id={titleId} className="final-map-title">
          How it ended
        </h2>
        <button ref={close} type="button" onClick={onClose} className="final-map-close">
          Back to your result
        </button>
      </header>
      <div className={`final-map-body ${picked ? "has-pick" : ""}`}>
        <div ref={area} className="final-map-area" onClick={() => setChosen(null)}>
          <div
            className="final-map-board"
            style={{ width: ring.size.w, height: ring.size.h, marginBottom: picked ? undefined : cover }}
          >
            {seats.map((s, i) => {
              const at = ring.prints[i]!;
              const lit = chosen === null || chosen === s.person.id || linkedTo.has(s.person.id);
              return (
                <button
                  key={s.person.id}
                  type="button"
                  aria-pressed={chosen === s.person.id}
                  aria-label={`${s.person.name}, ${ROLE_NAMES[s.role]}${s.left ? `, ${LEFT_TAG}` : ""}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    setChosen(chosen === s.person.id ? null : s.person.id);
                  }}
                  className={`final-map-print ${lit ? "" : "is-dim"} ${chosen === s.person.id ? "is-chosen" : ""}`}
                  style={{ left: at.x, top: at.y, width: at.w }}
                  data-map-print={s.person.id}
                >
                  <Photo
                    name={s.person.name}
                    avatar={s.person.avatar}
                    tilt={(i % 2 ? 2 : -2)}
                    className={s.left ? "is-left" : ""}
                  />
                  {s.left && <span className="reveal-left-tag">{LEFT_TAG}</span>}
                  <span className="final-map-role" style={{ top: at.w * PRINT_RATIO + 4 }}>
                    {ROLE_NAMES[s.role]}
                  </span>
                </button>
              );
            })}
            {/* Threads run behind the prints, so none crosses a face; the pins sit on top. */}
            {(["strings", "pins"] as const).map((layer) => (
              <svg key={layer} aria-hidden className={`final-map-${layer}`}>
                {map.links.map(([a, b]) => {
                  const from = spot.get(a)?.pin;
                  const to = spot.get(b)?.pin;
                  if (!from || !to) return null;
                  const dim = chosen !== null && !involves([a, b]);
                  return (
                    <g
                      key={`${a}-${b}`}
                      className={dim ? "is-dim" : ""}
                      data-map-link={layer === "strings" ? `${a}-${b}` : undefined}
                    >
                      {layer === "strings" ? (
                        <Strand d={hang(from, to, 0.04)} />
                      ) : (
                        <>
                          <Pin {...from} scale={0.8} />
                          <Pin {...to} scale={0.8} />
                        </>
                      )}
                    </g>
                  );
                })}
              </svg>
            ))}
          </div>
        </div>
        <aside ref={side} className="final-map-side" aria-live="polite">
          {picked ? (
            <MetersOf view={view} seat={picked} seats={seats} meters={map.meters} links={map.links} onDone={() => setChosen(null)} />
          ) : (
            <p className="final-map-hint">
              Tap a photo to see their links and final meters.
              {overflows && " Drag to see everyone."}
              {map.links.length === 0 && " Nobody was linked at the end."}
            </p>
          )}
        </aside>
      </div>
    </div>,
    document.body,
  );
}

function MetersOf({
  view,
  seat,
  seats,
  meters,
  links,
  onDone,
}: {
  view: RoomView;
  seat: Seat;
  seats: Seat[];
  meters: { players: [PlayerId, PlayerId]; meter: number }[];
  links: [PlayerId, PlayerId][];
  onDone(): void;
}) {
  const id = seat.person.id;
  const you = id === view.playerId;
  if (seat.left)
    return (
      <div>
        <h3 className="final-map-who">{seat.person.name}</h3>
        <p className="mt-1 text-mist">Left the game: their meters and links went with them.</p>
        <button type="button" onClick={onDone} className="final-map-done">
          Show everyone
        </button>
      </div>
    );
  const value = (other: PlayerId) =>
    meters.find(({ players: [a, b] }) => (a === id && b === other) || (a === other && b === id))?.meter ?? 0;
  const linked = (other: PlayerId) =>
    links.some(([a, b]) => (a === id && b === other) || (a === other && b === id));
  const rows = seats
    .filter((s) => s.person.id !== id && !s.left)
    .map((s) => ({ person: s.person, meter: value(s.person.id), linked: linked(s.person.id) }))
    .sort((x, y) => y.meter - x.meter || byName(x.person, y.person));
  return (
    <div className="flex min-h-0 flex-col">
      <h3 className="final-map-who">
        {you ? "Your final meters" : `${seat.person.name}’s final meters`}
      </h3>
      <p className="text-caption text-mist">
        {ROLE_NAMES[seat.role]}. Highest first.
      </p>
      <ul className="final-map-meters" aria-label={`${seat.person.name}'s final meters`}>
        {rows.map((row) => (
          <li key={row.person.id} className="final-map-meter">
            <span className="truncate font-bold">{row.person.name}</span>
            {row.linked ? <span className="final-map-linked">linked</span> : <span />}
            <Meter value={row.meter} name={`${seat.person.name} and ${row.person.name}`} />
          </li>
        ))}
      </ul>
      <button type="button" onClick={onDone} className="final-map-done">
        Show everyone
      </button>
    </div>
  );
}
