import React from 'react';
import { AppState } from 'react-native';
import { act, fireEvent, render, renderHook } from '@testing-library/react-native';
import { resetUserScopedStores } from '@/shared/store/sessionReset';
import { NotificationCenter } from '../components/NotificationCenter';
import { useNotificationFeed } from '../hooks/useNotificationFeed';
import { notificationCenterService } from '../services/notificationCenterService';
import { useNotificationCenterStore, useUnreadCount } from '../store/useNotificationCenterStore';
import { AppNotification } from '../types';

jest.mock('@/shared/lib/supabase', () => ({ supabase: {} }));
jest.mock('../services/notificationCenterService');

const mockAccept = jest.fn();
const mockFetchFriends = jest.fn();
let mockPendingRequests: { id: string; friendshipId: string }[] = [];
jest.mock('@/features/profil', () => ({
  useFriends: () => ({
    currentUserId: 'alice',
    pendingRequests: mockPendingRequests,
    fetchFriendsList: mockFetchFriends,
    acceptFriendRequest: mockAccept,
  }),
}));

const service = jest.mocked(notificationCenterService);

const BOB = { id: 'bob', name: 'Bob', avatarUrl: null };
const notification = (id: string, changes: Partial<AppNotification> = {}): AppNotification => ({
  id,
  type: 'outing_answer',
  body: 'Bob vient à « Bowling ».',
  at: null,
  route: '/outing/o1',
  createdAt: '2026-12-31T10:00:00.123456+00:00',
  isRead: false,
  actor: BOB,
  ...changes,
});

const setNotifications = (...notifications: AppNotification[]) =>
  act(() => useNotificationCenterStore.setState({ notifications }));

beforeEach(() => {
  jest.clearAllMocks();
  mockPendingRequests = [];
  service.markRead.mockResolvedValue();
  service.fetchRecent.mockResolvedValue([]);
  service.subscribe.mockReturnValue(jest.fn());
  useNotificationCenterStore.setState(useNotificationCenterStore.getInitialState(), true);
});

