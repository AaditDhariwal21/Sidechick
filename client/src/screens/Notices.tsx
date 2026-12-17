import { useState } from "react";
import { useGame, useSession } from "../state/context";
import { errorMessage, type ErrorCode } from "../state/messages";
import { Button } from "../ui/Button";
import { Message } from "../ui/Message";
import { Photo } from "../ui/Photo";

/** Getting back to a saved seat, after a reload or a lost connection. */
export function Returning() {
  const session = useSession();
  const offline = useGame((state) => state.link !== "online");
  return (
    <Message
      title="Getting you back in"
      actions={
        offline && (
          <Button look="secondary" onClick={() => void session.leave()}>
            Back to the start
          </Button>
        )
      }
    >
      {offline
        ? "Can't reach the game yet. It keeps trying, so stay on this page."
        : "One moment."}
    </Message>
  );
}

/** Dropped out of the lobby. Nothing happens until the player says so. */
export function Dropped({ code }: { code: string }) {
  const session = useSession();
  const [profile] = useState(() => session.savedProfile());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);
  const rejoin = async () => {
    setBusy(true);
    setError(await session.rejoinLobby());
    setBusy(false);
  };
  const leave = () => void session.leave();
  return (
    <Message
      title="You dropped out of the lobby"
      picture={
        profile && (
          <Photo
            name={profile.name}
            avatar={profile.avatar}
            tilt={-3}
            className="w-32 opacity-80 grayscale-[0.6]"
          />
        )
      }
      actions={
        <>
          <Button onClick={rejoin} disabled={busy}>
            Rejoin room {code}
          </Button>
          <Button look="secondary" onClick={leave}>
            Back to the start
          </Button>
        </>
      }
    >
      <p>
        Your connection was lost, so your place was freed. Rejoin to get back in
        as {profile ? profile.name : "before"}.
      </p>
      {error && (
        <p role="alert" className="mt-3 font-bold text-marquee">
          {errorMessage(error)}
        </p>
      )}
    </Message>
  );
}

/** This seat is open in another tab, which now has it. */
export function Elsewhere() {
  const session = useSession();
  return (
    <Message
      title="Open in another tab"
      actions={
        <Button look="secondary" onClick={() => session.playHere()}>
          Play in this tab instead
        </Button>
      }
    >
      You opened the game in another tab or window, so it plays there now. Use
      that one, or bring the game back here.
    </Message>
  );
}
