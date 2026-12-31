import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { useToastStore } from '@/shared/store/useToastStore';
import { OutingRow, ParticipantStatus, PlannedOutingRow } from '@/shared/types';
import { OutingHub } from '../components/hub/OutingHub';
import { STAMP_DURATION_MS } from '../hooks/useGuestAnswer';
import { activityVotesService } from '../services/activityVotesService';
import { outingSchedulingService } from '../services/outingSchedulingService';
import { stepChoicesService } from '../services/stepChoicesService';
import { useActivityVotesStore } from '../store/useActivityVotesStore';
import { useOutingAnswersStore } from '../store/useOutingAnswersStore';
import { useOutingSchedulingStore } from '../store/useOutingSchedulingStore';
import { useOutingsStore } from '../store/useOutingsStore';
import { OutingActivity } from '../types/activities';
import { OutingMember } from '../types/scheduling';

jest.setTimeout(20000);

jest.mock('@/shared/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/auth', () => ({ useAuth: () => ({ user: { id: 'bob' } }) }));
jest.mock('../services/outingSchedulingService', () => ({
  outingSchedulingService: {
    fetchOutingDays: jest.fn(),
    fetchAvailabilities: jest.fn(),
    fetchMembers: jest.fn(),
    respondToInvitation: jest.fn(),
    subscribeToOutingScheduling: jest.fn(),
  },
}));
jest.mock('../services/activityVotesService', () => ({
  activityVotesService: {
    fetchActivities: jest.fn(),
    fetchVotes: jest.fn(),
    castVote: jest.fn(),
    removeVote: jest.fn(),
    subscribeToActivities: jest.fn(),
  },
}));
jest.mock('../services/stepChoicesService', () => ({
  stepChoicesService: { fetchStepChoices: jest.fn(), subscribeToSteps: jest.fn() },
}));

const scheduling = jest.mocked(outingSchedulingService);
const votes = jest.mocked(activityVotesService);
const steps = jest.mocked(stepChoicesService);

const FRIDAY = '2027-01-08';
const SATURDAY = '2027-01-09';

const OUTING: OutingRow = {
  id: 'o1',
  title: 'Sortie entre amis',
  description: 'Ça fait trop longtemps !',
  start_date: null,
  created_by: 'alice',
  status: 'draft',
  cover_image: null,
  guests_can_edit: true,
  guests_can_choose_day: false,
  guests_can_invite: false,
  outing_type: null,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
};

const member = (userId: string, name: string, status: ParticipantStatus): OutingMember => ({
  userId,
  displayName: name,
  avatarUrl: null,
  status,
  isOrganizer: userId === 'alice',
});

const membersWithBob = (status: ParticipantStatus) => [
  member('alice', 'Alice Dupont', 'accepted'),
  member('bob', 'Bob Martin', status),
];

const wish = (id: string, title: string, createdAt: string): OutingActivity => ({
  id,
  outingId: 'o1',
  title,
  note: null,
  proposedBy: 'alice',
  place: null,
  createdAt,
});

const renderInvitation = async () => {
  const onClose = jest.fn();
  const page = render(
    <OutingHub outingId="o1" onClose={onClose} onOpenPlanning={jest.fn()} onRepeat={jest.fn()} />,
  );
  await waitFor(() => expect(scheduling.fetchMembers).toHaveBeenCalled());
  await act(async () => undefined);
  return { ...page, onClose };
};

/** The database keeps the answer: the members read next have it. */
const acceptAnswers = () =>
  scheduling.respondToInvitation.mockImplementation(async (_outingId, status) => {
    scheduling.fetchMembers.mockResolvedValue(membersWithBob(status));
  });

