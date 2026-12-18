// Development only: be a different player in each browser tab. Each ?player=
// has its own saved seat, name and look. Production builds leave this out.
//
// A small tab in the corner. Tap it to open. It goes away once a game is
// running, where it would sit on the cards.

import { useState } from "react";
import { useGame } from "../state/context";

export default function PlayerTabs() {
  const [open, setOpen] = useState(false);
  const playing = useGame((state) => state.view?.game != null);
  const current = new URLSearchParams(location.search).get("player");
  const next = () => {
    const url = new URL(location.href);
    url.searchParams.set("player", String(Date.now() % 100000));
    window.open(url, "_blank");
  };
  if (playing) return null;
  return (
    <div className="fixed bottom-[max(2px,env(safe-area-inset-bottom))] left-0.5 z-[95] flex items-center gap-1 rounded-full bg-shade/90 text-caption text-mist">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="rounded-full px-2 py-0.5 font-bold"
      >
        {open ? `Dev: ${current ? `player ${current}` : "main player"}` : "Dev"}
      </button>
      {open && (
        <button
          type="button"
          onClick={next}
          className="rounded-full bg-velvet-light px-2.5 py-0.5 font-bold text-paper"
        >
          New player tab
        </button>
      )}
    </div>
  );
}
