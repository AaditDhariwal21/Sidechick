// Every screen from round 1 to the end of the game. The server's stage picks
// the screen. Each phase is drawn fresh, so whatever was open or half-chosen
// in the last one is gone.

import type { RoomView } from "@sidechick/shared";
import { useEffect, useRef, useState } from "react";
import { createNotices, type Notices } from "../../game/notices";
import { Notes } from "../../ui/Notes";
import { AcceptPhase } from "./AcceptPhase";
import { Discussion } from "./Discussion";
import { EndedEarly, RevealSteps } from "./Ended";
import { Finale } from "./Finale";
import { NoticesContext } from "./GameShell";
import { SendPhase } from "./SendPhase";

export function Game({ view }: { view: RoomView }) {
  const [notices] = useState(createNotices);
  useGameNews(view, notices);
  return (
    <NoticesContext.Provider value={notices}>
      {/* The stage, for browser tests to wait on. */}
      <div data-stage={view.stage} className="h-full">
        {/* The intro and the send phase are one screen, so it stays put. */}
        <Screen
          key={`${view.stage === "intro" ? "send" : view.stage}:${view.game?.round ?? 0}`}
          view={view}
        />
      </div>
      <Notes notices={notices} />
    </NoticesContext.Provider>
  );
}

function Screen({ view }: { view: RoomView }) {
  switch (view.stage) {
    case "intro":
    case "send":
      return <SendPhase view={view} />;
    case "accept":
      return <AcceptPhase view={view} />;
    case "discussion":
      return <Discussion view={view} />;
    case "finale":
      return <Finale />;
    case "reveal":
      return <RevealSteps view={view} />;
    case "endedEarly":
      return <EndedEarly view={view} />;
    default:
      return null;
  }
}

/** Notes for what changed since the last view: who left, and a new host. */
export function useGameNews(view: RoomView, notices: Notices): void {
  const last = useRef<RoomView | null>(null);
  useEffect(() => {
    const before = last.current;
    last.current = view;
    if (!before) return;
    const me = view.playerId;

    const wasIn = new Set(
      before.game?.players.filter((p) => p.active).map((p) => p.id),
    );
    for (const player of view.game?.players ?? []) {
      if (player.id !== me && !player.active && wasIn.has(player.id))
        notices.say(`${player.name} left the game.`);
    }
    // Only this player's own view says so. It looks like any other note.
    if (view.game?.self.partnerLeft && before.game?.self.partnerLeft === false)
      notices.say("Your true pair left the game. You can stay and play or leave.");

    if (view.hostId === me && before.hostId !== me)
      notices.say("You're the host now.");
  }, [view, notices]);
}
