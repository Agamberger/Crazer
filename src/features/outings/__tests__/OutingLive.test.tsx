import React from 'react';
import { AppState, AppStateStatus, Linking, NativeEventSubscription } from 'react-native';
import { act, fireEvent, render, waitFor, within } from '@testing-library/react-native';
import { useToastStore } from '@/shared/store/useToastStore';
import { OutingRow, PlannedOutingRow } from '@/shared/types';
import { OutingHub } from '../components/hub/OutingHub';
import { activityVotesService } from '../services/activityVotesService';
import { outingSchedulingService } from '../services/outingSchedulingService';
import { outingLiveService } from '../services/outingLiveService';
import { outingPlanningService } from '../services/outingPlanningService';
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
jest.mock('../services/outingPlanningService');
jest.mock('../services/outingService');
jest.mock('../hooks/usePlaceIdeas', () => ({
  usePlaceIdeas: () => ({ places: [], isSearching: false }),
}));

const scheduling = jest.mocked(outingSchedulingService);
const votes = jest.mocked(activityVotesService);
const choices = jest.mocked(stepChoicesService);
const live = jest.mocked(outingLiveService);
const planning = jest.mocked(outingPlanningService);

const OUTING: OutingRow = {
  id: 'o1',
  title: 'Samedi',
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
    { stepId: 's1', optionId: 'ramen', userId: 'alice', isGroup: false },
    { stepId: 's1', optionId: 'pizza', userId: 'bob', isGroup: false },
  ],
  places: [],
};

const placeActivity = jest.fn();
const updateOuting = jest.fn();
const deletePlannedOuting = jest.fn();
const refreshOuting = jest.fn();

const setSteps = (plannedOutings: PlannedOutingRow[]) =>
  useOutingsStore.setState({ plannedOutings });

const onClose = jest.fn();
const onRepeat = jest.fn();
const renderPage = async () => {
  const page = render(
    <OutingHub outingId="o1" onClose={onClose} onOpenPlanning={jest.fn()} onRepeat={onRepeat} />,
  );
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
  isPublic: true,
  isMine: false,
};

const goLive = () => {
  setOuting({ status: 'ongoing' });
  setSteps([CINE, BAR, RESTO]);
  choices.fetchStepChoices.mockResolvedValue({ options: [], choices: [], places: [BAR_PLACE] });
};

describe('Live ticket: starting on the day', () => {
  it('any attendee starts the outing from its programme', async () => {
    mockUserId = 'bob';
    setOuting({ status: 'planned' });
    setSteps([{ ...CINE, scheduled_for: fromNow(30) }]);
    const { getByTestId, getByText } = await renderPage();
    expect(getByText('Prêts ?')).toBeTruthy();
    fireEvent.press(getByTestId('step-row-cine'));
    expect(getByTestId('live-step-cine')).toBeTruthy();
    expect(getByTestId('btn-live-action')).toHaveTextContent(/C’est parti !/);
    await act(async () => fireEvent.press(getByTestId('btn-live-action')));
    expect(live.start).toHaveBeenCalledWith('o1');
  });

  it('without a programme, the day starts too', async () => {
    setOuting({ status: 'planned' });
    setSteps([]);
    const { getByTestId } = await renderPage();
    await act(async () => fireEvent.press(getByTestId('btn-live-action')));
    expect(live.start).toHaveBeenCalledWith('o1');
  });

  it('is not offered another day, nor to an invitee', async () => {
    setOuting({ start_date: fromNow(3 * 24 * 60), status: 'planned' });
    setSteps([{ ...CINE, scheduled_for: fromNow(3 * 24 * 60) }]);
    const page = await renderPage();
    expect(page.getByTestId('btn-live-action')).toHaveTextContent(/Rendez-vous/);
    page.unmount();
    mockUserId = 'charlie';
    setOuting({ status: 'planned' });
    expect((await renderPage()).queryByTestId('btn-live-action')).toBeNull();
  });
});

