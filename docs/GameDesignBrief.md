# SIDECHICK — Full Game Design Brief (context for a new chat)

You are joining an existing project. Aadit (university student; solid MERN, learning Next.js/TypeScript/Supabase) has finished designing an in-person party game called **Sidechick** with Claude. The design below is complete and agreed. Your job in this chat:

1. Understand this design fully. Treat everything marked LOCKED as final. Do not redesign it, and do not add mechanics, gimmicks or features that are not in this document.
2. Write prompts for **Claude Code**, which will build the game **one section at a time**, each section complete and tested before the next. No one-shotting the whole game.
3. Each Claude Code prompt should state the section's scope, the rules it must implement (quoted from this brief), the files/modules involved, the tests to write and run, and what "done" means. Ask Claude Code to report what it built and anything ambiguous.
4. When something here is ambiguous or marked OPEN, ask Aadit rather than guessing. Aadit prefers honest, balanced advice with trade-offs explained, wants structure/flow discussed before code, and likes to tackle one problem at a time.

---

## 1. Concept and setting (LOCKED)

- **In-person only, Jackbox-style.** Everyone is in the same room. Each player uses their own phone as a private controller. Players talk face to face.
- **No shared/host screen, no in-game chat, no voice.** The public board is shown on every phone.
- **6 to 12 players.** 10 rounds. A game takes roughly 35–40 minutes.
- **Theme:** secret couples. Some players are in true pairs and must find each other; hidden players try to sabotage them. Everything happens through private relationship meters between players.
- **Game name:** Sidechick.

## 2. Roles and win conditions (LOCKED)

All wins are **solo**: each player is judged on their own end state. One game can have winners from several roles. Each role has its own win/lose screen.

| Role | Knows | Wins if, at the end of round 10 |
|---|---|---|
| **Committed** | They are Committed, and their favorite plus their partner's favorite (not who the partner is) | Their links are **exactly one: their true partner**. Any other link at the end (to another Committed, a Sidechick or a Heartbreaker) means they lose. |
| **Sidechick** | They are a Sidechick | They are linked to **at least one Committed** player. Links to Heartbreakers don't count. |
| **Heartbreaker** | They are a Heartbreaker, and their victim target | They have **N distinct victims** (see §7). Links still standing at the end don't count. |

- Committed players come in **true pairs** (always an even count). Partners are mutual.
- **Pair rule is individual.** If A ends linked to the Sidechick, A loses but A's true partner B can still win.
- **Hostile players do not know each other.** A Sidechick doesn't know the Heartbreakers, and two Heartbreakers don't know each other.
- **Room composition is public.** Everyone knows how many Sidechicks and Heartbreakers there are.

### Role distribution (LOCKED)
- **Even n:** n−2 Committed, 1 Sidechick, 1 Heartbreaker.
- **Odd n:** n−3 Committed, 1 Sidechick, 2 Heartbreakers.
- **Heartbreaker victim target:** 2 for 6–9 players; 3 for 10–12 players.
- No role-rotation weighting for now. Roles are random each game.

## 3. Favorites (the Committed clue) (LOCKED)

- Only Committed players get favorites. Hostile roles get none and may fake them.
- Within a true pair, favorites are **complementary**. A is told "You like Food. Your partner likes Movies." B is told "You like Movies. Your partner likes Food." The two types are different.
- **No two pairs share the same two favorites** (as an unordered pair). Otherwise assignment is random, and repeats of a single type across pairs are allowed.
- There is **no clue bonus**. Sending a partner's favorite card is just a normal +10. The clue is evidence, never proof.

## 4. Cards (LOCKED)

### Activity cards: 8 types, all +10 when accepted

| Type | Card line |
|---|---|
| Movies | Movie night? |
| Games | Gaming session? |
| Food | Dinner out? |
| Travel | Weekend trip? |
| Fitness | Gym today? |
| Shopping | Shopping spree? |
| Clubbing | Wanna go clubbing? |
| Art | Paint night? |

