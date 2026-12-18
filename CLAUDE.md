# Sidechick

An in-person party game for 6-15 players who use their phones as controllers.
It is built one small task at a time.

Read docs/GameDesignBrief.md and docs/DECISIONS.md before each task. DECISIONS
wins on conflict.

- Ignore the brief's opening section (before section 1). It was written for a
  different assistant.
- Everything marked LOCKED is final. Do not redesign it or add features.
- Never edit docs/GameDesignBrief.md.

## Folder layout

- `shared/` `@sidechick/shared`: config and types used by both sides
- `server/` `@sidechick/server`: Node + Express + TypeScript
  - `src/engine/`: pure rules engine (see its README)
  - `src/bots/`: bot players. They see only their own player view
  - `src/sim/`: plays bot games and checks invariants
  - `src/rooms/`: rooms, hosts and phase timers. No network code
  - `src/net/`: Socket.IO handlers and message validation
  - `src/demo/`: the scripted demo game
- `client/` `@sidechick/client`: React + Vite + TypeScript + Tailwind CSS
  - `src/styles.css`: the theme. `src/ui/`: base components
  - `src/screens/`: the screens. `src/screens/game/`: round 1 to the end
  - `src/game/`: what the round screens show, worked out from the server's view
  - `src/dev/`: the style page, at `/style.html` on the dev server only
  - `e2e/`: browser tests with Playwright
- `docs/`: design brief and decisions, DEPLOY.md (putting it online) and
  PLAYTEST.md
- `Dockerfile`: the production image

## Scripts (run from the root)

- `npm run dev`: server (port 3001) and client (port 5173), with auto-reload.
  The client also listens on the network and prints its Wi-Fi address for
  phones. Add `?player=2` (any name) to the URL to be another player in a tab
- `npm run dev:bots`: the same, with bots on
- `npm test`: all tests once
- `npm run test:e2e`: browser tests of the sample game screen and of real
  games with several players, including whole games with short phases. They
  start their own servers
- `npm run simulate`: bot games, 1000 per room size. Options: `--games`,
  `--size`, `--seed` (in PowerShell, put `'--'` before them)
- `npm run demo`: one scripted phone and bots play a short game and print it
- `npm run typecheck`: all packages
- `npm run build`: all packages
- `npm start`: the built server, in production: it serves the built client
  and the socket on `PORT` (3001 if unset)
- `npm run test:prod`: builds, then checks the built server from the outside

The server is in production unless started with `--dev`, which `npm run dev`
and the browser tests pass. Only then do these two variables work:

Set `ENABLE_BOTS=true` to let hosts add bots in the lobby. Development only, and
off by default.

Set `SIDECHICK_TIMINGS` to JSON such as `{"send":8000,"accept":8000}` (in
milliseconds) to shorten phases for testing. Unset, the real timings apply.

## Responsive design

Applies to the whole site and every stage. Details are in docs/DECISIONS.md.

- Base layouts on the available width and height, never on detecting the
  device. Do not stretch the phone layout: use the extra space.
- Show "turn your phone" only on phones held sideways. Tablets work both ways.
- Resizing or turning must not lose the selected card, the scroll position or
  typed text.
- Touch, mouse and keyboard all work, and nothing depends on hover. Focus is
  clearly visible.
- No text under 12 px.
- Check with 15 players and 7 cards at 360x640, 390x844, 768x1024, 1024x768,
  1366x650 and 1920x1080.

## Working rules

### Protect existing work

- Before changing anything, read the relevant code and run the full test suite
  if one exists. If anything already fails, stop and report it.
- Only touch files the task needs. If you must change code from an earlier
  task, keep it minimal and list it in your report with the reason.
- Never delete, skip or weaken an existing test to make it pass. If a test
  looks wrong, stop and ask.
- Finish by running all tests, the type check and the build.

### Git belongs to the user

- The folder may not be a git repo yet. The user will create it. Do not run
  `git init`, and do not treat a missing repo as a problem.
- Work directly in the current folder. Once the repo exists, stay on main. Do
  not create or switch branches or worktrees.
- Never run a git or GitHub command that changes anything: no init, add,
  commit, push, pull, merge, rebase, stash, reset, restore, checkout, switch
  or tag, and no PRs. Read-only `git status`, `git diff` and `git log` are fine.
- Leave all changes uncommitted for the user to review.

### Ask, don't guess

- If something is ambiguous or marked OPEN, ask.
