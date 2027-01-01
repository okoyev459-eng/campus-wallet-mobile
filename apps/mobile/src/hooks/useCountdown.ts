import { useEffect, useState } from 'react';

/** Milliseconds until `expiresAt`. Ticks every second and stops at zero. */
export function useCountdown(expiresAt?: string | null): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!expiresAt) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [expiresAt]);

  if (!expiresAt) return 0;
  return Math.max(0, new Date(expiresAt).getTime() - now);
}
