import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { useToastStore } from '@/shared/store/useToastStore';
import { contrastRatio, ILLUSTRATION_COLORS, mix, THEMES } from '@/shared/theme';
import { OutingRow } from '@/shared/types';
import { OutingHub } from '../components/hub/OutingHub';
import { PARTIAL_FILL_LIGHTNESS } from '../components/ticket/TicketPart';
import { RANKING_DELAY_MS } from '../hooks/useSettledRanking';
import { activityVotesService } from '../services/activityVotesService';
import { outingSchedulingService } from '../services/outingSchedulingService';
import { stepChoicesService } from '../services/stepChoicesService';
import { useActivityVotesStore } from '../store/useActivityVotesStore';
import { useOutingAnswersStore } from '../store/useOutingAnswersStore';
import { useOutingSchedulingStore } from '../store/useOutingSchedulingStore';
import { useOutingsStore } from '../store/useOutingsStore';
import { useStepChoicesStore } from '../store/useStepChoicesStore';
import { ActivityVoteEntry, OutingActivity } from '../types/activities';
import { MemberAvailability, OutingMember } from '../types/scheduling';

jest.setTimeout(20000);

jest.mock('@/shared/lib/supabase', () => ({ supabase: {} }));

let mockUserId = 'bob';
jest.mock('@/features/auth', () => ({ useAuth: () => ({ user: { id: mockUserId } }) }));
jest.mock('../services/outingSchedulingService');
jest.mock('../services/activityVotesService');
jest.mock('../services/stepChoicesService');

const scheduling = jest.mocked(outingSchedulingService);
const votes = jest.mocked(activityVotesService);
const choices = jest.mocked(stepChoicesService);

const FRIDAY = '2099-01-09';
const SATURDAY = '2099-01-10';

const OUTING: OutingRow = {
  id: 'o1',
  title: 'Week-end',
  description: null,
  start_date: null,
  created_by: 'alice',
  status: 'draft',
  cover_image: null,
  guests_can_edit: true,
  guests_can_choose_day: false,
  guests_can_invite: false,
  outing_type: null,
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
};

const member = (userId: string, status: OutingMember['status']): OutingMember => ({
  userId,
  displayName: `${userId.charAt(0).toUpperCase()}${userId.slice(1)} Dupont`,
  avatarUrl: null,
  status,
  isOrganizer: userId === 'alice',
});

const slot = (userId: string, day: string): MemberAvailability => ({
  userId,
  day,
  start: '18:00',
  end: '23:00',
});

const wish = (id: string, title: string): OutingActivity => ({
  id,
  outingId: 'o1',
  title,
  note: null,
  proposedBy: 'alice',
  place: null,
  createdAt: `2026-11-01T00:00:0${id.slice(1)}Z`,
});

const vote = (activityId: string, userId: string): ActivityVoteEntry => ({
  activityId,
  userId,
  vote: 'accepted',
});

const setOuting = (changes: Partial<OutingRow>) =>
  useOutingsStore.setState({ outings: [{ ...OUTING, ...changes }] });

const renderTicket = async () => {
  const page = render(
    <OutingHub outingId="o1" onClose={jest.fn()} onOpenPlanning={jest.fn()} onRepeat={jest.fn()} />,
  );
  await act(async () => undefined);
  await act(async () => undefined);
  return page;
};

afterEach(() => jest.useRealTimers());

