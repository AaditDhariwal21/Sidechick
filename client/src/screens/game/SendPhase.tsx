// Send phase: pick a card, then tap a player. No confirmation and no undo.
// The card leaves the hand at once; if the server refuses it, it comes back
// with the reason.

import { GAME_CONFIG, type PlayerId, type RoomView } from "@sidechick/shared";
import { useCallback, useRef, useState, type MouseEvent } from "react";
import {
  canSendAnything,
  cardFor,
  handCards,
  sendTargets,
  type CardKey,
  type InFlight,
} from "../../game/sending";
import { useSession } from "../../state/context";
import { errorMessage } from "../../state/messages";
import { Flying, type Flight } from "../../ui/Flying";
import { Hand } from "../../ui/Hand";
import { cardWidth, handHeight } from "../../ui/layout";
import { PlayerGrid } from "../../ui/PlayerGrid";
import { useSize } from "../../ui/useSize";
import { GameShell, useNotices } from "./GameShell";
import { RoundIntro } from "./RoundIntro";

export function SendPhase({ view }: { view: RoomView }) {
  const session = useSession();
  const notices = useNotices();
  const root = useRef<HTMLDivElement>(null);
  const { width, height } = useSize(root);
  const [selected, setSelected] = useState<CardKey | null>(null);
  const [inFlight, setInFlight] = useState<InFlight | null>(null);
  const [flight, setFlight] = useState<Flight | null>(null);
  const [pin, setPin] = useState<SVGSVGElement | null>(null);
  // The round intro comes first: the same screen, with nothing to use yet.
  const intro = view.stage === "intro";
  const [title, setTitle] = useState<HTMLParagraphElement | null>(null);
  const [landed, setLanded] = useState(false);
  const onLanded = useCallback(() => setLanded(true), []);
  const game = view.game!;
  const me = view.players.find((p) => p.id === view.playerId);

  // The special cards pop open once the intro has said so.
  const unlocking = game.round === GAME_CONFIG.unlockRound && !intro;
  const cards = handCards(view, inFlight).map((c) =>
    unlocking && c.card.kind !== "activity" ? { ...c, unlocking: true } : c,
  );
  // A card sent elsewhere, or no longer in the hand, is no longer picked.
  const picked = cards.find((c) => c.key === selected) ?? null;
  const players = sendTargets(view, picked?.card ?? null, inFlight);
  const anything = canSendAnything(cards, players);

  const send = async (to: PlayerId) => {
    // One card at a time: taps while one is on its way are ignored.
    if (!picked || inFlight) return;
    const key = picked.key as CardKey;
    const from = root.current
      ?.querySelector(`[data-card="${key}"]`)
      ?.getBoundingClientRect();
    const target = root.current
      ?.querySelector(`[data-player="${to}"] figure`)
      ?.getBoundingClientRect();
    if (from && target) setFlight({ card: picked, from, to: target });
    setInFlight({ key, to });
    setSelected(null);
    const error = await session.send(to, cardFor(key));
    setInFlight(null);
    if (error) notices.say(`That card didn't go. ${errorMessage(error)}`);
  };

  // Tapping anything that is not a card or a player puts the card back.
  const onBackground = (event: MouseEvent) => {
    if (
      !(event.target as Element).closest(
        "[data-card], [data-player], header, [role=dialog]",
      )
    )
      setSelected(null);
  };

  const card = cardWidth(width, height);
  const prompt = picked
    ? "Now tap a player"
    : anything || inFlight
      ? "Pick a card"
      : "Nothing more to send this round";

  return (
    <GameShell
      view={view}
      prompt={prompt}
      urgent={picked !== null}
      you={me && { avatar: me.avatar }}
      pinRef={setPin}
      titleRef={setTitle}
      titleHidden={intro && !landed}
    >
      {intro && view.timing && (
        <RoundIntro
          round={game.round}
          timing={view.timing}
          title={title}
          onLanded={onLanded}
        />
      )}
      <div
        ref={root}
        onClick={onBackground}
        className="relative flex min-h-0 flex-1 flex-col"
      >
        <PlayerGrid
          players={players}
          threads={{ from: pin, quiet: picked !== null }}
          onPick={(id) => void send(id)}
          className="-mx-3 min-h-0 flex-1 @xl:-mx-6"
        />
        {cards.length > 0 ? (
          <Hand
            cards={cards}
            selected={picked?.key ?? null}
            onSelect={(key) => setSelected(key as CardKey | null)}
            card={card}
            className="-mx-3 w-[calc(100%+1.5rem)] max-w-6xl shrink-0 @xl:mx-auto @xl:w-full"
            height={handHeight(card)}
          />
        ) : (
          <div
            style={{ height: handHeight(card) }}
            className="grid shrink-0 place-items-center px-6 text-center"
          >
            <p className="max-w-xs text-mist">
              Every card is out. The round carries on when the timer ends.
            </p>
          </div>
        )}
        {flight && <Flying {...flight} onLanded={() => setFlight(null)} />}
      </div>
    </GameShell>
  );
}
