import type { RoomView } from "@sidechick/shared";
import { progress, serverTime } from "../net/clock";
import { useGame, useNow } from "../state/context";
import { ActivityCard } from "../ui/Card";
import { RoleIcon } from "../ui/icons";
import { MysteryPhoto } from "../ui/MysteryPhoto";
import { Photo } from "../ui/Photo";
import {
  activityName,
  compositionText,
  objective,
  ROLE_NAMES,
} from "../ui/roles";
import { ThreadLayer, type Link } from "../ui/Thread";

/** When each part appears, in milliseconds into the reveal. */
const AT = { light: 500, name: 1000, prints: 1500, words: 1900 };
/** How long before the end it fades to dark again. */
const OUT = 600;

const TIED: readonly Link[] = [{ from: { id: "me" }, to: { id: "them" } }];
const SNAPPED: readonly Link[] = [{ ...TIED[0]!, snapped: true }];

/**
 * The biggest moment before the game: dark, then a spotlight, then your role.
 * The background, brightness, timing and layout are the same for every role,
 * so the glow on a face across the table gives nothing away. Only the words
 * and the picture in the middle differ.
 */
export function RoleReveal({ view }: { view: RoomView }) {
  const offset = useGame((state) => state.offset);
  const now = useNow(true, 100);
  const { game, timing } = view;
  const me = view.players.find((p) => p.id === view.playerId);

  const start = timing?.startedAt ?? 0;
  const length = timing ? timing.endsAt - timing.startedAt : 0;
  const elapsed = timing ? serverTime(offset, now) - start : Infinity;
  const shown = (at: number) => elapsed >= at;
  const ending = timing
    ? progress(timing, offset, now) * length > length - OUT
    : false;
  const left = timing ? 1 - progress(timing, offset, now) : 0;

  if (!game || !me) return <div className="h-full bg-black" />;
  const { role, favorites, victimProgress } = game.self;
  const target = victimProgress?.target;

  const labels =
    role === "committed" && favorites
      ? {
          me: `You like ${activityName(favorites.own)}`,
          them: `Your partner likes ${activityName(favorites.partner)}`,
        }
      : role === "sidechick"
        ? { me: "You", them: "Any Committed player" }
        : { me: "You", them: `${target ?? "Some"} hearts to break` };

  const fade = (at: number) =>
    `transition-[opacity,translate] duration-700 ease-out ${shown(at) && !ending ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"}`;

  return (
    <section
      aria-live="polite"
      aria-label="Your role"
      className="role-reveal safe-pad bg-black"
    >
      {/* The same light for every role. */}
      <div
        aria-hidden
        className={`role-light absolute inset-0 transition-opacity duration-700 ${shown(AT.light) && !ending ? "opacity-100" : "opacity-0"}`}
      />
      <div className="role-layout">
        <header className={`role-head ${fade(AT.name)}`}>
          <p className="font-display text-lead text-mist">You are</p>
          <div className="mt-2 flex items-center justify-center gap-3">
            <span className="grid size-[1.35em] shrink-0 place-items-center rounded-full border-2 border-velvet-light bg-velvet role-name-size">
              <RoleIcon role={role} className="w-[0.85em]" />
            </span>
            <h1
              className={`role-name-size font-display leading-none text-marquee ${shown(AT.name) ? "animate-slam" : ""}`}
            >
              {ROLE_NAMES[role]}
            </h1>
          </div>
        </header>

        <div className={`role-picture ${fade(AT.prints)}`}>
          <ThreadLayer
            links={role === "heartbreaker" ? SNAPPED : TIED}
            slack={0.16}
            className="role-prints"
          >
            <figure className="role-print">
              <Photo id="me" name={me.name} avatar={me.avatar} tilt={-4} />
              {/* Committed: each favorite as the card itself, to look for among
                  the cards you are sent. Its words are below. */}
              {favorites && (
                <div data-clue="own" aria-hidden className="role-clue rotate-3">
                  <ActivityCard activity={favorites.own} />
                </div>
              )}
              <figcaption className="role-caption">{labels.me}</figcaption>
            </figure>
            <figure className="role-print">
              <MysteryPhoto id="them" tilt={4} />
              {favorites && (
                <div data-clue="partner" aria-hidden className="role-clue -rotate-3">
                  <ActivityCard activity={favorites.partner} />
                </div>
              )}
              <figcaption className="role-caption">{labels.them}</figcaption>
            </figure>
          </ThreadLayer>
        </div>

        <div className={`role-words ${fade(AT.words)}`}>
          <p className="role-objective font-bold">{objective(role, target)}</p>
          <p className="mt-3 text-mist">
            In this room: {compositionText(game.composition)}.
          </p>
        </div>
      </div>
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-1.5 bg-shade">
        <div
          style={{ width: `${left * 100}%` }}
          className="mx-auto h-full bg-marquee/70"
        />
      </div>
    </section>
  );
}
