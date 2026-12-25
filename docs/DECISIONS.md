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
- After the accept phase in rounds 1-9, each phone shows "Cards you sent"
  for 6 seconds (config: `flip`, named for the short flip it replaced).
  The server adds these seconds before the discussion's own time, so the
  discussion keeps its full length, and a phone that returns during them lands
  on the same screen.
  - A list, one card per row, appearing quickly one after another: the card's
    picture in its own colors and its full line, "to", the target's print and
    full name, and the answer in its own space at the end of the row: an
    Accepted (frost) or Rejected (lipstick) stamp. "I'm out." has no answer, so
    its stamp says "Link over" (paper). A card to someone who left says "Left"
    (mist). On a narrow screen the target goes on a second line under the
    card's line, with the whole width for the name; wider screens show each
    card on one line. No stamp or label ever lies over text or a photo, and no
    name or card line is cut off. Seven rows scroll if they must on a 360x640
    phone.
  - Only the "Skip to the board" button at the bottom skips to the board, on
    that phone only. Nobody else's timing changes. The header's menu, role icon
    and Your Notes work there without skipping. (A tap anywhere used to skip,
    changed 2026-12-21: see the end of this file.)
  - With no cards sent, "You didn't send any cards" shows for 2 seconds, then
    the board.
  - A full-size "Cards you sent" button (only if you sent any) opens the same list
    in a panel, closed by a tap outside or Escape: on the board during that
    round's discussion, and above the incoming cards in the accept phase. In
    the accept phase no answers are known yet, so each row says "Waiting" in a
    plain style instead of a stamp, and the panel closes by itself when the
    phase ends.
  - Only your own cards: nothing shows who sent cards to you.
- Round 10 shows no results screen. Its results stay hidden until the
  reveal shows them. Instead, a short themed line shows for 3 seconds before
  the reveal. The wording lives in config; use "No more secrets." for now.
- After the 5-second countdown, the role reveal lasts 12 seconds, then round 1
  starts. (It was 10, then 15 after the first full playthrough.)
- Before every send phase, round 1 included, the server runs a round intro of
  2.5 seconds as its own timed step, so the send phase keeps its full time.
  Both lengths are in config. Nothing can be sent or tapped during the intro,
  and a phone that returns during it lands in it. On every phone "Round N"
  shows large in the middle, holds briefly, then flies into its place in the
  header as the send screen appears. In round 4 only, the intro also shows that
  the special cards are unlocked.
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
    backdrop, thin paper border, name below. In the player grid the meter sits
    inside the print's paper frame, under the name.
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
  and weight. In the game header it is always blurred (see 2026-12-21). Each phone draws only its own player's icon, and nothing else in
  the game header differs by role (tested). Tapping it opens the role panel
  (Stage 6). This replaces the rule that the icon is the same for everyone.
- The host tag shows only in the lobby. During the game the host's print looks
  like everyone else's.
- Meter: one continuous bar with no segments, filled in frost. The link line
  (mint) and the heartbreak line (lipstick) sit at the values in GAME_CONFIG, with a
  thin dark outline so they show on both the fill and the empty bar. The number
  always shows, at the end of every meter's bar, everywhere. (The meter inside
  the print was chosen over a paper tab above it.)
- Countdown timer: in the last 5 seconds of the send and accept phases it
  shakes slightly with each second and its bulbs blink. The numbers stay
  readable. With reduced motion it only blinks.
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
  - A player you sent a card this round is greyed out and shows that card's
    small picture, the one in the card's top-left corner, on the bottom-right
    corner of their picture: clear of the face, name, meter and thread's pin,
    and not greyed out itself. Only on your own screen, and it stays after a
    refresh or reconnect.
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
    space allows. At 1366x768 (about 1366x650 inside the browser) all 11 other
    players fit without scrolling; smaller windows scroll.
  - Phones keep the card fan at the bottom center. Where a full hand of 7
    fits in one straight row at the cards' usual size (never under 80 px, the
    smallest card anywhere; from about 680 px wide), the cards sit side by side in a centered
    line with small gaps instead. This is decided for a full hand, so the hand
    never changes shape during a round or hints at a role. A selected card
    lifts slightly and is outlined in marquee. Everything else works as in
    the fan, and resizing between the line and the fan keeps the selected
    card. (This replaces "the hand stays compact and never spreads out".)
  - Touch, mouse and keyboard all work. Hover may respond but nothing depends on
    it. Focus is always clearly visible; Enter or Space selects, and Escape puts
    a card back.
  - Home and reveal keep the phone design and are laid out for larger screens
    too.
  - Check layouts with 12 players and 7 cards at 360x640, 390x844, 768x1024,
    1024x768, 1366x650 and 1920x1080.
