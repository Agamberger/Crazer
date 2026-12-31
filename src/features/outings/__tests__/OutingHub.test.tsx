import React from 'react';
import { act, fireEvent, render, waitFor, within } from '@testing-library/react-native';
import { useFriendGroupsStore, useFriendsStore } from '@/features/profil';
import { useToastStore } from '@/shared/store/useToastStore';
import { OutingRow } from '@/shared/types';
import { OutingHub } from '../components/hub/OutingHub';
import { outingSchedulingService } from '../services/outingSchedulingService';
import { stepChoicesService } from '../services/stepChoicesService';
import { useActivityVotesStore } from '../store/useActivityVotesStore';
import { useOutingAnswersStore } from '../store/useOutingAnswersStore';
import { useOutingSchedulingStore } from '../store/useOutingSchedulingStore';
import { useOutingsStore } from '../store/useOutingsStore';
import { OutingMember } from '../types/scheduling';

jest.setTimeout(20000);

jest.mock('@/shared/lib/supabase', () => ({ supabase: {} }));

let mockUserId = 'alice';
jest.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: mockUserId } }),
}));

jest.mock('../services/outingSchedulingService', () => ({
  outingSchedulingService: {
    fetchOutingDays: jest.fn(),
    fetchAvailabilities: jest.fn(),
    fetchMembers: jest.fn(),
    inviteToOuting: jest.fn(),
    remindGuest: jest.fn(),
    respondToInvitation: jest.fn(),
    subscribeToOutingScheduling: jest.fn(() => jest.fn()),
  },
}));

jest.mock('../services/activityVotesService', () => ({
  activityVotesService: { subscribeToActivities: jest.fn(() => jest.fn()) },
}));

jest.mock('../services/stepChoicesService', () => ({
  stepChoicesService: {
    fetchStepChoices: jest.fn(),
    subscribeToSteps: jest.fn(() => jest.fn()),
  },
}));

const service = outingSchedulingService as jest.Mocked<typeof outingSchedulingService>;

