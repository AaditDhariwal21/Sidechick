const WIDTH = 104;
const HEIGHT = 52;
const INSET = 6;
const BULBS = 24;

/** Evenly spaced points around the sign, clockwise from the top middle. */
const POINTS = Array.from({ length: BULBS }, (_, i) => {
  const w = WIDTH - INSET * 2;
  const h = HEIGHT - INSET * 2;
  const around = 2 * (w + h);
  let d = (w / 2 + (i * around) / BULBS) % around;
  if (d < w) return { x: INSET + d, y: INSET };
  d -= w;
  if (d < h) return { x: INSET + w, y: INSET + d };
  d -= h;
  if (d < w) return { x: INSET + w - d, y: INSET + h };
  return { x: INSET, y: INSET + h - (d - w) };
});

interface TimerProps {
  seconds: number;
  /** How long the whole countdown is, for the bulbs. */
  of: number;
  /**
   * Send and accept: in the last 5 seconds the sign shakes a little on each
   * second and its bulbs blink. With reduced motion, only the bulbs blink.
   */
  hurry?: boolean;
  className?: string;
}

/** A marquee sign. Its bulbs go out one by one as time runs out. */
export function Timer({ seconds, of, hurry = false, className = "w-26" }: TimerProps) {
  const dark = BULBS - Math.ceil((seconds / of) * BULBS);
  const minutes = Math.floor(seconds / 60);
  const text =
    minutes > 0
      ? `${minutes}:${String(seconds % 60).padStart(2, "0")}`
      : seconds;
  const last = seconds <= 5;
  const hurrying = hurry && last && seconds > 0;
  return (
    <svg
      // Drawn again each second, so the shake and the blink start with it.
      key={hurrying ? seconds : "calm"}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="timer"
      aria-label={`${seconds} seconds left`}
      data-hurry={hurrying || undefined}
      className={`block ${hurrying ? "timer-shake" : ""} ${className}`}
    >
      <rect width={WIDTH} height={HEIGHT} rx="9" className="fill-shade" />
      <g className={hurrying ? "timer-blink" : undefined}>
        {POINTS.map(({ x, y }, i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r="2.7"
            className={i < dark ? "fill-velvet-light" : "fill-marquee"}
          />
        ))}
      </g>
      <text
        key={last ? seconds : "calm"}
        x={WIDTH / 2}
        y={HEIGHT / 2 + 9.5}
        textAnchor="middle"
        className={`origin-center fill-marquee font-display text-[27px] ${last ? "animate-tick" : ""}`}
      >
        {text}
      </text>
    </svg>
  );
}
