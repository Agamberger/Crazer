import React from 'react';
import { AppState, AppStateStatus, Linking, NativeEventSubscription } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { useToastStore } from '@/shared/store/useToastStore';
import { OutingRow, PlannedOutingRow } from '@/shared/types';
import { OutingHub } from '../components/hub/OutingHub';
import { activityVotesService } from '../services/activityVotesService';
import { outingSchedulingService } from '../services/outingSchedulingService';
import { outingLiveService } from '../services/outingLiveService';
import { stepChoicesService } from '../services/stepChoicesService';
import { useActivityVotesStore } from '../store/useActivityVotesStore';
import { useOutingAnswersStore } from '../store/useOutingAnswersStore';
import { useOutingLiveStore } from '../store/useOutingLiveStore';
import { useOutingSchedulingStore } from '../store/useOutingSchedulingStore';
import { useOutingsStore } from '../store/useOutingsStore';
import { useStepChoicesStore } from '../store/useStepChoicesStore';
import { OutingActivity } from '../types/activities';
import { OutingMember } from '../types/scheduling';
import { StepChoicesData } from '../types/thread';

jest.setTimeout(20000);

jest.mock('@/shared/lib/supabase', () => ({ supabase: {} }));

let mockUserId = 'alice';
jest.mock('@/features/auth', () => ({ useAuth: () => ({ user: { id: mockUserId } }) }));
jest.mock('../services/outingSchedulingService');
jest.mock('../services/activityVotesService');
jest.mock('../services/stepChoicesService');
jest.mock('../services/outingLiveService');
jest.mock('../hooks/usePlaceIdeas', () => ({
  usePlaceIdeas: () => ({ places: [], isSearching: false }),
}));

const scheduling = jest.mocked(outingSchedulingService);
const votes = jest.mocked(activityVotesService);
const choices = jest.mocked(stepChoicesService);
const live = jest.mocked(outingLiveService);

const OUTING: OutingRow = {
  id: 'o1',
  title: 'Samedi',
  description: null,
  start_date: null,
  created_by: 'alice',
  status: 'draft',
  cover_image: null,
  outing_type: null,
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
};

const STEP: PlannedOutingRow = {
  id: 's1',
  outing_id: 'o1',
  activity_id: null,
  choice_status: 'open',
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
};

const member = (userId: string, status: OutingMember['status']): OutingMember => ({
  userId,
  displayName: userId.toUpperCase(),
  avatarUrl: null,
  status,
  isOrganizer: userId === 'alice',
});

const wish = (id: string, title: string): OutingActivity => ({
  id,
  outingId: 'o1',
  title,
  note: null,
  proposedBy: 'alice',
  place: null,
  createdAt: '2026-11-01T00:00:00Z',
});

const option = (id: string, title: string, placeId: string | null = null) => ({
  id,
  stepId: 's1',
  title,
  placeId,
  createdAt: '2026-11-01T00:00:00Z',
});

const POLL: StepChoicesData = {
  options: [option('ramen', 'Ramen'), option('pizza', 'Pizza')],
  choices: [
    { stepId: 's1', optionId: 'ramen', userId: 'alice' },
    { stepId: 's1', optionId: 'pizza', userId: 'bob' },
  ],
  places: [],
};

const placeActivity = jest.fn();
const updateOuting = jest.fn();
const deletePlannedOuting = jest.fn();
const refreshOuting = jest.fn();

const setSteps = (plannedOutings: PlannedOutingRow[]) =>
  useOutingsStore.setState({ plannedOutings });

const renderPage = async () => {
  const page = render(<OutingHub outingId="o1" onClose={jest.fn()} onOpenPlanning={jest.fn()} />);
  await waitFor(() => expect(scheduling.fetchMembers).toHaveBeenCalled());
  await act(async () => undefined);
  return page;
};

