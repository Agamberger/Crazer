import React from 'react';
import { View } from 'react-native';
import { Chip } from '@/shared/components';
import { makeStyles, spacing } from '@/shared/theme';
import { ActivityResult } from '../../types/activities';
import { isSameWish, WISH_SUGGESTIONS } from '../../utils/wishUtils';
import { ThreadCard } from './ThreadCard';

export interface NextCardProps {
  wishes: ActivityResult[];
  /** Titles already in the programme (not suggested again). */
  placedTitles: string[];
  disabled: boolean;
  onAddWish: (activityId: string) => void;
  onAddIdea: (title: string) => void;
  onOther: () => void;
}

const QUICK_IDEAS = 4;

/** What could follow: the wishes left, then general ideas. */
export const NextIdeas: React.FC<NextCardProps> = ({
  wishes,
  placedTitles,
  disabled,
  onAddWish,
  onAddIdea,
  onOther,
}) => {
  const styles = useStyles();
  const known = [...placedTitles, ...wishes.map(({ activity }) => activity.title)];
  const ideas = WISH_SUGGESTIONS.filter(
    ({ value }) => !known.some((title) => isSameWish(title, value)),
  ).slice(0, QUICK_IDEAS);

  return (
    <View style={styles.chips}>
      {wishes.map(({ activity }) => (
        <Chip
          key={activity.id}
          label={activity.title}
          icon="add"
          style={styles.chip}
          disabled={disabled}
          onPress={() => onAddWish(activity.id)}
          accessibilityLabel={`Ajouter ${activity.title}`}
          testID={`next-wish-${activity.id}`}
        />
      ))}
      {ideas.map(({ value, emoji }) => (
        <Chip
          key={value}
          label={value}
          emoji={emoji}
          style={styles.chip}
          disabled={disabled}
          onPress={() => onAddIdea(value)}
          accessibilityLabel={`Ajouter ${value}`}
          testID={`next-idea-${value}`}
        />
      ))}
      <Chip
        style={styles.chip}
        label="Autre chose"
        onPress={onOther}
        disabled={disabled}
        testID="next-other"
      />
    </View>
  );
};

/** « Et après ? »: adds a step after the others. */
export const NextCard: React.FC<NextCardProps> = (props) => (
  <ThreadCard
    mark="+"
    tone="next"
    status="Quand vous voulez"
    title="Et après ?"
    testID="thread-next"
  >
    <NextIdeas {...props} />
  </ThreadCard>
);

const useStyles = makeStyles(({ colors }) => ({
  // A chip has the colour of the card it is drawn on.
  chip: {
    backgroundColor: colors.surfaceLight,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
}));