- Player panel in the discussion: two clearly separate sections with headings,
  "Their meters" and "Your history with" the player's name. Your note on them
  is above both. Your own row opens only "Your meters", with everyone. The history scrolls on its own, so all ten rounds can be read
  on a small phone, the headings stay in view, and the panel never runs off the
  screen.
- Avatars: color, backdrop, hair (10), eyes (7), mouth (7) and face details (9)
  are separate choices, and any of them go together. The counts are in
  AVATAR_OPTIONS, and the server refuses anything out of range.
  - Backdrop: 8 options. It no longer follows the body color. A new player gets
    a random one.
  - Hair: quiff, long, curls, side part, top bun, bald, cap, mullet, afro,
    ponytail. The side part and ponytail replaced the buzz cut and pigtails in
    their places, so a saved buzz cut loads as the side part and saved
    pigtails as the ponytail. The cap is its own hair option; every hair is
    checked with every eyewear and the eye patch. Eyes add an eye patch and big
    eyes; mouths add a pout and a nervous zigzag.
  - Face details replace facial hair: none, stubble, full beard, moustache,
    blush, freckles, a small heart tattoo on the cheek, a small star tattoo
    near the eye, a beauty mark. Every face detail sits fully inside the face,
    at least 3.5 units (of 100) from its edge, and touches no eyes, eyewear,
    eye patch or hair. Details on the skin touch no mouth either; a beard and
    stubble lie behind the mouth and a moustache over it. The style page's
    "Avatar check" tests every pair pixel by pixel and shows each detail with
    every hair, eyes and mouth, large and at 40 px.
  - When the body and backdrop colors are too alike, the body gets a thicker
    outline. The player's choice is never changed.
  - An avatar saved on a phone in the old format still loads: its facial hair
    becomes the matching face detail (a goatee becomes none), it gets a random
    backdrop that is then kept, and any part that is not valid becomes the
    first option. It is never dropped or drawn blank.
- Final reveal, the heist map (Section 6):
  - One corkboard, an area per section: who was who in the middle, the pair
    check to the east, the Sidechick to the south, the Heartbreaker to the
    west and, in odd rooms, the second Heartbreaker to the north. Each area
    shows its own copies of the photos it needs.
  - Every phone plays a section from the time the server says it started
    (`sectionStartedAt`, server time). A phone that returns joins at the same
    moment. The host's Next turns on once the section has played; each section
    ends with the camera at rest, on the arrow's note where there is one.
  - The arrow from section 1 to 2 has no note. The arrow into the Sidechick's
    section says "Did the Sidechick hook anyone?" and the one into the
    Heartbreakers' says "And what about all those heartbreaks?". The brief's
    "Together… but were you faithful?" was dropped: a Committed player linked
    to their partner and someone else is explained on their personal screen
    and the full map instead.
  - Pair-check stamps: Together (frost, thread), Split up (lipstick, snapped
    thread), Never linked (paper, no thread), Left the game (mist, no thread,
    when either partner left). A Sidechick or Heartbreaker who left gets the
    mist "Left the game" stamp, and a Heartbreaker who left shows no victims.
  - End game uses the same board with the roles area only. On narrow screens
    its note and then Play again and Leave share one place in the bar, so the
    roles keep their room.
  - All the reveal's timings are in `client/src/game/revealConfig.ts`. About 30
    to 40 seconds of animation with 6 players and 41 to 61 with 11 or 12, plus the
    host's pauses.
  - The full final map, from the results screen, seats everyone round an
    ellipse: true pairs side by side, then the Sidechick and Heartbreakers.
    Tapping a photo lights its links and lists that player's final meters,
    highest first. On a phone it can be dragged when it is larger than the
    screen.

## 2026-12-21, after the playtest of 2026-12-20 (13 players, then 11)

- The role icon in the game header is blurred at all times, on every screen
  size, so far that the roles look the same (measured in a browser test).
  Tapping it still opens and closes the role panel, which is unchanged and not
  blurred. Reason: neighbours could see role logos.
  - The blur is tuned to "visible but not identifiable". The first version was
    so strong that the badge looked empty. Blur alone cannot do both: at the
    lightest blur that hides which role it is, there is no icon left to see. So
    a soft heart, the same for every role, now lies over the blurred icon. The
    badge reads as "my role badge, tap to see", and the browser test checks both
    that it is plainly there and that the roles look the same.
