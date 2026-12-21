// The How to play slides, in order, for someone who has never heard of the
// game: one idea each, a title and at most three short sentences. Every
// number comes from the game's config, and every picture is drawn with the
// game's own parts.

import { ACTIVITIES, GAME_CONFIG } from "@sidechick/shared";
import { useReducedMotion } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import { countLabel } from "../game/revealPlan";
import { activityName, ROLE_NAMES } from "../ui/roles";
import { ActivityCard, SpecialCard } from "../ui/Card";
import { CrossIcon, RoleIcon, TickIcon } from "../ui/icons";
import { Meter } from "../ui/Meter";
import { look } from "../ui/Avatar";
import { MysteryPhoto } from "../ui/MysteryPhoto";
import { Photo } from "../ui/Photo";
import { ThreadLayer, type Link } from "../ui/Thread";
import { Timer } from "../ui/Timer";
import { BoardRow } from "./game/Discussion";
import { HeartIcon } from "./game/reveal/panels";

const {
  linkLine,
  heartbreakLine,
  points,
  unlockRound,
  rounds,
  phaseSeconds,
  hostileRoles,
  victimTargets,
  minPlayers,
  meter,
  specialCards,
} = GAME_CONFIG;

const PEOPLE = {
  meera: { name: "Meera", avatar: look(7, 1, 2, 2) },
  kabir: { name: "Kabir", avatar: look(3, 0, 1, 0) },
  riya: { name: "Riya", avatar: look(0, 2, 0, 0) },
  dev: { name: "Dev", avatar: look(1, 3, 3, 1, 3) },
};

