import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { useToastStore } from '@/shared/store/useToastStore';
import { contrastRatio, mix, THEMES } from '@/shared/theme';
import { OutingRow } from '@/shared/types';
import { OutingHub } from '../components/hub/OutingHub';
import { VOTE_FILL_LIGHTNESS } from '../components/group/VoteRow';
import { PARTIAL_FILL_LIGHTNESS } from '../components/ticket/TicketPart';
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

beforeEach(() => {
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
  scheduling.setMySlots.mockResolvedValue(undefined);
  votes.subscribeToActivities.mockReturnValue(jest.fn());
  votes.fetchActivities.mockResolvedValue([wish('a1', 'Ciné'), wish('a2', 'Bar')]);
  votes.fetchVotes.mockResolvedValue([vote('a2', 'alice'), vote('a2', 'ines'), vote('a1', 'tom')]);
  votes.castVote.mockResolvedValue(undefined);
  choices.subscribeToSteps.mockReturnValue(jest.fn());
  choices.fetchStepChoices.mockResolvedValue({ options: [], choices: [], places: [] });
});

describe('GroupTicket', () => {
  it('fills the days with the people who are free, the best one ahead', async () => {
    const { getByTestId, getByLabelText } = await renderTicket();
    expect(getByTestId(`when-${FRIDAY}`)).toHaveTextContent(/1 sur 4/);
    expect(getByTestId(`when-${SATURDAY}`)).toHaveTextContent(/En tête : 2/);
    expect(getByLabelText(/^Samedi 10 janvier.*En tête : 2 : Alice Dupont et Ines/i)).toBeTruthy();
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
    expect(getByLabelText('Lea : En attente')).toBeTruthy();
    expect(getByLabelText('Tom : Ne vient pas')).toBeTruthy();
  });

  it('leads a member from the days to the wishes, then says who decides', async () => {
    const { getByTestId } = await renderTicket();
    expect(getByTestId('btn-group-action')).toHaveTextContent('Je peux tous les jours');
    scheduling.fetchAvailabilities.mockResolvedValue([slot('bob', FRIDAY), slot('bob', SATURDAY)]);
    await act(async () => fireEvent.press(getByTestId('btn-group-action')));
    expect(scheduling.setMySlots).toHaveBeenCalledWith('o1', [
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
    expect(getByTestId('btn-group-action')).toHaveTextContent('C’est noté, Alice décide');
    expect(getByTestId('btn-group-action')).toBeDisabled();
  });

  it('a tap on a wish votes for it; the vote of someone who declined does not count', async () => {
    const { getByTestId } = await renderTicket();
    fireEvent.press(getByTestId('ticket-wishes'));
    expect(getByTestId('wish-a1')).toHaveTextContent(/0 sur 4/);
    expect(getByTestId('wish-a1')).not.toBeChecked();
    await act(async () => fireEvent.press(getByTestId('wish-a1')));
    expect(votes.castVote).toHaveBeenCalledWith('o1', 'a1', 'bob', 'accepted');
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
    expect(queryByTestId(`when-${FRIDAY}`)).toBeNull();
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

  it.each(Object.values(THEMES))(
    '$name: a choice stays readable over its filling',
    ({ colors }) => {
      Object.values(VOTE_FILL_LIGHTNESS).forEach((lightness) => {
        const fill = mix(colors.primary, colors.surface, lightness);
        expect(contrastRatio(colors.textPrimary, fill)).toBeGreaterThanOrEqual(4.5);
      });
    },
  );
});
