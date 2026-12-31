import { PlannedOutingRow } from '@/shared/types';
import { OutingMember } from '../types/scheduling';
import { OutingPlace, StepChoicesData, StepOption } from '../types/thread';
import {
  buildThreadSteps,
  canSplitUp,
  joinNames,
  locatedPlaces,
  NO_STEP_CHOICES,
  regionOf,
  stepQuestion,
} from '../utils/threadUtils';

const step = (id: string, overrides: Partial<PlannedOutingRow> = {}): PlannedOutingRow => ({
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
  title: 'Resto',
  description: null,
  notes: null,
  scheduled_for: '2026-11-14T18:00:00Z',
  duration_min: 60,
  status: 'pending',
  created_by: 'alice',
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
  ...overrides,
});

const member = (userId: string, status: OutingMember['status'] = 'accepted'): OutingMember => ({
  userId,
  displayName: userId,
  avatarUrl: null,
  status,
  isOrganizer: userId === 'alice',
});

const option = (id: string, title: string, placeId: string | null = null): StepOption => ({
  id,
  stepId: 's1',
  title,
  placeId,
  createdAt: '2026-11-01T00:00:00Z',
});

const place = (id: string, latitude: number | null, longitude: number | null): OutingPlace => ({
  id,
  name: id,
  address: null,
  category: null,
  googlePlaceId: null,
  latitude,
  longitude,
  isPublic: true,
  isMine: false,
});

const choice = (userId: string, optionId: string, isGroup = false) => ({
  stepId: 's1',
  userId,
  optionId,
  isGroup,
});

const MEMBERS = [
  member('alice'),
  member('bob'),
  member('charlie', 'maybe'),
  member('dave', 'invited'),
];

const DATA: StepChoicesData = {
  options: [option('ramen', 'Ramen'), option('pizza', 'Pizza', 'p1')],
  choices: [choice('alice', 'pizza'), choice('bob', 'ramen'), choice('dave', 'ramen')],
  places: [place('p1', 48.85, 2.35)],
};

const build = (overrides: Partial<PlannedOutingRow>, data = DATA) =>
  buildThreadSteps([step('s1', overrides)], data, MEMBERS, 'bob')[0];

describe('buildThreadSteps', () => {
  it('orders and numbers the steps, without the cancelled ones', () => {
    const items = buildThreadSteps(
      [
        step('late', { scheduled_for: '2026-11-14T20:00:00Z' }),
        step('gone', { status: 'cancelled' }),
        step('early'),
      ],
      NO_STEP_CHOICES,
      MEMBERS,
      'bob',
    );
    expect(items.map((item) => [item.step.id, item.number])).toEqual([
      ['early', 1],
      ['late', 2],
    ]);
  });

  it('asks where to go while the step has no place', () => {
    expect(build({}, NO_STEP_CHOICES)).toMatchObject({
      kind: 'poll',
      question: 'On mange où ?',
      options: [],
    });
  });

  it('keeps a step that has its place as it is', () => {
    expect(build({ place_id: 'p1', title: 'Chez Lulu' })).toMatchObject({
      kind: 'fixed',
      title: 'Chez Lulu',
      isDecided: false,
      place: { id: 'p1' },
    });
  });

  it('lists the options with the attendees who chose them, not the pending invitees', () => {
    const item = build({ choice_status: 'open' });
    if (item.kind !== 'poll') throw new Error('expected a poll');
    expect(
      item.options.map(({ option: { id }, voters, isMine }) => [
        id,
        voters.map((voter) => voter.userId),
        isMine,
      ]),
    ).toEqual([
      ['ramen', ['bob'], true],
      ['pizza', ['alice'], false],
    ]);
  });

  it('shows the decided option', () => {
    // The database gives the step the name and the place of its option.
    const decided = {
      choice_status: 'decided',
      decided_option_id: 'pizza',
      title: 'Pizza',
      place_id: 'p1',
    };
    expect(build(decided)).toMatchObject({
      kind: 'fixed',
      title: 'Pizza',
      isDecided: true,
      place: { id: 'p1' },
    });
  });

  it('keeps a decided step decided while its option is not loaded', () => {
    const decided = { choice_status: 'decided', decided_option_id: 'pizza', title: 'Pizza' };
    expect(build(decided, NO_STEP_CHOICES)).toMatchObject({
      kind: 'fixed',
      title: 'Pizza',
      isDecided: true,
    });
  });

  it.each(['open', 'split'])('does not show an empty poll for a step %s without data', (status) => {
    const [item] = buildThreadSteps(
      [step('s1', { choice_status: status })],
      NO_STEP_CHOICES,
      MEMBERS,
      'bob',
    );
    expect(item).toMatchObject({ kind: 'unavailable', question: 'On mange où ?' });
  });

  it('asks a neutral question when the step is named after one of its options', () => {
    const data = { ...DATA, options: [option('lulu', 'Chez Lulu'), option('pizza', 'Pizza')] };
    expect(build({ choice_status: 'open', title: 'Chez Lulu' }, data)).toMatchObject({
      question: 'On va où ?',
    });
  });

  it('splits into groups; whoever did not choose follows the largest', () => {
    const data = {
      ...DATA,
      choices: [
        choice('alice', 'pizza', true),
        choice('bob', 'ramen', true),
        choice('alice2', 'ramen', true),
        // Wanted too, but not where they go.
        choice('alice', 'ramen'),
        choice('bob', 'pizza'),
      ],
    };
    const members = [...MEMBERS, member('alice2')];
    const [item] = buildThreadSteps([step('s1', { choice_status: 'split' })], data, members, 'bob');
    if (item.kind !== 'split') throw new Error('expected a split');
    expect(
      item.groups.map((group) => [group.option.id, group.members.map((m) => m.userId)]),
    ).toEqual([
      ['ramen', ['bob', 'alice2', 'charlie']],
      ['pizza', ['alice']],
    ]);
  });

  it('goes back to the question when a single group is left', () => {
    const data = { ...DATA, choices: [choice('alice', 'pizza', true)] };
    expect(build({ choice_status: 'split' }, data).kind).toBe('poll');
  });
});

