import { renderHook } from '@testing-library/react-native';
import { usePushRegistration } from '../hooks/usePushRegistration';
import { useNotificationsStore } from '../store/useNotificationsStore';

describe('usePushRegistration', () => {
  const syncRegistration = jest.fn().mockResolvedValue(undefined);
  const loadPreferences = jest.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    jest.clearAllMocks();
    useNotificationsStore.setState({ syncRegistration, loadPreferences });
  });

  it('syncs the device and loads the preferences once a user is signed in', () => {
    renderHook(() => usePushRegistration('user-1'));
    expect(syncRegistration).toHaveBeenCalledWith('user-1');
    expect(loadPreferences).toHaveBeenCalledWith('user-1');
  });

  it('does nothing while signed out', () => {
    renderHook(() => usePushRegistration(null));
    expect(syncRegistration).not.toHaveBeenCalled();
    expect(loadPreferences).not.toHaveBeenCalled();
  });

  it('syncs again when another account signs in', () => {
    const { rerender } = renderHook(({ id }: { id: string | null }) => usePushRegistration(id), {
      initialProps: { id: 'user-1' as string | null },
    });
    rerender({ id: 'user-2' });
    expect(syncRegistration).toHaveBeenLastCalledWith('user-2');
    expect(syncRegistration).toHaveBeenCalledTimes(2);
  });
});
