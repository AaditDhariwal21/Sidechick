import { useEffect } from "react";

/**
 * Keeps the screen on while `active`. The browser lets the lock go whenever
 * the page is hidden, so it is asked for again when the page shows. Without
 * support (or without HTTPS), or if refused, the game carries on regardless.
 */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || typeof navigator === "undefined") return;
    if (!("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let live = true;

    const request = async () => {
      if (document.visibilityState !== "visible") return;
      if (lock && !lock.released) return;
      try {
        const got = await navigator.wakeLock.request("screen");
        if (live) lock = got;
        else void got.release().catch(() => {});
      } catch {
        // Refused, or not allowed here: nothing to tell the player.
      }
    };
    const onVisibility = () => void request();

    void request();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", onVisibility);
      void lock?.release().catch(() => {});
    };
  }, [active]);
}
