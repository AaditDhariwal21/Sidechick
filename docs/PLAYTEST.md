# Running a first playtest

A first playtest is for finding what confuses people and what feels off. It is
not for checking that the game works: do that alone first (docs/DEPLOY.md,
section 7).

## Before the day

- **People:** 6 to 10, playing in one room. Mix people who know the game with
  people who don't.
- **Time:** about 2 hours for 2 or 3 games plus talking. A full game takes up
  to about 35 minutes, less when discussions end early.
- **Phones:** everyone uses their own, charged, with mobile data or the venue's
  Wi-Fi. Test the Wi-Fi first: some venue networks block live connections.
- **One observer** who does not play. They watch faces and screens and take
  notes against the watch list below.
- **Deploy the day before**, and don't redeploy during the session: a redeploy
  ends running games.
- Have the link ready to share (a QR code or a group message).

## On the day

1. Everyone opens the link and makes a profile. The host creates a room and
   everyone joins with its code.
2. Explain nothing beyond "How to play" on the home screen. Watch what people
   work out alone. Write down every question they ask.
3. Play one full game without stopping it to explain things.
4. Straight after it, ask the feedback checklist questions while it's fresh.
5. Play again. The second game shows what people learned.
6. If there's time, play a third game with a different number of players.
7. At the end, copy the game result lines from the host's logs (see below).

## What to watch

Our watch list:

- is 30 s enough for send and accept
- is the discussion too long, and how often it ends early
- do players understand the board, the meter lines and the role icon
- does anyone accept only their favorite card
- Sidechick 2-card hand, Heartbreaker strength, especially at 10+ players
- do meters reach 100 too often
- is the "Your cards this round" screen useful, and is 6 seconds right
- did anyone's screen give away their role
- lag, disconnects, phones locking, readability in a dim room

Also note:

- where people hesitate or tap the wrong thing
- anything said out loud that gives away a role
- moments of laughter, and moments of boredom

## Feedback checklist

Ask each person after their first game. Short answers are fine.

1. What was your role, and what were you trying to do?
2. Did you know what to do in each part of a round? Where were you unsure?
3. Was there enough time to send and to answer? Too much?
4. Was the discussion too long, too short or right?
5. Did the board and the meters make sense?
6. Did you feel you had a real chance to win with your role?
7. Did anything on your screen, or anyone else's, give a role away?
8. Did your phone lag, lose the connection, or lock during the game?
9. Could you read everything easily?
10. Would you play again? What one thing would you change?

## Game result lines

Each game that ends, normally or with End game, adds one line to the server's
log. The line holds no names, player IDs, tokens or room codes. It looks like
this:

```
{"type":"sidechick_game","ending":"normal","players":8,"bots":0,"roundsPlayed":10,"discussionSeconds":[150,96,150,71,150,150,88,150,120],"results":[{"role":"committed","result":"lose"},{"role":"committed","result":"win"},{"role":"committed","result":"win"},{"role":"committed","result":"win"},{"role":"committed","result":"left"},{"role":"committed","result":"lose"},{"role":"heartbreaker","result":"win"},{"role":"sidechick","result":"lose"}],"heartbreakers":[{"victims":3,"target":3}]}
```

What each field means:

| Field | Meaning |
|---|---|
| `ending` | `normal` after round 10, or `endedByHost` for End game |
| `players`, `bots` | how many started, and how many of them were bots |
| `roundsPlayed` | rounds whose cards were all answered |
| `discussionSeconds` | each discussion's length in seconds, in order. 150 means nobody ended it early |
| `results` | each player's role and `win`, `lose` or `left`. After End game nobody wins or loses, so it is `null` |
| `heartbreakers` | each Heartbreaker's victims and the target they needed |

### Copying them from the host

- **Render:** open the service, then **Logs**. Type `sidechick_game` in the
  search box, then select and copy the matching lines.
- **Railway:** open the service, then the deployment's **Deploy Logs**. Type
  `sidechick_game` in the filter, then copy the lines.
- **Running it yourself** (`npm start` or Docker): the lines appear in the
  terminal, or in `docker logs <container>`.

Hosts keep logs for a limited time, so copy them on the day. Paste them into a
plain text file, one line per game, together with your notes.
