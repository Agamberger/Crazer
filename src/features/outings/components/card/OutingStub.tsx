import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { AppText } from '@/shared/components';
import { ILLUSTRATION_COLORS, makeStyles, mix, ThemeColors, typography } from '@/shared/theme';
import { leadingIllustration } from '../../utils/illustrationUtils';
import { clockTime } from '../../utils/liveUtils';

const PLAIN_LIGHTNESS = 0.45;

/** Color an outing is recognised by: the one of what the group does, faded once it is over. */
export const outingStubColor = (
  colors: ThemeColors,
  themes: ReadonlyArray<string>,
  isOver: boolean,
): string => {
  if (isOver) return colors.surfaceLight;
  return (
    leadingIllustration(themes)?.color ??
    mix(colors.primary, ILLUSTRATION_COLORS.paper, PLAIN_LIGHTNESS)
  );
};

export interface OutingStubProps {
  startDate: string | null;
  themes: ReadonlyArray<string>;
  isOver: boolean;
}

const datePart = (date: Date, options: Intl.DateTimeFormatOptions): string =>
  date.toLocaleDateString('fr-FR', options);

/** The day of an outing as on a calendar, or a drawing of what it is about while there is none. */
export const OutingStub: React.FC<OutingStubProps> = ({ startDate, themes, isOver }) => {
  const styles = useStyles();
  const ink = isOver ? styles.over : styles.ink;
  if (!startDate) {
    return (
      <Ionicons
        name={leadingIllustration(themes)?.icon ?? 'sparkles'}
        size={36}
        style={ink}
        testID="outing-stub-drawing"
      />
    );
  }
  const date = new Date(startDate);
  return (
    <>
      <AppText variant="caption" weight="semibold" style={ink}>
        {datePart(date, { weekday: 'short' })}
      </AppText>
      <AppText variant="h1" style={[styles.day, ink]}>
        {date.getDate()}
      </AppText>
      <AppText variant="caption" weight="semibold" style={ink}>
        {datePart(date, { month: 'short' })}
      </AppText>
      <AppText variant="caption" weight="bold" style={ink}>
        {clockTime(date)}
      </AppText>
    </>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  day: {
    fontSize: typography.fontSizes.xxl,
    lineHeight: typography.fontSizes.xxl + 4,
  },
  ink: {
    color: ILLUSTRATION_COLORS.ink,
  },
  over: {
    color: colors.textSecondary,
  },
}));
