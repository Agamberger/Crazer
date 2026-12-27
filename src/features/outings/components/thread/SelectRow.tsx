import React from 'react';
import { View } from 'react-native';
import { AppText, Card } from '@/shared/components';
import { makeStyles, spacing } from '@/shared/theme';

export interface SelectRowProps {
  title: string;
  detail: string;
  /** Shown under the title, e.g. to tell two places of the same name apart. */
  children?: React.ReactNode;
  /** Shown on the right when selected (« ✓ », or a position). */
  mark: string;
  selected: boolean;
  onPress: () => void;
  testID: string;
}

/** A large row to pick in a sheet. */
export const SelectRow: React.FC<SelectRowProps> = ({
  title,
  detail,
  children,
  mark,
  selected,
  onPress,
  testID,
}) => {
  const styles = useStyles();
  return (
    <Card
      variant="outlined"
      style={[styles.row, selected && styles.selected]}
      onPress={onPress}
      accessibilityState={{ selected }}
      testID={testID}
    >
      <View style={styles.text}>
        <AppText weight="semibold">{title}</AppText>
        {children}
        <AppText variant="bodySmall" color="secondary">
          {detail}
        </AppText>
      </View>
      {selected ? (
        <AppText variant="h3" color="accent">
          {mark}
        </AppText>
      ) : null}
    </Card>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  selected: {
    borderColor: colors.primary,
  },
  text: {
    flex: 1,
  },
}));