- Each card has one fixed illustration, color and line per type. Favorites use the plain type names.
- Card lines may be tweaked later. Keep them in a config file.

### Hands
- A new hand is dealt every round. Nothing carries over.
- Hand size: **3** cards for 6–9 players, **4** for 10, **5** for 11–12. The **Sidechick always gets 2**, in every room size. This may become 3 after playtests, so keep it configurable.
- Each card is a random type. OPEN (confirm with Aadit): whether duplicate types within one hand are allowed. The balance simulations drew types at random.

### Special cards (extra to the hand, unlocked from round 4)
- **"You and me?"** is the link proposal. It can be sent only to a player you are **not linked with** and whose meter with you is **at or above 30**. When accepted it gives **+20** and creates a link.
- **"I'm out."** is the breakup. It can be sent only to a player you **are linked with**. It is one-sided and automatic, with no accept step. It gives **−20** and removes the link.
- You get one of each per round.
- In rounds 1–3 both show in the hand as locked, labelled "Unlocks in round 4" (no pop-up).
- Card art: avoid a ring for "You and me?" (it reads as marriage); use linked hearts or a link icon. Use a broken heart or snapped link for "I'm out."

### Sending rules
- **At most one card per target per round**, including special cards. You can't send to yourself.
- Flow: tap a card, then tap a player, and it is sent. **No confirmation and no undo.** Used targets are greyed out.

## 5. Meters and links (LOCKED)

- Every pair of players shares one meter, **0–100**, starting at 0. Clamp it to that range.
- **Link line = 30, heartbreak line = 60**, both "at or above". **Both lines are drawn on every meter, for everyone.**
- **Cumulative meters are public.** **Link status is private** to the two players involved. Your own links are marked on your own screen only.
- Multiple links at once are allowed, and there is no hard one-partner rule during play. Only the links standing after round 10 count.
- Rejecting a card does nothing to the meter.
- There is no cooldown on rejected proposals (to revisit after playtests).
- **No third-party tampering:** a player's actions only ever affect meters and links they are part of.

## 6. Round flow (LOCKED)

Each round has three phases:
1. **Send phase, 30 s:** players send cards from their hand.
2. **Accept phase, 30 s:** each player sees every card sent to them and taps accept or reject on each. Card types are visible, there is no accept budget, and **unanswered means rejected**. Breakups don't appear here, because they are automatic.
3. **Discussion phase, 2:30:** players talk in person while the public board is shown on every phone.

- 3:30 per round in total.
- **Round 10 is blind:** it has send and accept phases, then goes straight to the final reveal with no discussion.
- **Accepted/rejected feedback for senders** (kept for now, may be removed at build time): at the end of the accept phase, during the transition to the board, each card you sent flips for about 2–3 s to show ✓ or ✗ with the target's avatar. It is not a separate phase and adds no new element to the discussion screen. It is revealed only at the end, never live, so nobody retaliates within the same round.

## 7. Resolution at the end of the accept phase (LOCKED)

Apply in this order, per pair:
1. Each accepted activity card adds **+10**.
2. **Accepted proposals** add **+20** and create the link. If both players sent each other "You and me?" in the same round, they **link automatically** with +20 applied once. An activity card sent between them in the same round is judged separately.
3. **Heartbreaker check:** for each breakup, look at the meter **after steps 1–2**. If it is ≥ 60 and the link involves a Heartbreaker, the other player becomes that Heartbreaker's **victim**. It counts whoever sent the breakup. Victims must be distinct players. A Heartbreaker can therefore gamble on a victim's accepted +10 lifting the meter to 60 in the same round, and the victim can counter by rejecting or not sending.
4. **Breakups:** −20 and the link is removed. If both players send "I'm out." to each other, it counts **once** (−20, not −40).

