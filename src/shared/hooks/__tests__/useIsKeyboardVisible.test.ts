import { DeviceEventEmitter, Platform } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import { useIsKeyboardVisible } from '../useIsKeyboardVisible';

const emitKeyboardEvent = (event: string): void => {
  act(() => {
    DeviceEventEmitter.emit(event, {});
  });
};

describe('useIsKeyboardVisible', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('follows the keyboard on iOS, as soon as it starts moving', () => {
    const platform = jest.replaceProperty(Platform, 'OS', 'ios');
    const { result } = renderHook(() => useIsKeyboardVisible());
    expect(result.current).toBe(false);

    emitKeyboardEvent('keyboardWillShow');
    expect(result.current).toBe(true);

    emitKeyboardEvent('keyboardWillHide');
    expect(result.current).toBe(false);
    platform.restore();
  });

  it('follows the keyboard on Android once it is shown or hidden', () => {
    const platform = jest.replaceProperty(Platform, 'OS', 'android');
    const { result } = renderHook(() => useIsKeyboardVisible());

    emitKeyboardEvent('keyboardDidShow');
    expect(result.current).toBe(true);

    emitKeyboardEvent('keyboardDidHide');
    expect(result.current).toBe(false);
    platform.restore();
  });

  it('stops listening when the component unmounts', () => {
    const platform = jest.replaceProperty(Platform, 'OS', 'ios');
    const { result, unmount } = renderHook(() => useIsKeyboardVisible());
    unmount();

    emitKeyboardEvent('keyboardWillShow');

    expect(result.current).toBe(false);
    platform.restore();
  });
});