beforeEach(() => {
  jest.useFakeTimers({
    now: new Date(2099, 0, 5, 12),
    doNotFake: [
      'nextTick',
      'setImmediate',
      'clearImmediate',
      'queueMicrotask',
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'performance',
    ],
  });
  jest.clearAllMocks();
  mockUserId = 'bob';
  useToastStore.getState().clear();
  useOutingSchedulingStore.setState(useOutingSchedulingStore.getInitialState(), true);
  useStepChoicesStore.setState(useStepChoicesStore.getInitialState(), true);
  useActivityVotesStore.setState(useActivityVotesStore.getInitialState(), true);
  useOutingAnswersStore.setState({ fetchAnswers: jest.fn() });
  useOutingsStore.setState({
    outings: [OUTING],
    plannedOutings: [],
    refreshOuting: jest.fn(),
    fetchOutingById: jest.fn(),
    fetchPlannedOutings: jest.fn(),
  });
  scheduling.subscribeToOutingScheduling.mockReturnValue(jest.fn());
  scheduling.fetchOutingDays.mockResolvedValue([FRIDAY, SATURDAY]);
  scheduling.fetchAvailabilities.mockResolvedValue([
    slot('alice', FRIDAY),
    slot('alice', SATURDAY),
    slot('ines', SATURDAY),
  ]);
  scheduling.fetchMembers.mockResolvedValue([
    member('alice', 'accepted'),
    member('bob', 'accepted'),
    member('ines', 'maybe'),
    member('lea', 'invited'),
    member('tom', 'declined'),
  ]);
  scheduling.voteSlots.mockResolvedValue(undefined);
  votes.subscribeToActivities.mockReturnValue(jest.fn());
  votes.fetchActivities.mockResolvedValue([wish('a1', 'Ciné'), wish('a2', 'Bar')]);
  votes.fetchVotes.mockResolvedValue([vote('a2', 'alice'), vote('a2', 'ines'), vote('a1', 'tom')]);
  votes.castVote.mockResolvedValue(undefined);
  choices.subscribeToSteps.mockReturnValue(jest.fn());
  choices.fetchStepChoices.mockResolvedValue({ options: [], choices: [], places: [] });
});

