import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import OutingsScreen from '../sorties';
import {
  OutingInvitation,
  outingSchedulingService,
  useOutingSchedulingStore,
  useOutingsStore,
} from '@/features/outings';
import { OutingRow } from '@/shared/types';
import { useRouter } from 'expo-router';

jest.mock('@/features/profil', () => ({
  useFriends: () => ({
    pendingRequests: [],
    fetchFriendsList: jest.fn(),
    acceptFriendRequest: jest.fn(),
    removeFriendship: jest.fn(),
  }),
  PendingFriendRequestsBanner: () => null,
}));

jest.mock('@/features/auth', () => ({
  useAuth: () => ({
    user: { id: 'test-user-id', email: 'test@example.com' },
  }),
}));

const mockCalendar = jest.fn();
jest.mock('react-native-big-calendar', () => ({
  Calendar: (props: Record<string, unknown>) => {
    mockCalendar(props);
    return null;
  },
}));

describe('OutingsScreen (Outings Tab)', () => {
  const mockFetchOutings = jest.fn();
  const mockFetchInvitations = jest.fn();

  const mockOuting: OutingRow = {
    id: 'out-1',
    title: 'Soirée Jeux de Société',
    description: 'A la maison',
    start_date: '2026-08-30T19:00:00Z',
    created_by: 'test-user-id',
    status: 'planned',
    cover_image: null,
    guests_can_edit: true,
    guests_can_choose_day: false,
    guests_can_invite: false,
    outing_type: null,
    created_at: '2026-08-24T18:00:00Z',
    updated_at: '2026-08-24T18:00:00Z',
  };

  const mockInvitation: OutingInvitation = {
    outing: mockOuting,
    invitedBy: { id: 'maceo', name: 'Macéo', avatarUrl: null },
    proposedDays: [],
    invitedAt: mockOuting.created_at,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(outingSchedulingService, 'subscribeToMyInvitations').mockReturnValue(jest.fn());
    useOutingsStore.setState({
      outings: [],
      isLoading: false,
      error: null,
      fetchOutings: mockFetchOutings,
    });
    useOutingSchedulingStore.setState({
      invitations: [],
      nonAttendingOutingIds: [],
      fetchInvitations: mockFetchInvitations,
    });
  });

  it('renders correctly and calls fetchOutings on mount', () => {
    const { getByText, queryByText } = render(<OutingsScreen />);

    expect(queryByText('Organise et rejoins des sorties entre amis !')).toBeNull();
    expect(getByText('+ Organiser une sortie')).toBeTruthy();
    expect(mockFetchOutings).toHaveBeenCalled();
  });

  it('lists my outings and opens the hub of the pressed outing', () => {
    useOutingsStore.setState({ outings: [mockOuting] });
    const { getByText } = render(<OutingsScreen />);

    expect(getByText('A la maison')).toBeTruthy();
    fireEvent.press(getByText('Soirée Jeux de Société'));

    expect(useRouter().push).toHaveBeenCalledWith({
      pathname: '/outing/[id]',
      params: { id: 'out-1' },
    });
  });

  it('hides the outings I do not attend', () => {
    useOutingsStore.setState({ outings: [mockOuting] });
    useOutingSchedulingStore.setState({ nonAttendingOutingIds: ['out-1'] });
    const { queryByText } = render(<OutingsScreen />);

    expect(queryByText('Soirée Jeux de Société')).toBeNull();
  });

  it('opens the creation screen when "+ Organiser une sortie" is pressed', () => {
    const { getByText } = render(<OutingsScreen />);

    fireEvent.press(getByText('+ Organiser une sortie'));

    expect(useRouter().push).toHaveBeenCalledWith('/outing/create');
  });

  it('lists pending invitations and opens the outing, where they are answered', () => {
    useOutingSchedulingStore.setState({
      invitations: [mockInvitation],
    });
    const { getByTestId } = render(<OutingsScreen />);

    expect(mockFetchInvitations).toHaveBeenCalledWith('test-user-id');
    fireEvent.press(getByTestId('invitation-out-1'));

    expect(useRouter().push).toHaveBeenCalledWith({
      pathname: '/outing/[id]',
      params: { id: 'out-1' },
    });
  });

  describe('vue liste / agenda', () => {
    it('affiche la liste par défaut puis bascule sur l’agenda et inversement', () => {
      useOutingsStore.setState({ outings: [mockOuting] });
      const { getByTestId, queryByTestId, queryByText, getByText } = render(<OutingsScreen />);

      expect(getByText('Soirée Jeux de Société')).toBeTruthy();
      expect(queryByTestId('outings-calendar')).toBeNull();

      fireEvent.press(getByTestId('outings-view-agenda'));
      expect(getByTestId('outings-calendar')).toBeTruthy();
      expect(queryByTestId('outings-calendar-today')).toBeTruthy();
      expect(queryByText('A la maison')).toBeNull();

      fireEvent.press(getByTestId('outings-view-list'));
      expect(queryByTestId('outings-calendar')).toBeNull();
      expect(getByText('A la maison')).toBeTruthy();
    });

    it('ne réserve pas de bandeau vide en haut, en liste comme en agenda, sans invitation', () => {
      const { getByTestId, queryByTestId } = render(<OutingsScreen />);
      expect(queryByTestId('outings-header')).toBeNull();

      fireEvent.press(getByTestId('outings-view-agenda'));
      expect(queryByTestId('outings-header')).toBeNull();
    });

    it('garde les invitations en attente visibles dans l’agenda', () => {
      useOutingSchedulingStore.setState({
        invitations: [mockInvitation],
      });
      const { getByTestId } = render(<OutingsScreen />);

      fireEvent.press(getByTestId('outings-view-agenda'));
      expect(getByTestId('invitation-out-1')).toBeTruthy();
    });

    it('affiche un indicateur de chargement dans l’agenda sans le démonter', () => {
      useOutingsStore.setState({ outings: [], isLoading: true });
      const { getByTestId } = render(<OutingsScreen />);

      fireEvent.press(getByTestId('outings-view-agenda'));
      expect(getByTestId('outings-calendar')).toBeTruthy();
      expect(getByTestId('outings-calendar-loader')).toBeTruthy();
    });

    it('garde le zoom et la période choisis quand un rafraîchissement démarre', () => {
      const { getByTestId } = render(<OutingsScreen />);
      fireEvent.press(getByTestId('outings-view-agenda'));
      fireEvent(getByTestId('outings-calendar-body'), 'layout', {
        nativeEvent: { layout: { height: 500, width: 300, x: 0, y: 0 } },
      });
      fireEvent.press(getByTestId('outings-calendar-mode-week'));
      fireEvent.press(getByTestId('outings-calendar-next'));
      const shownTitle = getByTestId('outings-calendar-title').props.children;

      act(() => useOutingsStore.setState({ isLoading: true }));

      expect(getByTestId('outings-calendar-title').props.children).toBe(shownTitle);
      expect(getByTestId('outings-calendar-loader')).toBeTruthy();
    });

    it('permet de rafraîchir les sorties depuis l’agenda', () => {
      useOutingsStore.setState({ outings: [mockOuting] });
      const { getByTestId } = render(<OutingsScreen />);
      fireEvent.press(getByTestId('outings-view-agenda'));
      mockFetchOutings.mockClear();

      fireEvent.press(getByTestId('outings-calendar-refresh'));

      expect(mockFetchOutings).toHaveBeenCalledTimes(1);
    });

    it('indique qu’aucune sortie n’est planifiée quand l’agenda est vide', () => {
      const { getByTestId } = render(<OutingsScreen />);
      fireEvent.press(getByTestId('outings-view-agenda'));

      expect(getByTestId('outings-calendar-empty')).toBeTruthy();
    });
  });
});
