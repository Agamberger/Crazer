import { useMemo } from 'react';
import { ThemeColors, useTheme, withAlpha } from '@/shared/theme';

/** Palette handed to `react-native-big-calendar`, derived from the colors of the active theme. */
const buildCalendarTheme = (colors: ThemeColors) => ({
  palette: {
    primary: { main: colors.primary, contrastText: colors.onPrimary },
    nowIndicator: colors.error,
    gray: {
      100: colors.surface,
      200: withAlpha(colors.border, 0.18),
      300: withAlpha(colors.border, 0.18),
      500: colors.textMuted,
      800: colors.textPrimary,
    },
    moreLabel: colors.textSecondary,
  },
  eventCellOverlappings: [{ main: colors.primary, contrastText: colors.onPrimary }],
});

/**
 * Theme of the agenda calendar, recomputed when the user switches the app theme.
 *
 * @returns The `theme` prop of `Calendar`.
 */
export const useOutingsCalendarTheme = (): ReturnType<typeof buildCalendarTheme> => {
  const { colors } = useTheme();
  return useMemo(() => buildCalendarTheme(colors), [colors]);
};