describe('GroupTicket', () => {
  it('counts the votes of each moment on the calendar, the best one ahead', async () => {
    const { getByTestId, getByLabelText, getAllByTestId } = await renderTicket();
    expect(getByTestId(`vote-day-${FRIDAY}`)).toHaveTextContent(/9.*1$/);
    expect(getByTestId(`vote-day-${SATURDAY}`)).toHaveTextContent(/10.*2/);
    expect(getByLabelText('Samedi 10 janvier, soir 2, en tête')).toBeTruthy();
    expect(
      getByLabelText(/^Samedi 10 janvier, soir\. 2 sur 4 : Alice Dupont et Ines/),
    ).toBeTruthy();
    expect(getAllByTestId('leader-badge')).toHaveLength(2);
  });

  it('a member proposes another day', async () => {
    const { getByTestId } = await renderTicket();
    fireEvent.press(getByTestId('vote-day-2099-01-14'));
    const morning = getByTestId('vote-2099-01-14-morning');
    expect(morning).toHaveTextContent(/\+ Proposer/);
    await act(async () => fireEvent.press(morning));
    expect(scheduling.voteSlots).toHaveBeenCalledWith('o1', [
      { day: '2099-01-14', start: '09:00', end: '12:00' },
    ]);
  });

  it('says that a vote could not be saved', async () => {
    scheduling.voteSlots.mockRejectedValue(new Error('offline'));
    const { getByTestId } = await renderTicket();
    await act(async () => fireEvent.press(getByTestId(`vote-${SATURDAY}-evening`)));
    expect(useToastStore.getState().queue[0].message).toMatch(/enregistrer ta dispo/);
  });

  it('tells when somebody else proposes a moment, not when I do', async () => {
    let refresh: () => void = () => undefined;
    scheduling.subscribeToOutingScheduling.mockImplementation((_id, onChange) => {
      refresh = onChange;
      return jest.fn();
    });
    await renderTicket();
    expect(useToastStore.getState().queue).toHaveLength(0);

    const known = [slot('alice', FRIDAY), slot('alice', SATURDAY), slot('ines', SATURDAY)];
    const mine = { ...slot('bob', '2099-01-14') };
    scheduling.fetchAvailabilities.mockResolvedValue([...known, mine]);
    await act(async () => refresh());
    expect(useToastStore.getState().queue).toHaveLength(0);

    const proposal = { ...slot('ines', '2099-01-11'), start: '12:00', end: '18:00' };
    scheduling.fetchAvailabilities.mockResolvedValue([...known, mine, proposal]);
    await act(async () => refresh());
    expect(useToastStore.getState().queue[0].message).toBe('Ines propose dimanche aprem');
  });

  it('nothing is proposed for a moment already over', async () => {
    const { getByTestId } = await renderTicket();
    fireEvent.press(getByTestId('vote-day-2099-01-05'));
    expect(getByTestId('vote-2099-01-05-morning')).toBeDisabled();
    expect(getByTestId('vote-2099-01-05-evening')).toBeEnabled();
  });

  it('counts the answers on each part of the ticket', async () => {
    const { getByTestId } = await renderTicket();
    expect(getByTestId('ticket-who')).toHaveTextContent(/4\/5$/);
    expect(getByTestId('ticket-when')).toHaveTextContent(/2\/4$/);
    expect(getByTestId('ticket-wishes')).toHaveTextContent(/2\/4$/);
    expect(getByTestId('ticket-who').props.accessibilityLabel).toBe('Avec : 4 sur 5 ont répondu');
  });

  it('« Avec » says what everybody answered', async () => {
    const { getByTestId, getByLabelText } = await renderTicket();
    fireEvent.press(getByTestId('ticket-who'));
    expect(getByLabelText('Alice : Organise')).toBeTruthy();
    expect(getByLabelText('Toi : Vient')).toBeTruthy();
    expect(getByLabelText('Ines : Peut-être')).toBeTruthy();
    expect(getByLabelText(/^Lea : En attente/)).toBeTruthy();
    expect(getByLabelText('Tom : Ne vient pas')).toBeTruthy();
  });

  it('does not ask for days that are all over', async () => {
    jest.setSystemTime(new Date(2099, 0, 11, 12));
    const { getByTestId } = await renderTicket();
    expect(getByTestId('btn-group-action')).toHaveTextContent('Dire ce qui me tente');
  });

  it('leads a member from the days to the wishes, then says who decides', async () => {
    const { getByTestId } = await renderTicket();
    expect(getByTestId('btn-group-action')).toHaveTextContent('Je peux tous les jours');
    scheduling.fetchAvailabilities.mockResolvedValue([slot('bob', FRIDAY), slot('bob', SATURDAY)]);
    await act(async () => fireEvent.press(getByTestId('btn-group-action')));
    expect(scheduling.voteSlots).toHaveBeenCalledWith('o1', [
      { day: FRIDAY, start: '18:00', end: '23:00' },
      { day: SATURDAY, start: '18:00', end: '23:00' },
    ]);

    fireEvent.press(getByTestId('btn-group-action'));
    expect(getByTestId('btn-group-action')).toHaveTextContent('Tout me tente');
    votes.fetchVotes.mockResolvedValue([vote('a1', 'bob'), vote('a2', 'bob')]);
    await act(async () => fireEvent.press(getByTestId('btn-group-action')));
    expect(votes.castVote.mock.calls.map(([, activityId]) => activityId).sort()).toEqual([
      'a1',
      'a2',
    ]);
    expect(getByTestId('btn-group-action')).toHaveTextContent('C’est noté');
    expect(getByTestId('btn-group-action')).toBeDisabled();
    fireEvent.press(getByTestId('ticket-when'));
    expect(getByTestId('btn-group-action')).toHaveTextContent('C’est noté, Alice décide');
  });

  it('a tap on a wish votes for it; the vote of someone who declined does not count', async () => {
    const { getByTestId } = await renderTicket();
    fireEvent.press(getByTestId('ticket-wishes'));
    expect(getByTestId('wish-a1')).toHaveAccessibleName(/0 sur 4 : personne/);
    expect(getByTestId('wish-a1')).not.toBeChecked();
    await act(async () => fireEvent.press(getByTestId('wish-a1')));
    expect(votes.castVote).toHaveBeenCalledWith('o1', 'a1', 'bob', 'accepted');
  });

  describe('ranking of the wishes', () => {
    const order = (view: Awaited<ReturnType<typeof renderTicket>>) =>
      view.getAllByTestId(/^wish-a\d$/).map(({ props }) => String(props.testID));

    it('goes from the most wanted to the least, the first one crowned', async () => {
      votes.fetchVotes.mockResolvedValue([vote('a2', 'bob'), vote('a2', 'ines')]);
      const view = await renderTicket();
      fireEvent.press(view.getByTestId('ticket-wishes'));
      expect(order(view)).toEqual(['wish-a2', 'wish-a1']);
      expect(view.getByTestId('wish-a2')).toHaveAccessibleName(/En tête, 2 sur 4/);
      expect(view.getAllByTestId('leader-badge')).toHaveLength(1);
    });

    it('waits for the votes to be quiet before the lines move', async () => {
      votes.fetchVotes.mockResolvedValue([]);
      const view = await renderTicket();
      fireEvent.press(view.getByTestId('ticket-wishes'));
      jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
      votes.fetchVotes.mockResolvedValue([vote('a2', 'bob')]);
      await act(async () => fireEvent.press(view.getByTestId('wish-a2')));
      await act(async () => jest.advanceTimersByTime(RANKING_DELAY_MS - 100));
      expect(view.getByTestId('wish-a2')).toBeChecked();
      expect(order(view)).toEqual(['wish-a1', 'wish-a2']);
      await act(async () => jest.advanceTimersByTime(200));
      expect(order(view)).toEqual(['wish-a2', 'wish-a1']);
      expect(view.getByTestId('wish-a2-up')).toBeTruthy();
      expect(view.getByTestId('wish-a2')).toHaveAccessibleName(/Numéro 1, 1 sur 4/);
    });
  });

  it('reports the wishes that could not be saved', async () => {
    votes.castVote.mockRejectedValue(new Error('offline'));
    scheduling.fetchAvailabilities.mockResolvedValue([slot('bob', FRIDAY)]);
    const { getByTestId } = await renderTicket();
    fireEvent.press(getByTestId('ticket-wishes'));
    await act(async () => fireEvent.press(getByTestId('btn-group-action')));
    expect(useToastStore.getState().queue[0].message).toMatch(/toutes tes envies/);
  });

  it('reports a single vote that could not be saved', async () => {
    votes.castVote.mockRejectedValue(new Error('offline'));
    const { getByTestId } = await renderTicket();
    fireEvent.press(getByTestId('ticket-wishes'));
    await act(async () => fireEvent.press(getByTestId('wish-a1')));
    expect(useToastStore.getState().queue[0].message).toMatch(/enregistrer ton vote/);
  });

  it('once the date is chosen, it takes the place of the days', async () => {
    setOuting({ status: 'planned', start_date: '2099-01-10T18:00:00Z' });
    const { getByTestId, queryByTestId, getByText } = await renderTicket();
    expect(getByText('On fait quoi ?')).toBeTruthy();
    fireEvent.press(getByTestId('ticket-when'));
    expect(getByText('C’est calé !')).toBeTruthy();
    expect(getByTestId('group-date')).toHaveTextContent(/sam. 10 janv/i);
    expect(queryByTestId(`vote-day-${FRIDAY}`)).toBeNull();
  });

  it('a member finds neither renaming nor deletion in the menu', async () => {
    const { getByTestId, queryByTestId } = await renderTicket();
    fireEvent.press(getByTestId('btn-group-menu'));
    expect(getByTestId('hub-row-what')).toBeTruthy();
    expect(queryByTestId('hub-title-input')).toBeNull();
    expect(queryByTestId('btn-hub-delete')).toBeNull();
  });

  it('the organizer without any wish is offered to add one', async () => {
    mockUserId = 'alice';
    votes.fetchActivities.mockResolvedValue([]);
    const { getByTestId } = await renderTicket();
    fireEvent.press(getByTestId('ticket-wishes'));
    fireEvent.press(getByTestId('btn-group-action'));
    expect(getByTestId('idea-sheet')).toBeTruthy();
  });

  it.each(Object.values(THEMES))('$name: a partly filled part stays readable', ({ colors }) => {
    const fill = mix(colors.primary, colors.surfaceLight, PARTIAL_FILL_LIGHTNESS);
    expect(contrastRatio(colors.textPrimary, fill)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(colors.textPrimary, colors.surfaceLight)).toBeGreaterThanOrEqual(4.5);
  });

  it.each([...Object.values(ILLUSTRATION_COLORS.wishes), ILLUSTRATION_COLORS.paper])(
    'the wish in the lead stays readable over %s',
    (color) => {
      expect(contrastRatio(ILLUSTRATION_COLORS.ink, color)).toBeGreaterThanOrEqual(4.5);
    },
  );
});
