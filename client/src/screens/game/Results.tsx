// Your own result, after the reveal's last step: Win or Lose over your print,
// your role and why. Then the full final map, Play again and Leave.

import type { RoomView } from "@sidechick/shared";
import { useCallback, useState } from "react";
import { people } from "../../game/players";
import { verdictReason } from "../../game/results";
import { RoleIcon } from "../../ui/icons";
import { Photo } from "../../ui/Photo";
import { objective, ROLE_NAMES } from "../../ui/roles";
import { VerdictStamp } from "../../ui/Stamp";
import { AfterGame } from "./Ended";
import { FinalMap } from "./reveal/FinalMap";

export function Results({ view }: { view: RoomView }) {
  const [mapOpen, setMapOpen] = useState(false);
  const closeMap = useCallback(() => setMapOpen(false), []);
  const game = view.game;
  const personal = game?.reveal?.personal;
  if (!game || !personal) return null;

  const all = people(view);
  const name = (id: string) => all.get(id)?.name ?? "Someone";
  const me = all.get(view.playerId);
  const verdict = personal.verdict;
  const { role, victimProgress } = game.self;

  return (
    <section className="results safe-pad bg-night">
      <div className="results-layout">
        <div className="results-hero">
          {me && (
            <Photo {...me} tilt={-3} className="results-photo" />
          )}
          {verdict && (
            <VerdictStamp
              won={verdict.won}
              className={`results-stamp ${verdict.won ? "-rotate-6" : "rotate-6"}`}
            />
          )}
        </div>

        <div className="results-body">
          <div className="lay relative">
            <div className="bg-velvet p-5 [clip-path:polygon(0_0,calc(100%-28px)_0,100%_28px,100%_100%,0_100%)]">
              <div className="flex items-center gap-3 pr-6">
                <span className="grid size-13 shrink-0 place-items-center rounded-full border-2 border-velvet-light bg-night">
                  <RoleIcon role={role} className="w-8" />
                </span>
                <div>
                  <p className="text-caption font-bold text-mist">You were</p>
                  <h1 className="font-display text-title text-marquee">
                    {ROLE_NAMES[role]}
                  </h1>
                </div>
              </div>
              <p className="mt-3 text-mist">
                {objective(role, victimProgress?.target)}
              </p>
              <p className="mt-4 text-lead font-bold">
                {verdict
                  ? verdictReason(verdict, name)
                  : "You left the game, so there is no result for you."}
              </p>
            </div>
            <span
              aria-hidden
              className="absolute top-0 right-0 size-7 bg-velvet-light [clip-path:polygon(0_0,100%_100%,0_100%)]"
            />
          </div>

          <button
            type="button"
            onClick={() => setMapOpen(true)}
            className="mx-auto block rounded-full px-4 py-2 font-bold text-mist underline decoration-2 underline-offset-4 hover:text-paper"
          >
            See the final meters and links
          </button>

          <div className="results-actions">
            <AfterGame view={view} />
          </div>
        </div>
      </div>
      {mapOpen && (
        <FinalMap view={view} onClose={closeMap} />
      )}
    </section>
  );
}
