import { OutingSummary } from '../types/outingSummary';
import { companyLabel, OutingDetailsRow, summarizeOuting } from '../utils/outingSummaryUtils';

const findPerson = (id: string) => ({ id, name: id, avatarUrl: null });

const step = (
  title: string,
  hour: number,
  changes: Partial<OutingDetailsRow['planned_outings'][number]> = {},
): OutingDetailsRow['planned_outings'][number] => ({
  title,
  question_title: null,
  scheduled_for: new Date(2027, 0, 2, hour).toISOString(),
  status: 'pending',
  started_at: null,
  ...changes,
});

const ROW: OutingDetailsRow = {
  outing_days: [{ day: '2027-01-03' }, { day: '2027-01-02' }],
  outing_participants: [
    { user_id: 'alice', status: 'accepted' },
    { user_id: 'bob', status: 'maybe' },
    { user_id: 'charlie', status: 'invited' },
    { user_id: 'dina', status: 'declined' },
  ],
  planned_outings: [],
  outing_activities: [
    { title: 'Sport', created_at: '2026-12-02T00:00:00Z' },
    { title: 'Bar', created_at: '2026-12-01T00:00:00Z' },
  ],
};

const summarize = (changes: Partial<OutingDetailsRow> = {}) =>
  summarizeOuting({ ...ROW, ...changes }, findPerson, 'alice');

describe('summarizeOuting', () => {
  it('without a programme, tells the wishes in the order they came', () => {
    expect(summarize().themes).toEqual(['Bar', 'Sport']);
  });

  it('tells the steps in order, by what they are about, each once', () => {
    const { themes } = summarize({
      planned_outings: [
        step('Ciné', 21),
        step('Chez Lulu', 18, { question_title: 'Bar' }),
        step('bar', 23),
        step('Karting', 19, { status: 'cancelled' }),
      ],
    });
    expect(themes).toEqual(['Bar', 'Ciné']);
  });

  it('counts who comes without the user, and who has not answered', () => {
    const { coming, waitingCount, proposedDays } = summarize();
    expect(coming.map(({ id }) => id)).toEqual(['bob']);
    expect(waitingCount).toBe(1);
    expect(proposedDays).toEqual(['2027-01-02', '2027-01-03']);
  });
});

describe('companyLabel', () => {
  const label = (names: string[], waitingCount: number) =>
    companyLabel({ coming: names.map(findPerson), waitingCount } satisfies Pick<
      OutingSummary,
      'coming' | 'waitingCount'
    >);

  it.each([
    [[], 0, 'Juste toi pour l’instant'],
    [[], 1, '1 réponse attendue'],
    [[], 3, '3 réponses attendues'],
    [['Bob'], 0, 'Avec Bob'],
    [['Bob', 'Inès', 'Tom'], 2, 'Avec Bob et 2 autres · 2 en attente'],
  ])('%p and %p waiting: « %s »', (names, waitingCount, expected) => {
    expect(label(names, waitingCount)).toBe(expected);
  });
});
