import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { connect } from "./net/connection";
import { createMemory } from "./net/storage";
import { GameProvider } from "./state/context";
import { createSession } from "./state/session";
import { createGameStore } from "./state/store";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

// Development only: ?player=2 makes this tab a different player, with its own
// saved seat, name and look. Production builds drop this.
const scope = import.meta.env.DEV
  ? (new URLSearchParams(location.search).get("player") ?? "")
  : "";

// The connection lives outside React, so re-renders never touch it.
const store = createGameStore();
const session = createSession(connect(), store, createMemory(undefined, scope));
session.start();

// iPhones ignore the viewport's zoom setting for pinches: stop them here.
// Phones and tablets only; laptops and PCs never fire these.
for (const event of ["gesturestart", "gesturechange"])
  document.addEventListener(event, (e) => e.preventDefault(), {
    passive: false,
  });

createRoot(root).render(
  <StrictMode>
    <GameProvider store={store} session={session}>
      <App />
    </GameProvider>
  </StrictMode>,
);
