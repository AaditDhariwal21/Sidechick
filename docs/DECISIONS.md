# Sidechick decisions

This file overrides docs/GameDesignBrief.md wherever they differ.

- The game's name is Sidechick (singular).
- A hand never contains two cards of the same activity type.
- If two Heartbreakers are linked at or above the heartbreak line and either
  ends it, both gain a victim.
- A victim still counts if they leave the game after the qualifying
  breakup. A link that disappears because someone left never counts.
- In the final reveal, players who left still appear in the true pairs
  list, marked "left the game".
- The Sidechick's 2-card hand being visible on their own screen is fine.
  Players are expected not to show their screens, as in Among Us.
- Meters are clamped to 0-100 after each resolution step, and the board
  shows the actual net change. Example: at 100, an accepted +10 and then a
  breakup goes 100 -> 100 -> 80, shown as -20.
- The send and accept phases always run their full 30 seconds.
- The discussion phase has an "End discussion" button on every phone. It
  ends early once every connected player still in the game has tapped it.
  It shows a count such as "6/9 ready" but not who tapped. A tap can be
  undone until everyone is ready. Disconnected players and players who
  left do not count. Bots are always ready.
- The link line is 40 (the brief says 30) and the heartbreak line is 70 (the
  brief says 60), both "at or above". This applies to "You and me?"
  eligibility, the Heartbreaker victim check (after accepted cards and
  proposals, before the breakup applies), the lines drawn on every meter and
  the personal-screen wording "above the heartbreak line". Both values live in
  shared config, not hard-coded.
- Accept or reject is final on the first tap.
- A board row lists only the current round's net changes. Pairs whose net
  change is 0 are not listed.
- A Sidechick or Heartbreaker who left is marked "left the game" in the
  reveal, with no win or lose verdict.
- When a player leaves, their unresolved cards are void. A card or special
  card that was sent to them stays spent for the sender.
- The board shows a net +30 as it is, even though it gives away that the two
  players just linked (an accepted "You and me?" plus an accepted activity
  card).
- When the host taps "End game", the reveal shows roles only (section 1: true
  pairs, Sidechick, Heartbreakers), then everyone returns to the lobby. There
  are no pair checks, results, or win or lose verdicts.
