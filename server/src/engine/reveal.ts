// Verdicts and reveal data (brief section 9), computed once when the game ends.

import type { CommittedReason, Hooked, PairStatus, PlayerId, PlayerPair, RevealData, Verdict } from "@sidechick/shared";
import { areLinked, findPlayer, linksOf, meterEntries, pairKey } from "./lookups.js";
import { victimTargetFor } from "./rules.js";
import type { GameState, PlayerState } from "./state.js";

export function computeReveal(state: GameState): RevealData {
  const withRole = (role: PlayerState["role"]) => state.players.filter((p) => p.role === role);
  const target = victimTargetFor(state.players.length);
  const truePairs = listTruePairs(state);
  const verdicts = state.players.filter((p) => p.active).map((p) => verdictFor(state, p));
  const wonBy = (id: PlayerId) => verdicts.find((v) => v.playerId === id)?.won ?? null;

  return {
    leftPlayerIds: state.players.filter((p) => !p.active).map((p) => p.id),
    roles: {
      truePairs,
      sidechicks: withRole("sidechick").map((p) => p.id),
      heartbreakers: withRole("heartbreaker").map((p) => p.id),
    },
    pairChecks: truePairs.map((players) => ({ players, status: pairStatus(state, players) })),
    sidechickResults: withRole("sidechick").map((p) => ({
      playerId: p.id,
      won: wonBy(p.id),
      hooked: hookedBy(state, p.id),
    })),
    heartbreakerResults: withRole("heartbreaker").map((p) => ({
      playerId: p.id,
      won: wonBy(p.id),
      victims: [...p.victims],
      target,
      linksStanding: linksOf(state, p.id),
    })),
    finalMap: {
      meters: meterEntries(state),
      links: state.players.flatMap((first, i) =>
        state.players
          .slice(i + 1)
          .filter((second) => areLinked(state, first.id, second.id))
          .map((second): PlayerPair => [first.id, second.id]),
      ),
    },
    verdicts,
  };
}

/** Each couple once, in player order. Includes people who left. */
function listTruePairs(state: GameState): PlayerPair[] {
  const listed = new Set<PlayerId>();
  const pairs: PlayerPair[] = [];
  for (const player of state.players) {
    if (player.partnerId === null || listed.has(player.id)) continue;
    pairs.push([player.id, player.partnerId]);
    listed.add(player.partnerId);
  }
  return pairs;
}

const isActive = (state: GameState, id: PlayerId) => findPlayer(state, id)?.active === true;

const everLinked = (state: GameState, x: PlayerId, y: PlayerId) =>
  state.relationships[pairKey(x, y)]?.everLinked === true;

function pairStatus(state: GameState, [a, b]: PlayerPair): PairStatus {
  if (!isActive(state, a) || !isActive(state, b)) return "left_game";
  if (areLinked(state, a, b)) return "together";
  return everLinked(state, a, b) ? "split_up" : "never_linked";
}

function hookedBy(state: GameState, sidechickId: PlayerId): Hooked[] {
  return linksOf(state, sidechickId).flatMap((id): Hooked[] => {
    const other = findPlayer(state, id);
    return other?.role === "committed" && other.partnerId !== null
      ? [{ playerId: id, partnerId: other.partnerId }]
      : [];
  });
}

function verdictFor(state: GameState, player: PlayerState): Verdict {
  const playerId = player.id;

  if (player.role === "sidechick") {
    const hooked = hookedBy(state, playerId);
    const won = hooked.length > 0;
    return { playerId, role: "sidechick", won, reason: won ? "hooked" : "hooked_nobody", hooked };
  }

  if (player.role === "heartbreaker") {
    const target = victimTargetFor(state.players.length);
    const won = player.victims.length >= target;
    return {
      playerId,
      role: "heartbreaker",
      won,
      reason: won ? "reached_target" : "below_target",
      victims: [...player.victims],
      target,
    };
  }

  const partnerId = player.partnerId as PlayerId;
  const links = linksOf(state, playerId);
  const reason = committedReason(state, playerId, partnerId, links);
  return {
    playerId,
    role: "committed",
    won: reason === "only_partner",
    reason,
    partnerId,
    otherLinks: links.filter((id) => id !== partnerId),
  };
}

function committedReason(
  state: GameState,
  playerId: PlayerId,
  partnerId: PlayerId,
  links: PlayerId[],
): CommittedReason {
  if (!isActive(state, partnerId)) return "partner_left";
  if (links.includes(partnerId)) {
    return links.length === 1 ? "only_partner" : "partner_plus_others";
  }
  if (links.length > 0) return "others_only";
  return everLinked(state, playerId, partnerId) ? "split_up" : "never_linked";
}
