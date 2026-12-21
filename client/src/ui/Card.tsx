import { GAME_CONFIG, type Activity, type Card } from "@sidechick/shared";
import type { CSSProperties, ReactNode } from "react";
import { LockIcon } from "./icons";
import { inked } from "./ink";
import { Strand } from "./Thread";

/** One fixed color and picture per activity, drawn on a 100 x 100 square. */
const ART: Record<
  Activity,
  { color: string; dots: string; picture: ReactNode }
> = {
  food: {
    color: "#ff8a3c",
    dots: "#ff9f5c",
    picture: (
      <>
        {/* A slice, and somebody has already had a bite */}
        <path
          d="M18 28 C34 14 68 14 83 28 L80 37 C64 26 36 26 21 37 Z"
          fill="#b55a22"
          {...inked}
        />
        <path
          d="M21 37 C36 26 64 26 80 37 L70 59 C66 55 60 58 61 64 C56 62 51 66 53 72 L50 90 C49 94 45 93 44 89 L40 79 C39 84 33 84 32 79 L31 60 Z"
          fill="#ffd34d"
          {...inked}
        />
        <circle cx="40" cy="46" r="7.5" fill="#d6224f" {...inked} />
        <circle cx="61" cy="44" r="7" fill="#d6224f" {...inked} />
        <circle cx="46" cy="66" r="6" fill="#d6224f" {...inked} />
      </>
    ),
  },
  clubbing: {
    color: "#1fb8a0",
    dots: "#3fcbb5",
    picture: (
      <>
        <path d="M50 -4 V18" {...inked} />
        <circle cx="50" cy="52" r="34" fill="#f3e9ff" {...inked} />
        <clipPath id="disco">
          <circle cx="50" cy="52" r="32.5" />
        </clipPath>
        <g clipPath="url(#disco)">
          <path d="M84 20 C74 44 78 70 40 90 L92 92 L96 20 Z" fill="#b9a2d8" />
          <path
            d="M18 34 H34 V45 H16 Z M50 45 H66 V58 H50 Z M34 58 H50 V70 H34 Z"
            fill="#ffc93c"
          />
          <path d="M34 34 H50 V45 H34 Z M66 58 H82 V70 H66 Z" fill="#ff8fc7" />
          <path
            d="M14 34 H86 M14 45 H86 M14 58 H86 M14 70 H86 M50 16 V90 M50 18 C28 32 28 72 50 86 M50 18 C72 32 72 72 50 86"
            fill="none"
            {...inked}
            strokeWidth="2.5"
          />
        </g>
        <path
          d="M13 12 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3 Z M88 74 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3 Z"
          fill="#fbf1f4"
          {...inked}
          strokeWidth="2.5"
        />
      </>
    ),
  },
  movies: {
    color: "#4566e0",
    dots: "#5a78e8",
    picture: (
      <>
        {/* A film camera with its two reels, set clear of the corner picture */}
        <path d="M74 65 L94 55 V88 L74 78 Z" fill="#ffc93c" {...inked} />
        <rect
          x="19"
          y="54"
          width="56"
          height="36"
          rx="6"
          fill="#e8505b"
          {...inked}
        />
        <circle cx="34" cy="72" r="5.5" fill="#ffc93c" {...inked} />
        <path
          d="M49 72 H63"
          stroke="#fbf1f4"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <circle cx="36" cy="38" r="15.5" fill="#fbf1f4" {...inked} />
        <circle cx="68" cy="38" r="15.5" fill="#fbf1f4" {...inked} />
        <path
          d="M32.3 30.2 a3.7 3.7 0 1 0 7.4 0 a3.7 3.7 0 1 0 -7.4 0 M39.1 41.9 a3.7 3.7 0 1 0 7.4 0 a3.7 3.7 0 1 0 -7.4 0 M25.5 41.9 a3.7 3.7 0 1 0 7.4 0 a3.7 3.7 0 1 0 -7.4 0"
          fill="#3d1a47"
        />
        <path
          d="M64.3 30.2 a3.7 3.7 0 1 0 7.4 0 a3.7 3.7 0 1 0 -7.4 0 M71.1 41.9 a3.7 3.7 0 1 0 7.4 0 a3.7 3.7 0 1 0 -7.4 0 M57.5 41.9 a3.7 3.7 0 1 0 7.4 0 a3.7 3.7 0 1 0 -7.4 0"
          fill="#3d1a47"
        />
      </>
    ),
  },
  games: {
    color: "#8fcf3c",
    dots: "#a3db5a",
    picture: (
      <>
        {/* A controller */}
        <path
          d="M30 30 H70 C84 30 92 46 94 62 C96 78 86 84 78 76 L68 66 H32 L22 76 C14 84 4 78 6 62 C8 46 16 30 30 30 Z"
          fill="#3d1a47"
          {...inked}
        />
        <path
          d="M21 50 H37 M29 42 V58"
          stroke="#fbf1f4"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <circle cx="66" cy="45" r="5" fill="#ffc93c" />
        <circle cx="77" cy="54" r="5" fill="#ff2e63" />
        <circle cx="55" cy="54" r="5" fill="#5cc8ff" />
      </>
    ),
  },
  travel: {
    color: "#f4c22b",
    dots: "#f7cf52",
    picture: (
      <>
        {/* A suitcase covered in stickers */}
        <path
          d="M38 30 V21 C38 17 41 15 44 15 H56 C59 15 62 17 62 21 V30"
          fill="none"
          {...inked}
          strokeWidth="5"
        />
        <rect
          x="14"
          y="30"
          width="72"
          height="56"
          rx="7"
          fill="#d6224f"
          {...inked}
        />
        <path d="M30 30 V86 M70 30 V86" {...inked} />
        <circle
          cx="50"
          cy="52"
          r="10"
          fill="#5cc8ff"
          {...inked}
          strokeWidth="2.5"
        />
        <path
          d="M44 66 L58 64 L57 76 L45 77 Z"
          fill="#fbf1f4"
          {...inked}
          strokeWidth="2.5"
        />
        <path d="M22 86 V92 M78 86 V92" {...inked} strokeWidth="5" />
      </>
    ),
  },
  fitness: {
    color: "#e8505b",
    dots: "#ee6a73",
    picture: (
      <>
        {/* A dumbbell */}
        <g transform="rotate(-30 50 50)">
          <path d="M28 50 H72" {...inked} strokeWidth="9" />
          <path d="M28 50 H72" stroke="#c9aed3" strokeWidth="4" />
          <rect
            x="10"
            y="30"
            width="12"
            height="40"
            rx="3"
            fill="#3d1a47"
            {...inked}
          />
          <rect
            x="20"
            y="24"
            width="10"
            height="52"
            rx="3"
            fill="#3d1a47"
            {...inked}
          />
          <rect
            x="70"
            y="24"
            width="10"
            height="52"
            rx="3"
            fill="#3d1a47"
            {...inked}
          />
          <rect
            x="78"
            y="30"
            width="12"
            height="40"
            rx="3"
            fill="#3d1a47"
            {...inked}
          />
        </g>
        <path
          d="M18 18 l5 -7 M28 14 l2 -9 M80 84 l7 4 M76 92 l4 6"
          {...inked}
          strokeWidth="3"
        />
      </>
    ),
  },
  shopping: {
    color: "#a46ee8",
    dots: "#b384ee",
    picture: (
      <>
        {/* A bag, with a smaller one behind it */}
        <path d="M58 28 L86 28 L90 74 L62 74 Z" fill="#ffc93c" {...inked} />
        <path
          d="M24 36 C24 16 50 16 50 36"
          fill="none"
          {...inked}
          strokeWidth="4.5"
        />
        <path d="M14 36 L60 36 L66 92 L8 92 Z" fill="#fbf1f4" {...inked} />
        <path
          d="M37 74 C24 66 23 58 28 55 C32 53 35 55 37 58 C39 55 42 53 46 55 C51 58 50 66 37 74 Z"
          fill="#ff2e63"
          {...inked}
          strokeWidth="2.5"
        />
      </>
    ),
  },
  art: {
    color: "#f28fb8",
    dots: "#f5a4c6",
    picture: (
      <>
        {/* A palette and a brush */}
        <path
          d="M50 12 C24 12 8 30 8 50 C8 72 26 88 48 88 C58 88 60 80 55 74 C50 68 54 62 62 62 C78 62 92 58 92 42 C92 24 74 12 50 12 Z"
          fill="#fbf1f4"
          {...inked}
        />
        <circle
          cx="30"
          cy="34"
          r="7"
          fill="#ff2e63"
          {...inked}
          strokeWidth="2.5"
        />
        <circle
          cx="52"
          cy="27"
          r="7"
          fill="#ffc93c"
          {...inked}
          strokeWidth="2.5"
        />
        <circle
          cx="73"
          cy="36"
          r="7"
          fill="#5cc8ff"
          {...inked}
          strokeWidth="2.5"
        />
        <circle
          cx="27"
          cy="58"
          r="7"
          fill="#3fe0a0"
          {...inked}
          strokeWidth="2.5"
        />
        <path
          d="M66 96 L90 64"
          stroke="#7d4a29"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d="M86 69 L95 57 C99 52 103 58 98 63 Z"
          fill="#3d1a47"
          {...inked}
          strokeWidth="2.5"
        />
      </>
    ),
  },
};

