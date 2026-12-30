import { TimeRange } from '@/shared/components';
import { ParticipantStatus } from '@/shared/types';
import {
  AvailabilitySlot,
  DayChanges,
  DayKey,
  DayRecap,
  DaySlots,
  MemberAvailability,
  OutingMember,
  OutingScheduling,
} from '../types/scheduling';
import { intersectSlots, longestSlot, mergeSlots } from './slotUtils';
import { toMinutes } from './timeUtils';

/** Default slot proposed when a day is selected (evening outing). */
export const DEFAULT_TIME_RANGE: TimeRange = { start: '18:00', end: '23:00' };

/** Statuses whose availabilities count in the recap. */
const ATTENDING_STATUSES: ReadonlyArray<ParticipantStatus> = ['accepted', 'maybe'];

const pad = (n: number): string => String(n).padStart(2, '0');

/** Local date → `YYYY-MM-DD` (no UTC shift). */
export const toDayKey = (date: Date): DayKey =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** `YYYY-MM-DD` → local Date at midnight. */
export const dayKeyToDate = (day: DayKey): Date => {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date);
};

/** `YYYY-MM-DD` → « lun. 10 nov. ». */
export const formatDayLabel = (day: DayKey): string =>
  dayKeyToDate(day).toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

/** Postgres `time` (`HH:mm:ss`) → `HH:mm`. */
export const normalizeTime = (time: string): string => time.slice(0, 5);

/** Day + minutes since its midnight (may go past midnight) → ISO timestamp, local time. */
export const dateAtMinutes = (day: DayKey, minutes: number): string => {
  const date = dayKeyToDate(day);
  date.setHours(0, minutes, 0, 0);
  return date.toISOString();
};

/** Day + `HH:mm` → ISO timestamp (local time). */
export const buildStartDate = (day: DayKey, time: string): string =>
  dateAtMinutes(day, toMinutes(time));

/** Converts the slots of the days into the RPC payload, sorted, with no overlap. */
export const slotsToPayload = (days: ReadonlyArray<DayKey>, slots: DaySlots): AvailabilitySlot[] =>
  [...days].sort().flatMap((day) => mergeSlots(slots[day] ?? []).map((slot) => ({ day, ...slot })));

/**
 * Slots of one member, per day.
 * @param availabilities slots of every member of the outing.
 * @param userId the member.
 * @returns the member's separate slots of each day they are available.
 */
export const memberSlotsByDay = (
  availabilities: ReadonlyArray<MemberAvailability>,
  userId: string,
): DaySlots => {
  const mine = availabilities.filter((slot) => slot.userId === userId);
  return Object.fromEntries(
    mine.map(({ day }) => [day, mergeSlots(mine.filter((slot) => slot.day === day))]),
  );
};

/** Hours proposed to a guest for a day: those of the organizer, so that the answers overlap. */
export const organizerSlotsOn = (
  scheduling: OutingScheduling | null,
  organizerId: string,
  day: DayKey,
): TimeRange[] =>
  memberSlotsByDay(scheduling?.availabilities ?? [], organizerId)[day] ?? [DEFAULT_TIME_RANGE];

/** Same days (order ignored). */
export const haveSameDays = (a: ReadonlyArray<DayKey>, b: ReadonlyArray<DayKey>): boolean =>
  a.length === b.length && [...a].sort().join() === [...b].sort().join();

/** What turns the days `from` into the days `to`. */
export const dayChangesBetween = (
  from: ReadonlyArray<DayKey>,
  to: ReadonlyArray<DayKey>,
): DayChanges =>
  Object.fromEntries([
    ...to.filter((day) => !from.includes(day)).map((day) => [day, true]),
    ...from.filter((day) => !to.includes(day)).map((day) => [day, false]),
  ]);

/** The days once changed, in order. */
export const applyDayChanges = (days: ReadonlyArray<DayKey>, changes: DayChanges): DayKey[] =>
  [...new Set([...days, ...Object.keys(changes)])].filter((day) => changes[day] ?? true).sort();

/** Same times for each day of both records, however they are cut into slots. */
export const haveSameSlots = (a: DaySlots, b: DaySlots): boolean => {
  const timesOf = (slots: DaySlots) =>
    slotsToPayload(Object.keys(slots), slots)
      .map(({ day, start, end }) => `${day} ${start} ${end}`)
      .join();
  return timesOf(a) === timesOf(b);
};

/** Members who come to the outing (accepted or « peut-être »). */
export const attendingMembers = (members: ReadonlyArray<OutingMember>): OutingMember[] =>
  members.filter((m) => ATTENDING_STATUSES.includes(m.status));

/** Live recap: for each candidate day, who is available and their common slots. */
export const computeDayRecaps = (
  days: ReadonlyArray<DayKey>,
  availabilities: ReadonlyArray<MemberAvailability>,
  members: ReadonlyArray<OutingMember>,
): DayRecap[] => {
  const attending = attendingMembers(members);

  return [...days].sort().map((day) => {
    const daySlots = availabilities.filter((a) => a.day === day);
    const availableMembers = attending.filter((m) => daySlots.some((s) => s.userId === m.userId));
    const commonSlots = intersectSlots(
      availableMembers.map((m) => daySlots.filter((s) => s.userId === m.userId)),
    );
    return { day, availableMembers, commonSlots, commonSlot: longestSlot(commonSlots) };
  });
};

/** Number of invitees who have not answered yet. */
export const countPendingResponses = (members: ReadonlyArray<OutingMember>): number =>
  members.filter((m) => m.status === 'invited').length;
