import type { RoomView } from "@sidechick/shared";
import { lazy, Suspense } from "react";
import { GamePlaceholder } from "./screens/GamePlaceholder";
import { Home } from "./screens/Home";
import { HowToPlay } from "./screens/HowToPlay";
import { JoinCode } from "./screens/JoinCode";
import { Lobby } from "./screens/Lobby";
import { Dropped, Elsewhere, Returning } from "./screens/Notices";
import { ProfileBuilder } from "./screens/ProfileBuilder";
import { RoleReveal } from "./screens/RoleReveal";
import { useGame } from "./state/context";
import type { Local } from "./state/store";
import { Reconnecting } from "./ui/Reconnecting";
import { TurnPhone } from "./ui/TurnPhone";
import { useWakeLock } from "./ui/useWakeLock";

// Development only, and left out of production builds.
const PlayerTabs = import.meta.env.DEV
  ? lazy(() => import("./dev/PlayerTabs"))
  : null;

/** The server decides the screen while you are in a room. There is no router. */
export function App() {
  const view = useGame((state) => state.view);
  const local = useGame((state) => state.local);
  // Keep the screen on from the lobby until the game ends or you leave.
  useWakeLock(view !== null && view.stage !== "endedEarly");
  return (
    <>
      <main className="h-full">
        {view ? <InRoom view={view} /> : <BeforeRoom local={local} />}
      </main>
      <Reconnecting />
      <TurnPhone />
      {PlayerTabs && (
        <Suspense>
          <PlayerTabs />
        </Suspense>
      )}
    </>
  );
}

function InRoom({ view }: { view: RoomView }) {
  switch (view.stage) {
    case "lobby":
    case "countdown":
      return <Lobby view={view} />;
    case "roleReveal":
      return <RoleReveal view={view} />;
    default:
      return <GamePlaceholder view={view} />;
  }
}

function BeforeRoom({ local }: { local: Local }) {
  switch (local.screen) {
    case "home":
      return <Home />;
    case "howTo":
      return <HowToPlay />;
    case "code":
      return <JoinCode />;
    case "profile":
      return (
        <ProfileBuilder
          key={local.code ?? "new"}
          code={local.code}
          error={local.error ?? null}
        />
      );
    case "returning":
      return <Returning />;
    case "dropped":
      return <Dropped code={local.code} />;
    case "elsewhere":
      return <Elsewhere />;
  }
}
