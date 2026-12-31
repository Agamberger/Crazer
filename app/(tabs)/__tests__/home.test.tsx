import React from 'react';
import { fireEvent, render, waitFor, within } from '@testing-library/react-native';
import { useRouter } from 'expo-router';
import HomeScreen from '../index';
import { AppNotification, useNotificationCenterStore } from '@/features/notifications';
import {
  OutingInvitation,
  outingSchedulingService,
  outingService,
  useOutingSchedulingStore,
  useOutingsStore,
} from '@/features/outings';
import { useToastStore } from '@/shared/store/useToastStore';
import { OutingRow } from '@/shared/types';

jest.mock('@/shared/lib/supabase', () => ({ supabase: {} }));

jest.mock('@/features/auth', () => ({
  useAuth: () => ({
    user: { id: 'user-1', email: 'alice@crazer.app', fullName: 'Alice Dupont' },
  }),
}));

const inDays = (days: number): string => new Date(Date.now() + days * 86_400_000).toISOString();

const makeOuting = (overrides: Partial<OutingRow>): OutingRow => ({
  id: 'o',
  title: 'Sortie',
  description: null,
  start_date: inDays(3),
  created_by: 'user-1',
  status: 'planned',
  cover_image: null,
  guests_can_edit: true,
  guests_can_choose_day: false,
  guests_can_invite: false,
  outing_type: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  ...overrides,
});

