import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useStore } from "zustand";
import type { Session } from "./session";
import type { GameState, GameStore } from "./store";

const Game = createContext<{ store: GameStore; session: Session } | null>(null);

export function GameProvider({
  store,
  session,
  children,
}: {
  store: GameStore;
  session: Session;
  children: ReactNode;
}) {
  const [value] = useState({ store, session });
  return <Game.Provider value={value}>{children}</Game.Provider>;
}

function useGameContext() {
  const game = useContext(Game);
  if (!game) throw new Error("Wrap the app in a GameProvider");
  return game;
}

/** Reads part of the game state, and re-renders when that part changes. */
export function useGame<T>(pick: (state: GameState) => T): T {
  return useStore(useGameContext().store, pick);
}

export const useSession = () => useGameContext().session;

/**
 * This phone's clock, updated a few times a second while `running`. Combine it
 * with the store's `offset` to get the server's time.
 */
export function useNow(running = true, every = 250): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(timer);
  }, [running, every]);
  return now;
}
