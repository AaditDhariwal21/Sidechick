// Test helper only. Excluded from the build.

import type { Clock } from "./clock.js";

/** Time that only moves when told to, and a count of timers still waiting. */
export class TestClock implements Clock {
  #now = 1_000_000;
  #timers = new Set<{ at: number; task: () => void }>();

  now = (): number => this.#now;

  after = (ms: number, task: () => void): (() => void) => {
    const timer = { at: this.#now + ms, task };
    this.#timers.add(timer);
    return () => void this.#timers.delete(timer);
  };

  get waiting(): number {
    return this.#timers.size;
  }

  /** Jumps to the next timer and runs it. */
  runNext(): void {
    if (this.#timers.size === 0) throw new Error("Nothing is waiting");
    this.advance(Math.min(...[...this.#timers].map((timer) => timer.at)) - this.#now);
  }

  /** Runs everything that falls due, in order, including newly added timers. */
  advance(ms: number): void {
    const end = this.#now + ms;
    for (;;) {
      const next = [...this.#timers]
        .filter((timer) => timer.at <= end)
        .sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      this.#timers.delete(next);
      this.#now = next.at;
      next.task();
    }
    this.#now = end;
  }
}
