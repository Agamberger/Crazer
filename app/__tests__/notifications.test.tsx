import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { useRouter } from 'expo-router';
import NotificationsRoute from '../notifications';

jest.mock('@/features/notifications', () => {
  const { createElement, Fragment } = jest.requireActual('react');
  const { Text: MockText } = jest.requireActual('react-native');
  return {
    NotificationCenter: ({
      onClose,
      onOpen,
    }: {
      onClose: () => void;
      onOpen: (route: string) => void;
    }) =>
      createElement(
        Fragment,
        null,
        createElement(MockText, { onPress: onClose }, 'close'),
        createElement(MockText, { onPress: () => onOpen('/outing/o1') }, 'open'),
      ),
  };
});

describe('/notifications', () => {
  const router = useRouter() as unknown as Record<string, jest.Mock>;
  beforeEach(() => jest.clearAllMocks());

  it('opens what a notification is about', () => {
    const { getByText } = render(<NotificationsRoute />);
    fireEvent.press(getByText('open'));
    expect(router.push).toHaveBeenCalledWith('/outing/o1');
  });

  it('goes back, or to the home when it was opened from a link', () => {
    const { getByText } = render(<NotificationsRoute />);
    fireEvent.press(getByText('close'));
    expect(router.back).toHaveBeenCalled();
    router.canGoBack.mockReturnValueOnce(false);
    fireEvent.press(getByText('close'));
    expect(router.replace).toHaveBeenCalledWith('/(tabs)');
  });
});
