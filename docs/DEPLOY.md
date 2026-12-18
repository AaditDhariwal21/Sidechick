# Putting Sidechick online

This guide is for someone who has never put a Node app online. When you finish,
the game runs at an `https://` address that anyone can open on their phone.

The game is one program: a Node server that sends the game to phones and keeps a
live connection (a WebSocket) open to each of them. There is no database.
Everything about a room lives in the server's memory.

Prices and free plans change often and are not covered here. Check them on the
host's own site before you choose a plan.

## 1. What a host must offer

- **An always-on server.** Some cheap or free plans put the app to sleep when
  nobody uses it. A sleeping server forgets every room, and the first visit
  after that is slow. Pick a plan that stays on.
- **WebSockets.** Phones keep a live connection to the server for the whole
  game. Most hosts that run "web services" support this. Static-site hosts and
  "serverless functions" do not.
- **Exactly one instance.** See section 2.
- **HTTPS.** The host provides it. Phones need it to keep the screen awake
  during a game (the browser's Screen Wake Lock only works over HTTPS).
- **A region close to the players.** For India, pick **Singapore**. Neither host
  below has a Mumbai region.
- **Node 22**, or a Docker image (this repo has a `Dockerfile`).

## 2. Why only one instance, and what a restart does

Every room lives in the memory of one running server. If the host ran two copies
("instances" or "replicas"), a phone could land on the copy that has never heard
of its room. So:

- Keep the instance count at **1**, and turn off autoscaling.
- **Restarting or redeploying the server ends every game in progress.** Players
  see that the room is gone and start again from the home screen. Redeploy when
  nobody is playing.

When the host stops the server, it sends a signal first. The server closes the
connections cleanly and exits.

## 3. Before you start

1. Put the project on GitHub (a private repository is fine). Both hosts deploy
   straight from it.
2. Check that it builds on your computer:

   ```
   npm install
   npm run build
   npm start
   ```

   Open http://localhost:3001 and you should see the home screen. Press Ctrl+C
   to stop it. You can also run `npm run test:prod`, which builds everything and
   checks the built server from the outside.

The two commands any host needs:

| | Command |
|---|---|
| Build | `npm ci --include=dev && npm run build` |
| Start | `npm start` |

The build needs the developer tools (TypeScript and Vite), so `--include=dev`
installs them even if the host sets `NODE_ENV=production`. The server reads its
port from the `PORT` variable, which every host sets for you.

You don't need any other environment variables. `ENABLE_BOTS` and
`SIDECHICK_TIMINGS` exist only for development, and the production server
ignores them.

## 4. Render, step by step

Screen names may differ a little from these.

1. Sign in at render.com with your GitHub account.
2. Choose **New > Web Service**, then pick your Sidechick repository. Allow
   Render to see it if it asks.
3. Fill in the form:
   - **Name**: anything, for example `sidechick`. It becomes part of the
     address.
   - **Region**: **Singapore**. Render can't move a service to another region
     later. To change it, you would create a new service.
   - **Branch**: `main`.
   - **Language**: Node.
   - **Build Command**: `npm ci --include=dev && npm run build`
   - **Start Command**: `npm start`
   - **Instance type**: one that stays always on (see section 1).
4. Under **Environment Variables**, add `NODE_VERSION` with the value `22`.
   Without it, Render picks its own default version.
5. Under **Advanced**, set the **Health Check Path** to `/health`. Leave
   autoscaling off and keep one instance.
6. Click the button to create the web service. The first build takes a few
   minutes. When the log says `Sidechick is running on port ...`, the address
   at the top of the page (ending in `.onrender.com`) is ready.

**Redeploying:** each push to `main` deploys again on its own. To redeploy by
hand, use **Manual Deploy** on the service's page. Remember that a redeploy
ends games in progress.

Render can also build from the `Dockerfile`: choose Docker as the language, and
leave the build and start commands empty.

## 5. Railway, step by step

Screen names may differ a little from these.

1. Sign in at railway.com with your GitHub account.
2. Choose **New Project > Deploy from GitHub repo**, then pick your Sidechick
   repository.
3. Railway finds the `Dockerfile` at the top of the repository and uses it on
   its own. The build log says "Using detected Dockerfile!". You don't need
   build or start commands.
4. Open the service's **Settings**:
   - **Regions** (in the **Scale** section): choose the Singapore one (listed
     as Southeast Asia), and keep it at **1** copy (replica).
   - **Healthcheck**: set the path to `/health`.
   - **Networking > Public Networking**: click **Generate Domain**. This gives
     you an `https://` address ending in `.railway.app`.
5. You don't need any variables: Railway sets `PORT`, and the Dockerfile sets
   `NODE_ENV=production`.
6. Wait for the deployment to show as active, then open the address.

**Redeploying:** each push to the connected branch deploys again on its own. To
redeploy by hand, open the latest deployment's menu and choose **Redeploy**.
Remember that a redeploy ends games in progress.

## 6. Any other host

Any host that meets section 1 works. Either:

- give it the build and start commands from section 3, with Node 22, or
- let it build the `Dockerfile`. The image listens on `PORT` (3001 if unset)
  and has a health check built in.

Set the health check to `/health`, keep one instance, and pick a region near
the players.

## 7. Check that it works

1. Open `https://<your address>/health`. It should show
   `{"status":"ok","game":"Sidechick"}`.
2. Open `https://<your address>` on a laptop. You should see the home screen.
3. **Two phones on mobile data, with Wi-Fi off.** This proves it works from
   anywhere, not just your own network:
   - On phone 1, create a room.
   - On phone 2, join with the code. Both phones should show 2 players.
   - Lock phone 2 for a few seconds, then unlock it. It should come back to the
     same room.
4. With 6 people, play one round and check that cards go through and the timer
   counts down on every phone.
5. While a game runs, check that the phones' screens stay on. If they turn off,
   check that the address starts with `https://`.

If something fails, open the host's **Logs**. A healthy start prints
`Sidechick is running on port ...`. Each finished game also prints one line of
results (see docs/PLAYTEST.md).