beforeEach(() => {
  jest.clearAllMocks();
  mockUserId = 'alice';
  useToastStore.getState().clear();
  useOutingSchedulingStore.setState(useOutingSchedulingStore.getInitialState(), true);
  useStepChoicesStore.setState(useStepChoicesStore.getInitialState(), true);
  useOutingLiveStore.setState(useOutingLiveStore.getInitialState(), true);
  live.fetchPresences.mockResolvedValue([]);
  live.subscribeToPresences.mockReturnValue(jest.fn());
  useActivityVotesStore.setState({ ...useActivityVotesStore.getInitialState(), placeActivity });
  useOutingAnswersStore.setState({ fetchAnswers: jest.fn() });
  useOutingsStore.setState({
    outings: [OUTING],
    plannedOutings: [],
    updateOuting,
    deletePlannedOuting,
    refreshOuting,
    fetchOutingById: jest.fn(),
    fetchPlannedOutings: jest.fn(),
  });
  placeActivity.mockResolvedValue('new-step');
  updateOuting.mockResolvedValue(OUTING);
  deletePlannedOuting.mockResolvedValue(true);
  scheduling.subscribeToOutingScheduling.mockReturnValue(jest.fn());
  scheduling.fetchOutingDays.mockResolvedValue(['2026-11-14', '2026-11-15']);
  scheduling.fetchAvailabilities.mockResolvedValue([
    { userId: 'alice', day: '2026-11-14', start: '18:00', end: '23:00' },
    { userId: 'alice', day: '2026-11-15', start: '12:00', end: '14:00' },
    { userId: 'bob', day: '2026-11-15', start: '12:00', end: '14:00' },
  ]);
  scheduling.fetchMembers.mockResolvedValue([
    member('alice', 'accepted'),
    member('bob', 'accepted'),
    member('charlie', 'invited'),
  ]);
  scheduling.setMySlots.mockResolvedValue(undefined);
  scheduling.respondToInvitation.mockResolvedValue(undefined);
  votes.subscribeToActivities.mockReturnValue(jest.fn());
  votes.fetchActivities.mockResolvedValue([wish('a1', 'Bowling'), wish('a2', 'Ciné')]);
  votes.fetchVotes.mockResolvedValue([]);
  choices.subscribeToSteps.mockReturnValue(jest.fn());
  choices.fetchStepChoices.mockResolvedValue(POLL);
});

const MINUTE = 60_000;
const fromNow = (minutes: number) => new Date(Date.now() + minutes * MINUTE).toISOString();

const setOuting = (overrides: Partial<OutingRow>) =>
  useOutingsStore.setState({ outings: [{ ...OUTING, start_date: fromNow(0), ...overrides }] });

const RESTO: PlannedOutingRow = {
  ...STEP,
  id: 'resto',
  choice_status: null,
  scheduled_for: fromNow(-90),
  started_at: fromNow(-90),
  finished_at: fromNow(-20),
};
const BAR: PlannedOutingRow = {
  ...STEP,
  id: 'bar',
  title: 'Bar',
  choice_status: null,
  place_id: 'p1',
  scheduled_for: fromNow(-20),
  started_at: fromNow(-20),
};
// Late: planned before the step in progress started.
const CINE: PlannedOutingRow = {
  ...STEP,
  id: 'cine',
  title: 'Ciné',
  choice_status: null,
  scheduled_for: fromNow(-30),
};

const BAR_PLACE = {
  id: 'p1',
  name: 'Le Zinc',
  address: '2 rue Y',
  category: null,
  googlePlaceId: null,
  latitude: null,
  longitude: null,
};

const goLive = () => {
  setOuting({ status: 'ongoing' });
  setSteps([CINE, BAR, RESTO]);
  choices.fetchStepChoices.mockResolvedValue({ options: [], choices: [], places: [BAR_PLACE] });
};

describe('OutingThread: starting on the day', () => {
  it('any attendee starts the outing', async () => {
    mockUserId = 'bob';
    setOuting({ status: 'planned' });
    setSteps([{ ...CINE, scheduled_for: fromNow(30) }]);
    const { getByTestId, getByText, queryByTestId } = await renderPage();
    expect(getByText(/On commence par : Ciné/)).toBeTruthy();
    expect(queryByTestId('thread-step-cine-go')).toBeNull();
    await act(async () => fireEvent.press(getByTestId('btn-start-outing')));
    expect(live.start).toHaveBeenCalledWith('o1');
  });

  it('is not offered another day, nor to an invitee', async () => {
    setOuting({ start_date: fromNow(3 * 24 * 60), status: 'planned' });
    const page = await renderPage();
    expect(page.queryByTestId('thread-start')).toBeNull();
    page.unmount();
    mockUserId = 'charlie';
    setOuting({ status: 'planned' });
    expect((await renderPage()).queryByTestId('thread-start')).toBeNull();
  });
});