const HEART =
  "M0 21 C-25 4 -22 -19 -9 -19 C-3 -19 0 -14 0 -10 C0 -14 3 -19 9 -19 C22 -19 25 4 0 21 Z";

/** The two hearts of "You and me?", tied together by the thread. */
function TiedHearts({ locked }: { locked: boolean }) {
  return (
    <>
      <g className={locked ? "fill-mist" : "fill-lipstick"} {...inked}>
        <path d={HEART} transform="translate(30 37) rotate(-12)" />
        <path d={HEART} transform="translate(70 43) rotate(12)" />
      </g>
      {!locked && (
        <Strand d="M34 57 C38 86 48 88 52 78 C56 68 42 66 44 78 C46 90 62 88 66 63" />
      )}
    </>
  );
}

/** "I'm out.": one heart, broken in two, and the thread between them snapped. */
function BrokenHeart({ locked }: { locked: boolean }) {
  return (
    <>
      <g className={locked ? "fill-mist" : "fill-lipstick"} {...inked}>
        <path
          d="M46 62 C18 45 16 22 31 19 C39 17 45 23 47 28 L41 37 L50 44 L43 53 Z"
          transform="rotate(-9 40 40)"
        />
        <path
          d="M54 66 L51 57 L60 48 L52 39 L58 31 C62 25 70 21 77 24 C91 30 84 52 54 66 Z"
          transform="rotate(10 64 44)"
        />
      </g>
      {!locked && (
        <>
          <Strand d="M38 63 C34 72 24 74 24 84 C24 88 27 90 29 88" />
          <Strand d="M66 68 C70 76 80 78 79 87 C78 90 75 90 74 88" />
        </>
      )}
    </>
  );
}

