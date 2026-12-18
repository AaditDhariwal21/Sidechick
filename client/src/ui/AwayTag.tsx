/**
 * Laid across a player's print while their phone is away. They are still in
 * the game, so it is a band, not a grey-out.
 */
export function AwayTag({ className = "" }: { className?: string }) {
  return (
    <span
      className={`pointer-events-none absolute inset-x-0 top-[46%] z-20 flex justify-center ${className}`}
    >
      <span className="-rotate-3 rounded-[3px] bg-shade/90 px-1.5 py-0.5 text-[12px] leading-tight font-extrabold whitespace-nowrap text-marquee">
        Reconnecting…
      </span>
    </span>
  );
}

/** The same news as a line of text, beside a print too small for the band. */
export function AwayLine() {
  return <p className="text-caption font-extrabold text-marquee">Reconnecting…</p>;
}
