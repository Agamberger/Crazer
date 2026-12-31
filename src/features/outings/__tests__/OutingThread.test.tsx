import React from 'react';
import { act, fireEvent, render, waitFor, within } from '@testing-library/react-native';
import { useToastStore } from '@/shared/store/useToastStore';
import { OutingRow, PlannedOutingRow } from '@/shared/types';
import { OutingHub } from '../components/hub/OutingHub';
import { IdeaSheet } from '../components/thread/IdeaSheet';
import { activityVotesService } from '../services/activityVotesService';
import { outingSchedulingService } from '../services/outingSchedulingService';
import { stepChoicesService } from '../services/stepChoicesService';
import { useActivityVotesStore } from '../store/useActivityVotesStore';
import { useOutingAnswersStore } from '../store/useOutingAnswersStore';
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
jest.mock('../hooks/usePlaceIdeas', () => ({
  usePlaceIdeas: () => ({ places: [], isSearching: false }),
}));

const scheduling = jest.mocked(outingSchedulingService);
const votes = jest.mocked(activityVotesService);
const choices = jest.mocked(stepChoicesService);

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

/** Once split, each one goes to the only place they had chosen. */
const SPLIT: StepChoicesData = {
  ...POLL,
  choices: POLL.choices.map((choice) => ({ ...choice, isGroup: true })),
};

const placeActivity = jest.fn();
const setOutingDate = jest.fn();
const deletePlannedOuting = jest.fn();

const setSteps = (plannedOutings: PlannedOutingRow[]) =>
  useOutingsStore.setState({ plannedOutings });