/** What each card shows: in its middle, and small in its corner as its index. */
function picture(
  card: Card,
  locked: boolean,
): { svg: ReactNode; viewBox: string } {
  if (card.kind === "activity")
    return { svg: ART[card.activity].picture, viewBox: "0 0 100 100" };
  return {
    svg:
      card.kind === "proposal" ? (
        <TiedHearts locked={locked} />
      ) : (
        <BrokenHeart locked={locked} />
      ),
    viewBox: "0 0 100 92",
  };
}

/**
 * A card's small picture, as in its top-left corner. Also marks, in the send
 * phase, which card went to whom. Sized and outlined by `className`.
 */
export function CardIndex({
  card,
  locked = false,
  corner = false,
  className = "",
}: {
  card: Card;
  locked?: boolean;
  /** The card's own corner, which browser tests find by `data-index`. */
  corner?: boolean;
  className?: string;
}) {
  const { svg, viewBox } = picture(card, locked);
  return (
    <span
      data-index={corner ? "" : undefined}
      className={`grid place-items-center ${locked ? "bg-velvet" : "bg-paper"} ${className}`}
    >
      <svg viewBox={viewBox} className="w-[82%] overflow-visible" aria-hidden>
        {svg}
      </svg>
    </span>
  );
}

/** A card's picture, small in its top-left corner, so it is known when overlapped. */
function CornerIndex({ card, locked }: { card: Card; locked: boolean }) {
  return (
    <CardIndex
      card={card}
      locked={locked}
      corner
      className="absolute top-[4cqi] left-[4cqi] size-[25cqi] rounded-[4cqi] outline-[1.5cqi] outline-night"
    />
  );
}

