import React from 'react';
import { View } from 'react-native';
import { AppText, Card } from '@/shared/components';
import { makeStyles, radii, spacing } from '@/shared/theme';

export type ThreadCardTone = 'question' | 'done' | 'next' | 'past';

export interface ThreadCardProps {
  /** « ? », « ✓ », « + » or the number of the step. */
  mark: string;
  tone: ThreadCardTone;
  /** Short state above the title (« À choisir ensemble », « 19:30 »…). */
  status: string;
  title: string;
  /** Button on the right of the title. */
  action?: React.ReactNode;
  /** Where the group is right now: stands out from the other cards. */
  isHighlighted?: boolean;
  children?: React.ReactNode;
  testID?: string;
}

/** One card of the outing's thread, on the full width of the screen. */
export const ThreadCard: React.FC<ThreadCardProps> = ({
  mark,
  tone,
  status,
  title,
  action,
  isHighlighted = false,
  children,
  testID,
}) => {
  const styles = useStyles();
  return (
    <Card style={[styles.card, isHighlighted && styles.highlighted]} testID={testID}>
      <View style={styles.header}>
        <View style={[styles.mark, styles[tone]]} accessibilityElementsHidden>
          <AppText weight="bold" style={styles[`${tone}Text`]}>
            {mark}
          </AppText>
        </View>
        <View style={styles.titles}>
          <AppText variant="bodySmall" color="secondary">
            {status}
          </AppText>
          <AppText variant="h3">{title}</AppText>
        </View>
        {action}
      </View>
      {children}
    </Card>
  );
};

const MARK_SIZE = 32;

const useStyles = makeStyles(({ colors }) => ({
  card: {
    gap: spacing.md,
  },
  done: {
    backgroundColor: colors.primary,
  },
  doneText: {
    color: colors.onPrimary,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm + 4,
  },
  highlighted: {
    borderColor: colors.primary,
    borderWidth: 2,
  },
  mark: {
    alignItems: 'center',
    borderRadius: radii.full,
    height: MARK_SIZE,
    justifyContent: 'center',
    width: MARK_SIZE,
  },
  next: {
    backgroundColor: colors.surfaceLight,
  },
  nextText: {
    color: colors.textPrimary,
  },
  past: {
    backgroundColor: colors.surfaceLight,
  },
  pastText: {
    color: colors.primaryText,
  },
  question: {
    backgroundColor: colors.secondary,
  },
  questionText: {
    color: colors.onSecondary,
  },
  titles: {
    flex: 1,
  },
}));
