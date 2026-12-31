import { TimeRange } from '@/shared/components';
import { OutingRow, PlannedOutingRow } from '@/shared/types';
import { isKeptStep } from '@/shared/utils/outingUtils';
import { OutingActivity } from '../types/activities';
import { OutingRights } from '../types/outingRights';
import {
  AttendanceKind,
  DayPlanning,
  PlanningGap,
  PlanningStepView,
  StepAttendance,
} from '../types/planning';
import { DayKey, MemberAvailability, OutingMember } from '../types/scheduling';
import { attendingMembers, toDayKey } from './availabilityUtils';
import { fromMinutes, minutesOfDate, toMinutes } from './timeUtils';

/** Duration given to a step without one (and to a newly placed activity). */
export const DEFAULT_STEP_DURATION_MIN = 60;
/** Default travel / waiting time between two activities. */
export const DEFAULT_TRAVEL_MIN = 15;
/** Start of the day when nobody gave a slot for it. */
export const DEFAULT_PLANNING_START = '18:00';

/** Local day of a step. */
const stepDay = (step: PlannedOutingRow): DayKey => toDayKey(new Date(step.scheduled_for));

/** Local start of a step, in minutes since midnight. */
const stepStartMinutes = (step: PlannedOutingRow): number =>
  minutesOfDate(new Date(step.scheduled_for));

/** Duration of a step, with the default when none is set. */
export const stepDuration = (step: PlannedOutingRow): number =>
  step.duration_min && step.duration_min > 0 ? step.duration_min : DEFAULT_STEP_DURATION_MIN;

/** Days shown in the planning: candidate days plus days that already have a step. */
export const planningDays = (
  candidateDays: ReadonlyArray<DayKey>,
  steps: ReadonlyArray<PlannedOutingRow>,
): DayKey[] => [...new Set([...candidateDays, ...steps.map(stepDay)])].sort();

/** Day opened first: the outing's date when it is a planning day, else the first day. */
export const defaultPlanningDay = (
  days: ReadonlyArray<DayKey>,
  startDate: string | null,
): DayKey | null => {
  const startDay = startDate ? toDayKey(new Date(startDate)) : null;
  if (startDay && days.includes(startDay)) return startDay;
  return days[0] ?? null;
};

/**
 * Whether the user can arrange this day. Planning a day before the one of the outing brings it
 * forward: that is choosing the day, unless the outing has begun. The database checks the same rule.
 */
export const canPlanDay = (
  outing: Pick<OutingRow, 'start_date' | 'status'>,
  { canEdit, canChooseDay }: OutingRights,
  day: DayKey,
): boolean =>
  canEdit &&
  (canChooseDay ||
    outing.status === 'ongoing' ||
    !outing.start_date ||
    day >= toDayKey(new Date(outing.start_date)));

/** Time (`HH:mm`) of a date that falls on this day, `null` otherwise. */
const timeOnDay = (day: DayKey, startDate: string | null): string | null => {
  if (!startDate) return null;
  const date = new Date(startDate);
  return toDayKey(date) === day ? fromMinutes(minutesOfDate(date)) : null;
};

const attendanceKindOf = (arrivesLate: boolean, leavesEarly: boolean): AttendanceKind => {
  if (arrivesLate && leavesEarly) return 'partial';
  if (arrivesLate) return 'arrivesLate';
  if (leavesEarly) return 'leavesEarly';
  return 'present';
};

/**
 * How a member's slots of the day cover the step `[start, end]` (minutes): the slot they are
 * there the longest with counts.
 */
export const computeAttendance = (
  member: OutingMember,
  start: number,
  end: number,
  slots: ReadonlyArray<TimeRange>,
): StepAttendance => {
  const absent: StepAttendance = { member, kind: 'absent', arrival: null, departure: null };
  const sharedMinutes = (slot: TimeRange) =>
    Math.min(toMinutes(slot.end), end) - Math.max(toMinutes(slot.start), start);
  const [slot] = slots
    .filter((candidate) => sharedMinutes(candidate) > 0)
    .sort((a, b) => sharedMinutes(b) - sharedMinutes(a));
  if (!slot) return absent;
  const slotStart = toMinutes(slot.start);
  const slotEnd = toMinutes(slot.end);

  const arrivesLate = slotStart > start;
  const leavesEarly = slotEnd < end;
  return {
    member,
    kind: attendanceKindOf(arrivesLate, leavesEarly),
    arrival: arrivesLate ? slot.start : null,
    departure: leavesEarly ? slot.end : null,
  };
};

