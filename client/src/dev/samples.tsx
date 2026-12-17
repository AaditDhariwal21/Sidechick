// Sample screens for the style page only. Nothing here reaches players.

import {
  GAME_CONFIG,
  type Activity,
  type Avatar,
  type PlayerId,
  type Role,
} from "@sidechick/shared";
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { Button } from "../ui/Button";
import { CardFace } from "../ui/Card";
import { GameHeader } from "../ui/GameHeader";
import { Hand, type HandCard } from "../ui/Hand";
import { cardWidth, handHeight } from "../ui/layout";
import { Logo } from "../ui/Logo";
import { Photo } from "../ui/Photo";
import { PlayerGrid, type GridPlayer } from "../ui/PlayerGrid";
import { Stamp } from "../ui/Stamp";
import { ThreadLayer, type Link } from "../ui/Thread";
import { canReceive } from "../ui/targets";
import { useSize } from "../ui/useSize";

const look = (
  color: number,
  hair: number,
  eyes: number,
  mouth: number,
  facialHair = 0,
): Avatar => ({
  color,
  hair,
  eyes,
  mouth,
  facialHair,
});

export const PEOPLE = {
  aadit: { id: "aadit", name: "Aadit", avatar: look(4, 0, 0, 0) },
  dev: { id: "dev", name: "Dev", avatar: look(1, 0, 1, 1, 1) },
  kabir: { id: "kabir", name: "Kabir", avatar: look(3, 0, 1, 0) },
  leo: { id: "leo", name: "Leo", avatar: look(8, 2, 0, 1, 1) },
  meera: { id: "meera", name: "Meera", avatar: look(7, 1, 2, 2) },
  nina: { id: "nina", name: "Nina", avatar: look(6, 2, 2, 1) },
  riya: { id: "riya", name: "Riya", avatar: look(0, 1, 0, 2) },
  tara: { id: "tara", name: "Tara", avatar: look(9, 2, 1, 2) },
  zoe: { id: "zoe", name: "Maximiliano!", avatar: look(5, 0, 0, 1) },
  christabelle: {
    id: "christabelle",
    name: "Christabelle",
    avatar: look(2, 1, 1, 2),
  },
  ishaan: { id: "ishaan", name: "Ishaan", avatar: look(6, 0, 2, 0, 1) },
  sana: { id: "sana", name: "Sana", avatar: look(8, 1, 0, 1) },
  omar: { id: "omar", name: "Omar", avatar: look(1, 2, 0, 0, 1) },
  priya: { id: "priya", name: "Priya", avatar: look(3, 1, 2, 1) },
  jay: { id: "jay", name: "Jay", avatar: look(9, 0, 1, 1) },
} satisfies Record<string, { id: PlayerId; name: string; avatar: Avatar }>;

type Person = (typeof PEOPLE)[keyof typeof PEOPLE];

// --- Home -----------------------------------------------------------------------

/** A couple in the booth, and someone who has noticed. */
export function HomeSample() {
  return (
    <div className="home bg-night">
      <div className="home-layout">
        <div className="home-stage">
          <div aria-hidden className="curtain absolute inset-0 -z-10" />
          <Logo className="home-logo -rotate-3" />
          <div className="home-photos flex items-end justify-center">
            <Photo
              name=""
              avatar={look(0, 2, 0, 0)}
              tilt={-5}
              className="w-[31%]"
            />
            <Photo
              name=""
              avatar={PEOPLE.meera.avatar}
              tilt={-3}
              className="ml-[3%] w-[37%]"
            />
            <Photo
              name=""
              avatar={PEOPLE.kabir.avatar}
              tilt={5}
              className="-ml-[6%] w-[37%]"
            />
          </div>
        </div>
        <div className="home-actions space-y-3">
          <Button>Create room</Button>
          <Button look="secondary">Join room</Button>
          <Button look="secondary">How to play</Button>
        </div>
      </div>
    </div>
  );
}

// --- Game -----------------------------------------------------------------------

