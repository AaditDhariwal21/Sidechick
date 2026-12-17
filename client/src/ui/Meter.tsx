import { GAME_CONFIG } from "@sidechick/shared";

const { meter, linkLine, heartbreakLine } = GAME_CONFIG;
const share = (value: number) =>
  ((value - meter.min) / (meter.max - meter.min)) * 100;

/**
 * One bar and its number. The link line and the heartbreak line always show,
 * for everyone, with a dark edge so they stand out on the fill and the track.
 */
export function Meter({ value, name }: { value: number; name?: string }) {
  return (
    <div
      role="meter"
      aria-label={name ? `Meter with ${name}` : "Meter"}
      aria-valuemin={meter.min}
      aria-valuemax={meter.max}
      aria-valuenow={value}
      className="flex items-center gap-1.5"
    >
      <div className="relative h-4 flex-1">
        <div className="absolute inset-x-0 inset-y-1 overflow-hidden rounded-[2px] bg-velvet-light">
          <div
            data-fill
            style={{ width: `${share(value)}%` }}
            className="h-full bg-frost transition-[width] duration-500 ease-out"
          />
        </div>
        <Line at={linkLine} name="link" color="bg-mint" />
        <Line at={heartbreakLine} name="heartbreak" color="bg-lipstick" />
      </div>
      <span className="min-w-[3ch] text-right text-[13px] leading-none font-extrabold tabular-nums">
        {value}
      </span>
    </div>
  );
}

function Line({
  at,
  name,
  color,
}: {
  at: number;
  name: string;
  color: string;
}) {
  return (
    <span
      data-line={name}
      style={{ left: `${share(at)}%` }}
      className={`absolute inset-y-0 w-1 -translate-x-1/2 rounded-[1px] outline-[1.5px] outline-night ${color}`}
    />
  );
}
