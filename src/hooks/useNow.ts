import { useEffect, useState } from 'react';

const roundDown = (t: number, step: number) => t - (t % step);

/** Current time rounded down to `stepMs`, refreshed every step. Safe to pass to Convex queries (stable between ticks). */
export function useNow(stepMs = 60_000): number {
  const [now, setNow] = useState(() => roundDown(Date.now(), stepMs));
  useEffect(() => {
    const id = setInterval(() => setNow(roundDown(Date.now(), stepMs)), stepMs);
    return () => clearInterval(id);
  }, [stepMs]);
  return now;
}
