import { OutingRow, PlannedOutingRow } from '@/shared/types';
import {
  comeActionLabel,
  comingLabel,
  invitationWhenLabel,
  isAtTicketStage,
} from '../utils/guestAnswerUtils';
import { momentsOfRange } from '../utils/momentUtils';

const person = (name: string) => ({ id: name, name, avatarUrl: null });
const step = (status: PlannedOutingRow['status'], outingId = 'o1') =>
  ({ outing_id: outingId, status }) as PlannedOutingRow;

describe('comeActionLabel', () => {
  const [friday, saturday, sunday, nextFriday] = [
    '2027-01-08',
    '2027-01-09',
    '2027-01-10',
    '2027-01-15',
  ];

  it('names one or two days', () => {
    expect(comeActionLabel([], [friday])).toBe('Je viens');
    expect(comeActionLabel([friday], [friday, saturday])).toBe('Je viens vendredi');
    expect(comeActionLabel([friday, saturday], [friday, saturday])).toBe(
      'Je viens vendredi et samedi',
    );
  });

  it('says the date when the same weekday is proposed twice', () => {
    expect(comeActionLabel([friday], [friday, nextFriday])).toBe('Je viens ven. 8');
  });

  it('sums up more days', () => {
    const three = [friday, saturday, sunday];
    expect(comeActionLabel(three, three)).toBe('Je viens quand vous voulez');
    expect(comeActionLabel(three, [...three, nextFriday])).toBe('Je viens, 3 jours possibles');
  });
});

describe('comingLabel', () => {
  it('agrees with the number of people', () => {
    expect(comingLabel([person('Alice Dupont')])).toBe('Alice vient déjà');
    expect(comingLabel([person('Alice'), person('Inès')])).toBe('Alice et Inès viennent déjà');
    expect(comingLabel([])).toBe('Voir les invités');
  });
});

describe('invitationWhenLabel', () => {
  const NOW = new Date(2027, 0, 8, 12);
  const when = (proposedDays: string[], startDate: string | null = null) =>
    invitationWhenLabel({ outing: { start_date: startDate } as OutingRow, proposedDays }, NOW);

  it('gives the date once it is chosen, whatever the proposed days', () => {
    expect(when(['2027-01-08'], new Date(2027, 0, 9, 18).toISOString())).toBe(
      'Sam. 9 janv. · 18:00',
    );
  });

  it('says « Aujourd’hui » on the day itself', () => {
    expect(when([], new Date(2027, 0, 8, 12, 15).toISOString())).toBe('Aujourd’hui · 12:15');
  });

  it('names one or two proposed days, then counts them', () => {
    expect(when(['2027-01-09'])).toBe('Sam. 9');
    expect(when(['2027-01-09', '2027-01-10'])).toBe('Sam. 9 ou dim. 10');
    expect(when(['2027-01-09', '2027-01-10', '2027-01-16'])).toBe('3 jours au choix');
  });

  it('leaves out the days already over', () => {
    expect(when(['2027-01-07', '2027-01-09'])).toBe('Sam. 9');
    expect(when(['2027-01-07'])).toBe('On décidera ensemble');
  });

  it('says so when no day is proposed', () => {
    expect(when([])).toBe('On décidera ensemble');
  });
});

describe('isAtTicketStage', () => {
  it('until the outing has a programme', () => {
    expect(isAtTicketStage({ id: 'o1', status: 'draft' }, [])).toBe(true);
    expect(isAtTicketStage({ id: 'o1', status: 'planned' }, [step('pending', 'o2')])).toBe(true);
    expect(isAtTicketStage({ id: 'o1', status: 'draft' }, [step('pending')])).toBe(false);
  });

  it.each(['ongoing', 'done', 'cancelled'] as const)('not once it is %s', (status) => {
    expect(isAtTicketStage({ id: 'o1', status }, [])).toBe(false);
  });
});

describe('momentsOfRange', () => {
  it.each([
    ['18:00', '23:00', ['evening']],
    ['12:00', '23:00', ['afternoon', 'evening']],
    ['09:00', '23:00', ['morning', 'afternoon', 'evening']],
    ['20:00', '21:30', ['evening']],
    ['07:00', '08:00', ['morning']],
    ['23:00', '23:30', ['evening']],
  ])('%s – %s', (start, end, moments) => {
    expect(momentsOfRange({ start, end })).toEqual(moments);
  });
});
