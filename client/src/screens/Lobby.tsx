import { GAME_CONFIG, type RoomView } from "@sidechick/shared";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useRef, useState } from "react";
import { progress, secondsLeft } from "../net/clock";
import { useGame, useNow, useSession } from "../state/context";
import { errorMessage, type ErrorCode } from "../state/messages";
import { Button } from "../ui/Button";
import { Photo } from "../ui/Photo";
import { useSize } from "../ui/useSize";
import { LOBBY_GAP, lobbyLayout } from "./lobbyLayout";

const { minPlayers, maxPlayers } = GAME_CONFIG;
const TILTS = [-2, 1.5, -1, 2, -1.5, 1, -2.5, 0.5];

/**
 * Everyone who is here, the code to get in, and the host's Start. A place for
 * every possible player, so nobody moves when someone arrives.
 */
export function Lobby({ view }: { view: RoomView }) {
  const session = useSession();
  const isHost = view.hostId === view.playerId;
  const host = view.players.find((p) => p.id === view.hostId);
  const count = view.players.length;
  const counting = view.stage === "countdown";
  const short = minPlayers - count;
  const [error, setError] = useState<ErrorCode | null>(null);
  const [busy, setBusy] = useState(false);

  const act = async (action: () => Promise<ErrorCode | null>) => {
    setBusy(true);
    setError(await action());
    setBusy(false);
  };

  return (
    <div className="lobby safe-pad bg-night">
      {/* Under the countdown, only its own Leave can be reached. */}
      <div
        className="lobby-layout"
        inert={counting}
        aria-hidden={counting || undefined}
      >
        <div className="lobby-side">
          <div className="lobby-top">
            <Button
              look="secondary"
              className="lobby-leave"
              onClick={() => void session.leave()}
            >
              Leave
            </Button>
            <CodeSign code={view.code} />
            <p className="lobby-count text-right leading-none">
              <span className="font-display text-title">
                {count}
                <span className="text-mist">/{maxPlayers}</span>
              </span>
              <span className="block text-caption text-mist">players</span>
            </p>
          </div>
          <div className="lobby-actions space-y-2.5">
            {view.countdownStopped && view.stage === "lobby" && (
              <p
                role="status"
                className="-rotate-1 bg-marquee px-4 py-2 text-caption font-bold text-night"
              >
                Countdown stopped:{" "}
                {view.countdownStopped === "joined"
                  ? "someone joined."
                  : "someone left."}{" "}
                {isHost
                  ? "Press Start again."
                  : "The host needs to start again."}
              </p>
            )}
            {isHost ? (
              <>
                <Button
                  onClick={() => act(session.startGame)}
                  disabled={busy || short > 0}
                  aria-describedby="start-reason"
                >
                  Start
                </Button>
                <p
                  id="start-reason"
                  className="text-center text-caption text-mist"
                >
                  {short > 0
                    ? `${minPlayers} players needed to start: ${short} more to go.`
                    : "Everyone here? Start when you're ready."}
                </p>
                {view.botsAllowed && (
                  <button
                    type="button"
                    onClick={() => act(session.addBot)}
                    disabled={busy || count >= maxPlayers}
                    className="mx-auto block rounded-full border-2 border-dashed border-velvet-light px-4 py-1.5 text-caption font-bold text-mist disabled:opacity-50"
                  >
                    Add a bot (dev)
                  </button>
                )}
              </>
            ) : (
              <p className="bg-velvet px-4 py-3 text-center font-bold">
                Waiting for {host ? host.name : "the host"} to start
                <span className="animate-blink">…</span>
              </p>
            )}
            {error && (
              <p
                role="alert"
                className="text-center text-caption font-bold text-marquee"
              >
                {errorMessage(error)}
              </p>
            )}
          </div>
        </div>
        <Places view={view} />
      </div>
      {counting && view.timing && (
        <Countdown timing={view.timing} onLeave={() => void session.leave()} />
      )}
    </div>
  );
}

/** The room code, big enough to read from across the table. */
function CodeSign({ code }: { code: string }) {
  return (
    <div className="lobby-code lay w-fit -rotate-1 bg-shade px-4 pt-1.5 pb-2 text-center outline-2 outline-velvet-light">
      <p className="text-caption leading-tight font-bold text-mist">
        Room code
      </p>
      <p
        aria-label={[...code].join(" ")}
        className="lobby-code-text font-display leading-none tracking-[0.12em] text-marquee"
      >
        {code}
      </p>
    </div>
  );
}

function Places({ view }: { view: RoomView }) {
  const box = useRef<HTMLDivElement>(null);
  const { width, height } = useSize(box);
  const { columns, tile } = lobbyLayout(width, height, maxPlayers);
  const still = useReducedMotion();
  const empty = Math.max(0, maxPlayers - view.players.length);
  return (
    <div ref={box} className="lobby-grid">
      {tile > 0 && (
        <ul
          aria-label="Players"
          style={{
            gridTemplateColumns: `repeat(${columns}, ${tile}px)`,
            columnGap: LOBBY_GAP.x,
            rowGap: LOBBY_GAP.y,
          }}
          className="grid h-full content-center justify-center"
        >
          <AnimatePresence initial={false}>
            {view.players.map((player, i) => (
              <motion.li
                key={player.id}
                layout={!still}
                initial={
                  still
                    ? { opacity: 0 }
                    : { opacity: 0, y: -40, rotate: -8, scale: 1.15 }
                }
                animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
                exit={
                  still ? { opacity: 0 } : { opacity: 0, y: 30, scale: 0.8 }
                }
                transition={{ type: "spring", stiffness: 420, damping: 26 }}
              >
                <Photo
                  name={player.name}
                  avatar={player.avatar}
                  host={player.id === view.hostId}
                  tilt={TILTS[i % TILTS.length]}
                />
                {player.id === view.playerId && (
                  <span className="sr-only">(you)</span>
                )}
              </motion.li>
            ))}
          </AnimatePresence>
          {Array.from({ length: empty }, (_, i) => (
            <li
              key={`empty${i}`}
              aria-hidden
              style={{ aspectRatio: "1 / 1.19" }}
              className="rounded-print border-2 border-dashed border-velvet-light/60"
            />
          ))}
        </ul>
      )}
    </div>
  );
}

/** 5 to 0 over the lobby, which goes dark as it runs out. */
function Countdown({
  timing,
  onLeave,
}: {
  timing: NonNullable<RoomView["timing"]>;
  onLeave(): void;
}) {
  const offset = useGame((state) => state.offset);
  const now = useNow(true, 100);
  const left = secondsLeft(timing.endsAt, offset, now);
  const done = progress(timing, offset, now);
  return (
    <div
      style={{ backgroundColor: `rgb(8 2 12 / ${0.72 + done * 0.28})` }}
      className="safe-pad fixed inset-0 z-50 grid grid-rows-[1fr_auto] place-items-center"
    >
      <div
        role="timer"
        aria-live="assertive"
        aria-label={`Starting in ${left}`}
        className="text-center"
      >
        <p className="font-display text-title text-mist">Get ready</p>
        <p
          key={left}
          className="animate-tick font-display text-[min(52vw,40vh)] leading-none text-marquee"
        >
          {left}
        </p>
      </div>
      {/* Still free to go until the game starts. */}
      <Button look="secondary" className="lobby-leave" onClick={onLeave}>
        Leave
      </Button>
    </div>
  );
}
