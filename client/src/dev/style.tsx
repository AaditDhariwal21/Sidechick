// The style page: /style.html on the dev server. It is a separate page that
// `vite build` does not know about, so none of it is in production.
// ?screen=home, game or cork opens one sample screen at full size. The game's
// sample options are in the address too, such as &players=10&hand=3&links=6.
// ?screen=reveal plays the real reveal from sample outcomes: see revealLab.tsx.

import {
  AVATAR_OPTIONS,
  GAME_CONFIG,
  type Avatar as AvatarChoice,
  type Role,
} from "@sidechick/shared";
import { StrictMode, useEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "../styles.css";
import "./dev.css";
import { Button } from "../ui/Button";
import { AVATAR_CHOICES, Avatar, look, tooAlike } from "../ui/Avatar";
import { checkAvatarParts, MARGIN, type CheckResult } from "./avatarCheck";
import { ActivityCard, SpecialCard } from "../ui/Card";
import { RoleIcon } from "../ui/icons";
import { Logo } from "../ui/Logo";
import { Meter } from "../ui/Meter";
import { Panel } from "../ui/Panel";
import { Photo } from "../ui/Photo";
import { Stamp, VerdictStamp } from "../ui/Stamp";
import { TextInput } from "../ui/TextInput";
import { Timer } from "../ui/Timer";
import {
  CorkSample,
  DEFAULT_GAME,
  GameSample,
  HomeSample,
  PEOPLE,
  type GameOptions,
} from "./samples";
import { RevealLab } from "./revealLab";

const ROLES: Role[] = ["committed", "sidechick", "heartbreaker"];

const SWATCHES: [name: string, className: string][] = [
  ["night", "bg-night outline-1 outline-velvet-light"],
  ["velvet", "bg-velvet"],
  ["lipstick", "bg-lipstick"],
  ["marquee", "bg-marquee"],
  ["frost", "bg-frost"],
  ["mint", "bg-mint"],
  ["paper", "bg-paper"],
  ["cork", "bg-cork"],
];

// --- Sample options, kept in the address so a full-size screen can be shared ---

function readOptions(): GameOptions {
  const query = new URLSearchParams(location.search);
  const pick = <T,>(name: string, allowed: readonly T[], fallback: T): T => {
    const raw = query.get(name);
    return allowed.find((value) => String(value) === raw) ?? fallback;
  };
  return {
    players: pick("players", [6, 10, 12] as const, DEFAULT_GAME.players),
    hand: pick("hand", [2, 3, 4, 5] as const, DEFAULT_GAME.hand),
    locked: query.get("locked") === "true",
    links: pick("links", [0, 1, 3, 6] as const, DEFAULT_GAME.links),
    role: pick("role", ROLES, DEFAULT_GAME.role),
  };
}

function useOptions(): [GameOptions, (change: Partial<GameOptions>) => void] {
  const [options, setOptions] = useState(readOptions);
  const change = (update: Partial<GameOptions>) => {
    const next = { ...options, ...update };
    setOptions(next);
    const query = new URLSearchParams(location.search);
    for (const [name, value] of Object.entries(next))
      query.set(name, String(value));
    history.replaceState(null, "", `?${query}`);
  };
  return [options, change];
}

function Choice<T extends string | number | boolean>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly [T, string][];
  onChange(value: T): void;
}) {
  return (
    <fieldset className="flex flex-wrap items-center gap-1.5">
      <legend className="sr-only">{label}</legend>
      <span className="mr-1 w-20 text-caption font-bold text-mist">
        {label}
      </span>
      {options.map(([option, text]) => (
        <button
          key={String(option)}
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
          className="rounded-full border-2 border-velvet-light px-3 py-1 text-caption font-bold aria-pressed:border-marquee aria-pressed:bg-marquee aria-pressed:text-night"
        >
          {text}
        </button>
      ))}
    </fieldset>
  );
}

