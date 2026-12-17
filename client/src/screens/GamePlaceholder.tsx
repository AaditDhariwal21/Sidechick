// A stand-in for the game screens, so a game can be followed from start to
// end. Section 4 replaces it with the real send, accept and discussion screens.

import { GAME_CONFIG, type RoomView, type Stage } from "@sidechick/shared";
import { useCallback, useState } from "react";
import { secondsLeft } from "../net/clock";
import { useGame, useNow } from "../state/context";
import { GameHeader } from "../ui/GameHeader";
import { Message } from "../ui/Message";
import { RolePanel } from "../ui/RolePanel";

const STAGE_NAMES: Partial<Record<Stage, string>> = {
  send: "Send phase",
  accept: "Accept phase",
  discussion: "Discussion",
  finale: "No more secrets",
  reveal: "The reveal",
};

export function GamePlaceholder({ view }: { view: RoomView }) {
  const offset = useGame((state) => state.offset);
  const now = useNow(view.timing !== null);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const { game, timing } = view;

  if (!game)
    return (
      <Message title="The game has ended">
        The results screen arrives in a later section.
      </Message>
    );

  const name = STAGE_NAMES[view.stage] ?? "In game";
  const seconds = timing ? secondsLeft(timing.endsAt, offset, now) : 0;
  const of = timing
    ? Math.max(1, Math.round((timing.endsAt - timing.startedAt) / 1000))
    : 1;

  return (
    <div className="safe-pad flex h-full flex-col bg-night [--pad-x:12px] [--pad-y:12px]">
      <div className="mx-auto w-full max-w-[1800px]">
        <GameHeader
          round={game.round}
          prompt={name}
          seconds={seconds}
          of={of}
          role={game.self.role}
          onRole={() => setOpen(true)}
        />
      </div>
      <div className="grid flex-1 place-items-center p-6 text-center">
        <div>
          <p className="font-display text-display">
            Round {game.round} of {GAME_CONFIG.rounds}
          </p>
          <p className="mt-2 text-lead">{name}</p>
          <p className="mt-6 text-caption text-mist">
            The game screens arrive in the next section. Tap the icon at the top
            to see your role.
          </p>
        </div>
      </div>
      {open && <RolePanel game={game} onClose={close} />}
    </div>
  );
}
