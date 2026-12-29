import { useCallback, useEffect, useState } from 'react';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export function useNetworkPing(intervalMs = 15000, enabled = true) {
  const [pingMs, setPingMs] = useState(null);
  const [quality, setQuality] = useState('checking');

  const measure = useCallback(async () => {
    if (typeof fetch === 'undefined') return;
    const start = performance.now();
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      await fetch(`${API_BASE_URL}/health`, {
        method: 'GET',
        credentials: 'include',
        signal: controller.signal,
      });
      clearTimeout(timeout);
      const elapsed = Math.max(1, Math.round(performance.now() - start));
      setPingMs(elapsed);
      if (elapsed < 220) setQuality('Strong');
      else if (elapsed < 550) setQuality('Good');
      else setQuality('Weak');
    } catch {
      setPingMs(null);
      setQuality('Offline');
    }
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    measure();
    const id = setInterval(measure, intervalMs);
    return () => clearInterval(id);
  }, [enabled, intervalMs, measure]);

  return { pingMs, quality, measure };
}