describe('HomeScreen (Accueil)', () => {
  const router = useRouter();
  const mockFetchOutings = jest.fn();
  const mockCreateOuting = jest.fn();
  const mockFetchInvitations = jest.fn();
  const mockFetchScheduling = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockFetchOutings.mockReset();
    mockCreateOuting.mockReset();
    useNotificationCenterStore.setState({ notifications: [] });
    useToastStore.getState().clear();
    jest.spyOn(outingService, 'fetchPlannedOutings').mockResolvedValue([]);
    jest.spyOn(outingSchedulingService, 'subscribeToMyInvitations').mockReturnValue(jest.fn());
    useOutingsStore.setState({
      outings: [],
      selectedOutingId: null,
      selectedPlannedOutingId: 'po-stale',
      fetchOutings: mockFetchOutings,
      createOuting: mockCreateOuting,
    });
    useOutingSchedulingStore.setState({
      invitations: [],
      nonAttendingOutingIds: [],
      schedulingByOutingId: {},
      fetchInvitations: mockFetchInvitations,
      fetchScheduling: mockFetchScheduling,
    });
  });

  test("salue l'utilisateur par son prénom, affiche la date et charge les sorties", () => {
    const { getByText, getByTestId } = render(<HomeScreen />);

    expect(getByText('Salut Alice')).toBeTruthy();
    expect(getByTestId('home-date')).toBeTruthy();
    expect(mockFetchOutings).toHaveBeenCalled();
  });

  test('met en avant la prochaine sortie et ouvre son hub', () => {
    useOutingsStore.setState({
      outings: [
        makeOuting({ id: 'later', title: 'Ciné', start_date: inDays(10) }),
        makeOuting({ id: 'next', title: 'Bowling', start_date: inDays(1) }),
        makeOuting({ id: 'done', title: 'Terminée', status: 'done', start_date: inDays(0.5) }),
      ],
    });
    const { getByTestId, queryByText } = render(<HomeScreen />);

    expect(getByTestId('home-hero-title')).toHaveTextContent('Bowling');
    expect(getByTestId('home-hero-status')).toHaveTextContent('PROCHAINE');
    // The other upcoming outing moves to « Sorties prévues », the finished one is not listed.
    expect(within(getByTestId('home-agenda')).getByText('Ciné')).toBeTruthy();
    expect(queryByText('Terminée')).toBeNull();

    fireEvent.press(getByTestId('home-hero'));

    expect(router.push).toHaveBeenCalledWith({ pathname: '/outing/[id]', params: { id: 'next' } });
  });

  test('met en avant la sortie en cours avec son étape du moment', async () => {
    const now = Date.now();
    useOutingsStore.setState({
      outings: [
        makeOuting({ id: 'live', title: 'Virée', status: 'ongoing', start_date: inDays(0) }),
      ],
    });
    jest.spyOn(outingService, 'fetchPlannedOutings').mockResolvedValue(
      [
        { id: 's1', title: 'Apéro', at: now - 3 * 3_600_000 },
        { id: 's2', title: 'Bowling', at: now - 600_000 },
        { id: 's3', title: 'Resto', at: now + 3_600_000 },
      ].map(
        ({ id, title, at }) =>
          ({
            id,
            title,
            outing_id: 'live',
            scheduled_for: new Date(at).toISOString(),
            duration_min: 60,
            status: 'pending',
          }) as never,
      ),
    );
    const { getByTestId } = render(<HomeScreen />);

    expect(getByTestId('home-hero-status')).toHaveTextContent('EN COURS');
    await waitFor(() =>
      expect(getByTestId('home-hero-top-right')).toHaveTextContent('Étape 2 sur 3'),
    );
    expect(getByTestId('home-hero-detail')).toHaveTextContent(
      /^Bowling · jusqu'à \d{1,2}h(\d{2})?$/,
    );
  });

  test('« Tout voir » ouvre la liste des sorties', () => {
    useOutingsStore.setState({
      outings: [makeOuting({ id: 'next' }), makeOuting({ id: 'later', start_date: inDays(9) })],
    });
    const { getByText } = render(<HomeScreen />);

    fireEvent.press(getByText('Tout voir'));

    expect(router.push).toHaveBeenCalledWith('/(tabs)/sorties');
  });

  test("l'état vide ouvre l'écran de création de sortie", () => {
    const { getByTestId, queryByTestId } = render(<HomeScreen />);

    const emptyState = getByTestId('home-empty');
    fireEvent.press(within(emptyState).getByText('Organiser une sortie'));

    expect(router.push).toHaveBeenCalledWith('/outing/create');
    expect(mockCreateOuting).not.toHaveBeenCalled();
    expect(queryByTestId('home-stats')).toBeNull();
  });

  test('« + Organiser une sortie » ouvre la création sans créer de sortie', () => {
    useOutingsStore.setState({ outings: [makeOuting({ id: 'next' })] });
    const { getByTestId } = render(<HomeScreen />);

    fireEvent.press(getByTestId('home-create-outing'));

    expect(router.push).toHaveBeenCalledWith('/outing/create');
    expect(mockCreateOuting).not.toHaveBeenCalled();
  });

  describe('invitations à répondre', () => {
    const invitation = (id: string, title: string): OutingInvitation => ({
      outing: makeOuting({ id, title, status: 'draft', start_date: null }),
      invitedBy: { id: 'ines', name: 'Inès', avatarUrl: null },
      proposedDays: [],
      invitedAt: '2026-11-01T10:00:00Z',
    });

    test('ne prend pas de place quand il n’y en a pas', () => {
      const { queryByTestId } = render(<HomeScreen />);
      expect(mockFetchInvitations).toHaveBeenCalledWith('user-1');
      expect(queryByTestId('pending-invitations')).toBeNull();
    });

    test('les montre une seule fois et ouvre celle qu’on touche', () => {
      useOutingsStore.setState({ outings: [makeOuting({ id: 'next', title: 'Bowling' })] });
      useOutingSchedulingStore.setState({
        invitations: [invitation('glouglou', 'Glouglou'), invitation('raclette', 'Raclette')],
      });
      const { getAllByText, getByTestId, getByText } = render(<HomeScreen />);

      expect(getByText('2 invitations')).toBeTruthy();
      expect(getAllByText('Glouglou')).toHaveLength(1);

      fireEvent.press(getByTestId('invitation-raclette'));
      expect(router.push).toHaveBeenCalledWith({
        pathname: '/outing/[id]',
        params: { id: 'raclette' },
      });
    });

    test('les range entre la prochaine sortie et les suivantes, les stats en dernier', () => {
      useOutingsStore.setState({
        outings: [
          makeOuting({ id: 'next', title: 'Bowling', start_date: inDays(1) }),
          makeOuting({ id: 'later', title: 'Ciné', start_date: inDays(10) }),
        ],
      });
      useOutingSchedulingStore.setState({ invitations: [invitation('glouglou', 'Glouglou')] });
      const { getAllByTestId } = render(<HomeScreen />);

      const blocks = /^(home-hero-title|pending-invitations|home-agenda|home-stats)$/;
      expect(getAllByTestId(blocks).map(({ props }) => props.testID)).toEqual([
        'home-hero-title',
        'pending-invitations',
        'home-agenda',
        'home-stats',
      ]);
    });

    test('les met avant « Aucune sortie prévue »', () => {
      useOutingSchedulingStore.setState({ invitations: [invitation('glouglou', 'Glouglou')] });
      const { getAllByTestId } = render(<HomeScreen />);

      const blocks = /^(home-empty|pending-invitations)$/;
      expect(getAllByTestId(blocks).map(({ props }) => props.testID)).toEqual([
        'pending-invitations',
        'home-empty',
      ]);
    });

    test('se recharge quand une invitation arrive, et n’écoute plus une fois quitté', () => {
      const unsubscribe = jest.fn();
      const subscribe = jest
        .spyOn(outingSchedulingService, 'subscribeToMyInvitations')
        .mockReturnValue(unsubscribe);
      const { unmount } = render(<HomeScreen />);
      expect(mockFetchInvitations).toHaveBeenCalledTimes(1);

      const [userId, onChange] = subscribe.mock.calls[0];
      expect(userId).toBe('user-1');
      onChange();
      expect(mockFetchInvitations).toHaveBeenCalledTimes(2);

      unmount();
      expect(unsubscribe).toHaveBeenCalled();
    });
  });

  test('ouvre la sortie choisie dans « Sorties prévues »', () => {
    useOutingsStore.setState({
      outings: [
        makeOuting({ id: 'next', title: 'Bowling', start_date: inDays(1) }),
        makeOuting({ id: 'later', title: 'Ciné', start_date: inDays(10) }),
      ],
    });
    const { getByTestId } = render(<HomeScreen />);

    fireEvent.press(getByTestId('home-agenda-later'));

    expect(router.push).toHaveBeenCalledWith({ pathname: '/outing/[id]', params: { id: 'later' } });
  });

  test('affiche les participants de la sortie mise en avant et charge ses membres', () => {
    useOutingsStore.setState({ outings: [makeOuting({ id: 'next', title: 'Bowling' })] });
    const member = (userId: string, displayName: string) => ({
      userId,
      displayName,
      avatarUrl: null,
      status: 'accepted' as const,
      isOrganizer: userId === 'user-1',
    });
    useOutingSchedulingStore.setState({
      schedulingByOutingId: {
        next: {
          days: [],
          availabilities: [],
          members: [
            member('user-1', 'Alice Dupont'),
            member('bob', 'Bob Martin'),
            member('lili', 'Lili Roy'),
            member('max', 'Max Leroy'),
          ],
        },
      },
    });
    const { getByTestId, getByText } = render(<HomeScreen />);

    expect(mockFetchScheduling).toHaveBeenCalledWith({ id: 'next', created_by: 'user-1' });
    expect(getByTestId('home-hero-participants')).toBeTruthy();
    expect(getByText('AD')).toBeTruthy();
    expect(getByText('+2')).toBeTruthy();
  });

  test('masque les sorties dont on est seulement invité ou qu’on a refusées', () => {
    useOutingsStore.setState({
      outings: [
        makeOuting({ id: 'invited', title: 'Glouglou', start_date: inDays(1) }),
        makeOuting({ id: 'declined', title: 'Refusée', start_date: inDays(2) }),
        makeOuting({ id: 'mine', title: 'Bowling', start_date: inDays(3) }),
      ],
    });
    useOutingSchedulingStore.setState({ nonAttendingOutingIds: ['invited', 'declined'] });
    const { getByTestId, queryByText } = render(<HomeScreen />);

    expect(getByTestId('home-hero-title')).toHaveTextContent('Bowling');
    expect(queryByText('Glouglou')).toBeNull();
    expect(queryByText('Refusée')).toBeNull();
  });

  test('la cloche compte les notifications non lues et ouvre leur écran', () => {
    const notification: AppNotification = {
      id: 'n1',
      type: 'outing_answer',
      body: 'Bob vient à « Bowling ».',
      at: null,
      route: '/outing/o',
      createdAt: '2026-11-01T10:00:00Z',
      isRead: false,
      actor: null,
    };
    useNotificationCenterStore.setState({
      notifications: [
        notification,
        { ...notification, id: 'n2' },
        { ...notification, id: 'n3', isRead: true },
      ],
    });
    const { getByTestId } = render(<HomeScreen />);

    expect(getByTestId('home-notifications-count')).toHaveTextContent('2');
    expect(getByTestId('home-notifications')).toHaveAccessibleName('Notifications, 2 non lues');

    fireEvent.press(getByTestId('home-notifications'));
    expect(router.push).toHaveBeenCalledWith('/notifications');
  });

  test('affiche les deux cartes de stats quand il y a des sorties', () => {
    useOutingsStore.setState({
      outings: [makeOuting({ id: 'a' }), makeOuting({ id: 'b', start_date: null })],
    });
    const { getByTestId } = render(<HomeScreen />);

    expect(getByTestId('home-stat-month')).toBeTruthy();
    expect(getByTestId('home-stat-unplanned-value')).toHaveTextContent('1 / 2 sorties');
  });
});
