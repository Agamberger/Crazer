import { formatTimeLabel, TimeRange } from '@/shared/components';
import { DayRecap } from '../types/scheduling';
import { toMinutes } from './timeUtils';

const byStart = (a: TimeRange, b: TimeRange): number => a.start.localeCompare(b.start);

/** Same times as separate slots, in order: those that touch or overlap become one. */
export const mergeSlots = (slots: ReadonlyArray<TimeRange>): TimeRange[] =>
  [...slots].sort(byStart).reduce<TimeRange[]>((merged, { start, end }) => {
    const last = merged[merged.length - 1];
    if (!last || start > last.end) return [...merged, { start, end }];
    return [...merged.slice(0, -1), { start: last.start, end: end > last.end ? end : last.end }];
  }, []);

/**
 * Times when everybody is available.
 * @param slotsByMember separate slots of each member.
 */
export const intersectSlots = (
  slotsByMember: ReadonlyArray<ReadonlyArray<TimeRange>>,
): TimeRange[] => {
  if (slotsByMember.length === 0) return [];
  const [first, ...others] = slotsByMember.map(mergeSlots);
  return others.reduce<TimeRange[]>(
    (common, slots) =>
      common.flatMap((a) =>
        slots
          .map((b) => ({
            start: a.start > b.start ? a.start : b.start,
            end: a.end < b.end ? a.end : b.end,
          }))
          .filter(({ start, end }) => end > start),
      ),
    first,
  );
};

const durationOf = ({ start, end }: TimeRange): number => toMinutes(end) - toMinutes(start);

/** The longest slot, the latest one when level; `null` without any. */
export const longestSlot = (slots: ReadonlyArray<TimeRange>): TimeRange | null =>
  [...slots].sort((a, b) => durationOf(b) - durationOf(a) || byStart(b, a))[0] ?? null;

/** « 9h – 12h et 18h – 23h ». */
export const formatSlots = (slots: ReadonlyArray<TimeRange>): string =>
  slots.map(({ start, end }) => `${formatTimeLabel(start)} – ${formatTimeLabel(end)}`).join(' et ');

/** Common hours of a day, or why there is none; `undefined` while nobody is available. */
export const commonSlotsLabel = ({
  commonSlots,
  availableMembers,
}: DayRecap): string | undefined => {
  if (commonSlots.length > 0) return formatSlots(commonSlots);
  return availableMembers.length > 0 ? 'Pas de créneau commun' : undefined;
};