describe('several choices for a step', () => {
  const options = (...choices: ReturnType<typeof choice>[]) => {
    const item = build({ choice_status: 'open' }, { ...DATA, choices });
    if (item.kind !== 'poll') throw new Error('expected a poll');
    return item.options;
  };

  it('counts a person under each option they want', () => {
    const views = options(choice('bob', 'ramen'), choice('bob', 'pizza'), choice('alice', 'pizza'));
    expect(views.map(({ voters, isMine }) => [voters.length, isMine])).toEqual([
      [1, true],
      [2, true],
    ]);
  });

  it('splits up only when the same option does not suit everybody', () => {
    expect(canSplitUp(options(choice('alice', 'pizza'), choice('bob', 'ramen')))).toBe(true);
    expect(canSplitUp(options(choice('alice', 'pizza')))).toBe(false);
    expect(
      canSplitUp(options(choice('alice', 'pizza'), choice('bob', 'pizza'), choice('bob', 'ramen'))),
    ).toBe(false);
  });
});

describe('labels', () => {
  it('asks a natural question for a known wish, a neutral one otherwise', () => {
    expect(stepQuestion('resto')).toBe('On mange où ?');
    expect(stepQuestion('Laser game')).toBe('Laser game : où ?');
  });

  it('joins names as a sentence', () => {
    expect(joinNames([])).toBe('');
    expect(joinNames(['Bob'])).toBe('Bob');
    expect(joinNames(['Bob', 'Inès', 'Tom'])).toBe('Bob, Inès et Tom');
  });
});

describe('map', () => {
  it('leaves out the places without a known position', () => {
    expect(locatedPlaces([place('a', 1, 2), place('google', null, null)]).map((p) => p.id)).toEqual(
      ['a'],
    );
  });

  it('centres on one place, and zooms out to show distant ones', () => {
    const [paris, lyon] = locatedPlaces([place('a', 48.85, 2.35), place('b', 45.76, 4.84)]);
    expect(regionOf([paris])).toEqual({ latitude: 48.85, longitude: 2.35, zoomLevel: 15 });
    const both = regionOf([paris, lyon]);
    expect(both.latitude).toBeCloseTo(47.305);
    expect(both.zoomLevel).toBeLessThan(6);
  });

  it('leaves out a step the group skips', () => {
    const steps = [step('apero', { status: 'skipped' }), step('resto')];
    const thread = buildThreadSteps(steps, NO_STEP_CHOICES, MEMBERS, 'alice');
    expect(thread.map((item) => item.step.id)).toEqual(['resto']);
  });
});