describe('Live ticket: during the outing', () => {
  it('the steps are the parts of the ticket: done, in progress and to come', async () => {
    goLive();
    const { getByTestId, getByLabelText } = await renderPage();
    expect(getByLabelText('Resto : fait')).toBeTruthy();
    expect(getByLabelText('Bar : en cours')).toBeSelected();
    expect(getByLabelText(/^Ciné : à venir à/)).toBeTruthy();
    expect(getByTestId('live-status')).toHaveTextContent(/En cours depuis/);
    fireEvent.press(getByTestId('ticket-cine'));
    expect(getByTestId('live-status')).toHaveTextContent(/30 min de retard/);
    fireEvent.press(getByTestId('ticket-resto'));
    expect(getByTestId('live-status')).toHaveTextContent(/Fait à .* · 1h10/);
    expect(getByTestId('btn-live-action')).toHaveTextContent(/Revenir à maintenant/);
    fireEvent.press(getByTestId('btn-live-action'));
    expect(getByTestId('live-status')).toHaveTextContent(/En cours depuis/);
  });

  it('says who is there, then « J’y suis » leads to the next step', async () => {
    goLive();
    live.fetchPresences.mockResolvedValue([{ userId: 'bob', status: 'here' }]);
    const { getByTestId, findByText } = await renderPage();
    expect(getByTestId('presence-lane').props.accessibilityLabel).toBe(
      'En route : ALICE. Sur place : BOB',
    );
    expect(getByTestId('btn-live-action')).toHaveTextContent(/J’y suis/);
    live.fetchPresences.mockResolvedValue([
      { userId: 'bob', status: 'here' },
      { userId: 'alice', status: 'here' },
    ]);
    await act(async () => fireEvent.press(getByTestId('btn-live-action')));
    expect(live.setPresence).toHaveBeenCalledWith('o1', 'here', 'bar');
    expect(await findByText('On va au ciné')).toBeTruthy();
    await act(async () => fireEvent.press(getByTestId('btn-live-action')));
    expect(live.startStep).toHaveBeenCalledWith('cine');
  });

  it('after the last step: the organizer ends the outing, a guest goes home', async () => {
    goLive();
    setSteps([RESTO, BAR]);
    live.fetchPresences.mockResolvedValue([
      { userId: 'bob', status: 'here' },
      { userId: 'alice', status: 'here' },
    ]);
    const page = await renderPage();
    expect(page.getByTestId('thread-next')).toBeTruthy();
    await act(async () => fireEvent.press(page.getByTestId('btn-live-action')));
    expect(live.finish).toHaveBeenCalledWith('o1');
    page.unmount();
    mockUserId = 'bob';
    const guest = await renderPage();
    await act(async () => fireEvent.press(guest.getByTestId('btn-live-action')));
    expect(live.setPresence).toHaveBeenCalledWith('o1', 'left');
  });

  describe('where to go next', () => {
    const goLiveWithPoll = (voters: Record<string, string>) => {
      goLive();
      setSteps([BAR, STEP]);
      choices.fetchStepChoices.mockResolvedValue({
        ...POLL,
        choices: Object.entries(voters).map(([userId, optionId]) => ({
          stepId: 's1',
          optionId,
          userId,
          isGroup: false,
        })),
      });
      live.fetchPresences.mockResolvedValue([
        { userId: 'bob', status: 'here' },
        { userId: 'alice', status: 'here' },
      ]);
    };

    it('is voted from the step in progress', async () => {
      mockUserId = 'bob';
      goLiveWithPoll({ alice: 'ramen' });
      const { getByTestId, getByText, queryByTestId } = await renderPage();
      expect(getByText('Ensuite, on mange où ?')).toBeTruthy();
      await act(async () => fireEvent.press(getByTestId('option-pizza')));
      expect(choices.chooseOption).toHaveBeenCalledWith('pizza', true);
      expect(queryByTestId('btn-group-pick')).toBeTruthy();
    });

    it('is the winner of the votes when the organizer moves on', async () => {
      goLiveWithPoll({ alice: 'ramen', bob: 'ramen' });
      const { getByTestId } = await renderPage();
      expect(getByTestId('btn-live-action')).toHaveTextContent(/On va au resto/);
      await act(async () => fireEvent.press(getByTestId('btn-live-action')));
      expect(choices.decideStep).toHaveBeenCalledWith('s1', 'ramen');
      expect(live.startStep).toHaveBeenCalledWith('s1');
      expect(useToastStore.getState().queue[0].message).toBe('Ramen l’emporte.');
    });

    it('stays open when the votes are level, and the organizer can choose or split', async () => {
      goLiveWithPoll({ alice: 'ramen', bob: 'pizza' });
      const { getByTestId } = await renderPage();
      await act(async () => fireEvent.press(getByTestId('btn-live-action')));
      expect(choices.decideStep).not.toHaveBeenCalled();
      expect(live.startStep).toHaveBeenCalledWith('s1');
      fireEvent.press(getByTestId('btn-group-pick'));
      expect(getByTestId('btn-group-keep')).toHaveTextContent('Coche un lieu');
      expect(getByTestId('btn-group-keep')).toBeDisabled();
      fireEvent.press(getByTestId('option-pizza'));
      await act(async () => fireEvent.press(getByTestId('btn-group-keep')));
      expect(choices.decideStep).toHaveBeenLastCalledWith('s1', 'pizza');
      await act(async () => fireEvent.press(getByTestId('btn-step-split')));
      expect(choices.decideStep).toHaveBeenLastCalledWith('s1', null);
      expect(choices.chooseOption).not.toHaveBeenCalled();
    });
  });

  it('opens the directions to the step in progress', async () => {
    goLive();
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const { getByTestId } = await renderPage();
    fireEvent.press(getByTestId('btn-directions'));
    expect(openURL).toHaveBeenCalledWith(expect.stringContaining('Le%20Zinc'));
  });

  it('any attendee skips to a step, or delays it', async () => {
    mockUserId = 'bob';
    goLive();
    const { getByTestId, queryByTestId } = await renderPage();
    fireEvent.press(getByTestId('ticket-cine'));
    await act(async () => fireEvent.press(getByTestId('btn-step-delay')));
    expect(live.delayStep).toHaveBeenCalledWith('cine', 30);
    expect(getByTestId('btn-live-action')).toHaveTextContent(/On y va maintenant/);
    await act(async () => fireEvent.press(getByTestId('btn-live-action')));
    expect(live.startStep).toHaveBeenCalledWith('cine');
    fireEvent.press(getByTestId('btn-group-menu'));
    expect(queryByTestId('btn-finish-outing')).toBeNull();
    await act(async () => fireEvent.press(getByTestId('btn-delay-next')));
    expect(live.delayStep).toHaveBeenCalledTimes(2);
  });

  it('a guest does not delay anything when the organizer keeps the programme', async () => {
    mockUserId = 'bob';
    goLive();
    setOuting({ status: 'ongoing', guests_can_edit: false });
    const { getByTestId, queryByTestId } = await renderPage();
    fireEvent.press(getByTestId('ticket-cine'));
    expect(getByTestId('btn-live-action')).toHaveTextContent(/On y va maintenant/);
    expect(queryByTestId('btn-step-delay')).toBeNull();
    fireEvent.press(getByTestId('btn-group-menu'));
    expect(queryByTestId('btn-delay-next')).toBeNull();
    expect(getByTestId('btn-leave-outing')).toBeTruthy();
  });

  it('closing the map of a step goes back to the ideas, then to the ticket', async () => {
    goLive();
    const { getByTestId, queryByTestId } = await renderPage();
    const next = within(getByTestId('step-options-cine'));
    fireEvent.press(next.getByTestId('btn-step-propose'));
    fireEvent.press(getByTestId('btn-idea-map'));
    expect(getByTestId('place-picker')).toBeTruthy();
    fireEvent.press(getByTestId('place-picker-close'));
    expect(queryByTestId('place-picker')).toBeNull();
    fireEvent.press(getByTestId('idea-sheet-close'));
    expect(queryByTestId('idea-sheet')).toBeNull();
    expect(getByTestId('presence-lane')).toBeTruthy();
  });

  it('the way back leads from a step to the programme, then out of the outing', async () => {
    goLive();
    onClose.mockClear();
    const { getByTestId, queryByTestId } = await renderPage();
    for (const id of ['ticket-resto', 'ticket-add']) {
      fireEvent.press(getByTestId(id));
      expect(queryByTestId('presence-lane')).toBeNull();
      fireEvent.press(getByTestId('btn-hub-close'));
      expect(getByTestId('presence-lane')).toBeTruthy();
    }
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.press(getByTestId('btn-hub-close'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('a step added on the spot never starts in the past', async () => {
    setOuting({ status: 'ongoing' });
    setSteps([{ ...RESTO, scheduled_for: fromNow(-300) }]);
    const { getByTestId, queryByTestId } = await renderPage();
    fireEvent.press(getByTestId('ticket-add'));
    await act(async () => fireEvent.press(getByTestId('next-wish-a1')));
    const { scheduledFor } = placeActivity.mock.calls[0][0];
    expect(Math.abs(new Date(scheduledFor).getTime() - Date.now())).toBeLessThan(MINUTE);
    expect(queryByTestId('presence-lane')).toBeTruthy();
  });

  it('going home, then coming back', async () => {
    mockUserId = 'bob';
    goLive();
    const { getByTestId, findByText } = await renderPage();
    live.fetchPresences.mockResolvedValue([{ userId: 'bob', status: 'left' }]);
    fireEvent.press(getByTestId('btn-group-menu'));
    await act(async () => fireEvent.press(getByTestId('btn-leave-outing')));
    expect(live.setPresence).toHaveBeenLastCalledWith('o1', 'left');
    expect(await findByText('À la maison : BOB')).toBeTruthy();
    expect(getByTestId('btn-live-action')).toHaveTextContent(/Je reviens/);
    await act(async () => fireEvent.press(getByTestId('btn-live-action')));
    expect(live.setPresence).toHaveBeenLastCalledWith('o1', 'on_the_way');
  });

  it('a guest can finish once the organizer went home', async () => {
    mockUserId = 'bob';
    goLive();
    live.fetchPresences.mockResolvedValue([{ userId: 'alice', status: 'left' }]);
    const { getByTestId } = await renderPage();
    fireEvent.press(getByTestId('btn-group-menu'));
    await act(async () => fireEvent.press(getByTestId('btn-finish-outing')));
    expect(live.finish).toHaveBeenCalledWith('o1');
  });

  it('an invitee follows without acting', async () => {
    mockUserId = 'charlie';
    goLive();
    live.fetchPresences.mockResolvedValue([{ userId: 'alice', status: 'left' }]);
    const { getByTestId, getByLabelText, queryByTestId } = await renderPage();
    expect(getByTestId('answer-accepted')).toBeTruthy();
    expect(getByLabelText('Bar : en cours')).toBeTruthy();
    fireEvent.press(getByTestId('ticket-cine'));
    expect(getByTestId('live-status')).toHaveTextContent(/30 min de retard/);
    for (const id of [
      'btn-live-action',
      'btn-group-menu',
      'btn-step-propose',
      'btn-step-hour',
      'thread-next',
      'ticket-add',
    ]) {
      expect(queryByTestId(id)).toBeNull();
    }
  });

  it('any attendee ends an outing forgotten since the day before', async () => {
    mockUserId = 'bob';
    goLive();
    setOuting({ status: 'ongoing', start_date: fromNow(-25 * 60) });
    const { getByTestId } = await renderPage();
    fireEvent.press(getByTestId('btn-group-menu'));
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
    fireEvent.press(getByTestId('ticket-cine'));
    await act(async () => fireEvent.press(getByTestId('btn-live-action')));
    expect(useToastStore.getState().queue[0]).toMatchObject({
      message: 'Impossible de passer à cette étape.',
    });
  });
});

describe('Souvenir ticket', () => {
  it('keeps what the group did, stamped, and can go on', async () => {
    setOuting({ status: 'done' });
    setSteps([CINE, { ...BAR, finished_at: fromNow(0) }, RESTO]);
    const { getByTestId, getByText, getByLabelText, queryByTestId } = await renderPage();
    expect(getByText(/^2 étapes, de/)).toBeTruthy();
    expect(getByTestId('souvenir-step-bar')).toBeTruthy();
    expect(getByLabelText('Avec ALICE et BOB')).toBeTruthy();
    expect(getByTestId('souvenir-stamp')).toHaveTextContent('On y était');
    for (const id of ['souvenir-step-cine', 'ticket-add', 'btn-live-action']) {
      expect(queryByTestId(id)).toBeNull();
    }
    await act(async () => fireEvent.press(getByTestId('btn-resume-outing')));
    expect(live.resume).toHaveBeenCalledWith('o1');
  });

  it('prepares another outing with who came, except the user, and what they did', async () => {
    goLive();
    setOuting({ status: 'done' });
    setSteps([BAR]);
    const { getByTestId } = await renderPage();
    expect(getByTestId('btn-repeat-outing')).toHaveTextContent('On remet ça ?');
    await act(async () => fireEvent.press(getByTestId('btn-repeat-outing')));
    expect(onRepeat).toHaveBeenCalledWith({
      friendIds: ['bob'],
      wishes: [{ title: BAR.title, placeId: BAR.place_id }],
    });
  });

  it('never repeats an outing without its places: it loads them first, or says that it cannot', async () => {
    goLive();
    choices.fetchStepChoices.mockRejectedValue(new Error('offline'));
    setOuting({ status: 'done' });
    setSteps([BAR]);
    const { getByTestId } = await renderPage();
    await act(async () => fireEvent.press(getByTestId('btn-repeat-outing')));
    expect(onRepeat).not.toHaveBeenCalled();
    expect(useToastStore.getState().queue[0]).toMatchObject({
      message: 'Impossible de reprendre les lieux. Vérifie ta connexion, puis réessaie.',
    });

    choices.fetchStepChoices.mockResolvedValue({ options: [], choices: [], places: [BAR_PLACE] });
    await act(async () => fireEvent.press(getByTestId('btn-repeat-outing')));
    expect(onRepeat).toHaveBeenCalledWith({
      friendIds: ['bob'],
      wishes: [{ title: BAR.title, placeId: BAR.place_id }],
    });
  });

  it('cannot go on days later', async () => {
    setOuting({ status: 'done', start_date: fromNow(-25 * 60) });
    const page = await renderPage();
    expect(page.getByTestId('souvenir-ticket')).toBeTruthy();
    expect(page.queryByTestId('btn-resume-outing')).toBeNull();
    page.unmount();
    // A week-end: its second day is today.
    setOuting({ status: 'done', start_date: fromNow(-25 * 60), lasts_until: fromNow(-60) });
    expect((await renderPage()).getByTestId('btn-resume-outing')).toBeTruthy();
  });

  it('its details stay readable, without what changes the programme', async () => {
    mockUserId = 'bob';
    setOuting({ status: 'done', description: 'Pense au pull' });
    setSteps([{ ...RESTO, notes: 'Table au nom de Bob' }]);
    const { getByTestId, getByText, queryByTestId } = await renderPage();
    fireEvent.press(getByTestId('btn-group-menu'));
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
    fireEvent.press(getByTestId('btn-group-menu'));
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

describe('Somebody who never answered', () => {
  beforeEach(() => {
    mockUserId = 'charlie';
  });

  it.each(['done', 'cancelled'] as const)('has nothing to answer once it is %s', async (status) => {
    setOuting({ status });
    const { getByTestId, queryByTestId } = await renderPage();
    expect(queryByTestId('answer-accepted')).toBeNull();
    expect(queryByTestId('souvenir-ticket')).toBeNull();
    fireEvent.press(getByTestId('hub-row-who'));
    expect(getByTestId('hub-who-panel')).toBeTruthy();
    expect(queryByTestId('my-answer-accepted')).toBeNull();
  });
});

describe('Ticket of the steps: several days', () => {
  it('says the day of a step that is not on the same day as the one before', async () => {
    const at = (day: number, hour: number) => new Date(2099, 10, day, hour).toISOString();
    setOuting({ status: 'planned', start_date: at(14, 20) });
    setSteps([
      { ...CINE, id: 'resto', scheduled_for: at(14, 20) },
      { ...CINE, id: 'brunch', scheduled_for: at(15, 11) },
      { ...CINE, id: 'expo', scheduled_for: at(15, 14) },
    ]);
    const { getByTestId } = await renderPage();
    expect(getByTestId('step-hour-brunch')).toHaveTextContent(/15 nov\..*11:00/);
    expect(getByTestId('step-hour-resto')).not.toHaveTextContent(/14 nov/);
    expect(getByTestId('step-hour-expo')).not.toHaveTextContent(/15 nov/);
  });
});

describe('Ticket of the steps: hours', () => {
  const at = (hour: number, minute = 0) => new Date(2099, 10, 14, hour, minute).toISOString();
  const planned = (id: string, title: string, scheduledFor: string): PlannedOutingRow => ({
    ...CINE,
    id,
    title,
    scheduled_for: scheduledFor,
  });

  beforeEach(() => {
    setOuting({ status: 'planned', start_date: at(18) });
    setSteps([
      planned('bar', 'Bar', at(18)),
      planned('sport', 'Sport', at(19)),
      planned('cine', 'Ciné', at(22)),
    ]);
    planning.applyPlanning.mockResolvedValue(undefined);
  });

  const openHours = async (stepId: string) => {
    const page = await renderPage();
    fireEvent.press(page.getByTestId(`step-hour-${stepId}`));
    return page;
  };
  const save = (page: Awaited<ReturnType<typeof renderPage>>) =>
    act(async () => fireEvent.press(page.getByTestId('btn-save-hour')));

  it('the organizer moves a step from the programme, and sees what follows', async () => {
    const page = await openHours('sport');
    expect(page.getByTestId('btn-save-hour')).toBeDisabled();
    fireEvent.press(page.getByTestId('hour-21:30'));
    expect(page.getByTestId('chosen-hour')).toHaveTextContent('21:30');
    expect(page.getByText('Ciné passe à 22:30.')).toBeTruthy();
    await save(page);
    expect(planning.applyPlanning).toHaveBeenCalledWith('o1', {
      reschedule: [
        { id: 'sport', scheduledFor: at(21, 30), durationMin: null },
        { id: 'cine', scheduledFor: at(22, 30), durationMin: null },
      ],
      placements: [],
    });
    expect(planning.postponeOuting).not.toHaveBeenCalled();
    expect(page.queryByTestId('step-hour-sheet')).toBeNull();
  });

  it('a later first step postpones the meeting, which moves the steps', async () => {
    const page = await openHours('bar');
    fireEvent.press(page.getByTestId('btn-hour-add'));
    expect(page.getByText('Le rendez-vous passe à 18:15.')).toBeTruthy();
    await save(page);
    expect(planning.postponeOuting).toHaveBeenCalledWith('o1', at(18, 15));
    expect(planning.applyPlanning).not.toHaveBeenCalled();
  });

  it('changes from an opened step too', async () => {
    const page = await renderPage();
    fireEvent.press(page.getByTestId('ticket-cine'));
    fireEvent.press(page.getByTestId('btn-step-hour'));
    expect(page.getByTestId('chosen-hour')).toHaveTextContent('22:00');
  });

  it('a failure is reported and the sheet stays', async () => {
    planning.applyPlanning.mockRejectedValue(new Error('offline'));
    const page = await openHours('cine');
    fireEvent.press(page.getByTestId('btn-hour-remove'));
    await save(page);
    expect(useToastStore.getState().queue[0].message).toMatch(/Impossible de changer l’heure/);
    expect(page.getByTestId('chosen-hour')).toHaveTextContent('21:45');
  });

  it('a guest moves the first step too', async () => {
    mockUserId = 'bob';
    const page = await openHours('bar');
    fireEvent.press(page.getByTestId('btn-hour-add'));
    await save(page);
    expect(planning.postponeOuting).toHaveBeenCalledWith('o1', at(18, 15));
  });

  it('a guest who does not choose the day keeps the outing on it', async () => {
    mockUserId = 'bob';
    const page = await openHours('bar');
    expect(page.getByTestId('hour-20:00')).toBeTruthy();
    expect(page.queryByTestId('hour-02:00')).toBeNull();
  });

  it('but takes the end of the evening past midnight', async () => {
    mockUserId = 'bob';
    expect((await openHours('cine')).getByTestId('hour-02:00')).toBeTruthy();
  });

  it('whoever chooses the day goes past midnight', async () => {
    expect((await openHours('bar')).getByTestId('hour-02:00')).toBeTruthy();
  });

  it('a guest reads the hours when the organizer keeps the programme', async () => {
    mockUserId = 'bob';
    setOuting({ status: 'planned', start_date: at(18), guests_can_edit: false });
    const page = await renderPage();
    expect(page.queryByTestId('step-hour-sport')).toBeNull();
    expect(page.getByTestId('step-row-sport')).toHaveTextContent(/19:00/);
    fireEvent.press(page.getByTestId('ticket-sport'));
    expect(page.queryByTestId('btn-step-hour')).toBeNull();
  });
});
