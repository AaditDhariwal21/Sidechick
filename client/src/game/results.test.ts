import type { CommittedReason, Verdict } from "@sidechick/shared";
import { expect, test } from "vitest";
import { listNames, verdictReason } from "./results";

const NAMES: Record<string, string> = {
  me: "Aadit",
  meera: "Meera",
  kabir: "Kabir",
  riya: "Riya",
  dev: "Dev",
  zoe: "Zoe",
};
const name = (id: string) => NAMES[id] ?? id;

const committed = (
  reason: CommittedReason,
  otherLinks: string[] = [],
  won = false,
): Verdict => ({
  playerId: "me",
  role: "committed",
  won,
  reason,
  partnerId: "meera",
  otherLinks,
});

test.each<[string, Verdict, string]>([
  ["only_partner", committed("only_partner", [], true), "You were linked only to your true partner Meera."],
  ["partner_plus_others", committed("partner_plus_others", ["kabir"]), "You were linked to your partner Meera, but also to Kabir."],
  ["partner_plus_others, two", committed("partner_plus_others", ["kabir", "riya"]), "You were linked to your partner Meera, but also to Kabir and Riya."],
  ["others_only", committed("others_only", ["riya"]), "You were linked to Riya, who wasn't your partner."],
  ["others_only, two", committed("others_only", ["riya", "dev"]), "You were linked to Riya and Dev, who weren't your partner."],
  ["split_up", committed("split_up"), "You and Meera split up."],
  ["never_linked", committed("never_linked"), "You and Meera were never linked."],
  ["partner_left", committed("partner_left"), "Your true partner left the game."],
  [
    "hooked",
    { playerId: "me", role: "sidechick", won: true, reason: "hooked", hooked: [{ playerId: "kabir", partnerId: "meera" }] },
    "You hooked Kabir, who was committed to Meera.",
  ],
  [
    "hooked, two",
    {
      playerId: "me",
      role: "sidechick",
      won: true,
      reason: "hooked",
      hooked: [
        { playerId: "kabir", partnerId: "meera" },
        { playerId: "dev", partnerId: "riya" },
      ],
    },
    "You hooked Kabir, who was committed to Meera. You also hooked Dev, who was committed to Riya.",
  ],
  ["hooked_nobody", { playerId: "me", role: "sidechick", won: false, reason: "hooked_nobody", hooked: [] }, "You hooked nobody."],
  [
    "reached_target",
    { playerId: "me", role: "heartbreaker", won: true, reason: "reached_target", victims: ["kabir", "riya", "dev"], target: 3 },
    "You broke 3 hearts above the heartbreak line.",
  ],
  [
    "below_target",
    { playerId: "me", role: "heartbreaker", won: false, reason: "below_target", victims: ["kabir", "riya"], target: 3 },
    "You broke 2 of 3 hearts.",
  ],
])("%s", (_code, verdict, sentence) => {
  const text = verdictReason(verdict, name);
  expect(text).toBe(sentence);
  // Never a code.
  expect(text).not.toMatch(/_|hooked_nobody|reached_target/);
});

test("every reason code the server can send has its own sentence", () => {
  const reasons: CommittedReason[] = [
    "only_partner",
    "partner_plus_others",
    "others_only",
    "split_up",
    "never_linked",
    "partner_left",
  ];
  const sentences = reasons.map((r) => verdictReason(committed(r, ["kabir"]), name));
  expect(new Set(sentences).size).toBe(reasons.length);
  expect(sentences.some((s) => s === "You lost." || s === "You won.")).toBe(false);
});

test("names are listed in plain English", () => {
  expect(listNames([])).toBe("");
  expect(listNames(["Kabir"])).toBe("Kabir");
  expect(listNames(["Kabir", "Riya", "Dev"])).toBe("Kabir, Riya and Dev");
});
