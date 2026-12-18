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
- "I'm out." appears to its receiver from the start of the accept phase, along
  with their other incoming cards, in every round including round 10. It has no
  buttons and needs no answer. It never appears in the send phase. (The brief
  says breakups don't appear in the accept phase; this replaces that.)
  - It is still automatic. It takes effect when the round resolves, in the same
    order as before. The meter does not change until then.
  - Only the receiver sees it. It must not say whether the sender is a
    Heartbreaker or whether it counts as a heartbreak.
  - If both players sent "I'm out." to each other, each sees the other's card.
  - Trying to answer it is still refused.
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
- Styling uses Tailwind CSS with our own theme. Its default colors, sizes and
  shadows are switched off.
- Visual direction: the evidence from a night out. Everything is a physical
  object: photo-booth prints, flyers, ticket stubs, wristbands. During the game
  they glow in a dark room. In the final reveal the lights come up and the same
  objects are pinned to a corkboard.
  - Every player is always the same photo-booth print: avatar on a colored
    backdrop, thin paper border, name below.
  - One red thread marks links in both worlds, and is never plain decoration.
  - Colors: night (background), velvet (raised surfaces), lipstick (links, the
    thread, the main action, the heartbreak line, Lose and Split up stamps),
    marquee (timers, highlights, the host), frost (the meter's fill, Win and
    Together stamps), mint (the link line), paper (photos, cards, text on dark),
    cork (reveal board only). There is no orange-red.
  - The logo's thread joins the pins that dot its two i's. It only ever runs
    behind the letters, never in front of one or through an opening inside one,
    so the name reads at once, even small. On its way it goes behind the d,
    ties into a small heart above "ec", then goes behind the h (version A,
    chosen over an arch and an underline).
  - Scrollbars are thin, with no track, and blend into the dark. They brighten
    under the pointer and can always be dragged with a mouse.
  - Type: Bagel Fat One for the logo, headings, stamps and big numbers. Figtree
    for everything else. Both are self-hosted.
  - Each object has its own shape, shadows are hard and offset, buttons visibly
    press down, and each screen has one bold thing.
- Nothing on screen outside the role reveal and the opened role panel may hint at
  a role, except the role icon. During the role reveal the background,
  brightness, timing and layout are the same for every role; only the text and
  the central illustration differ.
- Role icon: one per role. Committed is a heart-shaped padlock, Sidechick a
  heart-shaped chick in sunglasses, and Heartbreaker a heart cracked by a
  hammer. All are drawn as one set: the same color, size, background, position
  and weight, and clear at header size. Each phone draws only its own player's icon, and nothing else in
  the game header differs by role (tested). Tapping it opens the role panel
  (Stage 6). This replaces the rule that the icon is the same for everyone.
- The host tag shows only in the lobby. During the game the host's print looks
  like everyone else's.
- Meter: one continuous bar with no segments, filled in frost. The link line
  (mint) and the heartbreak line (lipstick) sit at the values in GAME_CONFIG, with a
  thin dark outline so they show on both the fill and the empty bar. The number
  shows beside every meter, everywhere.
- Stamps: Win is always frost and Lose always lipstick, for every role. On the
  reveal board, Together is frost and Split up is lipstick.
- Game screen:
  - The grid shows everyone except you. Only the grid scrolls; the header and
    the hand stay put. When it scrolls, part of the next row shows.
  - A scroll or a drag never counts as a tap on a player, because sending a card
    has no confirmation and no undo (tested in a browser).
  - The scroll position is kept when a card is selected or sent, and when the
    window is resized or turned.
  - The prompt says "Pick a card" until one is lifted, then "Now tap a player".
    Beside it is a small photo of you with a pin. It is not part of the grid and
    cannot be picked.
  - Links: a real red thread runs from the pin on your photo to a pin on each
    player you are linked with. Threads run along a strip between the header and
    the grid, then down the gaps between columns, so they never cross a face,
    name, meter or number (tested). Each ends at a pin on the side of the
    photo, level with the top of the picture. They scroll with the photos, and
    one to a player below the visible rows runs off the bottom edge. They are a
    little quieter than the photos, and quieter still while a card is lifted.
    It is one thread that branches off to each player, sharing its way as far
    as it can. Its corners bend softly, like real thread. The reveal board
    keeps its thread between prints.
  - While a card is lifted, players it cannot go to are greyed out and cannot
    be tapped: for "You and me?", anyone already linked or under the link line;
    for "I'm out.", anyone not linked. A player already sent a card this round
    cannot get another. These are the server's rules, shown in advance.
  - Hand: a small, tight fan like cards held in one hand, low on the screen:
    about the top half of each card shows and the rest is below the edge. Each
    card shows its whole corner picture and at least 36 px to tap. The overlap
    is the same for any number of cards, so a short hand stays tight and a large
    screen keeps a compact hand in the middle. With 7 cards at 360 px the fan
    takes about 85% of the width. Tapping a card lifts it above the fan,
    straight and in full, text included; it is then selected, and the prompt
    says "Now tap a player". The cards on both sides slide apart, so every other
    card still shows its corner picture and can be picked straight away. No
    card ever goes off the sides, even with the first or last card lifted
    (tested). Tapping the lifted card again, or empty space, or pressing Escape
    puts it back and the fan closes up; tapping another card switches. A sent
    card leaves the fan and the gap closes. The two special cards sit at the end
    and show locked in rounds 1-3. The hand's strip stays tall enough for a
    lifted card, so it never covers the players; the cards are a little smaller
    on phones (80 px wide at 360 px), and the height that saves goes to the
    grid. When space is short the fan turns less, then leaves less room around
    the lifted card.
  - Each card has a small picture of its kind in its top-left corner, like a
    playing card's index.
- No text is smaller than 12 px, names included. A 12-character name fits its
  print.
- Responsive design, for the whole site and every later stage. This replaces the
  Section 3 instruction to show a centered phone-width column on computers.
  - Layouts follow the available width and height, never a guess at the device.
  - The phone layout is not stretched: larger screens use the space.
  - The "turn your phone" message shows only on phones held sideways. Tablets
    work both ways up.
  - Resizing or turning never loses the selected card, the scroll position or
    typed text.
  - Player grid: 3 columns on narrow phones, 4 from about 380 px wide, more as
    space allows. At 1366x768 (about 1366x650 inside the browser) all 14 other
    players fit without scrolling; smaller windows scroll.
  - The card fan stays at the bottom center. Cards grow with the space, up to a
    limit, but the hand stays compact and never spreads out.
  - Touch, mouse and keyboard all work. Hover may respond but nothing depends on
    it. Focus is always clearly visible; Enter or Space selects, and Escape puts
    a card back.
  - Home and reveal keep the phone design and are laid out for larger screens
    too.
  - Check layouts with 15 players and 7 cards at 360x640, 390x844, 768x1024,
    1024x768, 1366x650 and 1920x1080.