describe('OutingThread: during the outing', () => {
  it('shows what is done, in progress and to come, in this order', async () => {
    goLive();
    const { getByTestId, getAllByRole, queryByTestId } = await renderPage();
    const headings = getAllByRole('header').map((node) => node.props.children);
    expect(headings.filter((text) => ['Fait', 'En cours', 'À venir'].includes(text))).toEqual([
      'Fait',
      'En cours',
      'À venir',
    ]);
    expect(getByTestId('thread-done-resto')).toHaveTextContent(/Fait à .* · 1h10/);
    expect(getByTestId('thread-step-bar')).toHaveTextContent(/En cours depuis/);
    expect(getByTestId('thread-step-cine')).toHaveTextContent(/30 min de retard/);
    expect(queryByTestId('thread-when')).toBeNull();
  });

  it('says who is there, and « J’y suis »', async () => {
    goLive();
    live.fetchPresences.mockResolvedValue([{ userId: 'bob', status: 'here' }]);
    const { getByTestId, getByLabelText } = await renderPage();
    expect(getByTestId('presence-here')).toBeTruthy();
    expect(getByLabelText('BOB')).toBeTruthy();
    expect(getByLabelText('ALICE')).toBeTruthy();
    await act(async () => fireEvent.press(getByTestId('btn-im-here')));
    expect(live.setPresence).toHaveBeenCalledWith('o1', 'here', 'bar');
  });

  it('opens the directions to the step in progress', async () => {
    goLive();
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const { getByTestId } = await renderPage();
    fireEvent.press(getByTestId('btn-directions'));
    expect(openURL).toHaveBeenCalledWith(expect.stringContaining('Le%20Zinc'));
  });

  it('any attendee moves on, or delays what comes next', async () => {
    mockUserId = 'bob';
    goLive();
    const { getByTestId, queryByTestId } = await renderPage();
    await act(async () => fireEvent.press(getByTestId('thread-step-cine-delay')));
    expect(live.delayStep).toHaveBeenCalledWith('cine', 30);
    await act(async () => fireEvent.press(getByTestId('thread-step-cine-go')));
    expect(live.startStep).toHaveBeenCalledWith('cine');
    expect(queryByTestId('btn-finish-outing')).toBeNull();
  });

  it('a step added on the spot never starts in the past', async () => {
    setOuting({ status: 'ongoing' });
    setSteps([{ ...RESTO, scheduled_for: fromNow(-300) }]);
    const { getByTestId } = await renderPage();
    await act(async () => fireEvent.press(getByTestId('next-wish-a1')));
    const { scheduledFor } = placeActivity.mock.calls[0][0];
    expect(Math.abs(new Date(scheduledFor).getTime() - Date.now())).toBeLessThan(MINUTE);
  });

  it('going home, then coming back', async () => {
    mockUserId = 'bob';
    goLive();
    const { getByTestId, findByText, queryByTestId } = await renderPage();
    live.fetchPresences.mockResolvedValue([{ userId: 'bob', status: 'left' }]);
    await act(async () => fireEvent.press(getByTestId('btn-leave-outing')));
    expect(live.setPresence).toHaveBeenLastCalledWith('o1', 'left');
    expect(await findByText(/Le groupe continue sans toi/)).toBeTruthy();
    expect(queryByTestId('btn-im-here')).toBeNull();
    await act(async () => fireEvent.press(getByTestId('btn-leave-outing')));
    expect(live.setPresence).toHaveBeenLastCalledWith('o1', 'on_the_way');
  });

  it('a guest can finish once the organizer went home', async () => {
    mockUserId = 'bob';
    goLive();
    live.fetchPresences.mockResolvedValue([{ userId: 'alice', status: 'left' }]);
    const { getByTestId } = await renderPage();
    await act(async () => fireEvent.press(getByTestId('btn-finish-outing')));
    expect(live.finish).toHaveBeenCalledWith('o1');
  });

  it('an invitee follows without acting', async () => {
    mockUserId = 'charlie';
    goLive();
    live.fetchPresences.mockResolvedValue([{ userId: 'alice', status: 'left' }]);
    const { getByTestId, queryByTestId } = await renderPage();
    expect(getByTestId('answer-bar')).toBeTruthy();
    for (const id of ['btn-im-here', 'thread-step-cine-go', 'btn-leave-outing', 'thread-next']) {
      expect(queryByTestId(id)).toBeNull();
    }
    expect(queryByTestId('btn-finish-outing')).toBeNull();
  });

  it('any attendee ends an outing forgotten since the day before', async () => {
    mockUserId = 'bob';
    goLive();
    setOuting({ status: 'ongoing', start_date: fromNow(-25 * 60) });
    const { getByTestId } = await renderPage();
    expect(getByTestId('btn-finish-outing')).toBeTruthy();
  });

  it('catches up with what was missed while the phone was locked', async () => {
    let onAppState: (status: AppStateStatus) => void = jest.fn();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
      onAppState = handler;
      return { remove: jest.fn() } as unknown as NativeEventSubscription;
    });
    goLive();
    await renderPage();
    refreshOuting.mockClear();
    live.fetchPresences.mockClear();
    await act(async () => onAppState('active'));
    expect(refreshOuting).toHaveBeenCalledWith('o1');
    expect(live.fetchPresences).toHaveBeenCalledWith('o1');
  });

  it('reports a failure', async () => {
    goLive();
    live.startStep.mockRejectedValue(new Error('offline'));
    const { getByTestId } = await renderPage();
    await act(async () => fireEvent.press(getByTestId('thread-step-cine-go')));
    expect(useToastStore.getState().queue[0]).toMatchObject({
      message: 'Impossible de passer à cette étape.',
    });
  });
});

