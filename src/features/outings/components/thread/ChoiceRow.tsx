import React from 'react';
import { View } from 'react-native';
import { StoredPlaceRef } from '@/features/carte/components/PlaceNameLabel';
import { AppText, Button } from '@/shared/components';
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
  /** Label of the button; without it (or `onToggle`) the row is only read. */
  buttonLabel?: string;
  selected?: boolean;
  disabled?: boolean;
  onToggle?: () => void;
  testID: string;
}

/** One possible answer of a card: what it is, who wants it, and the user's own choice. */
export const ChoiceRow: React.FC<ChoiceRowProps> = ({
  title,
  detail,
  place,
  placeTitle,
  members,
  emptyLabel,
  buttonLabel,
  selected = false,
  disabled = false,
  onToggle,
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
      {buttonLabel && onToggle ? (
        <Button
          title={selected ? `✓ ${buttonLabel}` : buttonLabel}
          variant={selected ? 'primary' : 'outline'}
          size="sm"
          disabled={disabled}
          onPress={onToggle}
          accessibilityLabel={`${buttonLabel} : ${title}`}
          accessibilityState={{ selected, disabled }}
          testID={`${testID}-toggle`}
        />
      ) : null}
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