- A proposal and a breakup can never conflict on the same pair, because one needs no link and the other needs a link.
- **The public board shows the net change per pair per round.** For example, +10 then −20 shows as −10 on both players' meters. Netting never hides a breakup's effect on the total.
- A link that disappears because a player **left the game** is not a breakup and never counts as a victim.
- **Edge case (default per the rule, confirm with Aadit):** if two Heartbreakers are linked at ≥ 60 and either one ends it, **both** gain a victim, because the rule counts a link ending by either side.

## 8. Screens and UI

### Home
- Buttons: **Create room**, **Join room** (by code), and **How to play**.
- How to play is a slide-by-slide panel with Next buttons, in the style of the Kingdom Rush unit guides.

### Avatar and name (after a valid code, before the lobby; the host does it too)
- A skribbl.io-style builder with arrow selectors: **body color (10 options)**, **hair (5)**, **eyes/eyewear expression (5)**, **mouth expression (5)**, **facial hair (5)**. Example: yellow, buzz cut, sunglasses, smile, small beard.
- Build avatars from layered SVG, with the body color as a fill tint.
- **Names must be unique within a room.**
- The avatar and name are **saved on the phone** (localStorage) for next time.

### Lobby
- Shows the room code and every player's avatar and name.
- The host's **Start** button is disabled below 6 players. Joins are refused when the room has 12 players or a game is in progress.

### Game start
- When the host taps Start: a 5→0 countdown, fade to black, then an Among Us-style **role reveal**.
- The reveal shows the role, the objective and, for Committed players, their favorites. The Committed screen shows the player's own avatar beside a greyed-out "?" profile.
- The room composition is shown too.

### Role icon (always available in the header)
- Tapping it shows your role, objective, favorites (Committed) and the room composition.
- For Heartbreakers it also shows the **victim tracker** (for example 1/3). Nothing role-specific is ever shown on screen by default, so nobody can read it over your shoulder.

### Send/accept screen
- Your hand sits at the bottom: activity cards plus the two special cards.
- The centre is a **grid of player tiles**. Each tile shows your current meter with that player (with the 30 and 60 lines) above their avatar and name. Your own links are marked privately.
- A phase timer is visible.
- History is **not** shown here, to keep tapping fast.
- Detailed layout is decided at build time. Suggestion: 4 tile columns from 11 players up.

### Discussion board (public, on every phone)
- **One row per player**, sorted alphabetically, with the avatar and name on the left. Your own row is not pinned; a light color band on it is suggested.
- The right side of each row shows that player's **3 most recent meter changes**, as green or red +10/+20/−10/−20 with an animated meter slider, plus a "+N more" marker if there are more.
  - Ordering: largest absolute changes first (±20), then the +10s. Ties go to the higher cumulative meter, then alphabetical.
- Each pair appears in two rows, which is fine.
- **Tapping a player** opens two sections:
  1. **Their public meters** with everyone.
  2. **Your private history with them.** Two lines per round, newest round first:
     - Line 1 is you → them: card type, or "—" if you sent nothing, then accepted or rejected.
     - Line 2 is them → you: card type, then accepted or rejected (by you).
     - Rejected cards still show their type. No +/− values are shown.
     - Special cards get their own wording: "You sent 'You and me?', accepted" and "They're out" / "You're out".
     - History is only available in the discussion phase.

## 9. Final reveal: the "heist map" (LOCKED)

The reveal plays **in sync on every phone**, host included. Players watch their own phones together and react live. The whole end screen is one large **mind map**, like a heist-film planning board, and an animated "camera" pans between its sections. **Arrows draw themselves** between sections, and the camera follows them.

- **Within a section everything animates automatically.** The **host taps Next** only to move between sections, which is 4 taps in total.
- Non-host phones show a quiet "Host controls the reveal".
- A phone that reconnects mid-reveal lands on the current section.
- Guiding principle: the **biggest secret is whether the hidden roles won**, so it comes last. Roles are revealed first, without links, so nobody can work out the results early.

