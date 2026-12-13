import { AppState, AppStateStatus } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import { useToday } from '../hooks/useToday';

type AppStateListener = (status: AppStateStatus) => void;

describe('useToday', () => {
  let appStateListener: AppStateListener | null = null;
  const remove = jest.fn();

  beforeEach(() => {
    appStateListener = null;
    jest.useFakeTimers().setSystemTime(new Date(2026, 11, 5, 12));
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      appStateListener = listener;
      return { remove };
    });
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('renvoie le début du jour courant', () => {
    const { result } = renderHook(() => useToday());
    expect(result.current).toEqual(new Date(2026, 11, 5));
  });

  it('passe au jour suivant à minuit', () => {
    const { result } = renderHook(() => useToday());
    act(() => {
      jest.advanceTimersByTime(12 * 60 * 60 * 1000 + 1000);
    });
    expect(result.current).toEqual(new Date(2026, 11, 6));
  });

  it('garde la même date tant que le jour ne change pas', () => {
    const { result } = renderHook(() => useToday());
    const first = result.current;
    act(() => appStateListener?.('active'));
    expect(result.current).toBe(first);
  });

  it('se remet à jour quand l’app revient au premier plan après minuit', () => {
    const { result } = renderHook(() => useToday());
    // The device slept: the system clock moved on without the timer firing.
    jest.setSystemTime(new Date(2026, 11, 7, 9));
    act(() => appStateListener?.('active'));
    expect(result.current).toEqual(new Date(2026, 11, 7));
  });

  it('retire son écouteur au démontage', () => {
    const { unmount } = renderHook(() => useToday());
    unmount();
    expect(remove).toHaveBeenCalled();
  });
});

describe('useToday (timer déclenché avant minuit)', () => {
  const HOUR_MS = 60 * 60 * 1000;
  let nowMs = new Date(2026, 11, 5, 12).getTime();

  beforeEach(() => {
    nowMs = new Date(2026, 11, 5, 12).getTime();
    jest.useFakeTimers({ doNotFake: ['Date'] });
    jest.spyOn(Date, 'now').mockImplementation(() => nowMs);
    jest.spyOn(AppState, 'addEventListener').mockReturnValue({ remove: jest.fn() });
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('se reprogramme quand le jour n’a pas encore changé et passe au jour suivant ensuite', () => {
    const { result } = renderHook(() => useToday());

    nowMs = new Date(2026, 11, 5, 23, 59, 59).getTime();
    act(() => {
      jest.advanceTimersByTime(12 * HOUR_MS);
    });
    expect(result.current).toEqual(new Date(2026, 11, 5));
    expect(jest.getTimerCount()).toBe(1);

    nowMs = new Date(2026, 11, 6, 0, 0, 1).getTime();
    act(() => {
      jest.advanceTimersByTime(2000);
    });
    expect(result.current).toEqual(new Date(2026, 11, 6));
  });
});
