// What each role is called and what it is trying to do. Numbers come from the
// game's config or the player's own view.

import { GAME_CONFIG, type Composition, type Role } from "@sidechick/shared";

export const ROLE_NAMES: Record<Role, string> = {
  committed: "Committed",
  sidechick: "Sidechick",
  heartbreaker: "Heartbreaker",
};

const PLURALS: Record<Role, string> = {
  committed: "Committed",
  sidechick: "Sidechicks",
  heartbreaker: "Heartbreakers",
};

/** What the role must do to win, in one or two short sentences. */
export function objective(role: Role, victimTarget?: number): string {
  switch (role) {
    case "committed":
      return "Find your true partner. Win by ending the game linked to them, and nobody else.";
    case "sidechick":
      return "Win by ending the game linked to at least one Committed player.";
    case "heartbreaker":
      return `Break ${victimTarget ?? "enough"} hearts: end links at ${GAME_CONFIG.heartbreakLine} or more.`;
  }
}

/** "8 Committed, 1 Sidechick and 1 Heartbreaker". */
export function compositionText(composition: Composition): string {
  const parts = (["committed", "sidechick", "heartbreaker"] as const)
    .filter((role) => composition[role] > 0)
    .map(
      (role) =>
        `${composition[role]} ${composition[role] === 1 ? ROLE_NAMES[role] : PLURALS[role]}`,
    );
  return parts.length > 1
    ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`
    : (parts[0] ?? "");
}

/** The activity a favorite names, such as "Food". */
export const activityName = (activity: keyof typeof GAME_CONFIG.activities) =>
  GAME_CONFIG.activities[activity].name;