/** An activity card: an admission ticket whose stub carries the invitation. */
export function ActivityCard({ activity }: { activity: Activity }) {
  const art = ART[activity];
  const card: Card = { kind: "activity", activity };
  return (
    <div className="ticket-card lay">
      <div
        className="relative flex h-full flex-col"
        style={{ background: art.color }}
      >
        <div
          className="halftone flex h-[70%] items-center justify-center"
          style={{ "--dots": art.dots } as CSSProperties}
        >
          <svg
            viewBox="0 0 100 100"
            className="w-[86%] overflow-visible"
            aria-hidden
          >
            {art.picture}
          </svg>
        </div>
        <p className="flex flex-1 items-center justify-center border-t-[1.8cqi] border-dotted border-night bg-paper px-[5cqi] text-center font-display text-[max(12px,14.5cqi)] leading-none text-balance text-night">
          {GAME_CONFIG.activities[activity].line}
        </p>
        <CornerIndex card={card} locked={false} />
      </div>
    </div>
  );
}

/** The special cards are napkins: "You and me?" and "I'm out.". */
export function SpecialCard({
  kind,
  locked = false,
}: {
  kind: "proposal" | "breakup";
  locked?: boolean;
}) {
  const card: Card = { kind };
  const { svg, viewBox } = picture(card, locked);
  return (
    <div className="lay @container relative aspect-[5/7]">
      <div
        className={`napkin relative flex h-full flex-col ${locked ? "bg-velvet-light" : "bg-paper"}`}
      >
        <svg
          viewBox={viewBox}
          className={`mt-[6cqi] w-full ${locked ? "opacity-60" : ""}`}
          aria-hidden
        >
          {svg}
        </svg>
        <p
          className={`flex flex-1 items-center justify-center px-[10cqi] pb-[8cqi] text-center font-display text-[max(12px,17cqi)] leading-none text-balance ${locked ? "text-mist" : "text-night"}`}
        >
          {GAME_CONFIG.specialCards[kind].line}
        </p>
        <CornerIndex card={card} locked={locked} />
      </div>
      {locked && (
        <p className="absolute inset-x-[-3cqi] top-[60cqi] flex -rotate-3 items-center justify-center gap-[5cqi] bg-marquee py-[4cqi] text-[max(12px,13.5cqi)] leading-[1.05] font-extrabold text-night">
          <LockIcon className="w-[17cqi] shrink-0" />
          <span className="w-min whitespace-nowrap">
            Unlocks in <br />
            round {GAME_CONFIG.unlockRound}
          </span>
        </p>
      )}
    </div>
  );
}

/**
 * A card's picture alone, in the card's own colors: for a list, where a whole
 * card would be too small to read. Its words go beside it as plain text.
 */
export function CardThumb({ card, className = "" }: { card: Card; className?: string }) {
  if (card.kind === "activity") {
    const art = ART[card.activity];
    return (
      <div
        aria-hidden
        className={`@container lay aspect-square overflow-hidden rounded-[12%] outline-2 outline-night ${className}`}
        style={{ background: art.color }}
      >
        <div
          className="halftone grid size-full place-items-center"
          style={{ "--dots": art.dots } as CSSProperties}
        >
          <svg viewBox="0 0 100 100" className="w-[84%] overflow-visible">
            {art.picture}
          </svg>
        </div>
      </div>
    );
  }
  const { svg, viewBox } = picture(card, false);
  return (
    <div aria-hidden className={`@container lay aspect-square ${className}`}>
      <div className="napkin grid size-full place-items-center bg-paper">
        <svg viewBox={viewBox} className="w-[88%]">
          {svg}
        </svg>
      </div>
    </div>
  );
}

/** Any card in a hand. */
export function CardFace({
  card,
  locked = false,
}: {
  card: Card;
  locked?: boolean;
}) {
  return card.kind === "activity" ? (
    <ActivityCard activity={card.activity} />
  ) : (
    <SpecialCard kind={card.kind} locked={locked} />
  );
}
