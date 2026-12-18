import { ROOM_CONFIG } from "@sidechick/shared";

/** After round 10's accept phase: one line, then the reveal. */
export function Finale() {
  return (
    <section className="safe-pad grid h-full place-items-center bg-shade text-center [--pad-x:24px]">
      <p className="animate-slam font-display text-[clamp(2.5rem,12vw,6rem)] leading-none text-balance">
        {ROOM_CONFIG.finaleLine}
      </p>
    </section>
  );
}
