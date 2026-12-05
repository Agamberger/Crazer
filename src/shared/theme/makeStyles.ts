import { StyleSheet } from 'react-native';
import type { ThemeName } from './palettes';
import type { Theme } from './types';
import { useTheme } from './useTheme';

/** What `StyleSheet.create` accepts: a map of named view / text / image styles. */
type NamedStyles = Parameters<typeof StyleSheet.create>[0];

/**
 * Declares theme-aware styles. Returns a hook that gives the styles of the active theme;
 * each theme's styles are created once and reused.
 *
 * @example
 * const useStyles = makeStyles(({ colors, radii }) => ({
 *   card: { backgroundColor: colors.surface, borderRadius: radii.xl },
 * }));
 * // inside the component
 * const styles = useStyles();
 */
export function makeStyles<T extends NamedStyles>(factory: (theme: Theme) => T): () => Readonly<T> {
  const cache = new Map<ThemeName, Readonly<T>>();
  return function useStyles(): Readonly<T> {
    const theme = useTheme();
    let styles = cache.get(theme.name);
    if (!styles) {
      styles = StyleSheet.create(factory(theme));
      cache.set(theme.name, styles);
    }
    return styles;
  };
}