describe('NotificationCenter', () => {
  const renderCenter = () => {
    const onOpen = jest.fn();
    const onClose = jest.fn();
    return { onOpen, onClose, ...render(<NotificationCenter onOpen={onOpen} onClose={onClose} />) };
  };

  it('shows the new ones first, and marks them as read without moving them', async () => {
    setNotifications(notification('n2'), notification('n1', { isRead: true }));
    const { getByText, getByTestId } = renderCenter();
    await act(async () => undefined);
    expect(service.markRead).toHaveBeenCalledTimes(1);
    expect(service.markRead).toHaveBeenCalledWith('2026-12-31T10:00:00.123456+00:00');
    expect(getByText('Nouvelles')).toBeTruthy();
    expect(getByText('Plus tôt')).toBeTruthy();
    expect(getByTestId('btn-notification-n2')).toHaveAccessibleName(/^Nouveau\. Bob vient/);
    expect(getByTestId('btn-notification-n1')).toHaveAccessibleName(/^Bob vient/);
    expect(useNotificationCenterStore.getState().notifications.every(({ isRead }) => isRead)).toBe(
      true,
    );
  });

  it('adds what arrives while it is open', async () => {
    const { getByTestId, getByText } = renderCenter();
    expect(getByText('Rien de neuf')).toBeTruthy();
    setNotifications(notification('n3'));
    await act(async () => undefined);
    expect(getByTestId('btn-notification-n3')).toHaveAccessibleName(/^Nouveau/);
    expect(service.markRead).toHaveBeenCalledTimes(1);
  });

  it('does not insist when they could not be marked as read', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    service.markRead.mockRejectedValue(new Error('offline'));
    setNotifications(notification('n1'));
    renderCenter();
    await act(async () => undefined);
    expect(service.markRead).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('leads to what the notification is about', () => {
    setNotifications(
      notification('n1', { isRead: true }),
      notification('n2', { isRead: true, route: null }),
    );
    const { getByTestId, onOpen, onClose } = renderCenter();
    fireEvent.press(getByTestId('btn-notification-n1'));
    expect(onOpen).toHaveBeenCalledWith('/outing/o1');
    fireEvent.press(getByTestId('btn-notification-n2'));
    expect(onOpen).toHaveBeenCalledTimes(1);
    fireEvent.press(getByTestId('btn-notifications-close'));
    expect(onClose).toHaveBeenCalled();
  });

  it('accepts a friend request that is still waiting', () => {
    const request = { type: 'friend_request' as const, isRead: true };
    mockPendingRequests = [{ id: 'bob', friendshipId: 'f1' }];
    setNotifications(
      notification('n1', { ...request, body: 'Bob veut devenir ton ami.' }),
      notification('n2', { ...request, actor: { ...BOB, id: 'ines' } }),
    );
    const { getByTestId, queryByTestId } = renderCenter();
    fireEvent.press(getByTestId('btn-accept-n1'));
    expect(mockAccept).toHaveBeenCalledWith('f1');
    expect(queryByTestId('btn-accept-n2')).toBeNull();
  });

  it('shows the new hour, and says when the loading failed', async () => {
    const at = new Date(2027, 0, 2, 20, 30).toISOString();
    setNotifications(notification('n1', { type: 'outing_change', at, isRead: true }));
    const { getByText, getByTestId } = renderCenter();
    expect(getByText('20:30')).toBeTruthy();
    act(() => useNotificationCenterStore.setState({ error: 'Pas de réseau' }));
    expect(getByTestId('list-error')).toHaveTextContent(/Pas de réseau/);
  });
});

describe('useNotificationCenterStore', () => {
  const load = (userId = 'alice') => useNotificationCenterStore.getState().load(userId);

  it('counts what is not read', async () => {
    service.fetchRecent.mockResolvedValue([
      notification('n1'),
      notification('n2'),
      notification('n3', { isRead: true }),
    ]);
    await act(() => load());
    expect(renderHook(() => useUnreadCount()).result.current).toBe(2);
  });

  it('keeps what it has when the loading fails', async () => {
    setNotifications(notification('n1'));
    service.fetchRecent.mockRejectedValue(new Error('offline'));
    await act(() => load());
    expect(useNotificationCenterStore.getState()).toMatchObject({
      error: 'offline',
      isLoading: false,
    });
    expect(useNotificationCenterStore.getState().notifications).toHaveLength(1);
  });

  it('ignores an answer older than the reading, and one of the previous account', async () => {
    let answer: (value: AppNotification[]) => void = () => undefined;
    const slowAnswer = () =>
      service.fetchRecent.mockImplementationOnce(
        () => new Promise((resolve) => (answer = resolve)),
      );
    setNotifications(notification('n1'));

    slowAnswer();
    const beforeReading = load();
    await act(() => useNotificationCenterStore.getState().markAllRead());
    answer([notification('n1')]);
    await act(() => beforeReading);
    expect(useNotificationCenterStore.getState().notifications[0].isRead).toBe(true);

    slowAnswer();
    const beforeLogout = load();
    act(() => resetUserScopedStores());
    answer([notification('n1')]);
    await act(() => beforeLogout);
    expect(useNotificationCenterStore.getState().notifications).toEqual([]);
  });
});

describe('useNotificationFeed', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('loads, then follows the live changes and the return to the app', () => {
    const unsubscribe = jest.fn();
    let onChange: () => void = () => undefined;
    service.subscribe.mockImplementation((_userId, listener) => {
      onChange = listener;
      return unsubscribe;
    });
    const appState = jest.spyOn(AppState, 'addEventListener');
    const { unmount } = renderHook(() => useNotificationFeed('alice'));
    expect(service.fetchRecent).toHaveBeenCalledTimes(1);

    onChange();
    onChange();
    act(() => jest.runAllTimers());
    expect(service.fetchRecent).toHaveBeenCalledTimes(2);

    const onAppState = appState.mock.calls[0][1];
    onAppState('background');
    onAppState('active');
    act(() => jest.runAllTimers());
    expect(service.fetchRecent).toHaveBeenCalledTimes(3);

    unmount();
    expect(unsubscribe).toHaveBeenCalled();
  });

  it('does nothing while signed out', () => {
    renderHook(() => useNotificationFeed(null));
    expect(service.fetchRecent).not.toHaveBeenCalled();
    expect(service.subscribe).not.toHaveBeenCalled();
  });
});
