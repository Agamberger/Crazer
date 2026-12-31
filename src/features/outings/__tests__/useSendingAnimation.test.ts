import { AccessibilityInfo } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import { useSendingAnimation } from '../hooks/useSendingAnimation';
import { Sending } from '../types/sending';
import { READING_TIME } from '../utils/sendingPlan';

const waiting: Sending = { people: [], isConfirmed: false };
const confirmed: Sending = { people: [], isConfirmed: true };
const LANDED_AT = 1;
const settle = () => act(async () => undefined);

describe('useSendingAnimation', () => {
  const onFinished = jest.fn();

  const renderAnimation = async (isReduced = false) => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(isReduced);
    const hook = renderHook(
      ({ sending }: { sending: Sending | null }) =>
        useSendingAnimation(sending, LANDED_AT, onFinished),
      { initialProps: { sending: null as Sending | null } },
    );
    await settle();
    return hook;
  };

  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
    onFinished.mockClear();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it.each([false, true])(
    'waits for the confirmation, then leaves time to read (reduced motion: %s)',
    async (isReduced) => {
      const { result, rerender } = await renderAnimation(isReduced);
      rerender({ sending: waiting });
      act(() => jest.advanceTimersByTime(60_000));
      expect(onFinished).not.toHaveBeenCalled();

      rerender({ sending: confirmed });
      expect(result.current.isLanded).toBe(false);
      act(() => jest.advanceTimersByTime(isReduced ? 0 : LANDED_AT * 1000));
      expect(result.current.isLanded).toBe(true);
      act(() => jest.advanceTimersByTime(READING_TIME * 1000 - 1));
      expect(onFinished).not.toHaveBeenCalled();
      act(() => jest.advanceTimersByTime(1));
      expect(onFinished).toHaveBeenCalledTimes(1);
    },
  );

  it('skipping does not go faster than the confirmation, and finishes once', async () => {
    const { result, rerender } = await renderAnimation();
    rerender({ sending: waiting });
    act(() => result.current.skip());
    expect(onFinished).not.toHaveBeenCalled();
    rerender({ sending: confirmed });
    expect(onFinished).toHaveBeenCalledTimes(1);
    act(() => jest.advanceTimersByTime(60_000));
    expect(onFinished).toHaveBeenCalledTimes(1);
  });

  it('starts again from the beginning after a failure', async () => {
    const { result, rerender } = await renderAnimation();
    rerender({ sending: waiting });
    act(() => result.current.skip());
    rerender({ sending: null });
    rerender({ sending: waiting });
    rerender({ sending: confirmed });
    // The earlier « skip » is forgotten.
    expect(onFinished).not.toHaveBeenCalled();
  });
});
