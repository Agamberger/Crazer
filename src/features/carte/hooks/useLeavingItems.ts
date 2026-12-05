import { useEffect, useMemo, useRef, useState } from 'react';

/** An item of a list, flagged while it is fading out after leaving the list. */
export interface LeavingItem<T> {
  item: T;
  isLeaving: boolean;
}

/**
 * Keeps the items removed from a list for a short while, so they can fade out before being
 * unmounted. An item that comes back before the end of its fade is shown again.
 *
 * @param items - current items
 * @param getKey - stable key of an item
 * @param durationMs - how long a removed item is kept (ms)
 * @returns the current items, then the leaving ones (`isLeaving: true`)
 */
export function useLeavingItems<T>(
  items: readonly T[],
  getKey: (item: T) => string,
  durationMs: number,
): LeavingItem<T>[] {
  const [previousItems, setPreviousItems] = useState(items);
  const [leaving, setLeaving] = useState<ReadonlyMap<string, T>>(new Map());
  const timersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  // Updated during render: a removed item stays mounted, with no frame in between.
  if (items !== previousItems) {
    const keys = new Set(items.map(getKey));
    const next = new Map(leaving);
    keys.forEach((key) => next.delete(key));
    previousItems.forEach((item) => {
      const key = getKey(item);
      if (!keys.has(key)) next.set(key, item);
    });
    setPreviousItems(items);
    setLeaving(next);
  }

  useEffect(() => {
    const timers = timersRef.current;
    timers.forEach((timer, key) => {
      if (leaving.has(key)) return;
      clearTimeout(timer);
      timers.delete(key);
    });
    leaving.forEach((_item, key) => {
      if (timers.has(key)) return;
      const timer = setTimeout(() => {
        timers.delete(key);
        setLeaving((current) => {
          const next = new Map(current);
          next.delete(key);
          return next;
        });
      }, durationMs);
      timers.set(key, timer);
    });
  }, [leaving, durationMs]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => timers.forEach((timer) => clearTimeout(timer));
  }, []);

  return useMemo(
    () => [
      ...items.map((item) => ({ item, isLeaving: false })),
      ...[...leaving.values()].map((item) => ({ item, isLeaving: true })),
    ],
    [items, leaving],
  );
}
