// "Round N" before each send phase: large in the middle, then it flies into
// its place in the header as the send screen appears. Timed by the server's
// clock, so a phone that comes back halfway through picks it up where it is.

import { GAME_CONFIG, type Timing } from "@sidechick/shared";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { serverTime } from "../../net/clock";
import { useGame } from "../../state/context";
import { CardFace } from "../../ui/Card";

/** Milliseconds: growing in at the start, and the flight at the end. */
const ENTER = 350;
const FLY = 650;

type Phase = "hold" | "fly" | "landed";

interface Spot {
  left: number;
  top: number;
  width: number;
  height: number;
  fontSize: string;
}

/** Where the header's "Round N" is, and how big its type is. */
function measure(title: HTMLElement | null): Spot | null {
  if (!title) return null;
  const { left, top, width, height } = title.getBoundingClientRect();
  if (width === 0) return null;
  return { left, top, width, height, fontSize: getComputedStyle(title).fontSize };
}

export function RoundIntro({
  round,
  timing,
  title,
  onLanded,
}: {
  round: number;
  timing: Timing;
  /** The header's "Round N", where the flight ends. */
  title: HTMLElement | null;
  /** The flight is over: the header shows its own "Round N" again. */
  onLanded(): void;
}) {
  const offset = useGame((state) => state.offset);
  const still = useReducedMotion();
  const left = () => timing.endsAt - serverTime(offset);
  const [phase, setPhase] = useState<Phase>(() =>
    left() > FLY ? "hold" : left() > 0 ? "fly" : "landed",
  );
  const [spot, setSpot] = useState<Spot | null>(null);
  const [screen, setScreen] = useState(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }));

  // Measured again if the window changes size or turns.
  useLayoutEffect(() => {
    const update = () => {
      setSpot(measure(title));
      setScreen({ width: window.innerWidth, height: window.innerHeight });
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [title]);

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase((p) => (p === "hold" ? "fly" : p)), left() - FLY),
      setTimeout(() => setPhase("landed"), left()),
    ];
    return () => timers.forEach(clearTimeout);
    // Scheduled once, from the server's deadline.
  }, [timing.endsAt]);

  // With reduced motion there is no flight: the header shows it at once.
  const done = phase === "landed" || (still && phase === "fly");
  useEffect(() => {
    if (done) onLanded();
  }, [done, onLanded]);
  if (done) return null;

  const unlocked = round === GAME_CONFIG.unlockRound;
  // Big in the middle: as large as fits, up to 3.2 times the header's size.
  const middle = { x: screen.width / 2, y: screen.height * (unlocked ? 0.4 : 0.45) };
  const scale = spot ? Math.min(3.2, (screen.width * 0.8) / spot.width) : 1;
  const away = spot
    ? {
        x: middle.x - (spot.left + spot.width / 2),
        y: middle.y - (spot.top + spot.height / 2),
      }
    : { x: 0, y: 0 };
  const flying = phase === "fly";
  const ease = [0.65, 0, 0.3, 1] as const;

  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-40">
      {/* The send screen waits underneath, dimmed, and shows as the title flies. */}
      <motion.div
        className="absolute inset-0 bg-night/85"
        initial={{ opacity: phase === "hold" ? 0 : 1 }}
        animate={{ opacity: flying ? 0 : 1 }}
        transition={{ duration: (flying ? FLY : ENTER) / 1000 }}
      />
      <p role="status" className="sr-only">
        Round {round}
        {unlocked ? ". Special cards unlocked." : ""}
      </p>
      {spot && (
        <motion.p
          aria-hidden
          data-intro-title
          style={{
            left: spot.left,
            top: spot.top,
            height: spot.height,
            fontSize: spot.fontSize,
            lineHeight: `${spot.height}px`,
          }}
          className="absolute font-display whitespace-nowrap text-paper"
          initial={
            still
              ? { ...away, scale, opacity: 1 }
              : phase === "hold"
                ? { ...away, scale: scale * 0.6, opacity: 0 }
                : { ...away, scale, opacity: 1 }
          }
          animate={flying ? { x: 0, y: 0, scale: 1, opacity: 1 } : { ...away, scale, opacity: 1 }}
          transition={
            flying
              ? { duration: FLY / 1000, ease }
              : { duration: ENTER / 1000, ease: [0.2, 1.4, 0.4, 1] }
          }
        >
          Round {round}
        </motion.p>
      )}
      {unlocked && (
        <motion.div
          aria-hidden
          style={{
            top: middle.y + (spot ? (spot.height * scale) / 2 : 40) + 16,
          }}
          className="absolute inset-x-0 flex flex-col items-center gap-3"
          initial={{ opacity: phase === "hold" && !still ? 0 : 1, y: still ? 0 : 12 }}
          animate={{ opacity: flying ? 0 : 1, y: 0 }}
          transition={{ duration: flying ? 0.2 : 0.35, delay: flying || still ? 0 : 0.25 }}
        >
          <div className="flex gap-3">
            <div className="w-16 -rotate-6">
              <CardFace card={{ kind: "proposal" }} />
            </div>
            <div className="w-16 rotate-6">
              <CardFace card={{ kind: "breakup" }} />
            </div>
          </div>
          <p className="font-display text-lead text-marquee">Special cards unlocked</p>
        </motion.div>
      )}
    </div>,
    document.body,
  );
}
