import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { AppText, Badge } from '@/shared/components';
import {
  makeStyles,
  MIN_TOUCH_TARGET,
  opacity,
  radii,
  readableTint,
  spacing,
  useTheme,
} from '@/shared/theme';
import { LiveRole, ProposalTask } from '../../types/liveTicket';
import { ThreadStep } from '../../types/thread';
import { wishIllustration } from '../../utils/illustrationUtils';
import { proposalTask, stepTheme } from '../../utils/liveTicketUtils';
import { stepTime } from '../../utils/threadUtils';

export interface StepSummaryRowProps {
  item: ThreadStep;
  /** Without a date, the hour of the step means nothing. */
  hasDate: boolean;
  /** Its day, when it is not the one of the step before. */
  day?: string;
  role: LiveRole;
  onPress: () => void;
  /** Makes a button of the hour. */
  onChangeHour?: () => void;
}

const TASK_LABELS: Record<ProposalTask, string> = {
  choose: 'À choisir',
  vote: 'À voter',
};

const placeState = (item: ThreadStep): string => {
  if (item.kind === 'poll' && item.options.length > 0) {
    return `${item.options.length} proposition${item.options.length > 1 ? 's' : ''}`;
  }
  if (item.kind === 'poll' || item.kind === 'unavailable') return 'Lieu à choisir';
  if (item.kind === 'split') return `En ${item.groups.length} groupes`;
  return item.place?.address ?? (item.isDecided ? 'Choisi pour tous' : 'Voir le détail');
};

/** A step on one line: when, what, where, and what is left to decide; it opens the step. */
export const StepSummaryRow: React.FC<StepSummaryRowProps> = ({
  item,
  hasDate,
  day,
  role,
  onPress,
  onChangeHour,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const { icon, color } = wishIllustration(stepTheme(item), true);
  const time = hasDate ? [day, stepTime(item.step)].filter(Boolean).join(' · ') : null;
  const task = proposalTask(item, role);
  const taskLabel = task && TASK_LABELS[task];
  return (
    <View style={styles.row}>
      <TouchableOpacity
        style={styles.step}
        onPress={onPress}
        activeOpacity={opacity.pressed}
        accessibilityRole="button"
        accessibilityLabel={[item.step.title, time, placeState(item), taskLabel]
          .filter(Boolean)
          .join(', ')}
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
          {taskLabel ? <Badge label={taskLabel} style={styles.task} /> : null}
        </View>
        {time && !onChangeHour ? <AppText weight="bold">{time}</AppText> : null}
        <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
      </TouchableOpacity>
      {time && onChangeHour ? (
        <TouchableOpacity
          style={styles.hour}
          onPress={onChangeHour}
          activeOpacity={opacity.pressed}
          accessibilityRole="button"
          accessibilityLabel={`Changer l’heure de ${item.step.title}, ${time}`}
          testID={`step-hour-${item.step.id}`}
        >
          {day ? <AppText variant="caption">{day}</AppText> : null}
          <View style={styles.time}>
            <AppText weight="bold">{stepTime(item.step)}</AppText>
            <Ionicons name="pencil" size={13} color={colors.textPrimary} />
          </View>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  hour: {
    alignItems: 'center',
    backgroundColor: colors.surfaceLight,
    borderRadius: radii.lg,
    justifyContent: 'center',
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.sm + spacing.xs,
  },
  row: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  step: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: spacing.sm + spacing.xs,
    minHeight: 64,
    paddingVertical: spacing.sm,
  },
  task: {
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
  },
  text: {
    flex: 1,
  },
  time: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
  },
}));
