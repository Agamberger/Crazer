import { act, renderHook } from '@testing-library/react-native';
import { useReturnSection } from '../hooks/useReturnSection';

let mockFocus: () => void = () => undefined;
jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void) => {
    mockFocus = callback;
  },
}));

it('reopens the panel once, when the screen it led to is closed', () => {
  const reopen = jest.fn();
  const { result } = renderHook(() => useReturnSection(reopen));
  act(() => mockFocus());
  expect(reopen).not.toHaveBeenCalled();

  act(() => result.current('what'));
  act(() => mockFocus());
  act(() => mockFocus());
  expect(reopen).toHaveBeenCalledTimes(1);
  expect(reopen).toHaveBeenCalledWith('what');
});
