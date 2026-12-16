// Rooms never touch the system clock or timers directly, so tests control time.

export interface Clock {
  now(): number;
  /** Runs `task` once after `ms`. Returns a function that cancels it. */
  after(ms: number, task: () => void): () => void;
}

export const systemClock: Clock = {
  now: Date.now,
  after(ms, task) {
    const timer = setTimeout(() => {
      try {
        task();
      } catch (error) {
        // One broken room must not take the others down with it.
        console.error("A room timer failed:", error);
      }
    }, ms);
    return () => clearTimeout(timer);
  },
};
