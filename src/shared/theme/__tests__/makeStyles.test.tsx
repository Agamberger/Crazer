import { act, renderHook } from '@testing-library/react-native';
import { makeStyles } from '../makeStyles';
import { useThemeStore } from '../store/useThemeStore';

const factory = jest.fn(({ colors, radii }) => ({
  card: { backgroundColor: colors.surface, borderRadius: radii.xl },
}));
const useStyles = makeStyles(factory);

describe('makeStyles', () => {
  beforeEach(() => {
    factory.mockClear();
    useThemeStore.setState({ themeName: 'night' });
  });

  it('builds styles from the active theme', () => {
    const { result } = renderHook(() => useStyles());
    expect(result.current.card).toEqual({ backgroundColor: '#1F1C2E', borderRadius: 22 });
  });

  it('rebuilds styles when the theme changes', () => {
    const { result } = renderHook(() => useStyles());
    act(() => useThemeStore.getState().setTheme('sun'));
    expect(result.current.card.backgroundColor).toBe('#FFFFFF');
  });

  it('reuses the same styles for the same theme', () => {
    const first = renderHook(() => useStyles()).result.current;
    const callsAfterFirstRender = factory.mock.calls.length;
    const second = renderHook(() => useStyles()).result.current;
    expect(second).toBe(first);
    expect(factory).toHaveBeenCalledTimes(callsAfterFirstRender);
  });
});
