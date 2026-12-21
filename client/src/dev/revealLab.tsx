// Development only: the real reveal screens, played from sample data chosen in
// the address, so every outcome can be watched and checked in a browser. Next
// moves the sample on the way the server would. Not part of the app's build.
//
// /style.html?screen=reveal&players=12&pairs=together,split_up&hooked=2
//   &hb=win,lose&standing=2&step=1&t=0&you=host&ended=0
//
// players: 6-12. pairs: each true pair's outcome in turn (together, split_up,
// never_linked, left_game). hooked: how many the Sidechick hooked, or "left".
// hb: each Heartbreaker's result (win, lose, left). standing: links each
// Heartbreaker still has. step: 1-5. t: milliseconds into that step, or "end".
// you: host or guest. ended: 1 for End game.

import type {
  Avatar,
  PairStatus,
  PlayerId,
  PlayerPair,
  RevealData,
  RevealStep,
  RevealView,
  RoomView,
  Verdict,
} from "@sidechick/shared";
import { FINAL_REVEAL_STEP, GAME_CONFIG } from "@sidechick/shared";
import { useMemo, useState } from "react";
import { Game } from "../screens/game/Game";
import { GameProvider } from "../state/context";
import { createSession } from "../state/session";
import { createGameStore } from "../state/store";
import { fakeMemory, sampleGame, sampleView } from "../state/testing";
import type { Answer, Wire } from "../net/connection";

const COMMITTED = [
  "Aadit", "Meera", "Kabir", "Riya", "Dev", "Nina",
  "Christabelle", "Leo", "Tara", "Ishaan",
];
const HOSTILE = ["Priya", "Jay", "Maximiliano!"];

export interface LabOptions {
  players: number;
  pairs: PairStatus[];
  hooked: number | "left";
  heartbreakers: ("win" | "lose" | "left")[];
  standing: number;
}

const avatarFor = (i: number): Avatar => ({
  color: (i * 3) % 10,
  backdrop: (i * 5 + 1) % 8,
  hair: (i * 7) % 10,
  eyes: (i * 2) % 7,
  mouth: (i * 3 + 1) % 7,
  details: (i * 4) % 9,
});

/** A whole game's reveal data, from the outcomes asked for. */
export function labReveal(options: LabOptions) {
  const n = Math.min(GAME_CONFIG.maxPlayers, Math.max(GAME_CONFIG.minPlayers, options.players));
  const committedCount = n % 2 === 0 ? n - 2 : n - 3;
  const committed = COMMITTED.slice(0, committedCount);
  const hostileCount = n - committedCount;
  const sidechick = HOSTILE[0]!;
  const heartbreakers = HOSTILE.slice(1, hostileCount);
  const names = [...committed, sidechick, ...heartbreakers];
  const ids = names.map((_, i) => `p${i + 1}`);
  const idOf = (name: string) => ids[names.indexOf(name)]!;

  const truePairs: PlayerPair[] = [];
  for (let i = 0; i < committed.length; i += 2)
    truePairs.push([idOf(committed[i]!), idOf(committed[i + 1]!)]);
  const statuses = truePairs.map(
    (_, i) => options.pairs[i % Math.max(1, options.pairs.length)] ?? "together",
  );
  const left = new Set<PlayerId>();
  truePairs.forEach((pair, i) => {
    if (statuses[i] === "left_game") left.add(pair[1]);
  });
  const stayed = (id: PlayerId) => !left.has(id);
  const scId = idOf(sidechick);
  if (options.hooked === "left") left.add(scId);
  const hbIds = heartbreakers.map(idOf);
  hbIds.forEach((id, k) => {
    if (options.heartbreakers[k] === "left") left.add(id);
  });

  // The Sidechick hooks one player from each pair in turn.
  const hookable = truePairs.flatMap(([a, b]) => [a, b]).filter(stayed);
  const hookCount = options.hooked === "left" ? 0 : options.hooked;
  const hooked = hookable
    .filter((_, i) => i % 2 === 0)
    .concat(hookable.filter((_, i) => i % 2 === 1))
    .slice(0, hookCount)
    .map((playerId) => ({
      playerId,
      partnerId: truePairs.find((p) => p.includes(playerId))!.find((x) => x !== playerId)!,
    }));
  const { target } = GAME_CONFIG.victimTargets.find((band) => n <= band.upTo)!;
  const heartbreakerResults = hbIds.map((id, k) => {
    const result = options.heartbreakers[k] ?? "lose";
    const gone = result === "left";
    const pool = hookable.slice().reverse();
    const victims = gone ? [] : pool.slice(k, k + (result === "win" ? target : target - 1));
    const others = pool.filter((id) => !victims.includes(id));
    const linksStanding = gone ? [] : others.slice(k, k + options.standing);
    return {
      playerId: id,
      won: gone ? null : result === "win",
      victims,
      target,
      linksStanding,
    };
  });

  const links: PlayerPair[] = [
    ...truePairs.filter((_, i) => statuses[i] === "together"),
    ...hooked.map((h): PlayerPair => [scId, h.playerId]),
    ...heartbreakerResults.flatMap((r) => r.linksStanding.map((id): PlayerPair => [r.playerId, id])),
  ];
  const meters = ids.flatMap((a, i) =>
    ids.slice(i + 1).flatMap((b, j) => {
      if (left.has(a) || left.has(b)) return [];
      const linked = links.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
      const value = linked ? 50 + ((i * 7 + j * 13) % 45) : (i * 17 + j * 29) % 70;
      return value > 0 ? [{ players: [a, b] as PlayerPair, meter: value }] : [];
    }),
  );

  const data: RevealData = {
    leftPlayerIds: ids.filter((id) => left.has(id)),
    roles: { truePairs, sidechicks: [scId], heartbreakers: hbIds },
    pairChecks: truePairs.map((players, i) => ({
      players,
      status: left.has(players[0]) || left.has(players[1]) ? "left_game" : statuses[i]!,
    })),
    sidechickResults: [
      {
        playerId: scId,
        won: left.has(scId) ? null : hooked.length > 0,
        hooked: left.has(scId) ? [] : hooked,
      },
    ],
    heartbreakerResults,
    finalMap: { meters, links },
    verdicts: [],
  };
  const players = names.map((name, i) => ({ id: ids[i]!, name, active: !left.has(ids[i]!) }));
  const verdict = yourVerdict(data, ids[0]!, ids[1]!);
  return { data, players, ids, names, verdict };
}