function Controls({
  options,
  change,
}: {
  options: GameOptions;
  change(update: Partial<GameOptions>): void;
}) {
  return (
    <div className="space-y-2">
      <Choice
        label="Players"
        value={options.players}
        options={[
          [6, "6"],
          [10, "10"],
          [12, "12"],
        ]}
        onChange={(players) => change({ players })}
      />
      <Choice
        label="Activities"
        value={options.hand}
        options={[
          [2, "2"],
          [3, "3"],
          [4, "4"],
          [5, "5"],
        ]}
        onChange={(hand) => change({ hand })}
      />
      <Choice
        label="Specials"
        value={options.locked}
        options={[
          [false, "Unlocked"],
          [true, "Locked"],
        ]}
        onChange={(locked) => change({ locked })}
      />
      <Choice
        label="Links"
        value={options.links}
        options={[
          [0, "0"],
          [1, "1"],
          [3, "3"],
          [6, "6"],
        ]}
        onChange={(links) => change({ links })}
      />
      <Choice
        label="Role icon"
        value={options.role}
        options={ROLES.map((role) => [role, role] as const)}
        onChange={(role) => change({ role })}
      />
    </div>
  );
}

// --- The page ----------------------------------------------------------------------

/** Each face detail with every hair, eyes and mouth, others plain. */
const CHECK_COLUMNS: [string, Partial<AvatarChoice>][] = [
  ...AVATAR_CHOICES.hair.map((name, hair): [string, Partial<AvatarChoice>] => [name, { hair }]),
  ...AVATAR_CHOICES.eyes.map((name, eyes): [string, Partial<AvatarChoice>] => [name, { eyes }]),
  ...AVATAR_CHOICES.mouth.map((name, mouth): [string, Partial<AvatarChoice>] => [name, { mouth }]),
];

