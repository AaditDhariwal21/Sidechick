// Why you won or lost, in words, from the server's verdict. Every reason code
// has its sentence; a code is never shown.

import type { PlayerId, Verdict } from "@sidechick/shared";

/** "Kabir", "Kabir and Riya", "Kabir, Riya and Dev". */
export function listNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

export function verdictReason(
  verdict: Verdict,
  name: (id: PlayerId) => string,
): string {
  switch (verdict.role) {
    case "committed": {
      const partner = name(verdict.partnerId);
      const others = listNames(verdict.otherLinks.map(name));
      switch (verdict.reason) {
        case "only_partner":
          return `You were linked only to your true partner ${partner}.`;
        case "partner_plus_others":
          return `You were linked to your partner ${partner}, but also to ${others}.`;
        case "others_only":
          return verdict.otherLinks.length > 1
            ? `You were linked to ${others}, who weren't your partner.`
            : `You were linked to ${others}, who wasn't your partner.`;
        case "split_up":
          return `You and ${partner} split up.`;
        case "never_linked":
          return `You and ${partner} were never linked.`;
        case "partner_left":
          return "Your true partner left the game.";
      }
      break;
    }
    case "sidechick":
      switch (verdict.reason) {
        case "hooked":
          // One sentence each, so it is clear who was whose.
          return verdict.hooked
            .map(
              (h, i) =>
                `You ${i > 0 ? "also hooked" : "hooked"} ${name(h.playerId)}, who was committed to ${name(h.partnerId)}.`,
            )
            .join(" ");
        case "hooked_nobody":
          return "You hooked nobody.";
      }
      break;
    case "heartbreaker":
      switch (verdict.reason) {
        case "reached_target":
          return `You broke ${verdict.victims.length} hearts above the heartbreak line.`;
        case "below_target":
          return `You broke ${verdict.victims.length} of ${verdict.target} hearts.`;
      }
  }
  // Only reached if the server sends a reason this phone does not know yet.
  return (verdict as Verdict).won ? "You won." : "You lost.";
}