const finishStamp = () => act(async () => jest.advanceTimersByTime(STAMP_DURATION_MS));

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers({
    now: new Date(2027, 0, 5, 12),
    doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'],
  });
  useToastStore.getState().clear();
  useOutingSchedulingStore.setState(useOutingSchedulingStore.getInitialState(), true);
  useActivityVotesStore.setState(useActivityVotesStore.getInitialState(), true);
  useOutingAnswersStore.setState({ fetchAnswers: jest.fn() });
  useOutingsStore.setState({
    outings: [OUTING],
    plannedOutings: [],
    fetchOutingById: jest.fn(),
    fetchPlannedOutings: jest.fn(),
    refreshOuting: jest.fn(),
  });
  scheduling.subscribeToOutingScheduling.mockReturnValue(jest.fn());
  scheduling.fetchOutingDays.mockResolvedValue([FRIDAY, SATURDAY]);
  scheduling.fetchAvailabilities.mockResolvedValue([
    { userId: 'alice', day: FRIDAY, start: '18:00', end: '23:00' },
    { userId: 'alice', day: SATURDAY, start: '12:00', end: '23:00' },
  ]);
  scheduling.fetchMembers.mockResolvedValue(membersWithBob('invited'));
  acceptAnswers();
  votes.subscribeToActivities.mockReturnValue(jest.fn());
  votes.fetchActivities.mockResolvedValue([
    wish('cine', 'Ciné', '2026-12-01T00:00:00Z'),
    wish('bar', 'Bar', '2026-12-01T00:00:01Z'),
  ]);
  votes.fetchVotes.mockResolvedValue([{ activityId: 'bar', userId: 'alice', vote: 'accepted' }]);
  votes.castVote.mockResolvedValue(undefined);
  steps.subscribeToSteps.mockReturnValue(jest.fn());
  steps.fetchStepChoices.mockResolvedValue({ options: [], choices: [], places: [] });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('GuestInvitation', () => {
  it('only offers the days still to come', async () => {
    jest.setSystemTime(new Date(2027, 0, 9, 10));
    const { getByTestId, queryByTestId } = await renderInvitation();
    expect(queryByTestId(`guest-day-${FRIDAY}`)).toBeNull();
    fireEvent.press(getByTestId(`guest-day-${SATURDAY}`));
    expect(getByTestId('answer-accepted')).toHaveTextContent('Je viens samedi');
  });

  it('shows who invites, their word, the days and the wishes, with nothing ticked', async () => {
    const { getByText, getByTestId, getByLabelText, onClose } = await renderInvitation();
    expect(getByText('Alice t’invite')).toBeTruthy();
    expect(getByText('Alice vient déjà')).toBeTruthy();
    expect(getByTestId('guest-note')).toHaveTextContent('Ça fait trop longtemps !');
    expect(getByLabelText('Samedi 9 janvier, aprem et soir')).not.toBeChecked();
    expect(getByTestId('guest-wish-bar')).not.toBeChecked();
    expect(getByTestId('answer-accepted')).toHaveTextContent('Je viens');
    fireEvent.press(getByTestId('btn-hub-close'));
    expect(onClose).toHaveBeenCalled();
  });

  it('saves nothing before the answer, then everything at once', async () => {
    const { getByTestId } = await renderInvitation();
    fireEvent.press(getByTestId(`guest-day-${SATURDAY}`));
    fireEvent.press(getByTestId('guest-wish-cine'));
    fireEvent.press(getByTestId('guest-wish-bar'));
    fireEvent.press(getByTestId('guest-wish-bar'));
    expect(getByTestId('answer-accepted')).toHaveTextContent('Je viens samedi');
    expect(scheduling.respondToInvitation).not.toHaveBeenCalled();
    expect(votes.castVote).not.toHaveBeenCalled();

    await act(async () => fireEvent.press(getByTestId('answer-accepted')));

    expect(scheduling.respondToInvitation).toHaveBeenCalledWith('o1', 'accepted', [
      { day: SATURDAY, start: '12:00', end: '23:00' },
    ]);
    expect(votes.castVote).toHaveBeenCalledTimes(1);
    expect(votes.castVote).toHaveBeenCalledWith('o1', 'cine', 'bob', 'accepted');
    // Only someone who comes may vote.
    expect(scheduling.respondToInvitation.mock.invocationCallOrder[0]).toBeLessThan(
      votes.castVote.mock.invocationCallOrder[0],
    );
  });

  it('stamps the answer, then opens the page of the outing', async () => {
    const { getByTestId, queryByTestId } = await renderInvitation();
    await act(async () => fireEvent.press(getByTestId('answer-maybe')));
    expect(getByTestId('answer-stamp')).toHaveTextContent('Peut-être');
    expect(getByTestId('guest-ticket')).toBeTruthy();
    await finishStamp();
    expect(queryByTestId('guest-ticket')).toBeNull();
    expect(getByTestId('vote-calendar')).toBeTruthy();
    expect(getByTestId('btn-group-action')).toBeTruthy();
  });

  it('nothing has to be ticked', async () => {
    const { getByTestId } = await renderInvitation();
    await act(async () => fireEvent.press(getByTestId('answer-accepted')));
    expect(scheduling.respondToInvitation).toHaveBeenCalledWith('o1', 'accepted', []);
  });

  it('sends one answer for two quick taps', async () => {
    const { getByTestId } = await renderInvitation();
    await act(async () => {
      fireEvent.press(getByTestId('answer-accepted'));
      fireEvent.press(getByTestId('answer-declined'));
    });
    expect(scheduling.respondToInvitation).toHaveBeenCalledTimes(1);
  });

  it('keeps the choices when the answer is not saved, without a stamp', async () => {
    scheduling.respondToInvitation.mockRejectedValue(new Error('offline'));
    const { getByTestId, queryByTestId } = await renderInvitation();
    fireEvent.press(getByTestId(`guest-day-${FRIDAY}`));
    await act(async () => fireEvent.press(getByTestId('answer-accepted')));
    expect(useToastStore.getState().queue[0].message).toMatch(/Impossible d’enregistrer/);
    expect(queryByTestId('answer-stamp')).toBeNull();
    expect(getByTestId(`guest-day-${FRIDAY}`)).toBeChecked();
    expect(votes.castVote).not.toHaveBeenCalled();
  });

  it('says so when the answer is saved but not the wishes', async () => {
    votes.castVote.mockRejectedValue(new Error('offline'));
    const { getByTestId } = await renderInvitation();
    fireEvent.press(getByTestId('guest-wish-cine'));
    await act(async () => fireEvent.press(getByTestId('answer-accepted')));
    expect(useToastStore.getState().queue[0].message).toMatch(/pas toutes tes envies/);
    expect(getByTestId('answer-stamp')).toBeTruthy();
  });

  it('can still come after having declined', async () => {
    const { getByTestId, getByText, queryByTestId } = await renderInvitation();
    fireEvent.press(getByTestId(`guest-day-${FRIDAY}`));
    await act(async () => fireEvent.press(getByTestId('answer-declined')));
    expect(scheduling.respondToInvitation).toHaveBeenCalledWith('o1', 'declined', []);
    expect(getByText('Dommage !')).toBeTruthy();
    expect(getByTestId(`guest-day-${FRIDAY}`)).not.toBeChecked();
    expect(queryByTestId('answer-declined')).toBeNull();

    fireEvent.press(getByTestId(`guest-day-${SATURDAY}`));
    expect(getByTestId('answer-accepted')).toHaveTextContent('Finalement, je viens');
    await act(async () => fireEvent.press(getByTestId('answer-accepted')));
    expect(scheduling.respondToInvitation).toHaveBeenLastCalledWith('o1', 'accepted', [
      { day: SATURDAY, start: '12:00', end: '23:00' },
    ]);
  });

  it('shows the date instead of the days once it is chosen', async () => {
    useOutingsStore.setState({
      outings: [{ ...OUTING, status: 'planned', start_date: '2027-01-08T18:00:00' }],
    });
    const { getByTestId, queryByTestId } = await renderInvitation();
    expect(getByTestId('guest-date')).toHaveTextContent(/ven\. 8 janv\..*18:00/);
    expect(queryByTestId(`guest-day-${FRIDAY}`)).toBeNull();
  });

  it('waits for the wishes instead of showing an incomplete ticket', async () => {
    let load: (activities: OutingActivity[]) => void = () => undefined;
    votes.fetchActivities.mockReturnValue(new Promise((resolve) => (load = resolve)));
    const { getByTestId, queryByTestId } = await renderInvitation();
    expect(queryByTestId('guest-ticket')).toBeNull();
    await act(async () => load([wish('cine', 'Ciné', '2026-12-01T00:00:00Z')]));
    expect(getByTestId('guest-wish-cine')).toBeTruthy();
  });

  it('opens the list of the guests', async () => {
    const { getByTestId } = await renderInvitation();
    fireEvent.press(getByTestId('hub-row-who'));
    expect(getByTestId('members-grid')).toBeTruthy();
  });

  it('gives way to the ticket of the steps once the outing has a programme', async () => {
    useOutingsStore.setState({
      plannedOutings: [
        { id: 's1', outing_id: 'o1', title: 'Resto', status: 'pending' } as PlannedOutingRow,
      ],
    });
    const { getByTestId, queryByTestId } = await renderInvitation();
    expect(queryByTestId('guest-ticket')).toBeNull();
    expect(getByTestId('step-row-s1')).toBeTruthy();
    expect(getByTestId('answer-accepted')).toHaveTextContent('Je viens');
  });
});
