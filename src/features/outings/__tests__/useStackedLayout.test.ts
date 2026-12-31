import { act, renderHook } from '@testing-library/react-native';
import { useStackedLayout } from '../hooks/useStackedLayout';

const LINES = [
  { id: 'a', estimate: 90 },
  { id: 'b', estimate: 60 },
];

describe('useStackedLayout', () => {
  it('places the lines from their estimates, then from their real heights', () => {
    const { result } = renderHook(() => useStackedLayout(LINES, 10));
    expect(result.current).toMatchObject({
      topOf: { a: 0, b: 100 },
      height: 160,
      isMeasured: false,
    });
    act(() => result.current.onHeight('a', 120));
    expect(result.current.isMeasured).toBe(false);
    act(() => result.current.onHeight('b', 70));
    expect(result.current).toMatchObject({
      topOf: { a: 0, b: 130 },
      height: 200,
      isMeasured: true,
    });
  });

  it('takes no room without any line', () => {
    const { result } = renderHook(() => useStackedLayout([], 10));
    expect(result.current.height).toBe(0);
  });
});
