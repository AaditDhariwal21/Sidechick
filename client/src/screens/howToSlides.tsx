// The How to play slides: one idea each, short enough to read in a few
// seconds. Every number comes from the game's config.

import { GAME_CONFIG, type Avatar } from "@sidechick/shared";
import type { ReactNode } from "react";
import { ActivityCard, SpecialCard } from "../ui/Card";
import { RoleIcon } from "../ui/icons";
import { Meter } from "../ui/Meter";
import { Photo } from "../ui/Photo";
import { ThreadLayer, type Link } from "../ui/Thread";
import { Timer } from "../ui/Timer";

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
  specialCards,
} = GAME_CONFIG;

const look = (
  color: number,
  hair: number,
  eyes: number,
  mouth: number,
  facialHair = 0,
): Avatar => ({ color, hair, eyes, mouth, facialHair });

const PEOPLE = {
  meera: { name: "Meera", avatar: look(7, 1, 2, 2) },
  kabir: { name: "Kabir", avatar: look(3, 0, 1, 0) },
  riya: { name: "Riya", avatar: look(0, 2, 0, 0) },
  dev: { name: "Dev", avatar: look(1, 3, 3, 1, 1) },
};

/** "+10", "−20": signed, with a real minus sign. */
const signed = (n: number) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`);

const clock = (seconds: number) =>
  seconds < 60
    ? `${seconds} seconds`
    : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** "3 with 6 to 9 players, 4 with 10 to 15". */
const victimBands = victimTargets
  .map(({ upTo, target }, i) => {
    const from = i === 0 ? minPlayers : victimTargets[i - 1]!.upTo + 1;
    return `${target} with ${from} to ${upTo} players`;
  })
  .join(", ");

const count = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

const TIED: readonly Link[] = [{ from: { id: "how-a" }, to: { id: "how-b" } }];

export interface Slide {
  title: string;
  text: ReactNode;
  art: ReactNode;
}

/** Pictures fill a square, and scale with it. */
function Art({ children }: { children: ReactNode }) {
  return (
    <div className="grid size-full place-items-center @container">
      {children}
    </div>
  );
}

function Badge({ role }: { role: "committed" | "sidechick" | "heartbreaker" }) {
  return (
    <div className="grid size-[34cqi] place-items-center rounded-full border-[0.8cqi] border-velvet-light bg-velvet">
      <RoleIcon role={role} className="w-[21cqi]" />
    </div>
  );
}

export const SLIDES: Slide[] = [
  {
    title: "Secret couples",
    text: "Some of you are secretly in couples. Find your other half, without anyone working out who you are.",
    art: (
      <Art>
        <ThreadLayer
          links={TIED}
          slack={0.18}
          className="flex w-[86cqi] items-end justify-center"
        >
          <Photo id="how-a" {...PEOPLE.meera} tilt={-6} className="w-[34cqi]" />
          <Photo
            {...PEOPLE.dev}
            tilt={2}
            className="z-[-1] -mx-[4cqi] mb-[10cqi] w-[24cqi] opacity-70"
          />
          <Photo id="how-b" {...PEOPLE.kabir} tilt={5} className="w-[34cqi]" />
        </ThreadLayer>
      </Art>
    ),
  },
  {
    title: "Committed",
    text: (
      <>
        Most of you. You know your favorite and your partner&rsquo;s, but not
        who they are. <strong>Win</strong> by ending the game linked to your
        partner, and nobody else.
      </>
    ),
    art: (
      <Art>
        <div className="flex flex-col items-center gap-[5cqi]">
          <Badge role="committed" />
          <div className="flex gap-[4cqi]">
            <div className="w-[26cqi] -rotate-6">
              <ActivityCard activity="food" />
            </div>
            <div className="w-[26cqi] rotate-6">
              <ActivityCard activity="movies" />
            </div>
          </div>
        </div>
      </Art>
    ),
  },
  {
    title: "The Sidechick",
    text: (
      <>
        There&rsquo;s{" "}
        {count(hostileRoles.even.sidechick, "Sidechick", "Sidechicks")}.{" "}
        <strong>Win</strong> by ending the game linked to at least one Committed
        player.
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
    title: "Heartbreakers",
    text: (
      <>
        {count(hostileRoles.even.heartbreaker, "Heartbreaker", "Heartbreakers")}
        , or {hostileRoles.odd.heartbreaker} with an odd number of players.{" "}
        <strong>Win</strong> by breaking hearts: {victimBands}.
      </>
    ),
    art: (
      <Art>
        <div className="flex flex-col items-center gap-[6cqi]">
          <Badge role="heartbreaker" />
          <div className="w-[72cqi] [zoom:1.3]">
            <Meter value={heartbreakLine + 10} />
          </div>
        </div>
      </Art>
    ),
  },
  {
    title: "Send cards",
    text: (
      <>
        Each round you get a new hand. Tap a card, then a player, and it&rsquo;s
        sent. One card to each player per round.
      </>
    ),
    art: (
      <Art>
        <div className="flex items-end pl-[6cqi]">
          {(["clubbing", "art", "travel"] as const).map((activity, i) => (
            <div
              key={activity}
              style={{
                rotate: `${(i - 1) * 8}deg`,
                translate: `0 ${i === 1 ? -4 : 0}cqi`,
              }}
              className="-ml-[6cqi] w-[30cqi] origin-bottom"
            >
              <ActivityCard activity={activity} />
            </div>
          ))}
        </div>
      </Art>
    ),
  },
  {
    title: "Accept or reject",
    text: (
      <>
        Then you answer every card sent to you. Accept, and your meter with them
        goes up {signed(points.activity)}. Reject, and nothing changes.
      </>
    ),
    art: (
      <Art>
        <div className="flex w-[78cqi] flex-col items-center gap-[4cqi]">
          <div className="flex items-center gap-[5cqi]">
            <Photo {...PEOPLE.kabir} tilt={-3} className="w-[34cqi]" />
            <div className="w-[26cqi] rotate-6">
              <ActivityCard activity="games" />
            </div>
          </div>
          <div className="flex w-full items-center gap-[3cqi] [zoom:1.2]">
            <div className="flex-1">
              <Meter value={20 + points.activity} name={PEOPLE.kabir.name} />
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
    title: "Meters and lines",
    text: (
      <>
        Every pair shares a meter, and everyone can see them all. At{" "}
        <strong className="text-mint">{linkLine}</strong> you can link. At{" "}
        <strong className="text-lipstick">{heartbreakLine}</strong>, a breakup
        breaks a heart.
      </>
    ),
    art: (
      <Art>
        <div className="w-[76cqi] space-y-[5cqi] [zoom:1.3]">
          {[20, linkLine + 10, heartbreakLine + 10].map((value) => (
            <Meter key={value} value={value} />
          ))}
        </div>
      </Art>
    ),
  },
  {
    title: specialCards.proposal.line,
    text: (
      <>
        From round {unlockRound}. Send it to someone at {linkLine} or more. If
        they accept: {signed(points.proposal)} and you&rsquo;re linked. Only the
        two of you know.
      </>
    ),
    art: (
      <Art>
        <div className="flex items-center gap-[5cqi]">
          <div className="w-[34cqi] -rotate-6">
            <SpecialCard kind="proposal" />
          </div>
          <ThreadLayer
            links={TIED}
            slack={0.2}
            className="flex w-[44cqi] flex-col items-center gap-[6cqi]"
          >
            <Photo
              id="how-a"
              {...PEOPLE.meera}
              tilt={-4}
              className="w-[26cqi] self-start"
            />
            <Photo
              id="how-b"
              {...PEOPLE.kabir}
              tilt={5}
              className="w-[26cqi] self-end"
            />
          </ThreadLayer>
        </div>
      </Art>
    ),
  },
  {
    title: specialCards.breakup.line,
    text: (
      <>
        Ends a link: {signed(points.breakup)}, no answer needed. At{" "}
        {heartbreakLine} or more with a Heartbreaker, that&rsquo;s a broken
        heart.
      </>
    ),
    art: (
      <Art>
        <div className="flex items-center gap-[6cqi]">
          <div className="w-[34cqi] rotate-6">
            <SpecialCard kind="breakup" />
          </div>
          <div className="w-[30cqi] space-y-[3cqi]">
            <Badge role="heartbreaker" />
          </div>
        </div>
      </Art>
    ),
  },
  {
    title: "The rounds",
    text: (
      <>
        Send for {clock(phaseSeconds.send)}, accept for{" "}
        {clock(phaseSeconds.accept)}, then talk it over for{" "}
        {clock(phaseSeconds.discussion)}. Round {rounds} is blind: no talking,
        straight to the big reveal.
      </>
    ),
    art: (
      <Art>
        <div className="flex flex-col items-center gap-[5cqi]">
          <Timer
            seconds={phaseSeconds.discussion}
            of={phaseSeconds.discussion}
            className="w-[56cqi]"
          />
          <p className="font-display text-[11cqi] leading-none">
            {rounds} rounds
          </p>
        </div>
      </Art>
    ),
  },
];