/** "+10", "−20": signed, with a real minus sign. */
const signed = (n: number) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`);

/** "2 with 6 to 9 players, 3 with 10 to 12". */
const victimBands = victimTargets
  .map(({ upTo, target }, i) => {
    const from = i === 0 ? minPlayers : victimTargets[i - 1]!.upTo + 1;
    return `${target} with ${from} to ${upTo}${i === 0 ? " players" : ""}`;
  })
  .join(", ");

/** "1", or "1 or 2" when odd and even rooms differ. */
const howMany = (role: "sidechick" | "heartbreaker") => {
  const { even, odd } = hostileRoles;
  return even[role] === odd[role]
    ? `${even[role]} ${even[role] === 1 ? "player" : "players"}`
    : `${Math.min(even[role], odd[role])} or ${Math.max(even[role], odd[role])} players`;
};

const share = (value: number) =>
  ((value - meter.min) / (meter.max - meter.min)) * 100;

const TIED: readonly Link[] = [{ from: { id: "how-a" }, to: { id: "how-b" } }];

export interface Slide {
  title: string;
  text: ReactNode;
  art: ReactNode;
  /** The picture may be wider than it is tall: the board needs the width. */
  wide?: boolean;
}

/** Pictures fill a square, and scale with it. */
function Art({ children }: { children: ReactNode }) {
  return (
    <div className="grid size-full place-items-center @container">
      {children}
    </div>
  );
}

function Badge({
  role,
  className = "size-[34cqi]",
}: {
  role: "committed" | "sidechick" | "heartbreaker";
  className?: string;
}) {
  return (
    <div
      className={`grid shrink-0 place-items-center rounded-full border-[0.8cqi] border-velvet-light bg-velvet ${className}`}
    >
      <RoleIcon role={role} className="w-[62%]" />
    </div>
  );
}

/** Words in a picture: never under 12 px, bigger as the picture grows. */
const small = "text-[max(12px,4.6cqi)] leading-tight";

/** A meter that fills a card at a time, then starts again. Still if motion is reduced. */
function FillingMeter() {
  const still = useReducedMotion();
  const start = points.activity;
  const top = linkLine + points.activity * 2;
  const [value, setValue] = useState(still ? start * 3 : start);
  useEffect(() => {
    if (still) return;
    const timer = setInterval(
      () => setValue((v) => (v + points.activity > top ? start : v + points.activity)),
      1100,
    );
    return () => clearInterval(timer);
  }, [still, start, top]);
  return <Meter value={value} name={`${PEOPLE.meera.name} and ${PEOPLE.kabir.name}`} />;
}

/** A label pinned above or below a line on the meter. */
function LineLabel({
  at,
  below = false,
  color,
  children,
}: {
  at: number;
  below?: boolean;
  color: string;
  children: ReactNode;
}) {
  // The same row as the Meter's, so the label sits right over its line.
  return (
    <div className="flex gap-1.5" aria-hidden>
      <div className="relative h-[2.6em] flex-1">
        <span
          style={{ left: `${share(at)}%` }}
          className={`absolute flex -translate-x-1/2 flex-col items-center text-center leading-none font-extrabold whitespace-nowrap ${color} ${below ? "top-0" : "bottom-0 flex-col-reverse"}`}
        >
          <span className="h-[0.7em] w-0.5 bg-current" />
          <span className="py-[0.15em]">{children}</span>
        </span>
      </div>
      <span className="invisible min-w-[3ch] text-[13px] font-extrabold">100</span>
    </div>
  );
}

const BOARD = [
  {
    person: { id: "how-meera", ...PEOPLE.meera, away: false },
    lines: [
      { other: { id: "how-kabir", ...PEOPLE.kabir, away: false }, change: points.activity * 2, from: 20, to: 20 + points.activity * 2 },
      { other: { id: "how-riya", ...PEOPLE.riya, away: false }, change: points.activity, from: 30, to: 30 + points.activity },
    ],
    more: 0,
  },
  {
    person: { id: "how-dev", ...PEOPLE.dev, away: false },
    lines: [
      { other: { id: "how-riya", ...PEOPLE.riya, away: false }, change: points.breakup, from: linkLine + 30, to: linkLine + 30 + points.breakup },
    ],
    more: 0,
  },
];

/** One phase of a round: its timer, full, and its name. */
function Phase({ seconds, name }: { seconds: number; name: string }) {
  return (
    <div className="flex flex-col items-center gap-[1.5cqi]">
      <Timer seconds={seconds} of={seconds} className="w-[27cqi]" />
      <span className={`${small} font-bold`}>{name}</span>
    </div>
  );
}

export const SLIDES: Slide[] = [
  {
    title: "Secret roles",
    text: "Everyone gets a secret role. How many of each depends on the room size. Everyone knows the mix, but not who is who.",
    art: (
      <Art>
        <ul className="grid gap-[5cqi]">
          {(
            [
              ["committed", "Everyone else"],
              ["sidechick", howMany("sidechick")],
              ["heartbreaker", howMany("heartbreaker")],
            ] as const
          ).map(([role, count]) => (
            <li key={role} className="flex items-center gap-[4cqi]">
              <Badge role={role} className="size-[25cqi]" />
              <span className="flex flex-col">
                <span className="font-display text-[max(16px,9cqi)] leading-none">
                  {ROLE_NAMES[role]}
                </span>
                <span className="mt-[1.5cqi] text-[max(12px,5.5cqi)] leading-tight font-bold text-mist">
                  {count}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </Art>
    ),
  },
  {
    title: ROLE_NAMES.committed,
    text: (
      <>
        You have a secret true partner, but you don&rsquo;t know who. Your clue:
        your favorite activity, and theirs. <strong>Win</strong> by ending the
        game linked only to your true partner.
      </>
    ),
    art: (
      <Art>
        <ThreadLayer
          links={TIED}
          slack={0.16}
          className="flex w-[88cqi] items-start justify-center gap-[8cqi]"
        >
          <figure className="w-[36cqi]">
            <Photo id="how-a" {...PEOPLE.meera} tilt={-4} />
            <figcaption className={`${small} mt-[3cqi] text-center font-bold`}>
              You like {activityName("food")}
            </figcaption>
          </figure>
          <figure className="w-[36cqi]">
            <MysteryPhoto id="how-b" tilt={4} />
            <figcaption className={`${small} mt-[3cqi] text-center font-bold`}>
              Your partner likes {activityName("movies")}
            </figcaption>
          </figure>
        </ThreadLayer>
      </Art>
    ),
  },
  {
    title: ROLE_NAMES.sidechick,
    text: (
      <>
        You have no true partner. <strong>Win</strong> by ending the game linked
        to at least one {ROLE_NAMES.committed} player.
      </>
    ),
    art: (
      <Art>
        <ThreadLayer
          links={TIED}
          slack={0.16}
          className="flex w-[80cqi] items-center justify-between"
        >
          <div className="grid w-[34cqi] place-items-center">
            <Badge role="sidechick" />
            <span data-tie="how-a" className="-mt-[4cqi] h-0 w-[10cqi]" />
          </div>
          <Photo id="how-b" {...PEOPLE.riya} tilt={4} className="w-[36cqi]" />
        </ThreadLayer>
      </Art>
    ),
  },
  {
    title: ROLE_NAMES.heartbreaker,
    text: (
      <>
        Link with players, build the meter up, then break up. Each breakup at{" "}
        {heartbreakLine} or more breaks a heart. <strong>Win</strong> by breaking
        enough different hearts: {victimBands}.
      </>
    ),
    art: (
      <Art>
        <div className="flex items-center gap-[7cqi]">
          <Badge role="heartbreaker" />
          <div className="flex flex-col items-center gap-[4cqi]">
            <HeartIcon broken className="w-[26cqi] -rotate-6" />
            <p className="reveal-count">
              <span className="reveal-count-number">
                {countLabel(victimTargets[0]!.target - 1, victimTargets[0]!.target)}
              </span>
              <span className="reveal-count-words">hearts broken</span>
            </p>
          </div>
        </div>
      </Art>
    ),
  },
  {
    title: `${rounds} rounds`,
    text: (
      <>
        Each round has three phases: send cards, accept cards, then discussion.
        Round {rounds} has no discussion. The final reveal comes straight after.
      </>
    ),
    art: (
      <Art>
        <div className="grid grid-cols-2 gap-[4cqi]">
          <div className="flex flex-col items-center gap-[2.5cqi] rounded-[3cqi] p-[3cqi]">
            <p className={`${small} font-bold text-mist`}>
              Rounds 1 to {rounds - 1}
            </p>
            <Phase seconds={phaseSeconds.send} name="Send" />
            <Phase seconds={phaseSeconds.accept} name="Accept" />
            <Phase seconds={phaseSeconds.discussion} name="Discussion" />
          </div>
          <div className="flex flex-col items-center gap-[2.5cqi] rounded-[3cqi] border-[0.8cqi] border-marquee bg-velvet/60 p-[3cqi]">
            <p className={`${small} font-bold text-marquee`}>Round {rounds}</p>
            <Phase seconds={phaseSeconds.send} name="Send" />
            <Phase seconds={phaseSeconds.accept} name="Accept" />
            <p className="mt-[2cqi] -rotate-3 rounded-[2cqi] bg-marquee px-[3cqi] py-[2cqi] text-center font-display text-[max(13px,5.5cqi)] leading-none text-night">
              Final reveal
            </p>
          </div>
        </div>
      </Art>
    ),
  },
  {
    title: "Activity cards",
    text: `There are ${ACTIVITIES.length} kinds of activity card. You get a new hand each round.`,
    art: (
      <Art>
        <div className="grid grid-cols-4 gap-[3cqi]">
          {ACTIVITIES.map((activity) => (
            <div key={activity} className="w-[20cqi]">
              <ActivityCard activity={activity} />
            </div>
          ))}
        </div>
      </Art>
    ),
  },
  {
    title: "Send and accept",
    text: "Send at most one card to each player per round. Everyone accepts or rejects the cards sent to them. No answer means rejected.",
    art: (
      <Art>
        <div className="flex w-[84cqi] flex-col items-center gap-[7cqi]">
          <div className="flex items-center gap-[3cqi]">
            <div className="w-[26cqi] -rotate-6">
              <ActivityCard activity="games" />
            </div>
            <svg viewBox="0 0 40 20" aria-hidden className="w-[16cqi] text-marquee">
              <path
                d="M2 10 H32 M24 3 L33 10 L24 17"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <Photo {...PEOPLE.kabir} tilt={4} className="w-[30cqi]" />
          </div>
          {/* The accept phase's own buttons, as a picture. */}
          <div inert aria-hidden className="grid w-full grid-cols-2 gap-[5cqi]">
            <span className="btn answer-btn answer-reject">
              <span className="btn-edge" />
              <span className="btn-face gap-1.5">
                <CrossIcon className="w-5" />
                Reject
              </span>
            </span>
            <span className="btn answer-btn answer-accept">
              <span className="btn-edge" />
              <span className="btn-face gap-1.5">
                <TickIcon className="w-5" />
                Accept
              </span>
            </span>
          </div>
        </div>
      </Art>
    ),
  },
  {
    title: "Meters",
    text: (
      <>
        Every pair of players shares a meter from {meter.min} to {meter.max}.
        Each accepted card adds {points.activity}. Everyone sees the meters, but
        not who sent what.
      </>
    ),
    art: (
      <Art>
        <div className="flex w-[80cqi] flex-col items-center gap-[6cqi]">
          <div className="flex gap-[8cqi]">
            <Photo {...PEOPLE.meera} tilt={-4} className="w-[30cqi]" />
            <Photo {...PEOPLE.kabir} tilt={4} className="w-[30cqi]" />
          </div>
          <div className="flex w-[62cqi] items-center gap-[3cqi] [zoom:1.3]">
            <div className="flex-1">
              <FillingMeter />
            </div>
            <span className="font-display text-mint">
              {signed(points.activity)}
            </span>
          </div>
        </div>
      </Art>
    ),
  },
  {
    title: "The two lines",
    text: (
      <>
        At the <strong className="text-mint">link line</strong> ({linkLine})
        you can propose. At the{" "}
        <strong className="text-lipstick">heartbreak line</strong> (
        {heartbreakLine}), a breakup counts for a {ROLE_NAMES.heartbreaker}.
      </>
    ),
    art: (
      <Art>
        <div className="w-[66cqi] text-[12px] [zoom:1.35]">
          <LineLabel at={linkLine} color="text-mint">
            Link line {linkLine}
          </LineLabel>
          <Meter value={linkLine + 10} />
          <LineLabel at={heartbreakLine} below color="text-lipstick">
            Heartbreak line {heartbreakLine}
          </LineLabel>
        </div>
      </Art>
    ),
  },
  {
    title: "Special cards",
    text: (
      <>
        From round {unlockRound}, send &ldquo;{specialCards.proposal.line}&rdquo;
        at {linkLine} or more: accepted, it adds {points.proposal} and links you,
        in secret. &ldquo;{specialCards.breakup.line}&rdquo; ends a link at once,
        takes {Math.abs(points.breakup)} off, and needs no answer.
      </>
    ),
    art: (
      <Art>
        <div className="flex items-center gap-[6cqi]">
          <div className="w-[36cqi] -rotate-6">
            <SpecialCard kind="proposal" />
          </div>
          <div className="w-[36cqi] rotate-6">
            <SpecialCard kind="breakup" />
          </div>
        </div>
      </Art>
    ),
  },
  {
    title: "Talk, then win",
    text: `Talk face to face while the board shows every meter change. Only links still standing after round ${rounds} count.`,
    wide: true,
    art: (
      <Art>
        <ul inert aria-hidden className="howto-board grid w-full max-w-[24rem] gap-2">
          {BOARD.map((entry) => (
            <li key={entry.person.id}>
              <BoardRow entry={entry} mine={false} onOpen={() => {}} />
            </li>
          ))}
        </ul>
      </Art>
    ),
  },
];
