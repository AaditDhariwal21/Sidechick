// What every round screen has: the header with the round, the timer, the menu
// your role icon and Your Notes. Each phase draws its own shell, so moving to
// the next phase closes whatever panel is open.

import { GAME_CONFIG, type Avatar, type RoomView } from "@sidechick/shared";
import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import type { Notices } from "../../game/notices";
import type { Person } from "../../game/players";
import { secondsLeft } from "../../net/clock";
import { useGame, useNow, useSession } from "../../state/context";
import { errorMessage } from "../../state/messages";
import { GameHeader } from "../../ui/GameHeader";
import { GameMenu } from "../../ui/GameMenu";
import { RolePanel } from "../../ui/RolePanel";
import { YourNotesButton, YourNotesPanel } from "./YourNotes";

export const NoticesContext = createContext<Notices | null>(null);

export function useNotices(): Notices {
  const notices = useContext(NoticesContext);
  if (!notices) throw new Error("Round screens need the notices");
  return notices;
}

/** Whole seconds left, and how long the timed part is. Follows the server's clock. */
export function useRoundTimer(view: RoomView): { seconds: number; of: number } {
  const offset = useGame((state) => state.offset);
  const now = useNow(view.timing !== null);
  const timing = view.timing;
  // During the round intro the send phase has not started: its full time shows.
  if (view.stage === "intro") {
    const of = GAME_CONFIG.phaseSeconds.send;
    return { seconds: of, of };
  }
  if (!timing) return { seconds: 0, of: 1 };
  // The discussion's timer counts the talking, not the results flip before it.
  const start = timing.flipEndsAt ?? timing.startedAt;
  const of = Math.max(1, Math.round((timing.endsAt - start) / 1000));
  return { seconds: Math.min(of, secondsLeft(timing.endsAt, offset, now)), of };
}

export function GameShell({
  view,
  prompt,
  urgent,
  you,
  pinRef,
  titleRef,
  titleHidden,
  onPerson,
  children,
  className = "",
}: {
  view: RoomView;
  prompt: string;
  urgent?: boolean;
  you?: { avatar: Avatar };
  pinRef?: Ref<SVGSVGElement>;
  titleRef?: Ref<HTMLParagraphElement>;
  titleHidden?: boolean;
  /** Discussion only: opens a player's panel from Your Notes. */
  onPerson?(person: Person): void;
  children: ReactNode;
  className?: string;
}) {
  const intro = view.stage === "intro";
  const session = useSession();
  const notices = useNotices();
  const [roleOpen, setRoleOpen] = useState(false);
  const closeRole = useCallback(() => setRoleOpen(false), []);
  const [notesOpen, setNotesOpen] = useState(false);
  const closeNotes = useCallback(() => setNotesOpen(false), []);
  const { seconds, of } = useRoundTimer(view);
  const game = view.game;
  if (!game) return null;

  const endGame = async () => {
    const error = await session.endGame();
    if (error) notices.say(errorMessage(error));
  };

  return (
    // The screen is laid out by its own size, not the window's.
    // Nothing can be used during the round intro.
    <div className="@container h-full" inert={intro}>
      <div
        className={`relative flex h-full flex-col overflow-clip bg-night px-3 pt-[max(12px,env(safe-area-inset-top))] @xl:px-6 @xl:pt-5 ${className}`}
      >
        <div className="mx-auto w-full max-w-[1800px] shrink-0">
          <GameHeader
            round={game.round}
            prompt={prompt}
            urgent={urgent}
            seconds={seconds}
            of={of}
            hurry={view.stage === "send" || view.stage === "accept"}
            titleRef={titleRef}
            titleHidden={titleHidden}
            role={game.self.role}
            onRole={() => setRoleOpen(true)}
            you={you}
            pinRef={pinRef}
            menu={
              <GameMenu
                isHost={view.hostId === view.playerId}
                onLeave={() => void session.leave()}
                onEndGame={() => void endGame()}
              />
            }
            notes={<YourNotesButton onOpen={() => setNotesOpen(true)} />}
          />
        </div>
        {children}
      </div>
      {roleOpen && <RolePanel game={game} onClose={closeRole} />}
      {notesOpen && (
        <YourNotesPanel
          view={view}
          onClose={closeNotes}
          onPerson={
            onPerson &&
            ((person) => {
              closeNotes();
              onPerson(person);
            })
          }
        />
      )}
    </div>
  );
}
