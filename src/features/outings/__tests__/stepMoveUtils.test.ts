import { OutingRow, PlannedOutingRow } from '@/shared/types';
import { canMoveStep, hourChoices, keepsOutingDay, moveStepTo } from '../utils/stepMoveUtils';

const at = (hour: number, minute = 0, day = 2): Date => new Date(2027, 0, day, hour, minute);

const step = (
  id: string,
  date: Date,
  changes: Partial<PlannedOutingRow> = {},
): PlannedOutingRow => ({
  id,
  outing_id: 'o1',
  activity_id: null,
  choice_status: null,
  decided_option_id: null,
  question_title: null,
  started_at: null,
  finished_at: null,
  ended_outing: false,
  place_id: null,
  title: id,
  description: null,
  notes: null,
  scheduled_for: date.toISOString(),
  duration_min: 60,
  status: 'pending',
  created_by: 'alice',
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
  ...changes,
});

const OUTING = { start_date: at(18).toISOString() };
const BAR = step('bar', at(18));
const SPORT = step('sport', at(19));
const CINE = step('cine', at(22));
const STEPS = [BAR, SPORT, CINE];

const moved = (id: string, date: Date, steps = STEPS, outing = OUTING) => {
  const move = moveStepTo(outing, steps, id, date);
  return (
    move && {
      hours: move.schedules.map(({ id: stepId, scheduledFor }) => [stepId, new Date(scheduledFor)]),
      start: move.startDate && new Date(move.startDate),
    }
  );
};

describe('moveStepTo', () => {
  it('moves one step alone when it reaches no other', () => {
    expect(moved('sport', at(20))).toEqual({ hours: [['sport', at(20)]], start: null });
  });

  it('pushes the next steps, only as much as it reaches them', () => {
    expect(moved('sport', at(21, 30))).toEqual({
      hours: [
        ['sport', at(21, 30)],
        ['cine', at(22, 30)],
      ],
      start: null,
    });
  });

  it('the outing still starts with its first step', () => {
    expect(moved('bar', at(17))).toEqual({ hours: [['bar', at(17)]], start: at(17) });
    expect(moved('bar', at(18, 30))).toEqual({
      hours: [
        ['bar', at(18, 30)],
        ['sport', at(19, 30)],
      ],
      start: at(18, 30),
    });
  });

  it('a step that comes first pushes the one it reaches', () => {
    expect(moved('sport', at(17, 30))).toEqual({
      hours: [
        ['sport', at(17, 30)],
        ['bar', at(18, 30)],
      ],
      start: at(17, 30),
    });
  });

  it('keeps a meeting planned before the first step', () => {
    const early = { start_date: at(17).toISOString() };
    expect(moved('bar', at(18, 30), [BAR], early)?.start).toBeNull();
  });

  it('leaves what has started where it is', () => {
    const started = { ...BAR, started_at: at(18).toISOString() };
    expect(moved('bar', at(20), [started, SPORT])).toBeNull();
    expect(moved('sport', at(18, 15), [started, SPORT])?.hours).toEqual([['sport', at(18, 15)]]);
  });
});

describe('hourChoices', () => {
  it('goes on after midnight, by half hours', () => {
    const hours = hourChoices(at(23, 10), at(0));
    expect(hours[0]).toEqual(at(11));
    expect(hours).toContainEqual(at(0, 30, 3));
    expect(hours).toHaveLength(49);
  });

  it('offers nothing in the past', () => {
    expect(hourChoices(at(18), at(18, 20))[0]).toEqual(at(18, 30));
  });
});

describe('keepsOutingDay', () => {
  /** The day of an outing is the one of Paris, wherever the phone is: as in the database. */
  const inParis = (day: number, time: string): Date => new Date(`2027-01-0${day}T${time}:00+01:00`);
  const start = inParis(2, '18:00').toISOString();
  const first = step('first', inParis(2, '18:00'));
  const second = step('second', inParis(2, '22:00'));
  const keepsDay = (id: string, date: Date, status: OutingRow['status'] = 'planned') =>
    keepsOutingDay({ start_date: start, status }, [first, second], id, date);

  it('the first step stays on the day of the outing', () => {
    expect(keepsDay('first', inParis(2, '00:00'))).toBe(true);
    expect(keepsDay('first', inParis(2, '23:45'))).toBe(true);
    expect(keepsDay('first', inParis(1, '23:45'))).toBe(false);
    expect(keepsDay('first', inParis(3, '00:00'))).toBe(false);
  });

  it('the next ones may go on after midnight, but do not start the day before', () => {
    expect(keepsDay('second', inParis(3, '01:00'))).toBe(true);
    expect(keepsDay('second', inParis(1, '23:00'))).toBe(false);
  });

  it('an outing in progress is not held to its day', () => {
    expect(keepsDay('first', inParis(3, '01:30'), 'ongoing')).toBe(true);
  });
});

describe('canMoveStep', () => {
  it('needs a date, and a step to come', () => {
    const now = at(12);
    expect(canMoveStep(OUTING, BAR, now)).toBe(true);
    expect(canMoveStep({ start_date: null }, BAR, now)).toBe(false);
    expect(canMoveStep(OUTING, { ...BAR, started_at: at(18).toISOString() }, now)).toBe(false);
    expect(canMoveStep(OUTING, BAR, at(12, 0, 5))).toBe(false);
  });
});
