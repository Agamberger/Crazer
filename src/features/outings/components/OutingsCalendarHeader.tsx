import React from 'react';
import { View } from 'react-native';
import { AppText, Button, IconButton } from '@/shared/components';
import { makeStyles, spacing } from '@/shared/theme';

/** Small buttons grow vertically only: sideways, their touch areas would overlap the neighbours'. */
const SMALL_BUTTON_HIT_SLOP = { top: spacing.sm, bottom: spacing.sm, left: 0, right: 0 };

export interface OutingsCalendarHeaderProps {
  /** Title of the shown period. */
  title: string;
  onToday: () => void;
  /** The shown period already contains today: « Aujourd’hui » is greyed out. */
  isOnToday: boolean;
  onPrevious: () => void;
  onNext: () => void;
  /** Adds a refresh button when provided. */
  onRefresh?: () => void;
  refreshing?: boolean;
  testID: string;
}

/** Header of the agenda: title of the period, « Aujourd’hui », arrows and refresh. */
export const OutingsCalendarHeader: React.FC<OutingsCalendarHeaderProps> = ({
  title,
  onToday,
  isOnToday,
  onPrevious,
  onNext,
  onRefresh,
  refreshing = false,
  testID,
}) => {
  const styles = useStyles();
  return (
    <View style={styles.navigation}>
      <AppText variant="h3" style={styles.title} numberOfLines={1} testID={`${testID}-title`}>
        {title}
      </AppText>
      <Button
        title="Aujourd’hui"
        variant="outline"
        size="sm"
        onPress={onToday}
        disabled={isOnToday}
        testID={`${testID}-today`}
      />
      <IconButton
        icon="chevron-back"
        variant="ghost"
        size="sm"
        hitSlop={SMALL_BUTTON_HIT_SLOP}
        accessibilityLabel="Période précédente"
        onPress={onPrevious}
        testID={`${testID}-prev`}
      />
      <IconButton
        icon="chevron-forward"
        variant="ghost"
        size="sm"
        hitSlop={SMALL_BUTTON_HIT_SLOP}
        accessibilityLabel="Période suivante"
        onPress={onNext}
        testID={`${testID}-next`}
      />
      {onRefresh ? (
        <IconButton
          icon="refresh-outline"
          variant="ghost"
          size="sm"
          hitSlop={SMALL_BUTTON_HIT_SLOP}
          accessibilityLabel="Actualiser les sorties"
          onPress={onRefresh}
          disabled={refreshing}
          testID={`${testID}-refresh`}
        />
      ) : null}
    </View>
  );
};

const useStyles = makeStyles(() => ({
  navigation: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  title: {
    flex: 1,
  },
}));
