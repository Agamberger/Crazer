import React from 'react';
import { BackHandler } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { useFriendsStore, UserSearchResult } from '@/features/profil';
import { useToastStore } from '@/shared/store/useToastStore';
import { CreateOutingScreen, CreateOutingScreenProps } from '../components/hub/CreateOutingScreen';
import { useActivityVotesStore } from '../store/useActivityVotesStore';
import { useOutingSchedulingStore } from '../store/useOutingSchedulingStore';

jest.mock('@/shared/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'alice' } }),
}));

const friend = (id: string, fullName: string): UserSearchResult => ({
  id,
  fullName,
  email: null,
  avatarUrl: null,
  friendshipStatus: 'accepted',
});

const SATURDAY = '2027-01-09';

describe('CreateOutingScreen', () => {
  const createOutingWithInvites = jest.fn();
  const inviteFriends = jest.fn();
  const proposeWishes = jest.fn();
  const onCreated = jest.fn();
  const onClose = jest.fn();

  const renderScreen = (props: Partial<CreateOutingScreenProps> = {}) =>
    render(<CreateOutingScreen onCreated={onCreated} onClose={onClose} {...props} />);

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2027, 0, 5, 10), doNotFake: ['nextTick', 'setImmediate'] });
    jest.clearAllMocks();
    useToastStore.getState().clear();
    createOutingWithInvites.mockResolvedValue('o1');
    inviteFriends.mockResolvedValue(1);
    proposeWishes.mockResolvedValue({ addedIds: [], failed: [] });
    useOutingSchedulingStore.setState({ createOutingWithInvites, inviteFriends });
    useActivityVotesStore.setState({ proposeWishes });
    useFriendsStore.setState({
      friends: [friend('bob', 'Bob Martin'), friend('ines', 'Inès Roy')],
      isLoading: false,
      error: null,
      fetchFriendsList: jest.fn().mockResolvedValue(undefined),
    });
  });

  afterEach(() => jest.useRealTimers());

  it('goes from who and when to the wishes, then sends the invitation last', async () => {
    const { getByTestId, getByText, queryByTestId } = renderScreen();
    expect(getByTestId('wizard-progress')).toHaveTextContent('Étape 1/2');

    fireEvent.press(getByTestId('friend-bob'));
    expect(getByTestId('friend-bob').props.accessibilityState).toEqual({ checked: true });
    fireEvent.press(getByTestId('day-cell-9'));
    fireEvent.press(getByTestId(`moment-${SATURDAY}-evening`));
    fireEvent.press(getByText('Continuer'));

    expect(getByTestId('wizard-progress')).toHaveTextContent('Étape 2/2');
    fireEvent.press(getByTestId('wish-Resto'));
    fireEvent.changeText(getByTestId('input-wish'), 'Karaoké');
    fireEvent.press(getByTestId('btn-add-wish'));
    fireEvent.press(getByText('Voir l’invitation'));

    expect(queryByTestId('wizard-progress')).toBeNull();
    expect(getByTestId('input-outing-name').props.value).toBe('Samedi soir');
    expect(getByTestId('invitation-recipients')).toHaveTextContent('Pour Bob Martin');
    expect(getByText('Resto, Karaoké')).toBeTruthy();
    // Nothing is saved nor sent before the explicit button.
    expect(createOutingWithInvites).not.toHaveBeenCalled();
    expect(inviteFriends).not.toHaveBeenCalled();

    fireEvent.press(getByText('Inviter 1 ami'));
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith('o1'));

    expect(createOutingWithInvites).toHaveBeenCalledWith({
      title: 'Samedi soir',
      outingType: null,
      days: [SATURDAY],
      slots: { [SATURDAY]: { start: '18:00', end: '23:00' } },
      inviteeIds: [],
    });
    expect(proposeWishes).toHaveBeenCalledWith('o1', 'alice', [
      { title: 'Resto', placeId: null },
      { title: 'Karaoké', placeId: null },
    ]);
    expect(inviteFriends).toHaveBeenCalledWith({ id: 'o1', created_by: 'alice' }, ['bob']);
    expect(proposeWishes.mock.invocationCallOrder[0]).toBeLessThan(
      inviteFriends.mock.invocationCallOrder[0],
    );
  });

  it('never blocks: an outing can be created without friend, day nor wish', async () => {
    const { getByText, getByTestId } = renderScreen();
    fireEvent.press(getByText('Continuer sans amis'));
    fireEvent.press(getByText('Continuer'));
    // The name is always shown before the outing is created.
    expect(getByTestId('input-outing-name').props.value).toBe('Sortie entre amis');
    fireEvent.press(getByText('Créer la sortie'));

    await waitFor(() => expect(onCreated).toHaveBeenCalledWith('o1'));
    expect(createOutingWithInvites).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Sortie entre amis', days: [], slots: {} }),
    );
    expect(proposeWishes).not.toHaveBeenCalled();
    expect(inviteFriends).not.toHaveBeenCalled();
  });

  it('can create the outing without inviting the chosen friends yet', async () => {
    const { getByTestId } = renderScreen();
    fireEvent.press(getByTestId('friend-bob'));
    fireEvent.press(getByTestId('btn-creation-next'));
    fireEvent.press(getByTestId('btn-creation-next'));
    fireEvent.changeText(getByTestId('input-outing-name'), '  ');
    fireEvent.press(getByTestId('btn-create-outing'));

    await waitFor(() => expect(onCreated).toHaveBeenCalledWith('o1'));
    expect(inviteFriends).not.toHaveBeenCalled();
    // An emptied name falls back to the suggestion.
    expect(createOutingWithInvites.mock.calls[0][0].title).toBe('Sortie entre amis');
  });

  it('keeps the draft when going back, and closes from the first step', () => {
    const { getByTestId } = renderScreen();
    fireEvent.press(getByTestId('friend-bob'));
    fireEvent.press(getByTestId('btn-creation-next'));
    fireEvent.press(getByTestId('wish-Bar'));
    fireEvent.press(getByTestId('btn-wizard-back'));
    expect(getByTestId('friend-bob').props.accessibilityState).toEqual({ checked: true });
    fireEvent.press(getByTestId('btn-creation-next'));
    expect(getByTestId('wish-Bar').props.accessibilityState.selected).toBe(true);

    fireEvent.press(getByTestId('btn-wizard-back'));
    fireEvent.press(getByTestId('btn-wizard-back'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('searches the general wishes without accents', () => {
    const { getByTestId, queryByTestId } = renderScreen();
    fireEvent.press(getByTestId('btn-creation-next'));
    fireEvent.changeText(getByTestId('input-wish'), 'cine');
    expect(getByTestId('wish-Ciné')).toBeTruthy();
    expect(queryByTestId('wish-Bar')).toBeNull();
    expect(queryByTestId('btn-add-wish')).toBeNull();
  });

  it('keeps a wish typed without pressing « Ajouter »', async () => {
    const { getByTestId } = renderScreen();
    fireEvent.press(getByTestId('btn-creation-next'));
    fireEvent.changeText(getByTestId('input-wish'), 'Karaoké');
    fireEvent.press(getByTestId('btn-creation-next'));
    expect(getByTestId('invitation-preview')).toHaveTextContent(/Karaoké/);

    fireEvent.press(getByTestId('btn-wizard-back'));
    fireEvent.changeText(getByTestId('input-wish'), 'resto');
    fireEvent.press(getByTestId('btn-creation-next'));
    fireEvent.press(getByTestId('btn-create-outing'));
    await waitFor(() => expect(onCreated).toHaveBeenCalled());
    expect(proposeWishes.mock.calls[0][2].map((w: { title: string }) => w.title)).toEqual([
      'Karaoké',
      'Resto',
    ]);
  });

  it('asks about a typed text that may only be a search', () => {
    const { getByTestId, queryByTestId } = renderScreen();
    fireEvent.press(getByTestId('btn-creation-next'));
    fireEvent.changeText(getByTestId('input-wish'), 'Port');
    fireEvent.press(getByTestId('btn-creation-next'));
    expect(getByTestId('invitation-leftover')).toHaveTextContent(/« Port » n’est pas dans/);

    fireEvent.press(getByTestId('btn-add-leftover'));
    expect(getByTestId('invitation-preview')).toHaveTextContent(/Port/);
    expect(queryByTestId('invitation-leftover')).toBeNull();
  });

  it('« done » ticks the matching idea instead of saving the raw text', () => {
    const { getByTestId, queryByTestId } = renderScreen();
    fireEvent.press(getByTestId('btn-creation-next'));
    fireEvent.changeText(getByTestId('input-wish'), 'cin');
    fireEvent(getByTestId('input-wish'), 'submitEditing');
    expect(queryByTestId('wish-cin')).toBeNull();
    expect(getByTestId('wish-Ciné').props.accessibilityState.selected).toBe(false);

    fireEvent.changeText(getByTestId('input-wish'), 'cine');
    fireEvent(getByTestId('input-wish'), 'submitEditing');
    fireEvent.press(getByTestId('btn-creation-next'));
    expect(getByTestId('invitation-preview')).toHaveTextContent(/Ciné/);
  });

  it('an unticked place can be ticked again, still linked to the map', async () => {
    const { getByTestId } = renderScreen({ place: { id: 'p1', name: 'Burger Gourmet' } });
    fireEvent.press(getByTestId('btn-creation-next'));
    fireEvent.press(getByTestId('wish-Burger Gourmet'));
    expect(getByTestId('wish-Burger Gourmet').props.accessibilityState.selected).toBe(false);
    fireEvent.press(getByTestId('wish-Burger Gourmet'));
    fireEvent.press(getByTestId('btn-creation-next'));
    fireEvent.press(getByTestId('btn-create-outing'));
    await waitFor(() =>
      expect(proposeWishes).toHaveBeenCalledWith('o1', 'alice', [
        { title: 'Burger Gourmet', placeId: 'p1' },
      ]),
    );
  });

  it('only invites the people who are still friends', async () => {
    const { getByTestId, getByText } = renderScreen();
    fireEvent.press(getByTestId('friend-bob'));
    fireEvent.press(getByTestId('friend-ines'));
    act(() => useFriendsStore.setState({ friends: [friend('ines', 'Inès Roy')] }));
    fireEvent.press(getByTestId('btn-creation-next'));
    fireEvent.press(getByTestId('btn-creation-next'));
    fireEvent.press(getByText('Inviter 1 ami'));
    await waitFor(() =>
      expect(inviteFriends).toHaveBeenCalledWith({ id: 'o1', created_by: 'alice' }, ['ines']),
    );
  });

  it('offers to retry when the friends could not be loaded', async () => {
    const fetchFriendsList = jest.fn(async () => {
      useFriendsStore.setState({ error: 'network', isLoading: false });
    });
    useFriendsStore.setState({ friends: [], fetchFriendsList });
    const { findByText, getByText, queryByText } = renderScreen();
    expect(queryByText('Pas encore d’amis')).toBeNull();
    expect(await findByText('Impossible de charger tes amis')).toBeTruthy();
    expect(queryByText('Pas encore d’amis')).toBeNull();

    fetchFriendsList.mockImplementation(async () => {
      useFriendsStore.setState({ friends: [friend('bob', 'Bob')], error: null });
    });
    fireEvent.press(getByText('Réessayer'));
    expect(await findByText('Bob')).toBeTruthy();
  });

  it('cannot be left while saving, and does not navigate once closed', async () => {
    let finish: (id: string) => void = () => undefined;
    createOutingWithInvites.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { getByTestId, unmount } = renderScreen();
    fireEvent.press(getByTestId('friend-bob'));
    fireEvent.press(getByTestId('btn-creation-next'));
    fireEvent.press(getByTestId('btn-creation-next'));
    fireEvent.press(getByTestId('btn-send-invitation'));
    expect(getByTestId('btn-wizard-back').props.accessibilityState.disabled).toBe(true);

    unmount();
    await act(async () => finish('o1'));
    await waitFor(() => expect(inviteFriends).toHaveBeenCalled());
    await act(async () => undefined);
    expect(onCreated).not.toHaveBeenCalled();
  });

  it('the Android back button goes back one step without losing the draft', () => {
    type BackHandlerCallback = Parameters<typeof BackHandler.addEventListener>[1];
    const handlers: BackHandlerCallback[] = [];
    const spy = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, handler) => {
      handlers.push(handler);
      return { remove: () => handlers.splice(handlers.indexOf(handler), 1) };
    });
    const pressBack = () => {
      let handled: boolean | null | undefined;
      act(() => {
        handled = handlers[handlers.length - 1]?.({} as Parameters<BackHandlerCallback>[0]);
      });
      return handled;
    };
    const { getByTestId } = renderScreen();
    fireEvent.press(getByTestId('friend-bob'));
    fireEvent.press(getByTestId('btn-creation-next'));
    expect(pressBack()).toBe(true);
    expect(getByTestId('friend-bob').props.accessibilityState).toEqual({ checked: true });
    // On the first step the system closes the screen.
    expect(pressBack()).toBeFalsy();
    spy.mockRestore();
  });

  it('turns the place of the map into the name and the first wish', async () => {
    const { getByTestId } = renderScreen({ place: { id: 'p1', name: 'Burger Gourmet' } });
    fireEvent.press(getByTestId('btn-creation-next'));
    expect(getByTestId('wish-Burger Gourmet').props.accessibilityState.selected).toBe(true);
    fireEvent.press(getByTestId('btn-creation-next'));
    fireEvent.press(getByTestId('btn-create-outing'));

    await waitFor(() => expect(onCreated).toHaveBeenCalledWith('o1'));
    expect(createOutingWithInvites.mock.calls[0][0].title).toBe('Burger Gourmet');
    expect(proposeWishes).toHaveBeenCalledWith('o1', 'alice', [
      { title: 'Burger Gourmet', placeId: 'p1' },
    ]);
  });

  it('opens the created outing with a warning when a wish or the invitations failed', async () => {
    proposeWishes.mockResolvedValue({ addedIds: [], failed: ['Bar'] });
    inviteFriends.mockRejectedValue(new Error('network'));
    const { getByTestId } = renderScreen();
    fireEvent.press(getByTestId('friend-bob'));
    fireEvent.press(getByTestId('btn-creation-next'));
    fireEvent.press(getByTestId('wish-Bar'));
    fireEvent.press(getByTestId('btn-creation-next'));
    fireEvent.press(getByTestId('btn-send-invitation'));

    await waitFor(() => expect(onCreated).toHaveBeenCalledWith('o1'));
    const messages = useToastStore
      .getState()
      .queue.map(({ tone, message }) => `${tone}:${message}`);
    expect(messages).toEqual([
      expect.stringMatching(/^warning:.*Bar/),
      expect.stringMatching(/^warning:.*invitations/),
    ]);
  });

  it('keeps the draft and reports the error when the creation fails', async () => {
    createOutingWithInvites.mockRejectedValue(new Error('network'));
    const { getByTestId } = renderScreen({ initialTitle: 'Bowling' });
    fireEvent.press(getByTestId('btn-creation-next'));
    fireEvent.press(getByTestId('wish-Bar'));
    fireEvent.press(getByTestId('btn-creation-next'));
    fireEvent.press(getByTestId('btn-create-outing'));

    await waitFor(() => expect(useToastStore.getState().queue[0]?.tone).toBe('error'));
    expect(onCreated).not.toHaveBeenCalled();
    expect(getByTestId('input-outing-name').props.value).toBe('Bowling');
    expect(getByTestId('invitation-preview')).toHaveTextContent(/Bar/);
  });

  it('shows the friend search from six friends on', () => {
    const { queryByTestId, unmount } = renderScreen();
    expect(queryByTestId('input-friend-search')).toBeNull();
    unmount();

    const names = ['Bob', 'Inès', 'Malik', 'Nour', 'Tom', 'Léa'];
    useFriendsStore.setState({ friends: names.map((name) => friend(name, name)) });
    const { getByTestId, queryByTestId: query, getByText } = renderScreen();
    fireEvent.changeText(getByTestId('input-friend-search'), 'lea');
    expect(getByTestId('friend-Léa')).toBeTruthy();
    expect(query('friend-Bob')).toBeNull();
    fireEvent.changeText(getByTestId('input-friend-search'), 'zzz');
    expect(getByText('Aucun ami à ce nom.')).toBeTruthy();
  });
});
