import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { apiFetch } from '../api';

// A small stale-while-revalidate cache keyed by URL.
//
// Every component that asks for the same key shares one in-flight request and
// one cached result, so `/profile` and `/billers` are fetched once per session
// instead of once per page. Entries are replaced (never mutated) so
// useSyncExternalStore sees a new snapshot on every change.

const EMPTY = Object.freeze({ data: undefined, error: undefined, promise: null, updatedAt: 0 });
const FRESH_MS = 2000;

const store = new Map(); // key -> entry
const subs = new Map(); // key -> Set<listener>

function read(key) {
  return store.get(key) || EMPTY;
}

function write(key, patch) {
  const next = { ...read(key), ...patch };
  store.set(key, next);
  const listeners = subs.get(key);
  if (listeners) for (const fn of listeners) fn();
  return next;
}

export function fetchKey(key, { force = false } = {}) {
  const entry = read(key);
  if (entry.promise) return entry.promise;
  if (!force && entry.updatedAt && Date.now() - entry.updatedAt < FRESH_MS) {
    return Promise.resolve(entry.data);
  }

  const promise = apiFetch(key)
    .then((data) => {
      write(key, { data, error: undefined, updatedAt: Date.now(), promise: null });
      return data;
    })
    .catch((error) => {
      write(key, { error, promise: null });
      throw error;
    });

  write(key, { promise });
  return promise;
}

// Mark every cached key starting with `prefix` stale, and refetch the ones
// something is currently rendering.
export function invalidate(prefix) {
  for (const key of store.keys()) {
    if (key === prefix || key.startsWith(prefix)) {
      write(key, { updatedAt: 0 });
      if (subs.get(key)?.size) fetchKey(key, { force: true }).catch(() => {});
    }
  }
}

// Optimistically replace cached data without a network round trip.
export function setData(key, updater) {
  const current = read(key).data;
  const data = typeof updater === 'function' ? updater(current) : updater;
  write(key, { data, error: undefined, updatedAt: Date.now() });
}

export function clearCache() {
  const keys = [...store.keys()];
  store.clear();
  for (const key of keys) {
    const listeners = subs.get(key);
    if (listeners) for (const fn of listeners) fn();
  }
}

export function useQuery(key, { enabled = true } = {}) {
  const subscribe = useCallback(
    (listener) => {
      if (!key) return () => {};
      if (!subs.has(key)) subs.set(key, new Set());
      subs.get(key).add(listener);
      return () => subs.get(key)?.delete(listener);
    },
    [key]
  );

  const getSnapshot = useCallback(() => (key ? read(key) : EMPTY), [key]);
  const entry = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    if (enabled && key) fetchKey(key).catch(() => {});
  }, [key, enabled]);

  const refresh = useCallback(() => (key ? fetchKey(key, { force: true }) : Promise.resolve()), [key]);

  return {
    data: entry.data,
    error: entry.error,
    isLoading: entry.data === undefined && !entry.error,
    isValidating: entry.promise !== null,
    refresh,
  };
}