const renderPage = async () => {
  const page = render(
    <OutingHub outingId="o1" onClose={jest.fn()} onOpenPlanning={jest.fn()} onRepeat={jest.fn()} />,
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
  useActivityVotesStore.setState({ ...useActivityVotesStore.getInitialState(), placeActivity });
  useOutingAnswersStore.setState({ fetchAnswers: jest.fn() });
  useOutingsStore.setState({
    outings: [OUTING],
    plannedOutings: [],
    setOutingDate,
    deletePlannedOuting,
    fetchOutingById: jest.fn(),
    fetchPlannedOutings: jest.fn(),
  });
  placeActivity.mockResolvedValue('new-step');
  setOutingDate.mockResolvedValue(OUTING);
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

const setOuting = (overrides: Partial<OutingRow>) =>
  useOutingsStore.setState({ outings: [{ ...OUTING, ...overrides }] });

describe('Group ticket: when', () => {
  beforeEach(() => {
    jest.useFakeTimers({
      now: new Date(2026, 10, 10, 12),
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
    scheduling.voteSlots.mockResolvedValue(undefined);
  });
  afterEach(() => jest.useRealTimers());

  it('a tap on a moment takes the hours of the organizer', async () => {
    mockUserId = 'bob';
    const { getByTestId } = await renderPage();
    fireEvent.press(getByTestId('vote-day-2026-11-14'));
    await act(async () => fireEvent.press(getByTestId('vote-2026-11-14-evening')));
    expect(scheduling.voteSlots).toHaveBeenCalledWith('o1', [
      { day: '2026-11-14', start: '18:00', end: '23:00' },
      { day: '2026-11-15', start: '12:00', end: '14:00' },
    ]);
  });

  it('another tap takes that moment back only', async () => {
    mockUserId = 'bob';
    const { getByTestId } = await renderPage();
    await act(async () => fireEvent.press(getByTestId('vote-2026-11-15-afternoon')));
    expect(scheduling.voteSlots).toHaveBeenCalledWith('o1', []);
  });

  it('off then on gives my own hours back', async () => {
    scheduling.fetchAvailabilities.mockResolvedValue([
      { userId: 'alice', day: '2026-11-14', start: '10:00', end: '11:30' },
    ]);
    const { getByTestId } = await renderPage();
    scheduling.fetchAvailabilities.mockResolvedValue([]);
    await act(async () => fireEvent.press(getByTestId('vote-2026-11-14-morning')));
    expect(scheduling.voteSlots).toHaveBeenLastCalledWith('o1', []);
    await act(async () => fireEvent.press(getByTestId('vote-2026-11-14-morning')));
    expect(scheduling.voteSlots).toHaveBeenLastCalledWith('o1', [
      { day: '2026-11-14', start: '10:00', end: '11:30' },
    ]);
  });

  it('the organizer keeps the winner in one tap, even if someone has not answered', async () => {
    const { getByTestId, getByText } = await renderPage();
    expect(getByTestId('btn-group-action')).toHaveTextContent(/On dit dimanche aprem \?/);
    await act(async () => fireEvent.press(getByTestId('btn-group-action')));
    expect(setOutingDate).toHaveBeenCalledWith('o1', new Date(2026, 10, 15, 12, 0).toISOString());
    expect(getByText('On fait quoi ?')).toBeTruthy();
  });

  it('the organizer keeps another moment, without changing their own vote', async () => {
    const { getByTestId } = await renderPage();
    fireEvent.press(getByTestId('btn-group-pick'));
    expect(getByTestId('vote-2026-11-15-afternoon')).toBeChecked();
    fireEvent.press(getByTestId('vote-day-2026-11-14'));
    expect(getByTestId('vote-2026-11-14-morning')).toBeDisabled();
    fireEvent.press(getByTestId('vote-2026-11-14-evening'));
    expect(scheduling.voteSlots).not.toHaveBeenCalled();
    expect(getByTestId('vote-2026-11-14-evening')).toBeChecked();
    expect(getByTestId('btn-group-action')).toBeDisabled();
    expect(setOutingDate).not.toHaveBeenCalled();
    expect(getByTestId('btn-group-keep')).toHaveTextContent('Garder samedi soir');
    await act(async () => fireEvent.press(getByTestId('btn-group-keep')));
    expect(setOutingDate).toHaveBeenCalledWith('o1', new Date(2026, 10, 14, 18, 0).toISOString());
    expect(getByTestId('btn-group-action')).toHaveTextContent(/Choisir ce qu’on fait/);
  });

  it('a guest who may choose the day keeps a moment for everybody', async () => {
    mockUserId = 'bob';
    setOuting({ guests_can_choose_day: true });
    const { getByTestId } = await renderPage();
    expect(getByTestId('btn-group-pick')).toHaveTextContent('Garder un moment pour tous');
    fireEvent.press(getByTestId('btn-group-pick'));
    await act(async () => fireEvent.press(getByTestId('btn-group-keep')));
    expect(setOutingDate).toHaveBeenCalled();
  });

  it('stays on the days when the choice could not be saved', async () => {
    setOutingDate.mockResolvedValue(null);
    const { getByTestId } = await renderPage();
    await act(async () => fireEvent.press(getByTestId('btn-group-action')));
    expect(getByTestId('vote-day-2026-11-15')).toBeTruthy();
    expect(useToastStore.getState().queue[0].message).toMatch(/Impossible de planifier/);
  });
});

describe('Group ticket: wishes', () => {
  it('without a winner, the organizer picks wishes, done in the order they were picked', async () => {
    const { getByTestId } = await renderPage();
    fireEvent.press(getByTestId('ticket-wishes'));
    expect(getByTestId('btn-group-action')).toHaveTextContent(/Choisir ce qu’on fait/);
    fireEvent.press(getByTestId('btn-group-action'));
    expect(getByTestId('btn-group-action')).toBeDisabled();
    expect(getByTestId('btn-group-keep')).toBeDisabled();
    fireEvent.press(getByTestId('wish-a2'));
    fireEvent.press(getByTestId('wish-a1'));
    expect(votes.castVote).not.toHaveBeenCalled();
    expect(getByTestId('btn-group-keep')).toHaveTextContent('Garder Ciné et Bowling');
    await act(async () => fireEvent.press(getByTestId('btn-group-keep')));
    expect(placeActivity.mock.calls.map(([placement]) => placement.activityId)).toEqual([
      'a2',
      'a1',
    ]);
  });

  it('the most wanted wish is proposed, and comes back after another choice', async () => {
    votes.fetchVotes.mockResolvedValue([{ activityId: 'a2', userId: 'bob', vote: 'accepted' }]);
    const { getByTestId } = await renderPage();
    fireEvent.press(getByTestId('ticket-wishes'));
    expect(getByTestId('btn-group-action')).toHaveTextContent(/On garde Ciné \?/);
    expect(getByTestId('wish-a2')).toHaveTextContent(/^1film/);
    fireEvent.press(getByTestId('btn-group-pick'));
    expect(getByTestId('wish-a2')).toHaveTextContent(/^filmCiné.*1$/);
    fireEvent.press(getByTestId('wish-a1'));
    fireEvent.press(getByTestId('ticket-who'));
    fireEvent.press(getByTestId('ticket-wishes'));
    expect(getByTestId('btn-group-action')).toHaveTextContent(/On garde Ciné et Bowling \?/);
    fireEvent.press(getByTestId('btn-group-pick'));
    fireEvent.press(getByTestId('btn-group-pick'));
    expect(getByTestId('btn-group-action')).toHaveTextContent(/On garde Ciné \?/);
  });

  it('a guest keeps wishes for everybody, on purpose', async () => {
    mockUserId = 'bob';
    const { getByTestId } = await renderPage();
    fireEvent.press(getByTestId('ticket-wishes'));
    expect(getByTestId('btn-group-action')).not.toHaveTextContent(/On garde/);
    expect(getByTestId('btn-group-pick')).toHaveTextContent('Choisir pour tous');
    fireEvent.press(getByTestId('btn-group-pick'));
    expect(getByTestId('btn-group-keep')).toBeTruthy();
    expect(getByTestId('btn-group-action')).toHaveTextContent('Choix des envies en cours');
  });

  it('a guest cannot decide when the organizer keeps the programme', async () => {
    mockUserId = 'bob';
    setOuting({ guests_can_edit: false });
    const { getByTestId, queryByTestId } = await renderPage();
    expect(getByTestId('btn-group-action')).not.toHaveTextContent(/On dit/);
    expect(queryByTestId('btn-group-pick')).toBeNull();
    fireEvent.press(getByTestId('ticket-wishes'));
    expect(getByTestId('btn-thread-add-wish')).toBeTruthy();
    expect(getByTestId('btn-group-action')).not.toHaveTextContent(/On garde|Choisir/);
    expect(queryByTestId('btn-group-pick')).toBeNull();
  });

  it('a wish typed in the sheet is added to the group’s', async () => {
    votes.proposeActivity.mockResolvedValue(wish('a3', 'Laser game'));
    votes.castVote.mockResolvedValue(undefined);
    const { getByTestId, queryByTestId } = await renderPage();
    fireEvent.press(getByTestId('ticket-wishes'));
    fireEvent.press(getByTestId('btn-thread-add-wish'));
    fireEvent.changeText(getByTestId('input-idea'), ' Laser game ');
    await act(async () => fireEvent.press(getByTestId('btn-propose-idea')));
    expect(votes.proposeActivity).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Laser game', placeId: null }),
    );
    expect(queryByTestId('idea-sheet')).toBeNull();
  });

  it('keeps the sheet open with an error when the idea is not saved', async () => {
    votes.proposeActivity.mockRejectedValue(new Error('offline'));
    const { getByTestId, getByText } = await renderPage();
    fireEvent.press(getByTestId('ticket-wishes'));
    fireEvent.press(getByTestId('btn-thread-add-wish'));
    fireEvent.changeText(getByTestId('input-idea'), 'Laser game');
    await act(async () => fireEvent.press(getByTestId('btn-propose-idea')));
    expect(getByText('Impossible d’enregistrer cette idée. Réessaie.')).toBeTruthy();
    expect(getByTestId('input-idea').props.value).toBe('Laser game');
  });
});

describe('Ticket of the steps: before the date or the programme', () => {
  it('with steps but no date, the ticket leads to the days', async () => {
    mockUserId = 'bob';
    setSteps([STEP]);
    const { getByTestId, queryByTestId } = await renderPage();
    expect(queryByTestId('btn-group-action')).toBeNull();
    expect(getByTestId('btn-live-action')).toHaveTextContent(/Dire quand je peux/);
    fireEvent.press(getByTestId('btn-live-action'));
    expect(getByTestId('hub-when-panel')).toBeTruthy();
  });

  it('with steps but no date, the organizer chooses the day', async () => {
    setSteps([STEP]);
    const { getByTestId } = await renderPage();
    expect(getByTestId('btn-live-action')).toHaveTextContent(/Choisir le jour/);
  });

  it('once it is planned, the stub asks where to go, then gives the date', async () => {
    mockUserId = 'charlie';
    scheduling.fetchMembers.mockResolvedValue([
      member('alice', 'accepted'),
      member('charlie', 'accepted'),
    ]);
    useOutingsStore.setState({
      outings: [{ ...OUTING, status: 'planned', start_date: '2099-11-14T18:00:00Z' }],
    });
    setSteps([STEP]);
    const { getByTestId, getByText } = await renderPage();
    expect(getByText('C’est calé !')).toBeTruthy();
    fireEvent.press(getByTestId('btn-live-action'));
    choices.fetchStepChoices.mockResolvedValue({
      ...POLL,
      choices: [{ stepId: 's1', optionId: 'ramen', userId: 'charlie', isGroup: false }],
    });
    await act(async () => fireEvent.press(getByTestId('option-ramen')));
    expect(choices.chooseOption).toHaveBeenCalledWith('ramen', true);
    expect(getByTestId('btn-live-action')).toHaveTextContent(/Revenir au programme/);
    fireEvent.press(getByTestId('btn-live-action'));
    expect(getByTestId('btn-live-action')).toHaveTextContent(/Rendez-vous sam\. 14 à/);
    expect(getByTestId('btn-live-action')).toBeDisabled();
  });

  it('on the day without a programme, the outing can start or get a first step', async () => {
    useOutingsStore.setState({
      outings: [{ ...OUTING, status: 'planned', start_date: new Date().toISOString() }],
    });
    const { getByTestId, queryByTestId } = await renderPage();
    expect(getByTestId('btn-live-action')).toHaveTextContent(/C’est parti !/);
    expect(getByTestId('next-wish-a1')).toBeTruthy();
    expect(queryByTestId('btn-group-action')).toBeNull();
  });
});

describe('Ticket of the steps: options of a step', () => {
  beforeEach(() => setSteps([STEP]));

  const renderStep = async () => {
    const page = await renderPage();
    fireEvent.press(page.getByTestId('ticket-s1'));
    return page;
  };

  const renderAddition = async () => {
    const page = await renderPage();
    fireEvent.press(page.getByTestId('ticket-add'));
    return page;
  };

  it('shows the options in one step and changes my choice', async () => {
    mockUserId = 'bob';
    const { getByTestId, getByText } = await renderStep();
    expect(getByText('On mange où ?')).toBeTruthy();
    expect(getByTestId('option-pizza')).toBeChecked();
    await act(async () => fireEvent.press(getByTestId('option-ramen')));
    expect(choices.chooseOption).toHaveBeenCalledWith('ramen', true);
  });

  it('several places can be wanted, each taken back on its own', async () => {
    mockUserId = 'bob';
    choices.fetchStepChoices.mockResolvedValue({
      ...POLL,
      choices: POLL.options.map(({ id }) => ({
        stepId: 's1',
        optionId: id,
        userId: 'bob',
        isGroup: false,
      })),
    });
    const { getByTestId, getByText } = await renderStep();
    expect(getByText('Coche tous les lieux qui te tentent.')).toBeTruthy();
    expect(getByTestId('option-ramen')).toBeChecked();
    expect(getByTestId('option-pizza')).toBeChecked();
    await act(async () => fireEvent.press(getByTestId('option-ramen')));
    expect(choices.chooseOption).toHaveBeenCalledTimes(1);
    expect(choices.chooseOption).toHaveBeenCalledWith('ramen', false);
  });

  it('the group is not split when the same place suits everybody', async () => {
    choices.fetchStepChoices.mockResolvedValue({
      ...POLL,
      choices: [
        ...POLL.choices,
        { stepId: 's1', optionId: 'pizza', userId: 'alice', isGroup: false },
      ],
    });
    const { getByTestId, queryByTestId } = await renderStep();
    expect(getByTestId('btn-group-pick')).toBeTruthy();
    expect(queryByTestId('btn-step-split')).toBeNull();
  });

  it('proposes another option in the same step', async () => {
    mockUserId = 'bob';
    const { getByTestId } = await renderStep();
    fireEvent.press(getByTestId('btn-step-propose'));
    fireEvent.changeText(getByTestId('input-idea'), 'Tacos');
    await act(async () => fireEvent.press(getByTestId('btn-propose-idea')));
    expect(choices.proposeOption).toHaveBeenCalledWith('s1', 'Tacos', null);
  });

  it('a save that ends after its sheet was dismissed does not close the next one', async () => {
    const onClose = jest.fn();
    let endSave: (saved: boolean) => void = () => undefined;
    const onSubmit = () => new Promise<boolean>((resolve) => (endSave = resolve));
    const sheet = render(
      <IdeaSheet title="On mange où ?" around={[]} onClose={onClose} onSubmit={onSubmit} />,
    );
    fireEvent.changeText(sheet.getByTestId('input-idea'), 'Tacos');
    await act(async () => fireEvent.press(sheet.getByTestId('btn-propose-idea')));
    sheet.unmount();
    await act(async () => endSave(true));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('the organizer sends everybody to the same place, or splits the group', async () => {
    const { getByTestId } = await renderStep();
    fireEvent.press(getByTestId('btn-group-pick'));
    fireEvent.press(getByTestId('option-pizza'));
    expect(getByTestId('option-pizza')).toBeChecked();
    expect(getByTestId('option-ramen')).not.toBeChecked();
    expect(choices.decideStep).not.toHaveBeenCalled();
    expect(getByTestId('btn-live-action')).toBeDisabled();
    expect(getByTestId('btn-group-keep')).toHaveTextContent('Garder Pizza');
    await act(async () => fireEvent.press(getByTestId('btn-group-keep')));
    expect(choices.decideStep).toHaveBeenCalledWith('s1', 'pizza');
    await act(async () => fireEvent.press(getByTestId('btn-step-split')));
    expect(choices.decideStep).toHaveBeenLastCalledWith('s1', null);
    expect(choices.chooseOption).not.toHaveBeenCalled();
  });

  it('the final choice starts from the leading place, and is kept once confirmed', async () => {
    choices.fetchStepChoices.mockResolvedValue({
      ...POLL,
      choices: POLL.choices.map((choice) => ({ ...choice, optionId: 'ramen' })),
    });
    const { getByRole, getByTestId, queryByTestId } = await renderStep();
    expect(queryByTestId('btn-group-keep')).toBeNull();
    expect(queryByTestId('btn-step-split')).toBeNull();
    expect(getByTestId('btn-group-pick')).toHaveTextContent('Sélectionner le choix final');
    fireEvent.press(getByTestId('btn-group-pick'));
    expect(getByRole('header', { name: 'Le choix final' })).toBeTruthy();
    expect(getByTestId('option-ramen')).toBeChecked();
    expect(getByTestId('btn-group-keep')).toHaveTextContent('Garder Ramen');
    expect(choices.decideStep).not.toHaveBeenCalled();
    await act(async () => fireEvent.press(getByTestId('btn-group-keep')));
    expect(choices.decideStep).toHaveBeenCalledWith('s1', 'ramen');
  });

  it('the only place proposed can be kept, even without a vote', async () => {
    choices.fetchStepChoices.mockResolvedValue({
      options: [option('ramen', 'Ramen')],
      choices: [],
      places: [],
    });
    const { getByTestId, queryByTestId, queryByText } = await renderStep();
    expect(queryByText('Coche tous les lieux qui te tentent.')).toBeNull();
    expect(queryByTestId('btn-group-pick')).toBeNull();
    await act(async () => fireEvent.press(getByTestId('btn-group-keep')));
    expect(choices.decideStep).toHaveBeenCalledWith('s1', 'ramen');
  });

  it('level votes tick no place: the organizer chooses or splits the group', async () => {
    const { getByTestId } = await renderStep();
    expect(getByTestId('btn-step-split')).toBeTruthy();
    fireEvent.press(getByTestId('btn-group-pick'));
    expect(getByTestId('option-ramen')).not.toBeChecked();
    expect(getByTestId('option-pizza')).not.toBeChecked();
    expect(getByTestId('btn-group-keep')).toBeDisabled();
  });

  it('a guest keeps a place for everybody', async () => {
    mockUserId = 'bob';
    const { getByTestId } = await renderStep();
    fireEvent.press(getByTestId('btn-group-pick'));
    fireEvent.press(getByTestId('option-ramen'));
    await act(async () => fireEvent.press(getByTestId('btn-group-keep')));
    expect(choices.decideStep).toHaveBeenCalledWith('s1', 'ramen');
    expect(getByTestId('btn-step-remove')).toBeTruthy();
  });

  it('a guest only proposes when the organizer keeps the programme', async () => {
    mockUserId = 'bob';
    setOuting({ guests_can_edit: false });
    const { getByTestId, queryByTestId } = await renderStep();
    expect(getByTestId('btn-step-propose')).toHaveTextContent(/Proposer un autre lieu/);
    for (const id of ['btn-group-keep', 'btn-group-pick', 'btn-step-split', 'btn-step-remove']) {
      expect(queryByTestId(id)).toBeNull();
    }
    fireEvent.press(getByTestId('btn-step-propose'));
    expect(getByTestId('input-idea')).toBeTruthy();
    expect(getByTestId('btn-idea-map')).toBeTruthy();
  });

  it('going back to the votes keeps nothing', async () => {
    const { getByTestId } = await renderStep();
    fireEvent.press(getByTestId('btn-group-pick'));
    fireEvent.press(getByTestId('option-ramen'));
    fireEvent.press(getByTestId('btn-group-pick'));
    expect(getByTestId('btn-live-action')).toHaveTextContent('Revenir au programme');
    expect(choices.decideStep).not.toHaveBeenCalled();
  });

  it('shows the place chosen for everybody', async () => {
    setSteps([{ ...STEP, title: 'Ramen Ya', question_title: 'Resto', choice_status: 'decided' }]);
    const { getByTestId, getAllByText } = await renderStep();
    expect(getAllByText('Ramen Ya')).toHaveLength(1);
    expect(getByTestId('decided-place')).toHaveTextContent(/Choisi pour tousRamen Ya/);
  });

  it('once split, someone can join the other group', async () => {
    mockUserId = 'bob';
    setSteps([{ ...STEP, choice_status: 'split' }]);
    choices.fetchStepChoices.mockResolvedValue(SPLIT);
    const { getByTestId } = await renderStep();
    expect(getByTestId('option-ramen')).toHaveTextContent(/RamenGroupe 1/);
    await act(async () => fireEvent.press(getByTestId('option-ramen')));
    expect(choices.chooseOption).toHaveBeenCalledWith('ramen', true);
  });

  it('my own group is shown as chosen, and pressing it changes nothing', async () => {
    mockUserId = 'bob';
    setSteps([{ ...STEP, choice_status: 'split' }]);
    choices.fetchStepChoices.mockResolvedValue(SPLIT);
    const { getByTestId } = await renderStep();
    expect(getByTestId('option-pizza')).toBeChecked();
    await act(async () => fireEvent.press(getByTestId('option-pizza')));
    expect(choices.chooseOption).not.toHaveBeenCalled();
  });

  it('does not repeat the name of a place under an option of the same name', async () => {
    choices.fetchStepChoices.mockResolvedValue({
      ...POLL,
      options: [option('ramen', 'Ramen Ya', 'p1')],
      places: [
        {
          id: 'p1',
          name: 'Ramen Ya',
          address: '1 rue X',
          category: 'resto',
          googlePlaceId: null,
          latitude: null,
          longitude: null,
          isPublic: true,
          isMine: false,
        },
      ],
    });
    const { getByText, queryByText } = await renderStep();
    expect(getByText('1 rue X')).toBeTruthy();
    expect(queryByText(/Ramen Ya ·/)).toBeNull();
  });

  it('reports a failure without losing the page', async () => {
    choices.chooseOption.mockRejectedValue(new Error('offline'));
    const { getByTestId } = await renderStep();
    await act(async () => fireEvent.press(getByTestId('option-pizza')));
    expect(useToastStore.getState().queue[0]).toMatchObject({
      message: 'Impossible d’enregistrer ton choix.',
    });
  });

  it('removes a step after a confirmation', async () => {
    const { getByTestId } = await renderStep();
    fireEvent.press(getByTestId('btn-step-remove'));
    expect(deletePlannedOuting).not.toHaveBeenCalled();
    await act(async () => fireEvent.press(getByTestId('confirm-remove-step-confirm')));
    expect(deletePlannedOuting).toHaveBeenCalledWith('s1');
  });

  it('does not suggest again an idea whose place is decided', async () => {
    setSteps([
      { ...STEP, choice_status: 'decided', title: 'Ramen du coin', question_title: 'Resto' },
    ]);
    const { getByTestId, queryByTestId } = await renderAddition();
    expect(getByTestId('next-idea-Bar')).toBeTruthy();
    expect(queryByTestId('next-idea-Resto')).toBeNull();
  });

  it('a wish the group already has gets my vote instead of a second row', async () => {
    mockUserId = 'bob';
    setSteps([]);
    votes.fetchActivities.mockResolvedValue([wish('a1', 'Resto')]);
    votes.castVote.mockResolvedValue(undefined);
    const { getByTestId } = await renderPage();
    fireEvent.press(getByTestId('ticket-wishes'));
    fireEvent.press(getByTestId('btn-thread-add-wish'));
    fireEvent.changeText(getByTestId('input-idea'), ' resto ');
    await act(async () => fireEvent.press(getByTestId('btn-propose-idea')));
    expect(votes.proposeActivity).not.toHaveBeenCalled();
    expect(votes.castVote).toHaveBeenCalledWith('o1', 'a1', 'bob', 'accepted');
  });

  it('tapping a quick idea twice adds it once', async () => {
    votes.proposeActivity.mockImplementation(async () => {
      votes.fetchActivities.mockResolvedValue([wish('a9', 'Bar')]);
      return wish('a9', 'Bar');
    });
    votes.castVote.mockResolvedValue(undefined);
    const { getByTestId } = await renderAddition();
    await act(async () => {
      fireEvent.press(getByTestId('next-idea-Bar'));
      fireEvent.press(getByTestId('next-idea-Bar'));
    });
    expect(votes.proposeActivity).toHaveBeenCalledTimes(1);
    expect(placeActivity).toHaveBeenCalledTimes(1);
  });

  it('a quick idea is placed even when the wishes cannot be reloaded', async () => {
    setSteps([STEP]);
    votes.proposeActivity.mockImplementation(async () => {
      votes.fetchActivities.mockRejectedValue(new Error('offline'));
      return wish('a9', 'Bar');
    });
    votes.castVote.mockResolvedValue(undefined);
    const { getByTestId } = await renderAddition();
    await act(async () => fireEvent.press(getByTestId('next-idea-Bar')));
    expect(placeActivity).toHaveBeenCalledWith(expect.objectContaining({ activityId: 'a9' }));
  });

  it('offers to retry, and nothing to propose, when the options cannot be loaded', async () => {
    choices.fetchStepChoices.mockRejectedValue(new Error('offline'));
    const { getByTestId, queryByTestId, getByText } = await renderStep();
    expect(getByText('Impossible de charger les propositions.')).toBeTruthy();
    expect(queryByTestId('btn-step-propose')).toBeNull();
    choices.fetchStepChoices.mockResolvedValue(POLL);
    await act(async () => fireEvent.press(getByTestId('btn-step-retry')));
    expect(getByTestId('option-pizza')).toBeTruthy();
  });

  it('two places with the same name are told apart', async () => {
    const at = (id: string, address: string) => ({
      id,
      name: 'Pizza',
      address,
      category: null,
      googlePlaceId: null,
      latitude: null,
      longitude: null,
      isPublic: true,
      isMine: false,
    });
    choices.fetchStepChoices.mockResolvedValue({
      ...POLL,
      options: [option('a', 'Pizza', 'p1'), option('b', 'Pizza', 'p2')],
      places: [at('p1', 'Bastille'), at('p2', 'République')],
    });
    const { getByTestId } = await renderStep();
    expect(getByTestId('option-a')).toHaveTextContent(/Bastille/);
    expect(getByTestId('option-b')).toHaveTextContent(/République/);
  });

  it('« Et après ? » adds a wish left aside after the last step', async () => {
    const { getByTestId } = await renderAddition();
    await act(async () => fireEvent.press(getByTestId('next-wish-a1')));
    expect(placeActivity).toHaveBeenCalledWith(expect.objectContaining({ activityId: 'a1' }));
  });

  it('the hour is hidden until the outing has a date', async () => {
    const { getByTestId } = await renderPage();
    expect(getByTestId('step-row-s1')).toHaveTextContent(/2 propositions/);
    expect(getByTestId('step-row-s1')).not.toHaveTextContent(/\d{2}:\d{2}/);
    act(() =>
      useOutingsStore.setState({ outings: [{ ...OUTING, start_date: '2026-11-14T18:00:00Z' }] }),
    );
    expect(getByTestId('step-row-s1')).toHaveTextContent(/\d{2}:\d{2}/);
  });

  it('the programme shows the organizer which place is left to choose, until it is', async () => {
    const { getByTestId } = await renderPage();
    expect(getByTestId('step-row-s1')).toHaveTextContent(/À choisir/);
    act(() => setSteps([{ ...STEP, choice_status: 'decided', decided_option_id: 'ramen' }]));
    expect(getByTestId('step-row-s1')).not.toHaveTextContent(/À choisir/);
  });
});

describe('OutingThread: live', () => {
  it('reloads the outing (date chosen elsewhere), its steps and choices on a change', async () => {
    await renderPage();
    const refreshOuting = jest.fn();
    useOutingsStore.setState({ refreshOuting });
    choices.fetchStepChoices.mockClear();
    const [, onChange] = choices.subscribeToSteps.mock.calls[0];
    await act(async () => onChange());
    expect(refreshOuting).toHaveBeenCalledWith('o1');
    expect(choices.fetchStepChoices).toHaveBeenCalledWith('o1');
  });
});

describe('OutingThread: map', () => {
  it('is hidden without a known position, and opens in full page otherwise', async () => {
    const { queryByTestId, getByTestId } = await renderPage();
    fireEvent.press(getByTestId('ticket-wishes'));
    expect(queryByTestId('outing-map')).toBeNull();

    act(() =>
      useStepChoicesStore.setState({
        choicesByOutingId: {
          o1: {
            ...POLL,
            places: [
              {
                id: 'p1',
                name: 'Ramen Ya',
                address: null,
                category: 'resto',
                googlePlaceId: null,
                latitude: 48.85,
                longitude: 2.35,
                isPublic: true,
                isMine: false,
              },
            ],
          },
        },
      }),
    );
    expect(getByTestId('btn-open-map')).toHaveTextContent(/Voir la carte · 1 lieu$/);
    fireEvent.press(getByTestId('btn-open-map'));
    const page = within(getByTestId('outing-map-page'));
    fireEvent.press(page.getByLabelText('Sélectionner Ramen Ya'));
    expect(getByTestId('outing-map-selected')).toHaveTextContent('Ramen Ya');
  });
});

describe('OutingHub: answer of an invitee', () => {
  beforeEach(() => {
    mockUserId = 'charlie';
    setSteps([STEP]);
  });

  it('reads the ticket of the group before answering, without acting on it', async () => {
    const { getByTestId, queryByTestId } = await renderPage();
    expect(getByTestId('hub-title')).toHaveTextContent('Samedi');
    expect(getByTestId('live-status')).toHaveTextContent('ALICE t’invite');
    expect(getByTestId('step-row-s1')).not.toHaveTextContent(/À voter|À choisir/);
    for (const id of ['btn-group-menu', 'ticket-add', 'thread-next', 'step-hour-s1']) {
      expect(queryByTestId(id)).toBeNull();
    }
    fireEvent.press(getByTestId('ticket-s1'));
    fireEvent.press(getByTestId('option-ramen'));
    expect(choices.chooseOption).not.toHaveBeenCalled();
    expect(queryByTestId('btn-step-propose')).toBeNull();
  });

  it('says which of the proposed days suit, with the answer', async () => {
    scheduling.fetchOutingDays.mockResolvedValue(['2099-11-14', '2099-11-15']);
    scheduling.fetchAvailabilities.mockResolvedValue([
      { userId: 'alice', day: '2099-11-15', start: '12:00', end: '14:00' },
    ]);
    const { getByTestId } = await renderPage();
    fireEvent.press(getByTestId('guest-day-2099-11-15'));
    await act(async () => fireEvent.press(getByTestId('answer-accepted')));
    expect(scheduling.respondToInvitation).toHaveBeenCalledWith('o1', 'accepted', [
      { day: '2099-11-15', start: '12:00', end: '14:00' },
    ]);
  });

  it('answers in one tap, then takes part on the ticket', async () => {
    const { getByTestId, queryByTestId } = await renderPage();
    scheduling.fetchMembers.mockResolvedValue([
      member('alice', 'accepted'),
      member('charlie', 'accepted'),
    ]);
    await act(async () => fireEvent.press(getByTestId('answer-accepted')));
    expect(scheduling.respondToInvitation).toHaveBeenCalledWith('o1', 'accepted', []);
    expect(getByTestId('answer-stamp')).toBeTruthy();
    await waitFor(() => expect(getByTestId('btn-group-menu')).toBeTruthy(), { timeout: 3000 });
    expect(queryByTestId('answer-accepted')).toBeNull();
    expect(getByTestId('step-row-s1')).toHaveTextContent(/À voter/);
  });

  it('can still come after having declined', async () => {
    scheduling.fetchMembers.mockResolvedValue([
      member('alice', 'accepted'),
      member('charlie', 'declined'),
    ]);
    const { getByTestId, queryByTestId } = await renderPage();
    expect(getByTestId('answer-accepted')).toHaveTextContent('Finalement, je viens');
    expect(queryByTestId('answer-declined')).toBeNull();
  });

  it('a failed answer is reported and can be sent again', async () => {
    scheduling.respondToInvitation.mockRejectedValue(new Error('offline'));
    const { getByTestId } = await renderPage();
    await act(async () => fireEvent.press(getByTestId('answer-maybe')));
    expect(useToastStore.getState().queue[0].message).toMatch(/Impossible d’enregistrer/);
    expect(getByTestId('answer-maybe')).toBeEnabled();
  });
});
