// The end of a game. After round 10: the heist map, section by section, then
// your own result. End game: the same board with the roles only, no wins or
// losses. Both end with Play again and Leave.

import { FINAL_REVEAL_STEP, type RoomView } from "@sidechick/shared";
import { useState } from "react";
import { useSession } from "../../state/context";
import { errorMessage } from "../../state/messages";
import { Button } from "../../ui/Button";
import { useNotices } from "./GameShell";
import { HeistMap } from "./reveal/HeistMap";
import { Results } from "./Results";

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

export function EndedEarly({ view }: { view: RoomView }) {
  return <HeistMap view={view} ended />;
}

export function RevealSteps({ view }: { view: RoomView }) {
  const step = view.game?.reveal?.step;
  if (!step) return null;
  if (step === FINAL_REVEAL_STEP) return <Results view={view} />;
  return <HeistMap view={view} />;
}