function yourVerdict(data: RevealData, you: PlayerId, partner: PlayerId): Verdict {
  const status = data.pairChecks[0]?.status ?? "never_linked";
  const otherLinks = data.finalMap.links
    .filter((pair) => pair.includes(you))
    .map((pair) => pair.find((x) => x !== you)!)
    .filter((id) => id !== partner);
  const reason =
    status === "left_game"
      ? "partner_left"
      : status === "together"
        ? otherLinks.length > 0
          ? "partner_plus_others"
          : "only_partner"
        : otherLinks.length > 0
          ? "others_only"
          : status === "split_up"
            ? "split_up"
            : "never_linked";
  return { playerId: you, role: "committed", won: reason === "only_partner", reason, partnerId: partner, otherLinks };
}

/** What the server sends at `step`: nothing from a later section. */
function gate(data: RevealData, step: RevealStep, verdict: Verdict): RevealView {
  return {
    step,
    leftPlayerIds: data.leftPlayerIds,
    roles: data.roles,
    pairChecks: step >= 2 ? data.pairChecks : null,
    sidechickResults: step >= 3 ? data.sidechickResults : null,
    heartbreakerResults: step >= 4 ? data.heartbreakerResults : null,
    personal: step >= FINAL_REVEAL_STEP ? { verdict, finalMap: data.finalMap } : null,
  };
}

export function labView(
  options: LabOptions,
  { step, startedAt, host, ended }: { step: RevealStep; startedAt: number; host: boolean; ended: boolean },
): RoomView {
  const { data, players, ids, verdict } = labReveal(options);
  const game = sampleGame("committed", 10);
  game.phase = "ended";
  game.players = players;
  game.reveal = ended ? null : gate(data, step, verdict);
  return sampleView({
    stage: ended ? "endedEarly" : "reveal",
    hostId: host ? ids[0]! : ids[1]!,
    players: players.map((p, i) => ({
      id: p.id,
      name: p.name,
      avatar: avatarFor(i),
      connected: true,
      isBot: false,
    })),
    serverNow: Date.now(),
    sectionStartedAt: startedAt,
    game: ended ? null : game,
    endedEarly: ended ? { leftPlayerIds: data.leftPlayerIds, roles: data.roles } : null,
  });
}

export function optionsFrom(params: URLSearchParams): LabOptions {
  const list = (key: string, fallback: string) => (params.get(key) ?? fallback).split(",").filter(Boolean);
  const hooked = params.get("hooked") ?? "1";
  return {
    players: Number(params.get("players") ?? 8),
    pairs: list("pairs", "together,split_up,never_linked") as PairStatus[],
    hooked: hooked === "left" ? "left" : Number(hooked),
    heartbreakers: list("hb", "win,lose") as LabOptions["heartbreakers"],
    standing: Number(params.get("standing") ?? 1),
  };
}

export function RevealLab() {
  const params = new URLSearchParams(location.search);
  const options = optionsFrom(params);
  const host = params.get("you") !== "guest";
  const ended = params.get("ended") === "1";
  const firstStep = Math.min(5, Math.max(1, Number(params.get("step") ?? 1))) as RevealStep;
  const t = params.get("t");
  const [view, setView] = useState(() =>
    labView(options, {
      step: firstStep,
      startedAt: Date.now() - (t === "end" ? 600_000 : Number(t ?? 0)),
      host,
      ended,
    }),
  );
  const [setup] = useState(() => {
    const store = createGameStore({ view, link: "online" });
    const wire: Wire = {
      ask(name, payload) {
        if (name === "reveal:next") {
          const from = (payload as { step: number }).step;
          setTimeout(() => {
            setView((was) => {
              if (was.game?.reveal?.step !== from) return was;
              const next = labView(options, {
                step: (from + 1) as RevealStep,
                startedAt: Date.now(),
                host,
                ended,
              });
              store.setState({ view: next });
              return next;
            });
          }, 60);
        }
        return Promise.resolve({ ok: true, data: null } as Answer<typeof name>);
      },
      listen() {},
      reconnect() {},
    };
    return { store, session: createSession(wire, store, fakeMemory()) };
  });
  const key = useMemo(() => `${view.stage}`, [view.stage]);
  return (
    <div className="h-dvh">
      <GameProvider store={setup.store} session={setup.session}>
        <Game key={key} view={view} />
      </GameProvider>
    </div>
  );
}
