import React from 'react';
import { View } from 'react-native';
import { AppText } from '@/shared/components';
import { makeStyles, spacing, useTheme } from '@/shared/theme';
import { TicketPerson } from '../../types/creation';
import { FaceStack } from '../FaceStack';

const FACE_SIZE = 26;
const MAX_FACES = 3;

export interface OutingCompanyProps {
  people: ReadonlyArray<TicketPerson>;
  label: string;
}

/** Who comes to an outing, and how many have not answered. */
export const OutingCompany: React.FC<OutingCompanyProps> = ({ people, label }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.row} testID="outing-company">
      <FaceStack people={people} size={FACE_SIZE} max={MAX_FACES} ringColor={colors.surface} />
      <AppText variant="bodySmall" color="secondary" numberOfLines={1} style={styles.label}>
        {label}
      </AppText>
    </View>
  );
};

const useStyles = makeStyles(() => ({
  label: {
    flex: 1,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: FACE_SIZE,
  },
}));
