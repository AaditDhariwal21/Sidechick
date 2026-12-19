import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { useSession } from "../state/context";
import { Button } from "../ui/Button";
import { SLIDES } from "./howToSlides";

/** How far a finger must travel sideways to turn the page. */
const SWIPE = 50;

/**
 * One idea per slide, like a field guide: a picture, a title and a line or
 * two. Next and Back, swipes and arrow keys all turn the page.
 */
export function HowToPlay() {
  const session = useSession();
  const [[at, direction], setPage] = useState([0, 1]);
  const still = useReducedMotion();
  const swipe = useRef<number | null>(null);
  const last = SLIDES.length - 1;
  const slide = SLIDES[at]!;

  const close = () => session.go({ screen: "home" });
  const turn = (by: 1 | -1) => {
    const next = at + by;
    if (next < 0) return;
    if (next > last) return close();
    setPage([next, by]);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") turn(1);
      else if (event.key === "ArrowLeft") turn(-1);
      else if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const onPointerDown = (event: PointerEvent) => {
    swipe.current = event.clientX;
  };
  const onPointerUp = (event: PointerEvent) => {
    if (swipe.current === null) return;
    const moved = event.clientX - swipe.current;
    swipe.current = null;
    if (moved <= -SWIPE) turn(1);
    else if (moved >= SWIPE) turn(-1);
  };

  const shift = still ? 0 : 48;
  return (
    <section
      aria-roledescription="carousel"
      aria-label="How to play"
      className="howto safe-pad bg-night"
    >
      <div className="howto-layout">
        <header className="howto-top flex items-center justify-between gap-3">
          <p className="font-display text-lead text-mist">
            How to play
            {/* The slide's own name says it too, for screen readers. */}
            <span
              aria-hidden
              data-progress
              className="ml-3 font-body text-caption font-bold text-paper/80 tabular-nums"
            >
              {at + 1} of {SLIDES.length}
            </span>
          </p>
          <button
            type="button"
            onClick={close}
            aria-label="Close how to play"
            className="grid size-11 place-items-center rounded-full bg-velvet hover:bg-velvet-light active:translate-y-0.5"
          >
            <svg viewBox="0 0 24 24" aria-hidden className="w-4">
              <path
                d="M5 5 L19 19 M19 5 L5 19"
                stroke="currentColor"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </header>

        <div
          className="howto-pages touch-pan-y select-none"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => (swipe.current = null)}
        >
          <AnimatePresence initial={false} mode="popLayout" custom={direction}>
            <motion.div
              key={at}
              custom={direction}
              initial={{ opacity: 0, x: direction * shift }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -direction * shift }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              role="group"
              aria-roledescription="slide"
              aria-label={`${at + 1} of ${SLIDES.length}: ${slide.title}`}
              className="howto-page"
            >
              <div className="howto-art">
                <div aria-hidden className="curtain absolute inset-0 -z-10" />
                <div className={`howto-art-box ${slide.wide ? "is-wide" : ""}`}>
                  {slide.art}
                </div>
              </div>
              <div className="howto-text">
                <h2 className="font-display text-title">{slide.title}</h2>
                <p className="mt-2 text-lead text-paper/90">{slide.text}</p>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <footer className="howto-nav">
          <div aria-hidden className="mb-4 flex justify-center gap-1.5">
            {SLIDES.map((_, i) => (
              <span
                key={i}
                className={`h-2 rounded-full transition-[width,background-color] ${i === at ? "w-6 bg-marquee" : "w-2 bg-velvet-light"}`}
              />
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Button
              look="secondary"
              onClick={() => turn(-1)}
              disabled={at === 0}
            >
              Back
            </Button>
            <Button onClick={() => turn(1)} autoFocus>
              {at === last ? "Let's play" : "Next"}
            </Button>
          </div>
        </footer>
      </div>
    </section>
  );
}
