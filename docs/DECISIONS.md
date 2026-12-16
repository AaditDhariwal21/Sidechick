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
- "You and me?" can be sent and accepted in round 10 as normal.
- A +30 net change publicly implies a new link (an accepted "You and me?" plus
  an accepted activity card). This is accepted, and the board shows it as it is.
- End game (host only) skips the final reveal. Everyone sees all roles and true
  pairs, with no wins or losses, then Play again and Leave.
- Reveal data is sent one section at a time, only when the host reaches it.
- Round 10 shows no accepted/rejected flip. Its results stay hidden until the
  reveal shows them. Instead, a short themed line shows for 3 seconds before
  the reveal. The wording lives in config; use "No more secrets." for now.
- After the 5-second countdown, the role reveal lasts 10 seconds, then round 1
  starts.
- A player disconnected when round 10 ends is not removed. Their result stands
  and they can reconnect during the reveal.
- If the host drops during the reveal or results, a new host is chosen after
  20 seconds.
- The lobby works as in Among Us, both before the first game and after each one.
- A player who disconnects in the lobby is removed at once, the same as leaving.
  Their name and place become free, and they can join again with the code.
- If the host drops or leaves in the lobby, a random connected player becomes
  host at once. The original host is host again if they rejoin the lobby.
- The room accepts new players during the 5-second countdown. If anyone joins,
  leaves or disconnects, the countdown stops, everyone is back in the normal
  lobby and the host must press Start again. Tapping Play again to enter the
  lobby, or adding or removing a bot, also counts. Clients are told whether
  someone joined or someone left.
- The game is created when the countdown reaches 0, with the players connected
  to the lobby at that moment. Only then is the room closed to new players. A
  phone that drops from the role reveal on can return until the round ends.
- When the host taps Play again, the lobby reopens with the same code. Players
  who tapped Leave can join again with it. Before that, entering the code during
  the results gives its own error: waiting for the host to reopen the room.
- If the last person in a room taps Leave, at any stage, the room closes at once
  and its code is no longer found. If the last connected person only lost
  connection, the room and its code are kept for 5 minutes. In the lobby, anyone
  can join with the code during that time. Bots do not keep a room open.
