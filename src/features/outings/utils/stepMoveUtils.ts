import { OutingRow, PlannedOutingRow } from '@/shared/types';
import { StepSchedule } from '../types/planning';
import { stepPhase } from './liveUtils';
import { stepDuration } from './planningUtils';
import { sortProgrammeSteps } from './programmeUtils';

const MINUTE_MS = 60_000;
/** The hours offered go from one half hour to the next, half a day before and after. */
const CHOICE_STEP_MIN = 30;
const CHOICES_EACH_WAY = 24;

/** What changes when a step gets another hour. */
export interface StepMove {
  /** The step, then the ones it pushes. */
  schedules: StepSchedule[];
  /** New start of the outing, `null` when it stays the same. */
  startDate: string | null;
}

const timeOf = (step: Pick<PlannedOutingRow, 'scheduled_for'>): number =>
  new Date(step.scheduled_for).getTime();

/**
 * Hours a step can be moved to, around the one it has: as real dates, so that an evening goes on
 * after midnight.
 * @param now nothing is moved into the past.
 */
export const hourChoices = (current: Date, now: Date): Date[] => {
  const middle = new Date(current);
  middle.setMinutes(middle.getMinutes() - (middle.getMinutes() % CHOICE_STEP_MIN), 0, 0);
  return Array.from({ length: 2 * CHOICES_EACH_WAY + 1 }, (_, index) => {
    const minutes = (index - CHOICES_EACH_WAY) * CHOICE_STEP_MIN;
    return new Date(middle.getTime() + minutes * MINUTE_MS);
  }).filter((date) => date >= now);
};

/** A step to come of a dated outing, unless its hour is long gone. */
export const canMoveStep = (
  { start_date }: Pick<OutingRow, 'start_date'>,
  step: PlannedOutingRow,
  now: Date,
): boolean =>
  start_date !== null &&
  stepPhase(step) === 'upcoming' &&
  hourChoices(new Date(step.scheduled_for), now).length > 0;

/** The outing starts with this step, and with no other. */
const isStartedBy = (
  { start_date }: Pick<OutingRow, 'start_date'>,
  step: PlannedOutingRow,
  others: ReadonlyArray<PlannedOutingRow>,
): boolean => {
  if (!start_date) return false;
  const start = new Date(start_date).getTime();
  return timeOf(step) === start && others.every((other) => timeOf(other) > start);
};

/**
 * Gives another hour to a step to come. The next ones keep their order, and are pushed only as
 * much as it reaches them. The outing still starts with its first step.
 * @param steps the steps of the programme.
 * @returns `null` when the step is not to come any more.
 */
export const moveStepTo = (
  outing: Pick<OutingRow, 'start_date'>,
  steps: ReadonlyArray<PlannedOutingRow>,
  stepId: string,
  scheduledFor: Date,
): StepMove | null => {
  const moved = steps.find(({ id }) => id === stepId);
  if (!moved || stepPhase(moved) !== 'upcoming') return null;

  const target = scheduledFor.getTime();
  const others = sortProgrammeSteps(steps.filter(({ id }) => id !== stepId));
  const followers = others.filter(
    (step) => stepPhase(step) === 'upcoming' && timeOf(step) >= Math.min(timeOf(moved), target),
  );

  const schedules: StepSchedule[] = [
    { id: stepId, scheduledFor: scheduledFor.toISOString(), durationMin: null },
  ];
  let cursor = target + stepDuration(moved) * MINUTE_MS;
  for (const step of followers) {
    if (timeOf(step) >= cursor) break;
    schedules.push({
      id: step.id,
      scheduledFor: new Date(cursor).toISOString(),
      durationMin: null,
    });
    cursor += stepDuration(step) * MINUTE_MS;
  }

  const start = outing.start_date ? new Date(outing.start_date).getTime() : null;
  const isEarlier = start !== null && target < start;
  const isLater = start !== null && target > start && isStartedBy(outing, moved, others);
  return { schedules, startDate: isEarlier || isLater ? scheduledFor.toISOString() : null };
};

const OUTING_TIME_ZONE = 'Europe/Paris';

/** The day an outing takes place, wherever the phone is: the one of the database (`outing_day`). */
const outingDay = (date: string): string =>
  new Date(date).toLocaleDateString('fr-FR', { timeZone: OUTING_TIME_ZONE });

/**
 * The outing stays on its day when a step gets this hour: all that is open to somebody who changes
 * the hours without choosing the day, until the outing begins. The database checks the same rule.
 */
export const keepsOutingDay = (
  outing: Pick<OutingRow, 'start_date' | 'status'>,
  steps: ReadonlyArray<PlannedOutingRow>,
  stepId: string,
  scheduledFor: Date,
): boolean => {
  const startDate = moveStepTo(outing, steps, stepId, scheduledFor)?.startDate;
  return (
    outing.status === 'ongoing' ||
    !startDate ||
    !outing.start_date ||
    outingDay(startDate) === outingDay(outing.start_date)
  );
};
