import {
  ActivityPlacement,
  DayPlanning,
  MoveDirection,
  PlanningChanges,
  PlanningStepView,
  StepSchedule,
} from '../types/planning';
import { DayKey } from '../types/scheduling';
import { dateAtMinutes, dayKeyToDate, toDayKey } from './availabilityUtils';
import { DEFAULT_STEP_DURATION_MIN } from './planningUtils';
import { MINUTES_PER_DAY, minutesOfDate, toMinutes } from './timeUtils';

/** Latest start kept on the planned day: later steps would move to the next day. */
const LAST_START_MINUTE = MINUTES_PER_DAY - 1;

/** One element of an ordered schedule: an existing step or an activity to place. */
type ScheduleItem =
  | { kind: 'step'; id: string; durationMin: number }
  | { kind: 'activity'; activityId: string; durationMin: number };

/** Packs the items from minute `start` of the day; none starts after minute `lastStart`. */
const packItems = (
  day: DayKey,
  items: ReadonlyArray<ScheduleItem>,
  start: number,
  travelMin: number,
  lastStart: number,
): PlanningChanges => {
  const reschedule: StepSchedule[] = [];
  const placements: ActivityPlacement[] = [];
  let cursor = start;
  items.forEach((item) => {
    const scheduledFor = dateAtMinutes(day, Math.min(cursor, lastStart));
    if (item.kind === 'step') {
      reschedule.push({ id: item.id, scheduledFor, durationMin: item.durationMin });
    } else {
      placements.push({ activityId: item.activityId, scheduledFor, durationMin: item.durationMin });
    }
    cursor += item.durationMin + travelMin;
  });
  return { reschedule, placements };
};

/** What has started stays where it is: only the steps to come are ordered. */
const upcomingViews = (planning: DayPlanning): PlanningStepView[] =>
  planning.steps.filter(({ step }) => !step.started_at);

const stepItems = (planning: DayPlanning): ScheduleItem[] =>
  upcomingViews(planning).map((view) => ({
    kind: 'step',
    id: view.step.id,
    durationMin: view.durationMin,
  }));

/** Minutes from the midnight that begins `day` to `now` (more than a day after the next one). */
const minutesSince = (day: DayKey, now: Date): number => {
  const days = Math.round(
    (dayKeyToDate(toDayKey(now)).getTime() - dayKeyToDate(day).getTime()) /
      (MINUTES_PER_DAY * 60_000),
  );
  return days * MINUTES_PER_DAY + minutesOfDate(now);
};

/** During the outing, an evening goes on after midnight; before it, a plan stays on its day. */
const lastStartOf = (liveNow: Date | null): number =>
  liveNow ? Number.MAX_SAFE_INTEGER : LAST_START_MINUTE;

/**
 * `start`, or later when the outing is in progress: after the current step, and never in the past.
 * @param start minutes since the midnight of the day.
 * @param liveNow the current time during the outing, `null` before it.
 */
const notBefore = (
  planning: DayPlanning,
  start: number,
  travelMin: number,
  liveNow: Date | null,
): number => {
  const current = planning.steps.find(({ step }) => step.started_at && !step.finished_at);
  const free = current ? toMinutes(current.start) + current.durationMin + travelMin : 0;
  const now = liveNow ? minutesSince(planning.day, liveNow) : 0;
  return Math.min(Math.max(start, free, now), lastStartOf(liveNow));
};

/** Packs the steps to come from `startTime`, or as soon as the outing in progress allows. */
const packUpcoming = (
  planning: DayPlanning,
  items: ReadonlyArray<ScheduleItem>,
  startTime: string,
  travelMin: number,
  liveNow: Date | null,
): PlanningChanges =>
  packItems(
    planning.day,
    items,
    notBefore(planning, toMinutes(startTime), travelMin, liveNow),
    travelMin,
    lastStartOf(liveNow),
  );

/** Start of the current day plan: its first step to come, else the suggested start. */
const currentStart = (planning: DayPlanning): string =>
  upcomingViews(planning)[0]?.start ?? planning.suggestedStart;

/**
 * Suggestion: keeps the order of the day's steps and packs them from the suggested start (during
 * the outing, from the first step to come when it is earlier: after midnight, the night goes on).
 * Activities of the pool are placed one by one (« Placer », drag-and-drop), never all at once.
 */
export const suggestPlanning = (
  planning: DayPlanning,
  travelMin: number,
  liveNow: Date | null = null,
): PlanningChanges => {
  const { suggestedStart } = planning;
  const current = currentStart(planning);
  const start = liveNow && current < suggestedStart ? current : suggestedStart;
  return packUpcoming(planning, stepItems(planning), start, travelMin, liveNow);
};

/** Moves a step up or down and re-packs the day from its current start. `null` when it cannot move. */
export const moveStep = (
  planning: DayPlanning,
  stepId: string,
  direction: MoveDirection,
  travelMin: number,
  liveNow: Date | null = null,
): PlanningChanges | null => {
  const items = stepItems(planning);
  const index = items.findIndex((item) => item.kind === 'step' && item.id === stepId);
  const target = direction === 'up' ? index - 1 : index + 1;
  if (index < 0 || target < 0 || target >= items.length) return null;
  [items[index], items[target]] = [items[target], items[index]];
  return packUpcoming(planning, items, currentStart(planning), travelMin, liveNow);
};

/** Changes a step's duration (not once it is over) and re-packs the steps to come. */
export const changeStepDuration = (
  planning: DayPlanning,
  stepId: string,
  durationMin: number,
  travelMin: number,
  liveNow: Date | null = null,
): PlanningChanges => {
  const changed = planning.steps.find(({ step }) => step.id === stepId);
  if (!changed || changed.step.finished_at) return { reschedule: [], placements: [] };
  const next: DayPlanning = {
    ...planning,
    steps: planning.steps.map((view) => (view === changed ? { ...view, durationMin } : view)),
  };
  const { reschedule, placements } = packUpcoming(
    next,
    stepItems(next),
    currentStart(next),
    travelMin,
    liveNow,
  );
  if (!changed.step.started_at) return { reschedule, placements };
  const { scheduled_for: scheduledFor } = changed.step;
  return { reschedule: [{ id: stepId, scheduledFor, durationMin }, ...reschedule], placements };
};

/** Places one activity after the last step (or at the suggested start of an empty day). */
export const appendActivity = (
  planning: DayPlanning,
  activityId: string,
  travelMin: number,
  liveNow: Date | null = null,
): ActivityPlacement => {
  const last = planning.steps[planning.steps.length - 1];
  const start = last
    ? toMinutes(last.start) + last.durationMin + travelMin
    : toMinutes(planning.suggestedStart);
  return {
    activityId,
    scheduledFor: dateAtMinutes(planning.day, notBefore(planning, start, travelMin, liveNow)),
    durationMin: DEFAULT_STEP_DURATION_MIN,
  };
};
