# Rules engine

The pure rules engine. The public surface is in `index.ts`:

- `createGame(players, seed)` starts a game.
- `applyAction(state, action)` is the only way a game changes. A refused action
  returns an error code and leaves the state alone.
- `getPlayerView(state, playerId)` is the only thing that may be sent to a
  phone. `GameState` holds every secret and never goes into `shared/`. Once the
  game has ended, pass the reveal step to show the results up to that step.
- `getBoardRow(state, playerId)` orders one player's changes for the board.

Rule numbers come from `GAME_CONFIG` in `shared/`.

Code in here has:

- No Express.
- No Socket.IO.
- No timers.
- No direct `Date.now()` or `Math.random()`.

Time and randomness are passed in, so tests are repeatable.
