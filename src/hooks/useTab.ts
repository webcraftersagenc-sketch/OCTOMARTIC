import { useSearchParams } from 'react-router';

/** Tab state lives in `?tab=` so tabs are linkable and survive reloads. */
export function useTab<K extends string>(keys: readonly K[]): [K, (k: K) => void] {
  const [params, setParams] = useSearchParams();
  const raw = params.get('tab');
  const fallback = keys[0];
  if (fallback === undefined) throw new Error('useTab needs at least one tab');
  const current = keys.find((k) => k === raw) ?? fallback;
  const set = (k: K) =>
    setParams(
      (p) => {
        p.set('tab', k);
        return p;
      },
      { replace: true },
    );
  return [current, set];
}