**Section 1, roles (fully automatic, about 2 s per reveal, adjustable):** the camera sits at the centre. The true pairs are revealed one by one ("Aadit ♥ Meera"), then the Sidechick, then the Heartbreaker(s). No links and no verdicts are shown. The camera holds there until the host taps Next.

**Section 2, pair check:** each pair gets one of:
- ✓ **Together** (linked at the end)
- 💔 **Split up** (linked at some point, but not at the end)
- ✗ **Never linked**

Links to anyone else stay hidden here. An arrow then draws: **"Together… but were you faithful?"** and the camera follows it.

**Section 3, Sidechick result:** the Sidechick sits in the centre. Lines animate out to every Committed player still linked to them ("Hooked: Aadit"), then a **WIN** or **LOSE** stamp ("Hooked nobody" if none). An arrow then draws: **"And what about all those heartbreaks?"**

**Section 4, Heartbreaker result(s):** victims appear one at a time with broken hearts while the count fills up (1/3, 2/3…), then **WIN** or **LOSE**. The Heartbreaker's links still standing at the end show as "still linked (doesn't count)". In odd rooms both Heartbreakers resolve here.

**Next, personal screen (each phone):**
- **WIN** or **LOSE** above the player's own avatar.
- Below it, the role, objective and **why** they won or lost. Examples:
  - "You were linked only to your true partner Meera."
  - "You were linked to your partner Meera, but also to Kabir."
  - "You were linked to Riya, who wasn't your partner."
  - "You and Meera split up." / "You and Meera were never linked."
  - "You hooked Aadit, who was committed to Meera."
  - "You broke 2 hearts above the heartbreak line." / "You broke 1 of 2 hearts."
  - "Your true partner left the game."
- A small button opens the **full final meter and link map**.
- Two buttons: **Play again** and **Leave**.

Committed losses caused by links to another Committed or to a Heartbreaker are explained on the personal screen and in the full map, not on the reveal map.

### After the game
- **Play again:** a player who taps it before the host sees "Waiting for host…", then joins the lobby automatically when the host taps it. A player who taps it after the host joins straight away. A player who hasn't tapped by the time the host **starts the next game** sits that game out.
- **Leave:** back to the home screen, out of the room.

## 10. Leaving, disconnects and host (LOCKED)

- **No joining mid-game.** A **disconnected phone can rejoin its own seat** (same stored player ID on the same phone) **until the end of the current round**. After that the player is out. There is no rejoin from a different phone.
- While disconnected, cards the player didn't send simply don't exist, and cards sent to them that go unanswered count as rejected.
- **When a player leaves or times out**, they are out for the rest of the game and can join the next one. Their **role stays hidden**, and their **links and meters disappear** (not counted as breakups or victims).
- **Stranded partner:** if a Committed player's true partner leaves, they are told privately: "Your true pair left the game. You can stay and play or leave." Their objective doesn't change, so they can no longer win.
- **Host leaves:** a random player becomes host. The game in progress continues, because the server runs it. If the original host returns for a later game, they get host back.
- The host has an **End game** button. If the room drops below 6 mid-game, the game continues and the host may end it.
- The public composition stays as it was at the start.

## 11. Balance context (from agent-based simulations; relative effects are more trustworthy than absolute numbers)

- The final numbers were not re-simulated with every final rule. Under near-final rules:
  - **Committed win** ≈ 25–31%. This is an upper bound, because the strict "exactly one link" rule came later.
  - **Sidechick** ≈ 68–74% with the flat 2-card hand. With a normal hand it was 82–97%, which is why it is nerfed.
  - **Heartbreaker** ≈ 60–70%. It is likely a bit stronger under the "judged after accepted cards" rule, and a bit weaker now that the 60 line is public.
