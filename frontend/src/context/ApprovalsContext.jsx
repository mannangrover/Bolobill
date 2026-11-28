import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQuery } from '../lib/useQuery';

const ApprovalsContext = createContext(null);

const PENDING_KEY = '/approvals?status_filter=PENDING';
const POLL_MS = 20000;
const NONE = Object.freeze([]);

export function ApprovalsProvider({ children }) {
  const { data, refresh } = useQuery(PENDING_KEY);
  const pending = data ?? NONE; // stable reference while loading
  const [dismissedIds, setDismissedIds] = useState(() => new Set());

  // Poll while the tab is visible; skip ticks in a background tab.
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === 'visible') refresh().catch(() => {});
    };
    const timer = setInterval(tick, POLL_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [refresh]);

  const modalItems = useMemo(() => pending.filter((a) => !dismissedIds.has(a.id)), [pending, dismissedIds]);

  const dismiss = useCallback(() => {
    setDismissedIds((prev) => {
      const next = new Set(prev);
      for (const a of pending) next.add(a.id);
      return next;
    });
  }, [pending]);

  const value = useMemo(
    () => ({
      pending,
      pendingCount: pending.length,
      refresh,
      modalOpen: modalItems.length > 0,
      modalItems,
      dismiss,
    }),
    [pending, refresh, modalItems, dismiss]
  );

  return <ApprovalsContext.Provider value={value}>{children}</ApprovalsContext.Provider>;
}

export function useApprovals() {
  return useContext(ApprovalsContext);
}
