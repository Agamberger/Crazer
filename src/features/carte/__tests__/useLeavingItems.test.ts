import { act, renderHook } from '@testing-library/react-native';
import { useLeavingItems } from '../hooks/useLeavingItems';

interface Item {
  id: string;
}

const a: Item = { id: 'a' };
const b: Item = { id: 'b' };
const getKey = (item: Item) => item.id;

const renderLeaving = (initial: Item[]) =>
  renderHook(({ items }: { items: Item[] }) => useLeavingItems(items, getKey, 250), {
    initialProps: { items: initial },
  });

describe('useLeavingItems', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('keeps a removed item, marked as leaving, for the fade duration', () => {
    const { result, rerender } = renderLeaving([a, b]);
    expect(result.current).toEqual([
      { item: a, isLeaving: false },
      { item: b, isLeaving: false },
    ]);

    rerender({ items: [b] });
    expect(result.current).toEqual([
      { item: b, isLeaving: false },
      { item: a, isLeaving: true },
    ]);

    act(() => jest.advanceTimersByTime(250));
    expect(result.current).toEqual([{ item: b, isLeaving: false }]);
  });

  it('brings back an item that returns while it is leaving', () => {
    const { result, rerender } = renderLeaving([a]);

    rerender({ items: [] });
    rerender({ items: [a] });
    act(() => jest.advanceTimersByTime(250));

    expect(result.current).toEqual([{ item: a, isLeaving: false }]);
  });
});