/** Gap between the end of a step and the start of the next one (minutes). */
export const computeGap = (previousEnd: number, nextStart: number): PlanningGap => {
  const minutes = nextStart - previousEnd;
  if (minutes > 0) return { kind: 'travel', minutes };
  if (minutes < 0) return { kind: 'overlap', minutes: -minutes };
  return { kind: 'none' };
};

/**
 * Suggested start of the day: the earliest slot start at which more than half of
 * the attendees who gave a slot that day are available. A late arrival therefore
 * does not delay the whole group.
 * @param chosenStart time chosen for the outing that day: slots over by then do not count.
 */
export const suggestStartTime = (
  day: DayKey,
  availabilities: ReadonlyArray<MemberAvailability>,
  members: ReadonlyArray<OutingMember>,
  chosenStart: string | null = null,
): string => {
  const attendeeIds = new Set(attendingMembers(members).map((m) => m.userId));
  const slots = availabilities.filter(
    (a) =>
      a.day === day && attendeeIds.has(a.userId) && (chosenStart === null || a.end > chosenStart),
  );
  const peopleCount = new Set(slots.map((s) => s.userId)).size;
  if (slots.length === 0) return DEFAULT_PLANNING_START;

  const starts = [...new Set(slots.map((s) => s.start))].sort();
  const majority = starts.find((time) => {
    const available = slots.filter((s) => s.start <= time && s.end > time).length;
    return available * 2 > peopleCount;
  });
  return majority ?? starts[0];
};

/** Activities of the pool not placed in the programme yet (on any day). */
export const unplacedActivitiesOf = (
  activities: ReadonlyArray<OutingActivity>,
  steps: ReadonlyArray<PlannedOutingRow>,
): OutingActivity[] => {
  const placedIds = new Set(
    steps
      .filter(isKeptStep)
      .map((s) => s.activity_id)
      .filter((id) => id !== null),
  );
  return activities.filter((a) => !placedIds.has(a.id));
};

/**
 * Planning of one day: ordered steps with times, attendance, gaps, and what is left to place.
 * @param startDate date chosen for the outing, on this day or another one.
 */
export const buildDayPlanning = (
  day: DayKey,
  steps: ReadonlyArray<PlannedOutingRow>,
  activities: ReadonlyArray<OutingActivity>,
  availabilities: ReadonlyArray<MemberAvailability>,
  members: ReadonlyArray<OutingMember>,
  startDate: string | null = null,
): DayPlanning => {
  const attendees = attendingMembers(members);
  const daySlots = availabilities.filter((a) => a.day === day);
  const daySteps = steps
    .filter((s) => isKeptStep(s) && stepDay(s) === day)
    .sort((a, b) => new Date(a.scheduled_for).getTime() - new Date(b.scheduled_for).getTime());

  let previousEnd: number | null = null;
  const views = daySteps.map((step): PlanningStepView => {
    const start = stepStartMinutes(step);
    const durationMin = stepDuration(step);
    const end = start + durationMin;
    const attendance = attendees.map((member) =>
      computeAttendance(
        member,
        start,
        end,
        daySlots.filter((s) => s.userId === member.userId),
      ),
    );
    const gapBefore: PlanningGap =
      previousEnd === null ? { kind: 'none' } : computeGap(previousEnd, start);
    previousEnd = end;
    return {
      step,
      start: fromMinutes(start),
      end: fromMinutes(end),
      durationMin,
      attendance,
      warnings: attendance.filter((a) => a.kind !== 'present'),
      gapBefore,
    };
  });

  return {
    day,
    steps: views,
    unplacedActivities: unplacedActivitiesOf(activities, steps),
    suggestedStart: suggestStartTime(day, availabilities, members, timeOnDay(day, startDate)),
  };
};