- A room holds 6 to 12 players (it was 15). The server refuses a 13th. The hand
  sizes and role mix for 13 to 15 are gone; those for 6 to 12 are unchanged.
  Reason: 13 players felt too chaotic.
- A Heartbreaker needs 2 distinct victims with 6 to 9 players and 3 with 10 to
  12 (it was 3 up to 9 and 4 from 10). The heartbreak line stays 70, and no
  other Heartbreaker rule changes. Reason: real players link carefully, which
  starves the Heartbreaker.
- The movie card's picture is a film camera with two reels on top and no tripod.
  Reason: popcorn read as food, and a film camera reads as going to the movies.
- Players are in alphabetical order by name in every phase: the send grid, the
  cards to answer (by sender) and the discussion board. Upper and lower case
  make no difference, and numbers in names count by their value: Bot 2 comes
  before Bot 10. You are not in the first two. On the board your own row
  comes first, with its lighter band, and opens your meters with everyone; the
  others follow alphabetically.
- The history in the player panel is grouped by round, newest first, under a
  one-line summary ("You sent 4 (3 accepted) · They sent 2 (2 accepted)"). Each
  card is one row: "You sent" or "They sent", the card's small picture, its name
  and the answer with a tick or cross. "I'm out." says "Link over", and a card
  to or from someone who left says "Didn't count". Your own cards have a lighter
  band and a paper edge, but the words say who sent what: no arrows. A round
  with nothing sent keeps a quiet "You sent —".
  - (2026-12-25) Every round has the same shape: your card, then theirs. On a
    phone each is a row of its own. Where the panel is wider (tablets and up),
    each round is one line, yours on the left and theirs on the right, lined up
    round after round. Before, on a wide panel two empty sides ran together on
    one line, while the other rounds stacked.
- "Your Notes": a private memory aid, with one tag at most per other player.
  - A Committed player chooses from Partner?, Not my partner, Sidechick and
    Heartbreaker; a Sidechick from Committed and Heartbreaker; a Heartbreaker
    from Committed, Sidechick and Heartbreaker. Reason: a game has one Sidechick
    at most, so the Sidechick knows nobody else is one.
  - Each player has one pill with their tag, or a dash. Tapping it opens a small
    list of the tags with Clear at the end; a tap outside closes it with no
    change. Each tag has its own soft color. Reason: four chips for every player
    were too much to look at.
  - The rows, names, pills and lists are bigger than at first (about 10 to 15%
    on phones), and clearly bigger again on tablets and larger screens. There
    the panel is wider too, up to 672 px. A long name is cut short with "…".
  - The button is under the role badge in every round phase and is the same for
    every role. On a phone it is only its picture. The panel lists everyone else,
    alphabetical. In the discussion, a player's name there opens their panel,
    which has the same pill at the top.
  - Panel-only in v1: tags never show on the send grid, the cards to answer, the
    meters or the results.
  - Client-only: the server is never told. Notes are kept in sessionStorage, so
    a refresh or reconnect keeps them, and closing the tab may lose them.
  - Cleared for each new game (when the lobby opens, Play again included) and on
    leaving the room.
  - No tracking of pairs of players in v1.
- The Committed clue shows both favorites, the player's own and their partner's,
  as cards: the same ones as in the hand, each with its label under it ("You like
  Food", "Your partner likes Movies"). The clue itself is unchanged. Reason:
  players can match them at a glance against the cards they get, and their own
  favorite guides what they accept.
  - On the role reveal each card hangs at the bottom edge of its print, clear of
    the name. In the role panel they are side by side, the player's own first.
  - They are secondary to the prints: 38% of a print's width on tablets and
    larger screens, and at least 68 px so a phone still shows the picture
    clearly. In the role panel they are 68 px on phones and 72 px above that.
  - On the reveal they are part of the central illustration, the one thing
    besides the words that may differ by role. The prints stay where every other
    role's do, except on a short screen, where they move up to make room.
- "Cards you sent", after the accept phase, is skipped only by its "Skip to the
  board" button, or ends with its timer. A tap anywhere or a key no longer skips.
  Reason: a tap that closed the role panel also skipped the results.