const OUTING: OutingRow = {
  id: 'o1',
  title: 'Glouglou',
  description: null,
  start_date: null,
  created_by: 'alice',
  status: 'draft',
  cover_image: null,
  guests_can_edit: true,
  guests_can_choose_day: false,
  guests_can_invite: false,
  outing_type: 'one_day',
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

const updateOuting = jest.fn();
const fetchAnswers = jest.fn();
const fetchActivities = jest.fn();
const fetchFriendsList = jest.fn();
const onClose = jest.fn();

const onOpenPlanning = jest.fn();

const renderHub = () =>
  render(
    <OutingHub
      outingId="o1"
      onClose={onClose}
      onOpenPlanning={onOpenPlanning}
      onRepeat={jest.fn()}
    />,
  );

type Hub = ReturnType<typeof renderHub>;

/** The outing is loaded, then its menu is opened. */
const openMenu = async ({ findByTestId }: Hub) =>
  fireEvent.press(await findByTestId('btn-group-menu'));

/** « Avec » of the ticket, then its details for a member (the organizer has them there). */
const openWho = async ({ findByTestId, getByTestId }: Hub) => {
  fireEvent.press(await findByTestId('ticket-who'));
  if (mockUserId !== 'alice') fireEvent.press(getByTestId('hub-row-who'));
};

beforeEach(() => {
  jest.clearAllMocks();
  useToastStore.getState().clear();
  mockUserId = 'alice';
  useFriendGroupsStore.setState({ groups: [], fetchGroups: jest.fn(async () => undefined) });
  useOutingSchedulingStore.setState(useOutingSchedulingStore.getInitialState(), true);
  useOutingsStore.setState({
    outings: [OUTING],
    updateOuting,
    fetchOutingById: jest.fn(),
    fetchPlannedOutings: jest.fn(),
  });
  useOutingAnswersStore.setState({ answersByOutingId: {}, fetchAnswers });
  useActivityVotesStore.setState({ activitiesByOutingId: {}, fetchActivities });
  useFriendsStore.setState({
    friends: [
      { id: 'bob', email: null, fullName: 'Bob', avatarUrl: null, friendshipStatus: 'accepted' },
      { id: 'dave', email: null, fullName: 'Dave', avatarUrl: null, friendshipStatus: 'accepted' },
    ],
    isLoading: false,
    fetchFriendsList,
  });
  jest
    .mocked(stepChoicesService.fetchStepChoices)
    .mockResolvedValue({ options: [], choices: [], places: [] });
  service.fetchOutingDays.mockResolvedValue(['2026-11-14', '2026-11-15']);
  service.fetchAvailabilities.mockResolvedValue([
    { userId: 'alice', day: '2026-11-14', start: '18:00', end: '23:00' },
  ]);
  service.fetchMembers.mockResolvedValue([member('alice', 'accepted'), member('bob', 'invited')]);
});

describe('OutingHub: loading failure', () => {
  it('never says that an outing is called off because its members could not be loaded', async () => {
    useOutingsStore.setState({ outings: [{ ...OUTING, status: 'planned' }] });
    service.fetchMembers.mockRejectedValueOnce(new Error('offline'));
    const { findByText, getByText, getByTestId, queryByText, findByTestId } = renderHub();

    expect(await findByText('Impossible de charger la sortie')).toBeTruthy();
    expect(queryByText('Sortie annulée')).toBeNull();
    expect(queryByText('offline')).toBeNull();

    fireEvent.press(getByText('Réessayer'));
    expect(await findByTestId('vote-calendar')).toBeTruthy();
    expect(getByTestId('hub-title')).toHaveTextContent('Glouglou');
  });

  it('brings the whole outing back when it is loaded again, not only its members', async () => {
    const fetchPlannedOutings = jest.fn();
    const refreshOuting = jest.fn();
    useOutingsStore.setState({ fetchPlannedOutings, refreshOuting });
    service.fetchMembers.mockRejectedValueOnce(new Error('offline'));
    const { findByText, findByTestId } = renderHub();
    const retry = await findByText('Réessayer');
    const reloaded = [fetchPlannedOutings, refreshOuting, fetchActivities, fetchAnswers];
    reloaded.forEach((load) => load.mockClear());

    fireEvent.press(retry);
    expect(await findByTestId('vote-calendar')).toBeTruthy();
    reloaded.forEach((load) => expect(load).toHaveBeenCalledWith('o1'));
  });

  it('waits for the steps when it is loaded again, instead of showing a ticket without them', async () => {
    let giveSteps: (steps: []) => void = jest.fn();
    const fetchPlannedOutings = jest.fn().mockResolvedValueOnce([]);
    useOutingsStore.setState({ fetchPlannedOutings });
    service.fetchMembers.mockRejectedValueOnce(new Error('offline'));
    const { findByText, findByTestId, queryByTestId } = renderHub();
    const retry = await findByText('Réessayer');

    fetchPlannedOutings.mockReturnValueOnce(new Promise((resolve) => (giveSteps = resolve)));
    await act(async () => fireEvent.press(retry));
    expect(queryByTestId('hub-title')).toBeNull();
    await act(async () => giveSteps([]));
    expect(await findByTestId('hub-title')).toBeTruthy();
  });
});

describe('OutingHub', () => {
  it('shows who comes, the days and the wishes on one ticket', async () => {
    const { getByTestId, findByTestId, getByText } = renderHub();

    expect(await findByTestId('vote-calendar')).toBeTruthy();
    expect(getByTestId('hub-title')).toHaveTextContent('Glouglou');
    expect(getByTestId('ticket-who')).toHaveTextContent(/1\/2/);
    fireEvent.press(getByTestId('ticket-wishes'));
    expect(getByText('On fait quoi ?')).toBeTruthy();
    expect(fetchAnswers).toHaveBeenCalledWith('o1');
    expect(fetchActivities).toHaveBeenCalledWith('o1');
  });

  it('reloads the outing itself when it gets the focus: it may have changed since the list', async () => {
    const refreshOuting = jest.fn();
    useOutingsStore.setState({ refreshOuting });
    renderHub();
    await waitFor(() => expect(refreshOuting).toHaveBeenCalledWith('o1'));
  });

  it('se ferme depuis l’en-tête', () => {
    const { getByTestId } = renderHub();
    fireEvent.press(getByTestId('btn-hub-close'));
    expect(onClose).toHaveBeenCalled();
  });

  it('l’organisateur supprime la sortie après confirmation, quel que soit son statut', async () => {
    const deleteOuting = jest.fn().mockResolvedValue(true);
    useOutingsStore.setState({ outings: [{ ...OUTING, status: 'cancelled' }], deleteOuting });
    const { getByTestId, queryByTestId, findByTestId } = renderHub();
    expect(queryByTestId('confirm-delete-outing-confirm')).toBeNull();

    fireEvent.press(await findByTestId('btn-hub-delete'));
    expect(deleteOuting).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.press(getByTestId('confirm-delete-outing-confirm'));
    });

    expect(deleteOuting).toHaveBeenCalledWith('o1');
    expect(onClose).toHaveBeenCalled();
  });

  it('garde la sortie ouverte si la suppression échoue', async () => {
    const deleteOuting = jest.fn().mockResolvedValue(false);
    useOutingsStore.setState({ deleteOuting });
    const hub = renderHub();
    const { getByTestId } = hub;
    await openMenu(hub);
    fireEvent.press(getByTestId('btn-hub-delete'));
    await act(async () => {
      fireEvent.press(getByTestId('confirm-delete-outing-confirm'));
    });
    expect(deleteOuting).toHaveBeenCalledWith('o1');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('un membre non organisateur ne voit pas le bouton de suppression', () => {
    mockUserId = 'bob';
    const { queryByTestId } = renderHub();
    expect(queryByTestId('btn-hub-delete')).toBeNull();
  });

  it('Quand ? ouvre le panneau des jours et des dispos', async () => {
    const { getByTestId, findByTestId } = renderHub();
    await waitFor(() => expect(service.fetchMembers).toHaveBeenCalled());
    fireEvent.press(getByTestId('hub-row-when'));
    expect(await findByTestId('when-calendar')).toBeTruthy();
    expect(getByTestId('my-slot-2026-11-14-start')).toBeTruthy();
  });

  it('renomme la sortie quand le champ perd le focus', async () => {
    updateOuting.mockResolvedValue({ ...OUTING, title: 'Bowling' });
    const hub = renderHub();
    const { getByTestId } = hub;
    await openMenu(hub);
    fireEvent.changeText(getByTestId('hub-title-input'), ' Bowling ');
    await act(async () => {
      fireEvent(getByTestId('hub-title-input'), 'blur');
    });
    expect(updateOuting).toHaveBeenCalledWith('o1', { title: 'Bowling' });
  });

  it('remet l’ancien nom si le renommage échoue ou si le nom est vide', async () => {
    updateOuting.mockResolvedValue(null);
    const hub = renderHub();
    const { getByTestId } = hub;
    await openMenu(hub);
    fireEvent.changeText(getByTestId('hub-title-input'), '   ');
    await act(async () => {
      fireEvent(getByTestId('hub-title-input'), 'blur');
    });
    expect(updateOuting).not.toHaveBeenCalled();
    expect(getByTestId('hub-title-input').props.value).toBe('Glouglou');
  });

  it('un membre voit le nom sans pouvoir le modifier', async () => {
    mockUserId = 'bob';
    const { findByTestId, queryByTestId } = renderHub();
    expect(await findByTestId('hub-title')).toHaveTextContent('Glouglou');
    expect(queryByTestId('hub-title-input')).toBeNull();
  });

  it('Qui ? : l’organisateur voit les membres et invite un ami qui n’est pas encore invité', async () => {
    service.inviteToOuting.mockResolvedValue(1);
    const hub = renderHub();
    const { getByTestId, queryByTestId, findByTestId } = hub;
    await waitFor(() => expect(service.fetchMembers).toHaveBeenCalled());

    await openWho(hub);
    const people = within(await findByTestId('members-grid'));
    expect(people.getByLabelText('BOB : En attente, relancer')).toBeTruthy();
    expect(queryByTestId('friend-bob')).toBeNull();

    fireEvent.press(getByTestId('friend-dave'));
    await act(async () => {
      fireEvent.press(getByTestId('btn-hub-invite'));
    });

    expect(service.inviteToOuting).toHaveBeenCalledWith('o1', ['dave']);
    expect(getByTestId('hub-invite-feedback')).toHaveTextContent(/Invitation envoyée à 1 ami\./);
  });

  it('Qui ? : un échec d’invitation est affiché dans le panneau', async () => {
    service.inviteToOuting.mockRejectedValue(new Error('only the organizer can invite'));
    const hub = renderHub();
    const { getByTestId } = hub;
    await waitFor(() => expect(service.fetchMembers).toHaveBeenCalled());
    await openWho(hub);
    fireEvent.press(getByTestId('friend-dave'));
    await act(async () => {
      fireEvent.press(getByTestId('btn-hub-invite'));
    });
    expect(getByTestId('hub-invite-feedback')).toHaveTextContent(
      /Impossible d’envoyer les invitations/,
    );
  });

  it('Qui ? : un groupe n’invite que ceux qui ne le sont pas encore, sans pouvoir le modifier', async () => {
    service.inviteToOuting.mockResolvedValue(1);
    useFriendGroupsStore.setState({
      groups: [{ id: 'g1', name: 'Les colocs', memberIds: ['bob', 'dave'] }],
    });
    const hub = renderHub();
    const { getByTestId, queryByTestId } = hub;
    await waitFor(() => expect(service.fetchMembers).toHaveBeenCalled());
    await openWho(hub);
    fireEvent.changeText(getByTestId('input-friend-search'), 'coloc');
    expect(queryByTestId('members-grid')).toBeNull();
    fireEvent.press(getByTestId('friend-group-g1'));
    expect(getByTestId('members-grid')).toBeTruthy();
    expect(queryByTestId('btn-edit-group')).toBeNull();
    await act(async () => {
      fireEvent.press(getByTestId('btn-hub-invite'));
    });
    expect(service.inviteToOuting).toHaveBeenCalledWith('o1', ['dave']);
  });

  it('Qui ? : propose de réessayer quand les amis ne se chargent pas', async () => {
    useFriendsStore.setState({ friends: [], error: 'network' });
    const hub = renderHub();
    await waitFor(() => expect(service.fetchMembers).toHaveBeenCalled());
    await openWho(hub);
    expect(await hub.findByText('Impossible de charger tes amis')).toBeTruthy();
    expect(hub.getByTestId('members-grid')).toBeTruthy();
  });

  it('Qui ? : l’organisateur relance un invité, une fois par jour', async () => {
    service.remindGuest.mockResolvedValue();
    const hub = renderHub();
    await waitFor(() => expect(service.fetchMembers).toHaveBeenCalled());
    await openWho(hub);
    const bob = () => hub.getByTestId('group-person-bob');
    expect(bob()).toHaveAccessibleName(/En attente, relancer/);
    expect(hub.getByText(/Touche un ami en attente/)).toBeTruthy();

    service.fetchMembers.mockResolvedValue([
      member('alice', 'accepted'),
      { ...member('bob', 'invited'), remindedAt: new Date().toISOString() },
    ]);
    await act(async () => fireEvent.press(bob()));
    expect(service.remindGuest).toHaveBeenCalledWith('o1', 'bob');
    expect(bob()).toHaveTextContent(/Rappel envoyé/);
    await act(async () => fireEvent.press(bob()));
    expect(service.remindGuest).toHaveBeenCalledTimes(1);
    expect(useToastStore.getState().queue[0].message).toMatch(/^Rappel envoyé à Bob/i);
  });

  it('Qui ? : un rappel refusé est signalé', async () => {
    service.remindGuest.mockRejectedValue(new Error('boom'));
    const hub = renderHub();
    await waitFor(() => expect(service.fetchMembers).toHaveBeenCalled());
    await openWho(hub);
    await act(async () => fireEvent.press(hub.getByTestId('group-person-bob')));
    expect(useToastStore.getState().queue[0].message).toMatch(/Impossible d’envoyer un rappel/);
    expect(hub.getByTestId('group-person-bob')).toHaveAccessibleName(/relancer/);
  });

  it('Qui ? : un membre ne peut pas inviter', async () => {
    mockUserId = 'bob';
    const { getByTestId, queryByText } = renderHub();
    await waitFor(() => expect(service.fetchMembers).toHaveBeenCalled());
    fireEvent.press(getByTestId('hub-row-who'));
    expect(queryByText('À inviter')).toBeNull();
    expect(queryByText(/relancer/)).toBeNull();
  });

  it('Qui ? : l’organisateur n’a pas de réponse à donner', async () => {
    const hub = renderHub();
    const { queryByTestId } = hub;
    await waitFor(() => expect(service.fetchMembers).toHaveBeenCalled());
    await openWho(hub);
    expect(queryByTestId('my-answer-accepted')).toBeNull();
  });

  it('Qui ? : un invité en attente accepte depuis le panneau', async () => {
    mockUserId = 'bob';
    service.respondToInvitation.mockResolvedValue();
    const { getByTestId, findByTestId } = renderHub();
    await waitFor(() => expect(service.fetchMembers).toHaveBeenCalled());
    fireEvent.press(getByTestId('hub-row-who'));
    expect(await findByTestId('my-answer-pending')).toBeTruthy();

    await act(async () => {
      fireEvent.press(getByTestId('my-answer-accepted'));
    });

    expect(service.respondToInvitation).toHaveBeenCalledWith('o1', 'accepted', []);
    expect(getByTestId('my-answer-feedback')).toHaveTextContent(/Super, tu viens/);
  });

  it('Qui ? : un membre passe à « peut-être » en gardant ses dispos', async () => {
    mockUserId = 'bob';
    service.fetchMembers.mockResolvedValue([
      member('alice', 'accepted'),
      member('bob', 'accepted'),
    ]);
    service.fetchAvailabilities.mockResolvedValue([
      { userId: 'bob', day: '2026-11-14', start: '19:00', end: '22:00' },
    ]);
    service.respondToInvitation.mockResolvedValue();
    const hub = renderHub();
    const { getByTestId, queryByTestId } = hub;
    await waitFor(() => expect(service.fetchAvailabilities).toHaveBeenCalled());
    await openWho(hub);
    expect(queryByTestId('my-answer-pending')).toBeNull();

    await act(async () => {
      fireEvent.press(getByTestId('my-answer-maybe'));
    });

    expect(service.respondToInvitation).toHaveBeenCalledWith('o1', 'maybe', [
      { day: '2026-11-14', start: '19:00', end: '22:00' },
    ]);
  });

  it('Qui ? : un échec de réponse est affiché dans le panneau', async () => {
    mockUserId = 'bob';
    service.respondToInvitation.mockRejectedValue(new Error('boom'));
    const { getByTestId } = renderHub();
    await waitFor(() => expect(service.fetchMembers).toHaveBeenCalled());
    fireEvent.press(getByTestId('hub-row-who'));
    await act(async () => {
      fireEvent.press(getByTestId('my-answer-declined'));
    });
    expect(getByTestId('my-answer-feedback')).toHaveTextContent(
      /Impossible d’enregistrer ta réponse/,
    );
  });

  it('garde la sortie sélectionnée tant que le hub est ouvert et se désabonne à la fermeture', async () => {
    const unsubscribe = jest.fn();
    service.subscribeToOutingScheduling.mockReturnValue(unsubscribe);
    const { unmount } = renderHub();
    await waitFor(() => expect(service.subscribeToOutingScheduling).toHaveBeenCalled());
    expect(useOutingsStore.getState().selectedOutingId).toBe('o1');

    unmount();
    expect(useOutingsStore.getState().selectedOutingId).toBeNull();
    expect(unsubscribe).toHaveBeenCalled();
  });

  it('ne laisse pas la sélection d’un autre hub à la fermeture', async () => {
    const { unmount } = renderHub();
    await waitFor(() => expect(useOutingsStore.getState().selectedOutingId).toBe('o1'));
    act(() => useOutingsStore.getState().selectOuting('o2'));
    unmount();
    expect(useOutingsStore.getState().selectedOutingId).toBe('o2');
  });

  it('ne charge les amis qu’à l’ouverture de « Qui ? » par l’organisateur', async () => {
    const hub = renderHub();
    await waitFor(() => expect(service.fetchMembers).toHaveBeenCalled());
    expect(fetchFriendsList).not.toHaveBeenCalled();
    await openWho(hub);
    expect(fetchFriendsList).toHaveBeenCalledWith('alice');
  });

  it('Entrée puis perte du focus ne renomment qu’une fois', async () => {
    updateOuting.mockResolvedValue({ ...OUTING, title: 'Bowling' });
    const hub = renderHub();
    const { getByTestId } = hub;
    await openMenu(hub);
    fireEvent.changeText(getByTestId('hub-title-input'), 'Bowling');
    await act(async () => {
      fireEvent(getByTestId('hub-title-input'), 'submitEditing');
      fireEvent(getByTestId('hub-title-input'), 'blur');
    });
    expect(updateOuting).toHaveBeenCalledTimes(1);
  });

  it('affiche un chargement tant que la sortie n’est pas connue', () => {
    useOutingsStore.setState({ outings: [] });
    const { getByText } = renderHub();
    expect(getByText('Chargement de la sortie...')).toBeTruthy();
  });
});
