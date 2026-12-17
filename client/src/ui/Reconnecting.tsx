import { useGame } from "../state/context";

/**
 * A small sign while the connection is down. The screen underneath stays as it
 * was, and the game carries on when the connection is back.
 */
export function Reconnecting() {
  const show = useGame(
    ({ link, view, local }) =>
      link !== "online" && (view !== null || local.screen === "returning"),
  );
  if (!show) return null;
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-0 z-[90] flex justify-center pt-[max(8px,env(safe-area-inset-top))]"
    >
      <p className="flex items-center gap-2 rounded-full bg-marquee px-4 py-1.5 text-caption font-extrabold text-night shadow-[3px_4px_0_var(--color-shade)]">
        <span aria-hidden className="flex gap-1">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              style={{ animationDelay: `${i * 160}ms` }}
              className="size-1.5 animate-blink rounded-full bg-night"
            />
          ))}
        </span>
        Reconnecting
      </p>
    </div>
  );
}
