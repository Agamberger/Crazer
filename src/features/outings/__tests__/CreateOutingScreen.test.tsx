import React from 'react';
import { BackHandler } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { ReactTestInstance } from 'react-test-renderer';
import { useFriendGroupsStore, useFriendsStore, UserSearchResult } from '@/features/profil';
import { useToastStore } from '@/shared/store/useToastStore';
import { CreateOutingScreen, CreateOutingScreenProps } from '../components/hub/CreateOutingScreen';
import { savedAddressesService } from '../services/savedAddressesService';
import { useActivityVotesStore } from '../store/useActivityVotesStore';
import { useOutingsStore } from '../store/useOutingsStore';
import { useOutingSchedulingStore } from '../store/useOutingSchedulingStore';

jest.mock('@/shared/lib/supabase', () => ({ supabase: {} }));
jest.mock('../services/savedAddressesService', () => ({
  savedAddressesService: { fetchMine: jest.fn(), save: jest.fn() },
}));
const mockSearchAddresses = jest.fn();
jest.mock('@/features/carte/services/placeSearch', () => ({
  getPlaceSearchProvider: () => ({ searchAddresses: mockSearchAddresses }),
}));
jest.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'alice', fullName: 'Alice Dupont' } }),
}));

const friend = (id: string, fullName: string): UserSearchResult => ({
  id,
  fullName,
  email: null,
  avatarUrl: null,
  friendshipStatus: 'accepted',
});

const SATURDAY = '2027-01-09';
/** While sending, the creation stays under the animation, hidden from screen readers. */
const HIDDEN = { includeHiddenElements: true };

