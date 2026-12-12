import React from 'react';
import { View } from 'react-native';
import { AppText, Badge, IconButton } from '@/shared/components';
import { makeStyles, spacing, useTheme } from '@/shared/theme';
import { getPlaceCategoryLabel } from '../constants';
import { PlaceItem } from '../types/carte';

export interface PlaceDetailHeaderProps {
  place: PlaceItem;
  isSaved: boolean;
  onToggleSaved: () => void;
}

/** Top row of `PlaceDetailsSheet`: category, price, open status and the save button. */
export const PlaceDetailHeader: React.FC<PlaceDetailHeaderProps> = ({
  place,
  isSaved,
  onToggleSaved,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();

  const catInfo = getPlaceCategoryLabel(place.category);

  return (
    <View style={styles.header}>
      <View style={styles.row}>
        <Badge label={catInfo.name} tone={catInfo.badgeTone} />
        {place.priceRange ? (
          <AppText variant="caption" color="muted" weight="semibold">
            {place.priceRange}
          </AppText>
        ) : null}
        <PlaceOpenBadge isOpenNow={place.isOpenNow} />
      </View>

      <IconButton
        icon={isSaved ? 'star' : 'star-outline'}
        size="sm"
        color={isSaved ? colors.warning : undefined}
        onPress={onToggleSaved}
        accessibilityLabel={isSaved ? 'Retirer des enregistrés' : 'Enregistrer le lieu'}
        testID="bookmark-button"
      />
    </View>
  );
};

export interface PlaceOpenBadgeProps {
  /** Whether the place is open now; nothing is shown when unknown. */
  isOpenNow?: boolean;
}

/** « 🟢 Ouvert » / « 🔴 Fermé » badge of a place. */
export const PlaceOpenBadge: React.FC<PlaceOpenBadgeProps> = ({ isOpenNow }) => {
  const styles = useStyles();
  return isOpenNow === undefined ? null : (
    <Badge
      label={isOpenNow ? '🟢 Ouvert' : '🔴 Fermé'}
      tone="neutral"
      style={isOpenNow ? styles.openBadge : styles.closedBadge}
    />
  );
};

const useStyles = makeStyles(({ colors }) => ({
  closedBadge: {
    backgroundColor: colors.errorBackground,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  openBadge: {
    backgroundColor: colors.successBackground,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    flexShrink: 1,
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
}));
