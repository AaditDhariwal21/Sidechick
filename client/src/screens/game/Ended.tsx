// The end of a game. End game: everyone's roles and the true pairs, with no
// wins or losses. After round 10: a plain stand-in for the reveal, listing what
// each step shows, until the real reveal is built, then your own result. Both
// end with Play again and Leave.

import {
  FINAL_REVEAL_STEP,
  type PairStatus,
  type PlayerId,
  type RoomView,
} from "@sidechick/shared";
import { useState, type ReactNode } from "react";
import { people } from "../../game/players";
import { useSession } from "../../state/context";
import { errorMessage } from "../../state/messages";
import { Button } from "../../ui/Button";
import { useNotices } from "./GameShell";
import { Results } from "./Results";

function useNames(view: RoomView) {
  const all = people(view);
  const left = new Set(
    view.endedEarly?.leftPlayerIds ?? view.game?.reveal?.leftPlayerIds ?? [],
  );
  const name = (id: PlayerId) => {
    const who = all.get(id)?.name ?? "Someone";
    return left.has(id) ? `${who} (left the game)` : who;
  };
  const names = (ids: PlayerId[]) => ids.map(name).join(", ") || "nobody";
  return { name, names };
}

function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="safe-pad h-full overflow-y-auto bg-night [--pad-x:20px] [--pad-y:24px]">
      <div className="mx-auto max-w-xl space-y-5">
        <h1 className="font-display text-display">{title}</h1>
        {children}
      </div>
    </section>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="bg-velvet px-5 py-4">
      <h2 className="font-display text-lead">{title}</h2>
      <div className="mt-2 space-y-1">{children}</div>
    </div>
  );
}

/** Play again and Leave, with "Waiting for host" once tapped. */
export function AfterGame({ view }: { view: RoomView }) {
  const session = useSession();
  const notices = useNotices();
  const [busy, setBusy] = useState(false);
  const again = async () => {
    setBusy(true);
    const error = await session.playAgain();
    setBusy(false);
    if (error) notices.say(errorMessage(error));
  };
  return (
    <div className="space-y-3 pb-4">
      {view.waitingForHost ? (
        <p role="status" className="bg-velvet px-5 py-4 text-center font-bold">
          Waiting for the host to open the lobby…
        </p>
      ) : (
        <Button onClick={() => void again()} disabled={busy}>
          Play again
        </Button>
      )}
      <Button look="secondary" onClick={() => void session.leave()}>
        Leave
      </Button>
    </div>
  );
}

function Roles({ view, roles }: { view: RoomView; roles: RoomView["endedEarly"] }) {
  const { name, names } = useNames(view);
  if (!roles) return null;
  const { truePairs, sidechicks, heartbreakers } = roles.roles;
  return (
    <Block title="Who was who">
      {truePairs.map(([a, b]) => (
        <p key={a}>
          True pair: {name(a)} and {name(b)}
        </p>
      ))}
      <p>Sidechick: {names(sidechicks)}</p>
      <p>Heartbreaker: {names(heartbreakers)}</p>
    </Block>
  );
}

export function EndedEarly({ view }: { view: RoomView }) {
  return (
    <Page title="Game ended">
      <p className="text-lead">The host ended the game, so nobody wins.</p>
      <Roles view={view} roles={view.endedEarly} />
      <AfterGame view={view} />
    </Page>
  );
}

const PAIR_STATUS: Record<PairStatus, string> = {
  together: "Together",
  split_up: "Split up",
  never_linked: "Never linked",
  left_game: "Left the game",
};

const result = (won: boolean | null) =>
  won === null ? "left the game" : won ? "Win" : "Lose";

export function RevealSteps({ view }: { view: RoomView }) {
  const session = useSession();
  const notices = useNotices();
  const { name, names } = useNames(view);
  const reveal = view.game?.reveal;
  if (!reveal) return null;
  const isHost = view.hostId === view.playerId;
  if (reveal.step === FINAL_REVEAL_STEP) return <Results view={view} />;

  const next = async () => {
    const error = await session.revealNext(reveal.step);
    if (error && error !== "stale_step") notices.say(errorMessage(error));
  };

  return (
    <Page title="The reveal">
      <p className="text-mist">
        Step {reveal.step} of {FINAL_REVEAL_STEP}
      </p>
      <Roles view={view} roles={reveal} />
      {reveal.pairChecks && (
        <Block title="The true pairs">
          {reveal.pairChecks.map(({ players: [a, b], status }) => (
            <p key={a}>
              {name(a)} and {name(b)}: {PAIR_STATUS[status]}
            </p>
          ))}
        </Block>
      )}
      {reveal.sidechickResults && (
        <Block title="Sidechick">
          {reveal.sidechickResults.map((r) => (
            <p key={r.playerId}>
              {name(r.playerId)} hooked{" "}
              {names(r.hooked.map((h) => h.playerId))}: {result(r.won)}
            </p>
          ))}
        </Block>
      )}
      {reveal.heartbreakerResults && (
        <Block title="Heartbreaker">
          {reveal.heartbreakerResults.map((r) => (
            <p key={r.playerId}>
              {name(r.playerId)} broke {r.victims.length}/{r.target} hearts (
              {names(r.victims)}). Still linked: {names(r.linksStanding)}.{" "}
              {result(r.won)}
            </p>
          ))}
        </Block>
      )}
      {isHost ? (
        <div className="pb-4">
          <Button onClick={() => void next()}>Next</Button>
        </div>
      ) : (
        <p className="pb-4 text-center text-mist">Host controls the reveal</p>
      )}
    </Page>
  );
}