export interface GameOptions {
  players: 6 | 10 | 15;
  /** Activity cards in the hand, before any are sent. */
  hand: 2 | 3 | 4 | 5;
  locked: boolean;
  /** How many players you are linked with. */
  links: 0 | 1 | 3 | 6;
  role: Role;
}

export const DEFAULT_GAME: GameOptions = {
  players: 15,
  hand: 5,
  locked: false,
  links: 3,
  role: "committed",
};

const HAND_ORDER: Activity[] = [
  "clubbing",
  "food",
  "movies",
  "travel",
  "art",
  "games",
  "fitness",
  "shopping",
];
const METERS = [20, 0, 50, 70, 10, 30, 0, 80, 40, 60, 100, 10, 30, 0];
/** Places in the grid, in name order, of the players you are linked with: spread over rows and columns. */
const LINKED_AT = {
  0: [],
  1: [4],
  3: [1, 5, 9],
  6: [0, 4, 6, 8, 11, 13],
} as const;

function dealt({ hand, locked }: GameOptions): HandCard[] {
  return [
    ...HAND_ORDER.slice(0, hand).map((activity) => ({
      key: activity,
      card: { kind: "activity", activity } as const,
    })),
    { key: "proposal", card: { kind: "proposal" } as const, locked },
    { key: "breakup", card: { kind: "breakup" } as const, locked },
  ];
}

/** Everyone but you, in name order. */
function seated(count: number, links: GameOptions["links"]): GridPlayer[] {
  const linked = new Set<number>(LINKED_AT[links]);
  return Object.values(PEOPLE)
    .filter((p) => p.id !== "aadit")
    .slice(0, count - 1)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((person, i) => ({
      ...person,
      // Linked players are over the link line: a link needs it.
      meter: linked.has(i) ? 60 + (i % 4) * 10 : (METERS[i] ?? 0),
      linked: linked.has(i),
      used: false,
    }));
}

interface Flight {
  card: HandCard;
  from: DOMRect;
  to: DOMRect;
}

/** Send phase, with sample data: select a card, then tap a player to send it. */
export function GameSample({ options }: { options: GameOptions }) {
  const root = useRef<HTMLDivElement>(null);
  const { width, height } = useSize(root);
  const [hand, setHand] = useState(() => dealt(options));
  const [players, setPlayers] = useState(() =>
    seated(options.players, options.links),
  );
  const [pin, setPin] = useState<SVGSVGElement | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [flight, setFlight] = useState<Flight | null>(null);

  // A new sample deals again.
  const deal = `${options.players}-${options.hand}-${options.locked}-${options.links}`;
  const [dealtFor, setDealtFor] = useState(deal);
  if (dealtFor !== deal) {
    setDealtFor(deal);
    setHand(dealt(options));
    setPlayers(seated(options.players, options.links));
    setSelected(null);
  }

  const card = cardWidth(width, height);
  // Who the picked card can go to: the rest are greyed out and cannot be tapped.
  const picked = hand.find((c) => c.key === selected)?.card ?? null;
  const shown = players.map((p) => ({
    ...p,
    blocked: picked !== null && !canReceive(picked, p),
  }));
  const send = (to: PlayerId) => {
    const chosen = hand.find((c) => c.key === selected);
    if (!chosen) return;
    const from = root.current
      ?.querySelector(`[data-card="${chosen.key}"]`)
      ?.getBoundingClientRect();
    const target = root.current
      ?.querySelector(`[data-player="${to}"] figure`)
      ?.getBoundingClientRect();
    if (from && target) setFlight({ card: chosen, from, to: target });
    setHand((cards) => cards.filter((c) => c.key !== chosen.key));
    setPlayers((all) =>
      all.map((p) => (p.id === to ? { ...p, used: true } : p)),
    );
    setSelected(null);
  };

  // Tapping anything that is not a card or a player puts the card back.
  const onBackground = (event: MouseEvent) => {
    if (
      !(event.target as Element).closest(
        "[data-card], [data-player], header button",
      )
    )
      setSelected(null);
  };

  return (
    // The screen is laid out by its own size, not the window's.
    <div className="@container h-full">
      <div
        ref={root}
        onClick={onBackground}
        className="relative flex h-full flex-col overflow-clip bg-night px-3 pt-[max(12px,env(safe-area-inset-top))] @xl:px-6 @xl:pt-5"
      >
        <div className="mx-auto w-full max-w-[1800px]">
          <GameHeader
            round={options.locked ? 3 : 5}
            prompt={selected ? "Now tap a player" : "Pick a card"}
            urgent={selected !== null}
            seconds={18}
            of={GAME_CONFIG.phaseSeconds.send}
            role={options.role}
            you={PEOPLE.aadit}
            pinRef={setPin}
          />
        </div>
        <PlayerGrid
          players={shown}
          threads={{ from: pin, quiet: selected !== null }}
          onPick={send}
          className="-mx-3 min-h-0 flex-1"
        />
        <Hand
          cards={hand}
          selected={selected}
          onSelect={setSelected}
          card={card}
          className="-mx-3 w-[calc(100%+1.5rem)] max-w-3xl shrink-0 @xl:mx-auto @xl:w-full"
          height={handHeight(card)}
        />
        {flight && <Flying {...flight} onLanded={() => setFlight(null)} />}
      </div>
    </div>
  );
}

