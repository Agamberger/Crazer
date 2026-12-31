import { AccessibilityInfo, Animated, LayoutChangeEvent } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import { UNFOLD_DURATION_MS, useUnfold } from '../hooks/useUnfold';

const layoutOf = (height: number) =>
  ({ nativeEvent: { layout: { x: 0, y: 0, width: 300, height } } }) as LayoutChangeEvent;

const renderUnfold = async (isReduced: boolean) => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(isReduced);
  const timing = jest.spyOn(Animated, 'timing');
  const { result } = renderHook(() => useUnfold(70));
  await act(async () => undefined);
  return { result, timing };
};

describe('useUnfold', () => {
  afterEach(() => jest.restoreAllMocks());

  it('stays hidden until measured, then unfolds once', async () => {
    const { result, timing } = await renderUnfold(false);
    expect(result.current.opacity).toBe(0);
    expect(timing).not.toHaveBeenCalled();
    act(() => result.current.onLayout(layoutOf(400)));
    expect(result.current.opacity).toBe(1);
    act(() => result.current.onLayout(layoutOf(450)));
    expect(timing).toHaveBeenCalledTimes(1);
    expect(timing.mock.calls[0][1]).toMatchObject({ toValue: 1, duration: UNFOLD_DURATION_MS });
  });

  it('is shown at once with reduced motion', async () => {
    const { result, timing } = await renderUnfold(true);
    act(() => result.current.onLayout(layoutOf(400)));
    expect(timing.mock.calls[0][1]).toMatchObject({ duration: 0 });
  });
});
