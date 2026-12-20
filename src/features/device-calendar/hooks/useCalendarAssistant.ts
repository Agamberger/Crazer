import { useEffect, useMemo, useState } from 'react';
import { fetchDeviceEvents } from '../services/deviceCalendarService';
import { useDeviceCalendarStore } from '../store/useDeviceCalendarStore';
import { CalendarAccess, DayKey, DaySuggestion, DeviceEvent } from '../types';
import { pickBestDay, suggestSlots } from '../utils/busyUtils';

export interface UseCalendarAssistantResult {
  access: CalendarAccess | 'unknown';
  requestAccess: () => Promise<CalendarAccess>;
  isLoading: boolean;
  /** The events could not be read from the device. */
  hasError: boolean;
  /** One suggestion per day (empty until the access is granted). */
  suggestions: DaySuggestion[];
  /** Day on which the person has the most room, `null` when no day has a free slot. */
  bestDay: DayKey | null;
}

const parseDay = (day: DayKey): Date => {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date);
};

/**
 * Reads the device calendar around the candidate days and works out, for each day, what is
 * already planned and the free slot to propose. Does nothing until the permission is granted.
 */
export const useCalendarAssistant = (days: ReadonlyArray<DayKey>): UseCalendarAssistantResult => {
  const access = useDeviceCalendarStore((state) => state.access);
  const refresh = useDeviceCalendarStore((state) => state.refresh);
  const requestAccess = useDeviceCalendarStore((state) => state.requestAccess);
  const [events, setEvents] = useState<DeviceEvent[]>([]);
  /** Days (joined) the loaded events were read for. */
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const daysKey = [...days].sort().join(',');
  useEffect(() => {
    const sorted = daysKey ? daysKey.split(',') : [];
    setHasError(false);
    if (access !== 'granted' || sorted.length === 0) {
      setEvents([]);
      setLoadedKey(null);
      return;
    }

    let cancelled = false;
    const from = parseDay(sorted[0]);
    const last = parseDay(sorted[sorted.length - 1]);
    const to = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1);
    fetchDeviceEvents(from, to)
      .then((found) => {
        if (cancelled) return;
        setEvents(found);
        setLoadedKey(daysKey);
      })
      .catch(() => {
        if (cancelled) return;
        setEvents([]);
        setHasError(true);
        setLoadedKey(daysKey);
      });
    return () => {
      cancelled = true;
    };
  }, [access, daysKey]);

  const isReady = access === 'granted' && loadedKey === daysKey;
  const isLoading = access === 'granted' && daysKey !== '' && !isReady;
  const suggestions = useMemo(
    () => (isReady ? suggestSlots(daysKey ? daysKey.split(',') : [], events) : []),
    [isReady, daysKey, events],
  );
  const bestDay = useMemo(() => pickBestDay(suggestions), [suggestions]);

  return { access, requestAccess, isLoading, hasError, suggestions, bestDay };
};
