import React from 'react';
import { View } from 'react-native';
import { StoredPlaceRef } from '@/features/carte/components/PlaceNameLabel';
import { AppText } from '@/shared/components';
import { makeStyles, spacing } from '@/shared/theme';
import { OutingMember } from '../../types/scheduling';
import { MemberFaces } from './MemberFaces';
import { PlaceLine } from './PlaceLine';

export interface ChoiceRowProps {
  title: string;
  detail?: string;
  place?: StoredPlaceRef | null;
  /** What the place is compared to, when the title says more (« Groupe 1 · … »). */
  placeTitle?: string;
  members: OutingMember[];
  emptyLabel?: string;
  testID: string;
}

/** One possible answer of a card: what it is and who wants it. */
export const ChoiceRow: React.FC<ChoiceRowProps> = ({
  title,
  detail,
  place,
  placeTitle,
  members,
  emptyLabel,
  testID,
}) => {
  const styles = useStyles();
  return (
    <View style={styles.row} testID={testID}>
      <View style={styles.text}>
        <AppText weight="semibold">{title}</AppText>
        {detail ? (
          <AppText variant="bodySmall" color="secondary">
            {detail}
          </AppText>
        ) : null}
        {place ? <PlaceLine title={placeTitle ?? title} place={place} /> : null}
        <MemberFaces members={members} emptyLabel={emptyLabel} />
      </View>
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  row: {
    alignItems: 'center',
    borderTopColor: colors.border,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    paddingTop: spacing.sm + 4,
  },
  text: {
    flex: 1,
    gap: spacing.xs,
  },
}));
