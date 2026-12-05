import { useState } from 'react';
import { useQuery } from 'convex/react';
import { useTranslation } from 'react-i18next';
import { api } from '@convex/_generated/api';
import { useMe } from '@/hooks/useMe';
import { useNow } from '@/hooks/useNow';

const DAY_MS = 86_400_000;

/** Calculator inputs that survive a reload (kept on this device only). */
export function useSavedState<T extends object>(key: string, initial: T): [T, (patch: Partial<T>) => void] {
  const [state, setState] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(`calc:${key}`);
      return raw ? { ...initial, ...(JSON.parse(raw) as Partial<T>) } : initial;
    } catch {
      return initial;
    }
  });
  const update = (patch: Partial<T>) =>
    setState((s) => {
      const next = { ...s, ...patch };
      localStorage.setItem(`calc:${key}`, JSON.stringify(next));
      return next;
    });
  return [state, update];
}

/** The store's real rates for the last 30 or 90 days (managers only). */
export function useRealRates() {
  const me = useMe();
  const isManager = me?.role === 'owner' || me?.role === 'manager';
  const [days, setDays] = useState<30 | 90>(30);
  // Hour-rounded clock keeps the query stable between renders.
  const now = useNow(3_600_000);
  const since = now - days * DAY_MS;
  const data = useQuery(api.finance.realRates, isManager ? { since } : 'skip');
  return { data, days, setDays, isManager };
}

export function useFormat() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  return {
    dzd: (n: number | null) => (n === null ? '—' : `${Math.round(n).toLocaleString(lang)} ${t('common.dzd')}`),
    num: (n: number | null, digits = 0) => (n === null ? '—' : n.toLocaleString(lang, { maximumFractionDigits: digits })),
    pct: (n: number | null) => (n === null ? '—' : `${n.toLocaleString(lang, { maximumFractionDigits: 1 })}%`),
  };
}
