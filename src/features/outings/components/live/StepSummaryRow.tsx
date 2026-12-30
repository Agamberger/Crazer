import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { AppText } from '@/shared/components';
import { makeStyles, opacity, radii, readableTint, spacing, useTheme } from '@/shared/theme';
import { ThreadStep } from '../../types/thread';
import { wishIllustration } from '../../utils/illustrationUtils';
import { stepTheme } from '../../utils/liveTicketUtils';
import { stepTime } from '../../utils/threadUtils';

export interface StepSummaryRowProps {
  item: ThreadStep;
  /** Without a date, the hour of the step means nothing. */
  hasDate: boolean;
  /** Its day, when it is not the one of the step before. */
  day?: string;
  onPress: () => void;
}

const placeState = (item: ThreadStep): string => {
  if (item.kind === 'poll' || item.kind === 'unavailable') return 'Lieu à choisir';
  if (item.kind === 'split') return `En ${item.groups.length} groupes`;
  return item.place?.address ?? (item.isDecided ? 'Choisi pour tous' : 'Voir le détail');
};

/** A step on one line: when, what and where; it opens the step. */
export const StepSummaryRow: React.FC<StepSummaryRowProps> = ({ item, hasDate, day, onPress }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const { icon, color } = wishIllustration(stepTheme(item), true);
  const time = hasDate ? [day, stepTime(item.step)].filter(Boolean).join(' · ') : null;
  return (
    <TouchableOpacity
      style={styles.row}
      onPress={onPress}
      activeOpacity={opacity.pressed}
      accessibilityRole="button"
      accessibilityLabel={[item.step.title, time, placeState(item)].filter(Boolean).join(', ')}
      testID={`step-row-${item.step.id}`}
    >
      <Ionicons name={icon} size={24} color={readableTint(color, colors.surface)} />
      <View style={styles.text}>
        <AppText weight="bold" numberOfLines={1}>
          {item.step.title}
        </AppText>
        <AppText variant="bodySmall" color="secondary" numberOfLines={1}>
          {placeState(item)}
        </AppText>
      </View>
      {time ? <AppText weight="bold">{time}</AppText> : null}
      <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
    </TouchableOpacity>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  row: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    flexDirection: 'row',
    gap: spacing.sm + spacing.xs,
    minHeight: 64,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  text: {
    flex: 1,
  },
}));