function AvatarCheck() {
  const [result, setResult] = useState<CheckResult | null>(null);
  useEffect(() => {
    void checkAvatarParts().then(setResult);
  }, []);
  const verdict = !result ? "running" : result.problems.length ? "fail" : "pass";
  return (
    <section className="space-y-5 px-5 pb-12">
      <h2 className="text-center font-display text-title">Avatar check</h2>
      <p data-avatar-check={verdict} className="mx-auto max-w-md text-center">
        {!result
          ? "Checking every face detail…"
          : result.problems.length === 0
            ? `All clear: every face detail sits inside the face, ${MARGIN} from its edge, and touches no hair, eyes or eyewear in ${result.pairs} pairs; skin details touch no mouth.`
            : `${result.problems.length} problems:`}
      </p>
      {result && result.problems.length > 0 && (
        <ul className="mx-auto max-w-md list-disc pl-5 text-lipstick">
          {result.problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      )}
      {[96, 40].map((size) => (
        <div key={size} className="space-y-2">
          <h3 className="text-center text-lead font-bold">At {size} px</h3>
          <div className="overflow-x-auto pb-2">
            <table className="mx-auto border-separate border-spacing-1">
              {size > 40 && (
                <thead>
                  <tr>
                    <th />
                    {CHECK_COLUMNS.map(([name]) => (
                      <th key={name} className="align-bottom text-caption font-bold text-mist">
                        {name}
                      </th>
                    ))}
                  </tr>
                </thead>
              )}
              <tbody>
                {AVATAR_CHOICES.details.slice(1).map((detail, i) => (
                  <tr key={detail}>
                    <th className="pr-2 text-right text-caption font-bold whitespace-nowrap">
                      {detail}
                    </th>
                    {CHECK_COLUMNS.map(([name, part]) => (
                      <td key={name} title={`${detail}, ${name}`}>
                        <div style={{ width: size }}>
                          <Avatar
                            look={{ ...PLAIN, ...part, details: i + 1 }}
                            className="block w-full rounded-[3px]"
                          />
                        </div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </section>
  );
}

type Part = keyof AvatarChoice;
const PART_NAMES: [Part, string][] = [
  ["color", "Color"],
  ["backdrop", "Backdrop"],
  ["hair", "Hair"],
  ["eyes", "Eyes"],
  ["mouth", "Mouth"],
  ["details", "Face details"],
];

/** Plain enough that each option shows on its own. */
const PLAIN: AvatarChoice = look(0, 3, 0, 0);
const option = (part: Part, name: string) =>
  AVATAR_CHOICES[part].indexOf(name);

/** A row of small photos, each with its own caption. */
function Prints({ looks }: { looks: [string, AvatarChoice][] }) {
  return (
    <div className="grid grid-cols-4 gap-x-2 gap-y-3">
      {looks.map(([name, avatar]) => (
        <Photo key={name} name={name} avatar={avatar} className="w-full" />
      ))}
    </div>
  );
}

function AvatarOptions() {
  const eyewear = ["sunglasses", "round glasses", "eye patch"];
  const alike: [string, AvatarChoice][] = [];
  for (let color = 0; color < AVATAR_OPTIONS.color; color++)
    for (let backdrop = 0; backdrop < AVATAR_OPTIONS.backdrop; backdrop++)
      if (tooAlike(color, backdrop))
        alike.push([
          `${AVATAR_CHOICES.color[color]}/${AVATAR_CHOICES.backdrop[backdrop]}`,
          { ...look(color, 0, 0, 0), backdrop },
        ]);
  return (
    <Section title="Avatar options">
      {PART_NAMES.map(([part, label]) => (
        <div key={part} className="space-y-2">
          <h3 className="text-lead font-bold">{label}</h3>
          <Prints
            looks={AVATAR_CHOICES[part].map((name, i) => [
              name,
              { ...PLAIN, [part]: i },
            ])}
          />
        </div>
      ))}
      {["cap", "top bun"].map((hair) => (
        <div key={hair} className="space-y-2">
          <h3 className="text-lead font-bold first-letter:uppercase">
            {hair} with eyewear
          </h3>
          <Prints
            looks={eyewear.map((eyes): [string, AvatarChoice] => [
              eyes,
              { ...PLAIN, hair: option("hair", hair), eyes: option("eyes", eyes) },
            ])}
          />
        </div>
      ))}
      <div className="space-y-2">
        <h3 className="text-lead font-bold">Face details with sunglasses</h3>
        <Prints
          looks={["heart tattoo", "star tattoo", "freckles", "beauty mark"].map(
            (details): [string, AvatarChoice] => [
              details,
              {
                ...PLAIN,
                eyes: option("eyes", "sunglasses"),
                details: option("details", details),
              },
            ],
          )}
        />
      </div>
      <div className="space-y-2">
        <h3 className="text-lead font-bold">Body too like its backdrop</h3>
        <Prints looks={alike} />
        <Note>
          These get a thicker outline. The player's choice is never changed.
        </Note>
      </div>
      <div className="flex items-end gap-3">
        {AVATAR_CHOICES.hair.map((name, i) => (
          <Photo key={name} name="" avatar={{ ...PLAIN, hair: i }} className="w-10" />
        ))}
      </div>
      <Note>The smallest size in a full room: 40 px.</Note>
    </Section>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-5">
      <h2 className="font-display text-title">{title}</h2>
      {children}
    </section>
  );
}

function Badge({ big, children }: { big?: boolean; children: ReactNode }) {
  return (
    <div
      className={`grid place-items-center rounded-full border-2 border-velvet-light bg-velvet ${big ? "size-26" : "size-13"}`}
    >
      {children}
    </div>
  );
}

const Note = ({ children }: { children: ReactNode }) => (
  <p className="text-caption text-mist">{children}</p>
);

function Components() {
  return (
    <div className="mx-auto max-w-md space-y-12 px-5 py-8">
      <Section title="Colors">
        <div className="grid grid-cols-5 gap-3">
          {SWATCHES.map(([name, className]) => (
            <div key={name}>
              <div className={`h-12 rounded-print ${className}`} />
              <p className="mt-1 text-caption">{name}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Type">
        <p className="font-display text-display">No more secrets</p>
        <p className="font-display text-title">Find your other half</p>
        <p className="text-lead font-bold">Tap a card, then a player</p>
        <p>Figtree does the explaining: rules, names and errors.</p>
        <Note>
          Captions are never smaller than this, and nothing is under 12 px.
        </Note>
      </Section>

      <Section title="Buttons">
        <Button>Start game</Button>
        <Button data-pressed>Start game</Button>
        <Button disabled>Start game</Button>
        <Button look="secondary">Join room</Button>
        <Button look="secondary" data-pressed>
          Join room
        </Button>
        <Button look="secondary" disabled>
          Join room
        </Button>
        <Note>Normal, pressed and disabled.</Note>
      </Section>

      <Section title="Text input">
        <TextInput label="Your name" placeholder="Up to 12 characters" />
        <TextInput
          label="Your name"
          defaultValue="Meera"
          error="Someone here is already Meera. Try another name."
        />
      </Section>

      <Section title="Player photo">
        <div className="flex items-end gap-5">
          <Photo {...PEOPLE.nina} tilt={-2} className="w-32" host />
          <Photo {...PEOPLE.christabelle} tilt={1.5} className="w-24" />
          <Photo {...PEOPLE.zoe} className="w-21" />
        </div>
        <Note>
          The host tag shows in the lobby only. The smallest print holds 12
          characters at 12 px.
        </Note>
      </Section>

      <AvatarOptions />

      <Section title="Role icons">
        <div className="grid grid-cols-3 gap-3">
          {ROLES.map((role) => (
            <div key={role} className="flex flex-col items-center gap-2">
              <Badge>
                <RoleIcon role={role} className="w-8" />
              </Badge>
              <Badge big>
                <RoleIcon role={role} className="w-16" />
              </Badge>
              <p className="text-caption text-mist capitalize">{role}</p>
            </div>
          ))}
        </div>
        <Note>
          At header size, and enlarged. Each phone only ever draws its own, and
          the game header blurs it: see the game screen below.
        </Note>
        <Panel>
          <p>The role panel opens from the icon. Stage 6 fills it in.</p>
        </Panel>
      </Section>

      <Section title="Countdown timer">
        <div className="flex items-center justify-between">
          <Timer seconds={150} of={150} />
          <Timer seconds={18} of={30} />
          <Timer seconds={4} of={30} />
        </div>
      </Section>

      <Section title="Meter">
        {[0, 30, GAME_CONFIG.linkLine, 50, GAME_CONFIG.heartbreakLine, 100].map(
          (value) => (
            <Meter key={value} value={value} />
          ),
        )}
        <div className="flex gap-3">
          {[10, 40, 70, 100].map((value) => (
            <div key={value} className="w-21">
              <Meter value={value} />
            </div>
          ))}
        </div>
        <p className="flex gap-5 text-caption">
          <span className="border-l-4 border-mint pl-2">
            Link line, {GAME_CONFIG.linkLine}
          </span>
          <span className="border-l-4 border-lipstick pl-2">
            Heartbreak line, {GAME_CONFIG.heartbreakLine}
          </span>
        </p>
      </Section>

      <Section title="Cards">
        <div className="grid grid-cols-4 gap-3">
          {(
            [
              "food",
              "clubbing",
              "movies",
              "games",
              "travel",
              "fitness",
              "shopping",
              "art",
            ] as const
          ).map((activity) => (
            <ActivityCard key={activity} activity={activity} />
          ))}
          <SpecialCard kind="proposal" />
          <SpecialCard kind="breakup" />
          <SpecialCard kind="proposal" locked />
          <SpecialCard kind="breakup" locked />
        </div>
      </Section>

      <Section title="Stamps">
        <div className="flex flex-wrap gap-5">
          <VerdictStamp won />
          <VerdictStamp won={false} />
          <Stamp ink="frost">Together</Stamp>
          <Stamp ink="lipstick">Split up</Stamp>
        </div>
        <Note>Win is always blue and Lose always red, for every role.</Note>
      </Section>
    </div>
  );
}

function Frame({
  width,
  height,
  children,
}: {
  width: number;
  height: number;
  children: ReactNode;
}) {
  return (
    <div
      style={{ width, height }}
      className="shrink-0 outline-2 outline-velvet-light"
    >
      {children}
    </div>
  );
}

/** The logo on the curtain, at one text size. */
function OnCurtain({ size }: { size: number }) {
  return (
    <div
      style={{ fontSize: size }}
      className="relative isolate grid place-items-center bg-night px-[0.3em] pt-[0.25em] pb-[0.45em]"
    >
      <div aria-hidden className="curtain absolute inset-0 -z-10" />
      <Logo className="-rotate-3" />
    </div>
  );
}

/** The logo on the curtain: at laptop size, as the home screen draws it at 1366 x 650, then small. */
function Logos() {
  return (
    <div className="space-y-6">
      <h2 className="text-center font-display text-title">Logo</h2>
      <div className="flex flex-wrap items-center justify-center gap-8">
        <OnCurtain size={101} />
        <OnCurtain size={32} />
      </div>
      <Note>
        <span className="block text-center">
          At laptop size, as the home screen draws it at 1366 x 650, and small.
          The home screen below shows it at phone size.
        </span>
      </Note>
    </div>
  );
}

function OpenLinks() {
  const query = new URLSearchParams(location.search);
  const open = (screen: string) => {
    query.set("screen", screen);
    return `?${query}`;
  };
  return (
    <p className="flex flex-wrap gap-x-5 gap-y-2 font-bold">
      Open full size:
      <a className="underline" href={open("home")}>
        Home
      </a>
      <a className="underline" href={open("game")}>
        Game
      </a>
      <a className="underline" href={open("cork")}>
        Reveal
      </a>
    </p>
  );
}

function StylePage() {
  const [options, change] = useOptions();
  return (
    <>
      <div className="mx-auto max-w-md px-5 pt-8">
        <OpenLinks />
      </div>
      <Components />
      <AvatarCheck />
      <div className="px-5 pb-12">
        <Logos />
      </div>
      <div className="space-y-6 px-5 pb-12">
        <h2 className="text-center font-display text-title">Game screen</h2>
        <div className="mx-auto w-fit">
          <Controls options={options} change={change} />
        </div>
        <div className="flex flex-wrap justify-center gap-8">
          <Frame width={360} height={640}>
            <GameSample options={options} />
          </Frame>
          <Frame width={390} height={844}>
            <GameSample options={options} />
          </Frame>
        </div>
        <h2 className="pt-6 text-center font-display text-title">
          Home and reveal
        </h2>
        <div className="flex flex-wrap justify-center gap-8">
          <Frame width={360} height={640}>
            <HomeSample />
          </Frame>
          <Frame width={360} height={640}>
            <CorkSample />
          </Frame>
        </div>
      </div>
    </>
  );
}

/** One sample at the size of the window. The game has its options in a drawer. */
function FullScreen({ screen }: { screen: string }) {
  const [options, change] = useOptions();
  const [open, setOpen] = useState(false);
  if (screen === "home") return <HomeSample />;
  if (screen === "cork") return <CorkSample />;
  return (
    <>
      <GameSample options={options} />
      <div className="fixed top-1/2 right-1 z-[60] flex -translate-y-1/2 flex-col items-end opacity-80">
        {open && (
          <div className="mb-2 rounded-print bg-velvet p-3 outline-2 outline-velvet-light">
            <Controls options={options} change={change} />
          </div>
        )}
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="rounded-full bg-shade/80 px-3 py-1 text-caption font-bold text-mist"
        >
          {open ? "Close" : "Sample"}
        </button>
      </div>
    </>
  );
}

function Page() {
  const screen = new URLSearchParams(location.search).get("screen");
  if (screen === "reveal") return <RevealLab />;
  if (screen === "home" || screen === "game" || screen === "cork") {
    return (
      <div className="h-dvh">
        <FullScreen screen={screen} />
      </div>
    );
  }
  return <StylePage />;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Page />
  </StrictMode>,
);
