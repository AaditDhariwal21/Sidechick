// Accept phase: every card sent to you, by sender, alphabetical. The first tap
// is final, so the two buttons are big and far apart, and a scroll never
// counts as a tap. Answered cards stay where they are, only quieter. Above
// them, "Cards you sent" lists your own cards, with no answers yet.

import type { InboxCard, PlayerId, RoomView } from "@sidechick/shared";
import { useRef, useState, type MouseEvent } from "react";
import { byName, meterBetween, people, type Person } from "../../game/players";
import { sentLines } from "../../game/sent";
import { useSession } from "../../state/context";
import { errorMessage } from "../../state/messages";
import { AwayLine } from "../../ui/AwayTag";
import { CardFace } from "../../ui/Card";
import { CrossIcon, TickIcon } from "../../ui/icons";
import { Meter } from "../../ui/Meter";
import { Photo } from "../../ui/Photo";
import { useSteadyTap } from "../../ui/useSteadyTap";
import { GameShell, useNotices } from "./GameShell";
import { SentCardsButton } from "./SentCards";

type Answer = "accepted" | "rejected";

interface Incoming extends InboxCard {
  person: Person;
  meter: number;
}

/** Needs a tap: not a breakup, not a "You and me?" both sent. */
const needsAnswer = (card: InboxCard) =>
  card.card.kind !== "breakup" && !card.automatic;

export function AcceptPhase({ view }: { view: RoomView }) {
  const session = useSession();
  const notices = useNotices();
  const scroller = useRef<HTMLDivElement>(null);
  const tap = useSteadyTap(scroller);
  // Answers on their way to the server, shown at once.
  const [sending, setSending] = useState<Record<PlayerId, Answer>>({});
  const game = view.game!;
  const all = people(view);

  const cards: Incoming[] = game.inbox
    .flatMap((card) => {
      const person = all.get(card.from);
      return person
        ? [{ ...card, person, meter: meterBetween(game, view.playerId, card.from) }]
        : [];
    })
    .sort((x, y) => byName(x.person, y.person));
  const answerOf = (card: InboxCard): Answer | null =>
    card.response ?? sending[card.from] ?? null;
  const left = cards.filter((c) => needsAnswer(c) && !answerOf(c)).length;
  // Your own cards only: it says nothing about who sent cards to you.
  const sent = sentLines(view);

  const answer = async (card: Incoming, accept: boolean, event: MouseEvent) => {
    if (!tap.steady(event) || answerOf(card)) return;
    const from = card.from;
    setSending((now) => ({ ...now, [from]: accept ? "accepted" : "rejected" }));
    const error = await session.answer(from, accept);
    if (!error) return;
    setSending(({ [from]: _gone, ...rest }) => rest);
    notices.say(errorMessage(error));
  };

  const prompt =
    cards.length === 0
      ? "Nothing for you this round"
      : left > 0
        ? `${left} card${left === 1 ? "" : "s"} left to answer`
        : cards.some(needsAnswer)
          ? "All answered"
          : "Nothing to answer";

  return (
    <GameShell view={view} prompt={prompt} urgent={left > 0}>
      <div
        ref={scroller}
        data-scroller
        onScroll={tap.onScroll}
        onPointerDownCapture={tap.onPointerDownCapture}
        className="-mx-3 flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-3 pt-2 pb-4 select-none @xl:-mx-6 @xl:px-6"
      >
        {/* Above the cards, never over them. It closes when the phase ends. */}
        {sent.length > 0 && (
          <div className="accept-sent">
            <SentCardsButton lines={sent} />
          </div>
        )}
        {cards.length === 0 ? (
          <div className="grid flex-1 place-items-center text-center">
            <div className="max-w-xs">
              <p className="font-display text-title">No cards this time</p>
              <p className="mt-2 text-mist">
                Nobody sent you anything this round. Sit tight: the round ends
                with the timer.
              </p>
            </div>
          </div>
        ) : (
          <div className="accept-body">
            {cards.some(needsAnswer) && (
              <p className="mb-3 text-caption text-mist">
                Cards you don&rsquo;t answer count as rejected.
              </p>
            )}
            <ul className="accept-grid" aria-label="Cards sent to you">
              {cards.map((card) => (
                <li key={card.from}>
                  <IncomingCard
                    card={card}
                    answer={answerOf(card)}
                    onAnswer={(accept, event) => void answer(card, accept, event)}
                  />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </GameShell>
  );
}

function IncomingCard({
  card,
  answer,
  onAnswer,
}: {
  card: Incoming;
  answer: Answer | null;
  onAnswer(accept: boolean, event: MouseEvent): void;
}) {
  const { person } = card;
  const done = answer !== null && needsAnswer(card);
  return (
    <article
      aria-label={`From ${person.name}`}
      className={`incoming ${done ? "is-answered" : ""}`}
    >
      <div className="incoming-top">
        <div className="incoming-card">
          <CardFace card={card.card} />
        </div>
        <div className="relative w-[4.25rem] shrink-0">
          <Photo {...person} tilt={-2} />
        </div>
        <div className="min-w-0 flex-1 self-center">
          {person.away && <AwayLine />}
          <p className="text-caption text-mist">Your meter</p>
          <Meter value={card.meter} name={person.name} />
        </div>
      </div>
      <div className="incoming-foot">
        {card.card.kind === "breakup" ? (
          <p className="px-1 font-bold">
            {person.name} is out. Your link is over.
          </p>
        ) : card.automatic ? (
          <p className="flex items-center gap-2 px-1 font-bold">
            <TickIcon className="w-5 shrink-0 text-frost" />
            You both asked, so it&rsquo;s accepted.
          </p>
        ) : answer ? (
          <p
            className={`flex items-center gap-2 px-1 font-display text-lead ${answer === "accepted" ? "text-frost" : "text-lipstick"}`}
          >
            {answer === "accepted" ? (
              <TickIcon className="w-6 shrink-0" />
            ) : (
              <CrossIcon className="w-6 shrink-0" />
            )}
            {answer === "accepted" ? "Accepted" : "Rejected"}
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-6">
            <button
              type="button"
              onClick={(event) => onAnswer(false, event)}
              aria-label={`Reject ${person.name}'s card`}
              className="btn answer-btn answer-reject"
            >
              <span className="btn-edge" />
              <span className="btn-face gap-1.5">
                <CrossIcon className="w-5" />
                Reject
              </span>
            </button>
            <button
              type="button"
              onClick={(event) => onAnswer(true, event)}
              aria-label={`Accept ${person.name}'s card`}
              className="btn answer-btn answer-accept"
            >
              <span className="btn-edge" />
              <span className="btn-face gap-1.5">
                <TickIcon className="w-5" />
                Accept
              </span>
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
