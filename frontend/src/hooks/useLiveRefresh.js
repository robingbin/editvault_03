import { useEffect } from 'react';
import { refetchLive } from '../lib/store';

/**
 * Auto-refresh hook — polls `refetchLive` on an interval AND every time the
 * browser tab regains focus. This keeps admin and client dashboards in sync
 * with the backend without users needing to hit the browser refresh button.
 *
 * @param {number} intervalMs - Poll interval in milliseconds (default 15s).
 */
export default function useLiveRefresh(intervalMs = 15000) {
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      if (!alive) return;
      await refetchLive();
    };
    const id = setInterval(tick, intervalMs);
    const onFocus = () => tick();
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    // Fetch once on mount for a fresh view.
    tick();
    return () => {
      alive = false;
      clearInterval(id);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [intervalMs]);
}