describe('OutingThread: once it is over', () => {
  it('keeps what the group did, and can go on', async () => {
    setOuting({ status: 'done' });
    setSteps([CINE, { ...BAR, finished_at: fromNow(0) }, RESTO]);
    const { getByTestId, getByText, queryByTestId } = await renderPage();
    expect(getByText(/^2 étapes, de/)).toBeTruthy();
    expect(getByTestId('thread-done-bar')).toBeTruthy();
    for (const id of ['thread-step-cine', 'thread-next', 'thread-start', 'btn-finish-outing']) {
      expect(queryByTestId(id)).toBeNull();
    }
    await act(async () => fireEvent.press(getByTestId('btn-resume-outing')));
    expect(live.resume).toHaveBeenCalledWith('o1');
  });

  it('cannot go on days later', async () => {
    setOuting({ status: 'done', start_date: fromNow(-25 * 60) });
    const page = await renderPage();
    expect(page.getByTestId('thread-end')).toBeTruthy();
    expect(page.queryByTestId('btn-resume-outing')).toBeNull();
    page.unmount();
    setOuting({ status: 'done', start_date: fromNow(-25 * 60), outing_type: 'holidays' });
    expect((await renderPage()).getByTestId('btn-resume-outing')).toBeTruthy();
  });

  it('its details stay readable, without what changes the programme', async () => {
    mockUserId = 'bob';
    setOuting({ status: 'done', description: 'Pense au pull' });
    setSteps([{ ...RESTO, notes: 'Table au nom de Bob' }]);
    const { getByTestId, getByText, queryByTestId } = await renderPage();
    fireEvent.press(getByTestId('hub-row-what'));
    expect(getByText('Pense au pull')).toBeTruthy();
    expect(getByText('Table au nom de Bob')).toBeTruthy();
    expect(queryByTestId('btn-what-planning')).toBeNull();
  });

  it('ended by mistake before its day: no « on continue », the status is changed back', async () => {
    mockUserId = 'alice';
    setOuting({ status: 'done', start_date: fromNow(7 * 24 * 60) });
    setSteps([{ ...CINE, scheduled_for: fromNow(7 * 24 * 60) }]);
    const { getByTestId, queryByTestId } = await renderPage();
    expect(queryByTestId('btn-resume-outing')).toBeNull();
    fireEvent.press(getByTestId('hub-row-what'));
    expect(getByTestId('what-status-planned')).toBeTruthy();
  });
});

describe('OutingThread: cancelled', () => {
  it('says so, and the programme does not change any more', async () => {
    setOuting({ status: 'cancelled' });
    setSteps([STEP, { ...CINE, scheduled_for: fromNow(60) }]);
    const { getByTestId, getByText, queryByTestId } = await renderPage();
    expect(getByText('Sortie annulée')).toBeTruthy();
    expect(getByTestId('thread-step-cine')).toBeTruthy();
    for (const id of [
      'thread-when',
      'thread-next',
      'thread-step-s1-propose',
      'thread-step-s1-decide',
      'thread-step-cine-remove',
      'option-pizza-toggle',
    ]) {
      expect(queryByTestId(id)).toBeNull();
    }
    fireEvent.press(getByTestId('hub-row-what'));
    expect(getByTestId('what-status-planned')).toBeTruthy();
    expect(queryByTestId('btn-what-planning')).toBeNull();
  });

  it('has no wishes to add either', async () => {
    setOuting({ status: 'cancelled' });
    expect((await renderPage()).queryByTestId('btn-thread-add-wish')).toBeNull();
  });
});

describe('OutingThread: several days', () => {
  it('says the day of a step that is not on the same day as the one before', async () => {
    const at = (day: number, hour: number) => new Date(2099, 10, day, hour).toISOString();
    setOuting({ status: 'planned', start_date: at(14, 20) });
    setSteps([
      { ...CINE, id: 'resto', scheduled_for: at(14, 20) },
      { ...CINE, id: 'brunch', scheduled_for: at(15, 11) },
      { ...CINE, id: 'expo', scheduled_for: at(15, 14) },
    ]);
    const { getByTestId } = await renderPage();
    expect(getByTestId('thread-step-brunch')).toHaveTextContent(/15 nov\. · 11:00/);
    expect(getByTestId('thread-step-resto')).not.toHaveTextContent(/14 nov/);
    expect(getByTestId('thread-step-expo')).not.toHaveTextContent(/15 nov/);
  });
});
