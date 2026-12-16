// Every tunable number for the bots. These are behavior choices, not game rules.

export const BOT_SETTINGS = {
  committed: {
    /** Chance of accepting an activity card there is no special reason to take. */
    acceptChance: 0.85,
    /** Evidence when someone accepts my partner's favorite from me. */
    acceptedProbeScore: 1,
    /** Evidence when someone sends me my own favorite. */
    receivedFavoriteScore: 2,
    /** Evidence needed to call someone a strong suspect and link with them. */
    strongSuspectScore: 3,
    /** From this round, break every link except the best one. */
    dropExtraLinksFromRound: 7,
  },
  sidechick: {
    /** Chance of accepting any card. */
    acceptChance: 0.95,
  },
  heartbreaker: {
    acceptChance: 0.95,
    /** Courts this many more players than the victim target, all at once. */
    extraTargets: 2,
    /** Refusals in a row after which someone is replaced, if anyone better is left. */
    giveUpAfter: 2,
  },
};