- Players who accept only favorite cards collapse Committed wins to near 0% (a commons trap). The design accepts that players will learn this. The fallback if playtests show it: hide card types until accepted.
- **Playtest watch list:**
  - Sidechick hand 2 → 3
  - favorites-only acceptance
  - whether 30 s is too short for the send phase
  - discussion length
  - Heartbreaker strength
  - proposal cooldown
  - the ✓/✗ flip's usefulness

## 12. Tech stack (LOCKED)

- **TypeScript** everywhere.
- **Server:** Node + Express + **Socket.IO**. Express serves the built client and a health check.
- **Client:** **React + Vite** (not Next.js), with **Motion** (formerly Framer Motion) + **SVG** for animation, **Zustand** for client state and **Howler.js** for sound.
- **No database for the MVP.** Rooms live in server memory. The avatar and player ID live in localStorage. Later, optionally, add Postgres/Supabase to log anonymous game results for balance data. Do **not** use Supabase Realtime in place of Socket.IO.
- **Repo:** `client/`, `server/`, `shared/` (rules config, card types, message names and types).
- **Hosting:** a host that keeps WebSockets open (Railway / Render / Fly.io, in a Singapore or Mumbai region), single instance, with the same server serving the client.

### Architecture principles
1. **Pure rules engine** in `shared/` or `server/`: `(state, action) → state`, with no network code. All of §2–§7 lives here and is tested with Vitest.
2. **Bot players** in dev mode, to fill a room to 6–12 for testing, using simple strategies: Committed probe with favorites; Sidechick sprays cards; Heartbreaker builds to 60 and then breaks.
3. **The server owns time.** Phases are broadcast with an end timestamp, and clients render their own countdown.
4. **Per-player views.** The server never broadcasts full state. Each socket receives the public board plus only its own private data. Secrets must not be readable in dev tools.
5. **Reconnect:** `rejoin(roomCode, playerId)` returns the player's current view, including mid-reveal.
6. **Reveal sync:** the server computes the reveal data once. The host's Next broadcasts "section N starts now", and each client animates locally.

### Mobile web
- **Screen Wake Lock** during the game.
- Vibration on card arrival and phase end (Android only).
- Portrait-only layout.
- Disable pinch-zoom and pull-to-refresh.
- A mute toggle (many phones in one room).

### Look and feel
- It must feel like a **game**, not a text app: visual, animated, pleasant to look at.
- Suggested direction (not locked): a night-out mood, meaning a deep dark background, hot pink and red for hearts and links, and a contrast accent for breaks.
- Use a chunky rounded display font for stamps and headings and a clean body font.
- Bold, flat, slightly cartoonish card illustrations in one consistent style.
- A corkboard or blueprint texture behind the reveal map.
- Placeholder art is fine early on.

## 13. Build plan (one section at a time, each complete and tested)

1. **Rules engine + tests + bots.** No UI yet. Cover role assignment, favorites, dealing, sending validation, resolution order, netting, links, victims, end verdicts and reveal data.
2. **Server.** Rooms, codes, lobby, unique names, host handover, phases and timers, per-player views, rejoin, leaving, End game.
3. **Client foundations.** Home, How to play, avatar builder, lobby, start countdown, role reveal, role icon.
4. **Round loop.** Send screen, accept screen, ✓/✗ flip, discussion board, player detail and history.
5. **Final reveal.** The heist map, personal screens, full-map button, Play again / Leave.
6. **Polish.** Sound, haptics, wake lock, art pass, animation tuning.
7. **Deploy and playtest.**

At each step, Claude Code writes and runs tests, reports back, and Aadit reviews and asks for changes before moving on.

## 14. OPEN items (ask Aadit; don't guess)

- Whether duplicate card types are allowed within one hand.
- Two Heartbreakers breaking up with each other at ≥ 60: should both gain a victim (the current default) or only one?
- "Split up" vs "Broke up" wording in the pair check.
- Card lines and special card wording ("You and me?" / "I'm out.") may change.
- Exact layouts, colors, fonts and art are decided at build time with Aadit.
