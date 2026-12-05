import { act, renderHook } from '@testing-library/react-native';
import { SHEET_RISE_DURATION_MS, useSheetRiseAnimation } from '../hooks/useSheetRiseAnimation';

const renderRise = (visible: boolean) =>
  renderHook(({ isVisible }: { isVisible: boolean }) => useSheetRiseAnimation(isVisible), {
    initialProps: { isVisible: visible },
  });

describe('useSheetRiseAnimation', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('is not mounted while hidden', () => {
    expect(renderRise(false).result.current.isMounted).toBe(false);
  });

  it('mounts as soon as it becomes visible', () => {
    const { result, rerender } = renderRise(false);
    rerender({ isVisible: true });
    expect(result.current.isMounted).toBe(true);
  });

  it('stays mounted while it goes back down, then unmounts', () => {
    const { result, rerender } = renderRise(true);
    rerender({ isVisible: false });
    expect(result.current.isMounted).toBe(true);

    act(() => {
      jest.advanceTimersByTime(SHEET_RISE_DURATION_MS + 100);
    });
    expect(result.current.isMounted).toBe(false);
  });

  it('stays mounted when it is reopened while going down', () => {
    const { result, rerender } = renderRise(true);
    rerender({ isVisible: false });
    rerender({ isVisible: true });
    act(() => {
      jest.advanceTimersByTime(SHEET_RISE_DURATION_MS + 100);
    });
    expect(result.current.isMounted).toBe(true);
  });
});