describe('CreateOutingScreen', () => {
  const createOutingWithInvites = jest.fn();
  const inviteFriends = jest.fn();
  const proposeWishes = jest.fn();
  const updateOuting = jest.fn();
  const setOutingDate = jest.fn();
  const onCreated = jest.fn();
  const onClose = jest.fn();

  /** Plays the whole sending: the ticket torn off, the flight, then the time to read. */
  const waitForOpening = async () => {
    for (let beat = 0; beat < 4; beat += 1) {
      await act(async () => {
        await jest.advanceTimersByTimeAsync(2_000);
      });
    }
    expect(onCreated).toHaveBeenCalledWith('o1');
  };

  /** Animated views only let go of their values once the current task ends. */
  const letAnimationsDetach = () => act(async () => undefined);

  const renderScreen = (props: Partial<CreateOutingScreenProps> = {}) =>
    render(<CreateOutingScreen onCreated={onCreated} onClose={onClose} {...props} />);

  beforeEach(() => {
    jest.useFakeTimers({
      now: new Date(2027, 0, 5, 10),
      doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'],
    });
    jest.clearAllMocks();
    useToastStore.getState().clear();
    createOutingWithInvites.mockResolvedValue('o1');
    jest.mocked(savedAddressesService.fetchMine).mockResolvedValue([]);
    inviteFriends.mockResolvedValue(1);
    proposeWishes.mockResolvedValue({ addedIds: [], failed: [] });
    updateOuting.mockResolvedValue({ id: 'o1' });
    useFriendGroupsStore.setState({ fetchGroups: jest.fn(async () => undefined) });
    setOutingDate.mockResolvedValue({ id: 'o1' });
    useOutingsStore.setState({ updateOuting, setOutingDate });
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

  it('goes from who to when, then to the wishes, then sends the invitation last', async () => {
    const { getByTestId, getByText, getByLabelText } = renderScreen();
    expect(getByTestId('creation-title')).toHaveTextContent('Avec qui ?');
    expect(getByLabelText('Avec : à choisir')).toBeTruthy();

    fireEvent.press(getByTestId('friend-bob'));
    expect(getByTestId('friend-bob').props.accessibilityState).toEqual({ checked: true });
    fireEvent.press(getByText('Choisir quand'));

    expect(getByTestId('creation-title')).toHaveTextContent('Quand ?');
    expect(getByText('Avec Bob')).toBeTruthy();
    fireEvent.press(getByTestId(`day-${SATURDAY}`));
    fireEvent.press(getByText('Choisir les envies'));

    expect(getByTestId('creation-title')).toHaveTextContent('Envie de quoi ?');
    expect(getByLabelText('Avec : Bob Martin')).toBeTruthy();
    expect(getByLabelText('Quand : Samedi 9 janvier (soir)')).toBeTruthy();
    fireEvent.press(getByTestId('wish-Resto'));
    fireEvent.changeText(getByTestId('input-wish'), 'Karaoké');
    fireEvent.press(getByTestId('btn-add-wish'));
    fireEvent.press(getByText('Voir l’invitation'));

    expect(getByTestId('creation-title')).toHaveTextContent('Ton invitation');
    expect(getByText('Alice t’invite')).toBeTruthy();
    expect(getByTestId('input-outing-name').props.value).toBe('Samedi soir');
    expect(getByTestId('invitation-recipients')).toHaveTextContent('Bob');
    expect(getByLabelText('Modifier les invités : Bob Martin')).toBeTruthy();
    expect(getByLabelText('Modifier les moments : Samedi 9 janvier (soir)')).toBeTruthy();
    expect(getByLabelText('Modifier les envies : Resto, Karaoké')).toBeTruthy();
    // Nothing is saved nor sent before the explicit button.
    expect(createOutingWithInvites).not.toHaveBeenCalled();
    expect(inviteFriends).not.toHaveBeenCalled();

    fireEvent.press(getByText('Inviter Bob'));
    await waitForOpening();

    expect(createOutingWithInvites).toHaveBeenCalledWith({
      title: 'Samedi soir',
      outingType: null,
      days: [SATURDAY],
      slots: { [SATURDAY]: [{ start: '18:00', end: '23:00' }] },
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
    // The day is only proposed: the group decides.
    expect(setOutingDate).not.toHaveBeenCalled();
  });

  it('adds a wish at an address, and offers again the ones already saved', async () => {
    const address = '1 rue du Test, 75001 Paris';
    const hit = { address, latitude: 48.85, longitude: 2.35 };
    jest
      .mocked(savedAddressesService.fetchMine)
      .mockResolvedValue([{ id: 'a1', name: 'Chez Zoé', address: '2 rue du Lac, 74000 Annecy' }]);
    jest.mocked(savedAddressesService.save).mockResolvedValue('a2');
    mockSearchAddresses.mockResolvedValue([hit]);
    const { getByTestId, queryByTestId } = renderScreen();
    fireEvent.press(getByTestId('ticket-wishes'));
    await act(async () => undefined);
    fireEvent.press(getByTestId('wish-Chez Zoé'));

    fireEvent.changeText(getByTestId('input-wish'), 'Soirée chez Tom');
    fireEvent.press(getByTestId('btn-wish-address'));
    fireEvent.changeText(getByTestId('input-address'), '1 rue du test');
    await act(async () => {
      await jest.advanceTimersByTimeAsync(300);
    });
    fireEvent.press(getByTestId(`address-${address}`));
    await act(async () => fireEvent.press(getByTestId('btn-submit-address')));
    expect(savedAddressesService.save).toHaveBeenCalledWith('alice', 'Soirée chez Tom', hit);
    expect(queryByTestId('address-sheet')).toBeNull();
    expect(getByTestId('input-wish').props.value).toBe('');

    fireEvent.press(getByTestId('btn-creation-next'));
    fireEvent.press(getByTestId('btn-create-outing'));
    await waitForOpening();
    expect(proposeWishes).toHaveBeenCalledWith('o1', 'alice', [
      { title: 'Chez Zoé', placeId: 'a1' },
      { title: 'Soirée chez Tom', placeId: 'a2' },
    ]);
  });

  it('never blocks: an outing can be created without friend, day nor wish', async () => {
    const { getByText, getByTestId } = renderScreen();
    fireEvent.press(getByText('Choisir quand'));
    fireEvent.press(getByText('Choisir les envies'));
    fireEvent.press(getByText('Voir l’invitation'));
    // The name is always shown before the outing is created.
    expect(getByTestId('input-outing-name').props.value).toBe('Sortie entre amis');
    fireEvent.press(getByText('Créer la sortie'));

    await waitForOpening();
    expect(createOutingWithInvites).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Sortie entre amis', days: [], slots: {} }),
    );
    expect(proposeWishes).not.toHaveBeenCalled();
    expect(inviteFriends).not.toHaveBeenCalled();
  });

  it('can create the outing without inviting the chosen friends yet', async () => {
    const { getByTestId } = renderScreen();
    fireEvent.press(getByTestId('friend-bob'));
    fireEvent.press(getByTestId('ticket-wishes'));
    fireEvent.press(getByTestId('btn-creation-next'));
    fireEvent.changeText(getByTestId('input-outing-name'), '  ');
    fireEvent.press(getByTestId('btn-create-outing'));

    await waitForOpening();
    expect(inviteFriends).not.toHaveBeenCalled();
    // An emptied name falls back to the suggestion.
    expect(createOutingWithInvites.mock.calls[0][0].title).toBe('Sortie entre amis');
  });

  it('goes back one page at a time with the draft, and closes from the first one', () => {
    const { getByTestId } = renderScreen();
    const back = () => fireEvent.press(getByTestId('btn-wizard-back'));
    const next = () => fireEvent.press(getByTestId('btn-creation-next'));
    fireEvent.press(getByTestId('friend-bob'));
    next();
    fireEvent.press(getByTestId(`day-${SATURDAY}`));
    next();
    fireEvent.press(getByTestId('wish-Bar'));
    back();
    expect(getByTestId('creation-title')).toHaveTextContent('Quand ?');
    expect(getByTestId(`day-${SATURDAY}`).props.accessibilityState.selected).toBe(true);
    back();
    expect(getByTestId('friend-bob').props.accessibilityState).toEqual({ checked: true });
    next();
    next();
    expect(getByTestId('wish-Bar').props.accessibilityState.checked).toBe(true);

    back();
    back();
    expect(onClose).not.toHaveBeenCalled();
    back();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('searches the general wishes without accents', () => {
    const { getByTestId, queryByTestId } = renderScreen();
    fireEvent.press(getByTestId('ticket-wishes'));
    fireEvent.changeText(getByTestId('input-wish'), 'cine');
    expect(getByTestId('wish-Ciné')).toBeTruthy();
    expect(queryByTestId('wish-Bar')).toBeNull();
    expect(queryByTestId('btn-add-wish')).toBeNull();
  });

  it('keeps a wish typed without pressing « Ajouter »', async () => {
    const { getByTestId } = renderScreen();
    fireEvent.press(getByTestId('ticket-wishes'));
    fireEvent.changeText(getByTestId('input-wish'), 'Karaoké');
    fireEvent.press(getByTestId('btn-creation-next'));
    expect(getByTestId('invitation-preview')).toHaveTextContent(/Karaoké/);

    fireEvent.press(getByTestId('btn-wizard-back'));
    fireEvent.changeText(getByTestId('input-wish'), 'resto');
    fireEvent.press(getByTestId('btn-creation-next'));
    await letAnimationsDetach();
    fireEvent.press(getByTestId('btn-create-outing'));
    await waitForOpening();
    expect(proposeWishes.mock.calls[0][2].map((w: { title: string }) => w.title)).toEqual([
      'Karaoké',
      'Resto',
    ]);
  });

  it('asks about a typed text that may only be a search', () => {
    const { getByTestId, queryByTestId } = renderScreen();
    fireEvent.press(getByTestId('ticket-wishes'));
    fireEvent.changeText(getByTestId('input-wish'), 'Port');
    fireEvent.press(getByTestId('btn-creation-next'));
    expect(getByTestId('invitation-leftover')).toHaveTextContent(/« Port » n’est pas dans/);

    fireEvent.press(getByTestId('btn-add-leftover'));
    expect(getByTestId('invitation-preview')).toHaveTextContent(/Port/);
    expect(queryByTestId('invitation-leftover')).toBeNull();
  });

  it('« done » ticks the matching idea instead of saving the raw text', () => {
    const { getByTestId, queryByTestId } = renderScreen();
    fireEvent.press(getByTestId('ticket-wishes'));
    fireEvent.changeText(getByTestId('input-wish'), 'cin');
    fireEvent(getByTestId('input-wish'), 'submitEditing');
    expect(queryByTestId('wish-cin')).toBeNull();
    expect(getByTestId('wish-Ciné').props.accessibilityState.checked).toBe(false);

    fireEvent.changeText(getByTestId('input-wish'), 'cine');
    fireEvent(getByTestId('input-wish'), 'submitEditing');
    fireEvent.press(getByTestId('btn-creation-next'));
    expect(getByTestId('invitation-preview')).toHaveTextContent(/Ciné/);
  });

  it('an unticked place can be ticked again, still linked to the map', async () => {
    const { getByTestId } = renderScreen({ place: { id: 'p1', name: 'Burger Gourmet' } });
    fireEvent.press(getByTestId('ticket-wishes'));
    fireEvent.press(getByTestId('wish-Burger Gourmet'));
    expect(getByTestId('wish-Burger Gourmet').props.accessibilityState.checked).toBe(false);
    fireEvent.press(getByTestId('wish-Burger Gourmet'));
    fireEvent.press(getByTestId('btn-creation-next'));
    fireEvent.press(getByTestId('btn-create-outing'));
    await letAnimationsDetach();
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
    fireEvent.press(getByTestId('ticket-wishes'));
    fireEvent.press(getByTestId('btn-creation-next'));
    fireEvent.press(getByText('Inviter Inès'));
    await letAnimationsDetach();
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
    fireEvent.press(getByTestId('ticket-wishes'));
    fireEvent.press(getByTestId('btn-creation-next'));
    fireEvent.press(getByTestId('btn-send-invitation'));
    expect(getByTestId('btn-wizard-back', HIDDEN).props.accessibilityState.disabled).toBe(true);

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
    expect(getByTestId('creation-title')).toHaveTextContent('Avec qui ?');
    expect(getByTestId('friend-bob').props.accessibilityState).toEqual({ checked: true });
    // On the first step the system closes the screen.
    expect(pressBack()).toBeFalsy();
    spy.mockRestore();
  });

  it('turns the place of the map into the name and the first wish', async () => {
    const { getByTestId } = renderScreen({ place: { id: 'p1', name: 'Burger Gourmet' } });
    fireEvent.press(getByTestId('ticket-wishes'));
    expect(getByTestId('wish-Burger Gourmet').props.accessibilityState.checked).toBe(true);
    fireEvent.press(getByTestId('btn-creation-next'));
    fireEvent.press(getByTestId('btn-create-outing'));

    await waitForOpening();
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
    fireEvent.press(getByTestId('ticket-wishes'));
    fireEvent.press(getByTestId('wish-Bar'));
    fireEvent.press(getByTestId('btn-creation-next'));
    fireEvent.press(getByTestId('btn-send-invitation'));

    await waitForOpening();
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
    fireEvent.press(getByTestId('ticket-wishes'));
    fireEvent.press(getByTestId('wish-Bar'));
    fireEvent.press(getByTestId('btn-creation-next'));
    fireEvent.press(getByTestId('btn-create-outing'));

    await letAnimationsDetach();
    await waitFor(() => expect(useToastStore.getState().queue[0]?.tone).toBe('error'));
    expect(onCreated).not.toHaveBeenCalled();
    expect(getByTestId('input-outing-name').props.value).toBe('Bowling');
    expect(getByTestId('invitation-preview')).toHaveTextContent(/Bar/);
  });

  it('starts with the friends and the activities of a former outing, all removable', () => {
    const { getByTestId, queryByTestId } = renderScreen({
      repeated: {
        friendIds: ['bob', 'stranger'],
        wishes: [
          { title: 'Ramen Ya', placeId: 'p1' },
          { title: 'Bar', placeId: null },
        ],
      },
    });
    expect(getByTestId('friend-bob').props.accessibilityState).toEqual({ checked: true });
    expect(queryByTestId('friend-stranger')).toBeNull();
    expect(createOutingWithInvites).not.toHaveBeenCalled();
    fireEvent.press(getByTestId('friend-bob'));
    expect(getByTestId('friend-bob').props.accessibilityState).toEqual({ checked: false });
    fireEvent.press(getByTestId('ticket-wishes'));
    for (const id of ['wish-Ramen Ya', 'wish-Bar']) {
      expect(getByTestId(id).props.accessibilityState).toEqual({ checked: true });
    }
    fireEvent.press(getByTestId('wish-Bar'));
    expect(getByTestId('wish-Bar').props.accessibilityState).toEqual({ checked: false });
  });

  describe('friend search', () => {
    beforeEach(() => {
      const names = ['Zoé Martin', 'Léa Petit', 'Tom Leroy', 'Hélène Roy'];
      useFriendsStore.setState({ friends: names.map((name) => friend(name, name)) });
    });
    const search = (screen: ReturnType<typeof renderScreen>, text: string) =>
      fireEvent.changeText(screen.getByTestId('input-friend-search'), text);

    it('finds friends without accents, and says when there is none', () => {
      const screen = renderScreen();
      search(screen, 'lea');
      expect(screen.getByTestId('friend-Léa Petit')).toBeTruthy();
      expect(screen.queryByTestId('friend-Zoé Martin')).toBeNull();
      search(screen, 'zzz');
      expect(screen.getByText('Aucun ami à ce nom')).toBeTruthy();
    });

    it('« done » picks the best match not chosen yet, then is ready for another name', () => {
      const screen = renderScreen();
      const input = () => screen.getByTestId('input-friend-search');
      search(screen, 'le');
      fireEvent(input(), 'submitEditing');
      expect(input().props.value).toBe('');
      expect(screen.getByLabelText('Avec : Léa Petit')).toBeTruthy();
      search(screen, 'le');
      fireEvent(input(), 'submitEditing');
      expect(screen.getByLabelText('Avec : Léa Petit, Tom Leroy')).toBeTruthy();
    });

    it('a chosen friend clears the search', () => {
      const screen = renderScreen();
      search(screen, 'zo');
      fireEvent.press(screen.getByTestId('friend-Zoé Martin'));
      expect(screen.getByTestId('friend-Tom Leroy')).toBeTruthy();
    });
  });

  describe('ticket', () => {
    it('leads back to any step, and keeps a wish typed on the way', () => {
      const { getByTestId, getByLabelText } = renderScreen();
      fireEvent.press(getByTestId('ticket-wishes'));
      expect(getByTestId('creation-title')).toHaveTextContent('Envie de quoi ?');
      fireEvent.changeText(getByTestId('input-wish'), 'Karaoké');
      fireEvent.press(getByTestId('ticket-when'));
      expect(getByTestId('creation-title')).toHaveTextContent('Quand ?');
      expect(getByLabelText('Envies : Karaoké')).toBeTruthy();
    });

    it('cannot be used while saving', () => {
      createOutingWithInvites.mockReturnValue(new Promise(() => undefined));
      const { getByTestId } = renderScreen();
      fireEvent.press(getByTestId('ticket-wishes'));
      fireEvent.press(getByTestId('btn-creation-next'));
      fireEvent.press(getByTestId('btn-create-outing'));
      expect(getByTestId('invitation-who', HIDDEN).props.accessibilityState.disabled).toBe(true);
      expect(getByTestId('input-outing-name', HIDDEN).props.editable).toBe(false);
    });
  });

  describe('sending', () => {
    const send = (screen: ReturnType<typeof renderScreen>) => {
      fireEvent.press(screen.getByTestId('friend-bob'));
      fireEvent.press(screen.getByTestId('friend-ines'));
      fireEvent.press(screen.getByTestId('ticket-wishes'));
      fireEvent.press(screen.getByTestId('btn-creation-next'));
      fireEvent.press(screen.getByTestId('btn-send-invitation'));
    };

    it('only announces the sending once the invitations are sent, then opens the outing', async () => {
      let confirm: (count: number) => void = () => undefined;
      inviteFriends.mockReturnValue(new Promise((resolve) => (confirm = resolve)));
      const screen = renderScreen();
      send(screen);
      await letAnimationsDetach();
      await waitFor(() => expect(inviteFriends).toHaveBeenCalled());
      expect(screen.getByTestId('sending-seat-bob')).toBeTruthy();
      expect(screen.getByTestId('sending-seat-ines')).toBeTruthy();
      act(() => jest.advanceTimersByTime(60_000));
      expect(screen.queryByTestId('sending-title')).toBeNull();
      expect(onCreated).not.toHaveBeenCalled();

      await act(async () => confirm(2));
      expect(screen.getByTestId('sending-title')).toHaveTextContent('C’est envoyé !');
      expect(screen.getByText('Bob et Inès vont choisir avec toi.')).toBeTruthy();
      expect(onCreated).not.toHaveBeenCalled();
      await waitForOpening();
      expect(onCreated).toHaveBeenCalledTimes(1);
    });

    it('a tap skips to the outing', async () => {
      const screen = renderScreen();
      send(screen);
      fireEvent.press(screen.getByLabelText('Passer l’animation'));
      await act(async () => undefined);
      expect(onCreated).toHaveBeenCalledWith('o1');
    });

    it('never says it is sent when the invitations failed', async () => {
      inviteFriends.mockRejectedValue(new Error('network'));
      const screen = renderScreen();
      send(screen);
      await waitForOpening();
      expect(screen.queryByTestId('sending-title')).toBeNull();
    });

    it('gives the draft back when the creation fails, and can be sent again', async () => {
      createOutingWithInvites.mockRejectedValueOnce(new Error('network'));
      const screen = renderScreen();
      send(screen);
      await letAnimationsDetach();
      await waitFor(() => expect(screen.queryByTestId('sending-scene')).toBeNull());
      expect(screen.getByText('Inviter 2 amis')).toBeTruthy();
      fireEvent.press(screen.getByTestId('btn-send-invitation'));
      await waitForOpening();
    });
  });

  describe('invitation', () => {
    const openInvitation = (screen: ReturnType<typeof renderScreen>) => {
      fireEvent.press(screen.getByTestId('ticket-wishes'));
      fireEvent.press(screen.getByTestId('btn-creation-next'));
    };

    it('says what is left open when nothing was chosen', () => {
      const screen = renderScreen();
      openInvitation(screen);
      expect(screen.getByTestId('creation-title')).toHaveTextContent('Ta sortie');
      expect(screen.queryByText('Alice t’invite')).toBeNull();
      expect(screen.getByText('Personne pour l’instant')).toBeTruthy();
      expect(screen.getByText('On décidera ensemble')).toBeTruthy();
      expect(screen.getByText('Toutes les idées sont bonnes')).toBeTruthy();
    });

    it('leads back to each choice, and keeps the name and the word', () => {
      const screen = renderScreen();
      openInvitation(screen);
      fireEvent.changeText(screen.getByTestId('input-outing-name'), 'Retrouvailles');
      fireEvent.press(screen.getByText('Ajouter un mot'));
      fireEvent.changeText(screen.getByTestId('input-outing-note'), 'Enfin !');

      fireEvent.press(screen.getByTestId('invitation-wishes'));
      expect(screen.getByTestId('creation-title')).toHaveTextContent('Envie de quoi ?');
      fireEvent.press(screen.getByTestId('btn-creation-next'));
      fireEvent.press(screen.getByTestId('invitation-when'));
      expect(screen.getByTestId('creation-title')).toHaveTextContent('Quand ?');
      openInvitation(screen);
      fireEvent.press(screen.getByTestId('invitation-who'));
      expect(screen.getByTestId('creation-title')).toHaveTextContent('Avec qui ?');
      openInvitation(screen);
      expect(screen.getByTestId('input-outing-name').props.value).toBe('Retrouvailles');
      expect(screen.getByTestId('input-outing-note').props.value).toBe('Enfin !');
    });

    it('saves the word before inviting', async () => {
      const screen = renderScreen();
      fireEvent.press(screen.getByTestId('friend-bob'));
      openInvitation(screen);
      fireEvent.press(screen.getByTestId('btn-add-note'));
      fireEvent.changeText(screen.getByTestId('input-outing-note'), ' Ça fait longtemps ! ');
      fireEvent.press(screen.getByTestId('btn-send-invitation'));
      await waitForOpening();
      expect(updateOuting).toHaveBeenCalledWith('o1', { description: 'Ça fait longtemps !' });
      expect(updateOuting.mock.invocationCallOrder[0]).toBeLessThan(
        inviteFriends.mock.invocationCallOrder[0],
      );
    });

    it('still opens the outing, with a warning, when the word could not be saved', async () => {
      updateOuting.mockResolvedValue(null);
      const screen = renderScreen();
      openInvitation(screen);
      fireEvent.press(screen.getByTestId('btn-add-note'));
      fireEvent.changeText(screen.getByTestId('input-outing-note'), 'Enfin !');
      fireEvent.press(screen.getByTestId('btn-create-outing'));
      await waitForOpening();
      expect(useToastStore.getState().queue[0]).toMatchObject({
        tone: 'warning',
        message: expect.stringMatching(/ton mot/),
      });
    });

    describe('what the guests may change', () => {
      const openRights = (screen: ReturnType<typeof renderScreen>) => {
        fireEvent.press(screen.getByTestId('friend-bob'));
        openInvitation(screen);
        fireEvent.press(screen.getByTestId('invitation-rights'));
      };

      it('is chosen before inviting, and saved before the invitations leave', async () => {
        const screen = renderScreen();
        openRights(screen);
        fireEvent(screen.getByTestId('toggle-guests-can-invite'), 'valueChange', true);
        fireEvent(screen.getByTestId('toggle-guests-can-edit'), 'valueChange', false);
        fireEvent.press(screen.getByTestId('invitation-rights-sheet-close'));

        expect(screen.queryByTestId('guest-rights')).toBeNull();
        expect(screen.getByLabelText('Modifier les droits des invités : Ajouter leurs amis')).toBe(
          screen.getByTestId('invitation-rights'),
        );
        expect(updateOuting).not.toHaveBeenCalled();

        fireEvent.press(screen.getByTestId('btn-send-invitation'));
        await waitForOpening();
        expect(updateOuting).toHaveBeenCalledTimes(1);
        expect(updateOuting).toHaveBeenCalledWith('o1', {
          guests_can_edit: false,
          guests_can_invite: true,
        });
        expect(updateOuting.mock.invocationCallOrder[0]).toBeLessThan(
          inviteFriends.mock.invocationCallOrder[0],
        );
      });

      it('starts with the usual rights, which need no saving', async () => {
        const screen = renderScreen();
        openRights(screen);
        expect(screen.getByTestId('toggle-guests-can-edit').props.value).toBe(true);
        expect(screen.getByTestId('toggle-guests-can-choose-day').props.value).toBe(false);
        expect(screen.getByTestId('toggle-guests-can-invite').props.value).toBe(false);
        fireEvent.press(screen.getByTestId('invitation-rights-sheet-close'));
        expect(screen.getByTestId('invitation-rights')).toHaveTextContent(/Modifier le programme/);
        fireEvent.press(screen.getByTestId('btn-send-invitation'));
        await waitForOpening();
        expect(updateOuting).not.toHaveBeenCalled();
      });

      it('says what is left to the guests when everything is off', () => {
        const screen = renderScreen();
        openRights(screen);
        fireEvent(screen.getByTestId('toggle-guests-can-edit'), 'valueChange', false);
        fireEvent.press(screen.getByTestId('invitation-rights-sheet-close'));
        expect(screen.getByTestId('invitation-rights')).toHaveTextContent(/Voter et proposer/);
      });

      it('is not offered without a guest', () => {
        const screen = renderScreen();
        openInvitation(screen);
        expect(screen.queryByTestId('invitation-rights')).toBeNull();
      });

      it('sends nothing when the rights could not be saved, and says it', async () => {
        updateOuting.mockResolvedValue(null);
        const screen = renderScreen();
        openRights(screen);
        fireEvent(screen.getByTestId('toggle-guests-can-edit'), 'valueChange', false);
        fireEvent.press(screen.getByTestId('invitation-rights-sheet-close'));
        fireEvent.press(screen.getByTestId('btn-send-invitation'));
        await waitForOpening();
        expect(inviteFriends).not.toHaveBeenCalled();
        expect(useToastStore.getState().queue[0]).toMatchObject({
          tone: 'warning',
          message: expect.stringMatching(/droits des invités/),
        });
      });
    });

    it('does not save an empty word', async () => {
      const screen = renderScreen();
      openInvitation(screen);
      fireEvent.press(screen.getByTestId('btn-add-note'));
      fireEvent.changeText(screen.getByTestId('input-outing-note'), '   ');
      fireEvent.press(screen.getByTestId('btn-create-outing'));
      await waitForOpening();
      expect(updateOuting).not.toHaveBeenCalled();
    });
  });

  describe('days', () => {
    const labelOf = (element: { props: { accessibilityLabel?: string } }) =>
      element.props.accessibilityLabel;
    const renderDays = () => {
      const screen = renderScreen();
      fireEvent.press(screen.getByTestId('ticket-when'));
      return screen;
    };

    it('a new day takes the moments chosen last', () => {
      const { getByTestId } = renderDays();
      fireEvent.press(getByTestId(`day-${SATURDAY}`));
      fireEvent.press(getByTestId(`moment-${SATURDAY}-afternoon`));
      fireEvent.press(getByTestId('day-2027-01-10'));
      expect(labelOf(getByTestId('day-2027-01-10'))).toBe('Dimanche 10 janvier, aprem et soir');
    });

    it('a second tap closes the day and keeps it', () => {
      const { getByTestId, queryByTestId, getByLabelText } = renderDays();
      fireEvent.press(getByTestId(`day-${SATURDAY}`));
      expect(getByTestId(`day-moments-${SATURDAY}`)).toBeTruthy();
      fireEvent.press(getByTestId(`day-${SATURDAY}`));
      expect(queryByTestId(`day-moments-${SATURDAY}`)).toBeNull();
      expect(getByLabelText('Quand : Samedi 9 janvier (soir)')).toBeTruthy();
      fireEvent.press(getByTestId(`day-${SATURDAY}`));
      expect(getByTestId(`day-moments-${SATURDAY}`)).toBeTruthy();
    });

    it('is removed with « Retirer », or its last moment, which leaves the others at hand', () => {
      const { getByTestId, getByText, queryByTestId, getByLabelText } = renderDays();
      fireEvent.press(getByTestId(`day-${SATURDAY}`));
      fireEvent.press(getByText('Retirer'));
      expect(getByLabelText('Quand : à choisir')).toBeTruthy();
      expect(queryByTestId(`day-moments-${SATURDAY}`)).toBeNull();

      fireEvent.press(getByTestId(`day-${SATURDAY}`));
      fireEvent.press(getByTestId(`moment-${SATURDAY}-evening`));
      expect(getByLabelText('Quand : à choisir')).toBeTruthy();
      expect(queryByTestId('btn-remove-day')).toBeNull();
      fireEvent.press(getByTestId(`moment-${SATURDAY}-morning`));
      expect(getByLabelText('Quand : Samedi 9 janvier (matin)')).toBeTruthy();
    });

    it('does not propose the moments of today that are over', () => {
      jest.setSystemTime(new Date(2027, 0, 5, 13));
      const { getByTestId } = renderDays();
      fireEvent.press(getByTestId(`day-${SATURDAY}`));
      fireEvent.press(getByTestId(`moment-${SATURDAY}-morning`));
      fireEvent.press(getByTestId(`moment-${SATURDAY}-afternoon`));
      fireEvent.press(getByTestId('day-2027-01-05'));
      expect(labelOf(getByTestId('day-2027-01-05'))).toBe('Mardi 5 janvier, aprem et soir');
      const morning = getByTestId('moment-2027-01-05-morning');
      expect(morning.props.accessibilityState.disabled).toBe(true);
      expect(labelOf(morning)).toBe('Mardi 5 janvier, matin, passé');
    });

    it('a shortcut proposes its days, and removes them when tapped again', () => {
      const { getByTestId, getByLabelText } = renderDays();
      fireEvent.press(getByTestId('shortcut-weekend'));
      expect(getByTestId('shortcut-weekend').props.accessibilityState.selected).toBe(true);
      expect(
        getByLabelText('Quand : Samedi 9 janvier (aprem et soir), Dimanche 10 janvier (aprem)'),
      ).toBeTruthy();
      fireEvent.press(getByTestId('shortcut-weekend'));
      expect(getByLabelText('Quand : à choisir')).toBeTruthy();
    });

    it('a shortcut keeps the moments already chosen, and only takes back its own', () => {
      const { getByTestId, getByLabelText } = renderDays();
      fireEvent.press(getByTestId(`day-${SATURDAY}`));
      fireEvent.press(getByTestId(`moment-${SATURDAY}-morning`));
      fireEvent.press(getByTestId(`moment-${SATURDAY}-evening`));
      fireEvent.press(getByTestId('shortcut-weekend'));
      expect(
        getByLabelText('Quand : Samedi 9 janvier (toute la journée), Dimanche 10 janvier (aprem)'),
      ).toBeTruthy();
      fireEvent.press(getByTestId('shortcut-weekend'));
      expect(getByLabelText('Quand : Samedi 9 janvier (matin)')).toBeTruthy();
    });

    describe('« Maintenant »', () => {
      const isSelected = (element: ReactTestInstance) =>
        element.props.accessibilityState.selected as boolean;

      it('takes the place of the other days, and leaves it to the next one tapped', () => {
        jest.setSystemTime(new Date(2027, 0, 5, 19));
        const { getByTestId, getByLabelText } = renderDays();
        fireEvent.press(getByTestId(`day-${SATURDAY}`));
        fireEvent.press(getByTestId('shortcut-now'));
        expect(isSelected(getByTestId('shortcut-now'))).toBe(true);
        expect(isSelected(getByTestId('shortcut-tonight'))).toBe(false);
        expect(getByLabelText('Quand : Maintenant')).toBeTruthy();

        fireEvent.press(getByTestId('shortcut-tomorrow'));
        expect(isSelected(getByTestId('shortcut-now'))).toBe(false);
        expect(getByLabelText('Quand : Mercredi 6 janvier (soir)')).toBeTruthy();

        fireEvent.press(getByTestId('shortcut-now'));
        fireEvent.press(getByTestId('day-2027-01-05'));
        expect(getByLabelText('Quand : Mardi 5 janvier (soir)')).toBeTruthy();

        fireEvent.press(getByTestId('shortcut-now'));
        fireEvent.press(getByTestId('shortcut-now'));
        expect(getByLabelText('Quand : à choisir')).toBeTruthy();
      });

      it('stays possible late at night', () => {
        jest.setSystemTime(new Date(2027, 0, 5, 23, 15));
        const { getByTestId, getByLabelText } = renderDays();
        fireEvent.press(getByTestId('shortcut-now'));
        expect(getByLabelText('Quand : Maintenant')).toBeTruthy();
      });

      const sendForNow = async () => {
        const screen = renderScreen();
        fireEvent.press(screen.getByTestId('friend-bob'));
        fireEvent.press(screen.getByTestId('ticket-when'));
        fireEvent.press(screen.getByTestId('shortcut-now'));
        fireEvent.press(screen.getByText('Choisir les envies'));
        fireEvent.press(screen.getByText('Voir l’invitation'));
        expect(screen.getByLabelText('Modifier les moments : Maintenant')).toBeTruthy();
        // The outing begins when it is sent, not when the page was opened.
        jest.setSystemTime(new Date(2027, 0, 5, 15, 20));
        fireEvent.press(screen.getByText('Inviter Bob'));
        await waitForOpening();
      };

      it('sets the date before inviting, at the next quarter of an hour', async () => {
        await sendForNow();
        expect(createOutingWithInvites).toHaveBeenCalledWith(
          expect.objectContaining({
            days: ['2027-01-05'],
            slots: { '2027-01-05': [{ start: '15:30', end: '18:00' }] },
          }),
        );
        expect(setOutingDate).toHaveBeenCalledWith(
          'o1',
          new Date(2027, 0, 5, 15, 30).toISOString(),
        );
        expect(setOutingDate.mock.invocationCallOrder[0]).toBeLessThan(
          inviteFriends.mock.invocationCallOrder[0],
        );
      });

      it('still invites when the hour could not be saved, and says it', async () => {
        setOutingDate.mockResolvedValue(null);
        await sendForNow();
        expect(inviteFriends).toHaveBeenCalled();
        expect(useToastStore.getState().queue[0]?.message).toMatch(/l’heure n’est pas enregistrée/);
      });
    });

    it('late at night, today can no longer be proposed', () => {
      jest.setSystemTime(new Date(2027, 0, 5, 23, 15));
      const { getByTestId, queryByTestId } = renderDays();
      expect(queryByTestId('shortcut-tonight')).toBeNull();
      expect(getByTestId('shortcut-tomorrow')).toBeTruthy();
      expect(getByTestId('day-2027-01-05').props.accessibilityState.disabled).toBe(true);
    });

    it('cannot propose a past day, and moves four weeks at a time', () => {
      const { getByTestId } = renderDays();
      expect(getByTestId('day-2027-01-04').props.accessibilityState.disabled).toBe(true);
      expect(getByTestId('btn-previous-weeks').props.accessibilityState.disabled).toBe(true);
      expect(getByTestId('weeks-title')).toHaveTextContent('Janvier');
      fireEvent.press(getByTestId('btn-next-weeks'));
      expect(getByTestId('weeks-title')).toHaveTextContent('Février');
      expect(getByTestId('day-2027-02-01')).toBeTruthy();
    });
  });
});