/** The sent card flies to its player and is gone. */
function Flying({ card, from, to, onLanded }: Flight & { onLanded(): void }) {
  const element = useRef<HTMLDivElement>(null);
  const landed = useCallback(onLanded, [onLanded]);
  useLayoutEffect(() => {
    const node = element.current;
    if (!node) return;
    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);
    const frame = requestAnimationFrame(() => {
      node.style.transform = `translate(${dx}px, ${dy}px) scale(0.35) rotate(-8deg)`;
      node.style.opacity = "0";
    });
    const done = setTimeout(landed, 320);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(done);
    };
  }, [from, to, landed]);
  return (
    <div
      ref={element}
      aria-hidden
      style={{ left: from.left, top: from.top, width: from.width }}
      className="pointer-events-none fixed z-50 transition-[transform,opacity] duration-300 ease-in"
    >
      <CardFace card={card.card} />
    </div>
  );
}

// --- Reveal -----------------------------------------------------------------------

const PAIRS: readonly Link[] = [
  { from: { id: "meera" }, to: { id: "kabir" } },
  { from: { id: "riya" }, to: { id: "dev" }, snapped: true },
];

export function CorkSample() {
  return (
    <div className="cork reveal [--lay-color:var(--color-cork-dark)]">
      <div className="reveal-body">
        <h2 className="reveal-title lay w-fit -rotate-1 bg-paper px-4 py-2 font-display text-night">
          Who stayed together?
        </h2>
        <ThreadLayer links={PAIRS} slack={0.2} className="reveal-pairs">
          <Pair left={PEOPLE.meera} right={PEOPLE.kabir}>
            <Stamp ink="frost" className="-rotate-5">
              Together
            </Stamp>
          </Pair>
          <Pair left={PEOPLE.riya} right={PEOPLE.dev}>
            <Stamp ink="lipstick" className="rotate-4">
              Split up
            </Stamp>
          </Pair>
        </ThreadLayer>
        <div className="reveal-foot flex items-end justify-between gap-4">
          <p className="pb-1 text-caption font-bold text-night">
            Host controls the reveal
          </p>
          <p className="lay w-44 rotate-2 bg-paper px-3 py-2 font-bold text-night">
            But were you faithful?
          </p>
        </div>
      </div>
    </div>
  );
}

function Pair({
  left,
  right,
  children,
}: {
  left: Person;
  right: Person;
  children: ReactNode;
}) {
  return (
    <div className="relative flex justify-between px-1">
      <Photo {...left} tilt={-3} className="w-[40%]" />
      <Photo {...right} tilt={3} className="w-[40%]" />
      <div className="absolute top-full left-1/2 z-30 mt-1 -translate-x-1/2">
        {children}
      </div>
    </div>
  );
}
