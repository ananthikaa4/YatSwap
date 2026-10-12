/**
 * usePolling(callback, intervalMs, enabled)
 *
 * Calls `callback` every `intervalMs` while `enabled` is true. Used by the
 * chat to fetch new messages every 4 seconds (simple AJAX polling instead
 * of WebSockets).
 *
 * - Pauses while the browser tab is hidden (saves battery and API calls)
 *   and polls once immediately when the tab becomes visible again.
 * - Never overlaps calls: the next tick is skipped if one is still running.
 */
import { useEffect, useRef } from 'react';

export default function usePolling(callback, intervalMs = 4000, enabled = true) {
  const savedCallback = useRef(callback);
  const running = useRef(false);

  // Always call the latest callback without restarting the timer.
  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!enabled) return undefined;

    const tick = async () => {
      if (running.current || document.visibilityState === 'hidden') return;
      running.current = true;
      try {
        await savedCallback.current();
      } finally {
        running.current = false;
      }
    };

    const id = setInterval(tick, intervalMs);
    const onVisible = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [intervalMs, enabled]);
}
