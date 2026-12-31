import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import {
  NotificationSettingsView,
  NotificationSettingsViewProps,
} from '../components/NotificationSettingsView';
import { DEFAULT_NOTIFICATION_PREFERENCES } from '../types';

const baseProps = (): NotificationSettingsViewProps => ({
  permission: 'granted',
  pushEnabled: true,
  unavailableReason: null,
  preferences: DEFAULT_NOTIFICATION_PREFERENCES,
  isBusy: false,
  error: null,
  onTogglePush: jest.fn(),
  onTogglePreference: jest.fn(),
  onOpenSystemSettings: jest.fn(),
});

const renderView = (overrides: Partial<NotificationSettingsViewProps> = {}) => {
  const props = { ...baseProps(), ...overrides };
  return { props, ...render(<NotificationSettingsView {...props} />) };
};

describe('NotificationSettingsView', () => {
  it('shows the push switch and one switch per category', () => {
    const { getByText, getByTestId } = renderView();
    expect(getByText('Notifications')).toBeTruthy();
    expect(getByTestId('notification-settings-push')).toBeTruthy();
    expect(getByText('Amis')).toBeTruthy();
    expect(getByText('Invitations aux sorties')).toBeTruthy();
    expect(getByText('Changements dans les sorties')).toBeTruthy();
  });

  it('reports the push switch changes', () => {
    const { props, getByRole } = renderView({ pushEnabled: false });
    fireEvent(getByRole('switch', { name: /Notifications push/ }), 'valueChange', true);
    expect(props.onTogglePush).toHaveBeenCalledWith(true);
  });

  it('reports a category change', () => {
    const { props, getByRole } = renderView();
    fireEvent(getByRole('switch', { name: /Amis/ }), 'valueChange', false);
    expect(props.onTogglePreference).toHaveBeenCalledWith('friends', false);
    fireEvent(getByRole('switch', { name: /Invitations aux sorties/ }), 'valueChange', false);
    expect(props.onTogglePreference).toHaveBeenCalledWith('outingInvites', false);
  });

  it('reports the switch of the changes in the outings', () => {
    const { props, getByRole } = renderView();
    fireEvent(getByRole('switch', { name: /Changements dans les sorties/ }), 'valueChange', false);
    expect(props.onTogglePreference).toHaveBeenCalledWith('outingUpdates', false);
  });

  it('reflects the saved preferences', () => {
    const { getByRole } = renderView({
      preferences: { ...DEFAULT_NOTIFICATION_PREFERENCES, friends: false },
    });
    expect(getByRole('switch', { name: /Amis/ }).props.value).toBe(false);
    expect(getByRole('switch', { name: /Invitations aux sorties/ }).props.value).toBe(true);
  });

  it('sends the user to the system settings when the permission is denied', () => {
    const { props, getByTestId, getByText } = renderView({
      permission: 'denied',
      pushEnabled: false,
      unavailableReason: 'denied',
    });
    expect(getByText(/refusées pour Crazer/)).toBeTruthy();
    fireEvent.press(getByTestId('notification-settings-open-settings'));
    expect(props.onOpenSystemSettings).toHaveBeenCalled();
  });

  it('does not offer the settings shortcut when the permission is not denied', () => {
    const { queryByTestId } = renderView();
    expect(queryByTestId('notification-settings-open-settings')).toBeNull();
    expect(queryByTestId('notification-settings-alert')).toBeNull();
  });

  it('explains that simulators cannot receive pushes', () => {
    const { getByText } = renderView({ pushEnabled: false, unavailableReason: 'simulator' });
    expect(getByText(/vrai téléphone/)).toBeTruthy();
  });

  it('shows an error before the availability message', () => {
    const { getByText, queryByText } = renderView({
      error: 'Boom',
      unavailableReason: 'simulator',
    });
    expect(getByText('Boom')).toBeTruthy();
    expect(queryByText(/vrai téléphone/)).toBeNull();
  });
});
