import React from 'react';
import { View } from 'react-native';
import { StoredPlaceRef } from '@/features/carte/components/PlaceNameLabel';
import { AppText } from '@/shared/components';
import { makeStyles, radii, spacing } from '@/shared/theme';
import { CheckBadge } from '../CheckBadge';
import { PlaceLine } from '../thread/PlaceLine';

export interface DecidedPlaceProps {
  title: string;
  place: StoredPlaceRef | null | undefined;
}

/** The place chosen for the whole group. */
export const DecidedPlace: React.FC<DecidedPlaceProps> = ({ title, place }) => {
  const styles = useStyles();
  return (
    <View style={styles.card} testID="decided-place">
      <CheckBadge size={28} iconSize={17} />
      <View style={styles.text}>
        <AppText variant="bodySmall" color="secondary">
          Choisi pour tous
        </AppText>
        <AppText weight="bold">{title}</AppText>
        {place ? <PlaceLine title={title} place={place} /> : null}
      </View>
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  card: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.primary,
    borderRadius: radii.xl,
    borderWidth: 2,
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
  },
  text: {
    flex: 1,
  },
}));
