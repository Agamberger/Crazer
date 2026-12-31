import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { View } from 'react-native';
import { AppText } from '@/shared/components';
import { ILLUSTRATION_COLORS, makeStyles, radii, spacing } from '@/shared/theme';
import { wishIllustration } from '../../utils/illustrationUtils';

const MAX_DRAWINGS = 3;
const DRAWING_SIZE = 26;

/** What the group does, drawn then named: « Bar · Ciné ». */
export const OutingThemes: React.FC<{ themes: ReadonlyArray<string> }> = ({ themes }) => {
  const styles = useStyles();
  return (
    <View style={styles.row} testID="outing-themes">
      {themes.slice(0, MAX_DRAWINGS).map((theme) => {
        const { icon, color } = wishIllustration(theme);
        return (
          <View key={theme} style={[styles.drawing, { backgroundColor: color }]}>
            <Ionicons name={icon} size={15} color={ILLUSTRATION_COLORS.ink} />
          </View>
        );
      })}
      <AppText variant="bodySmall" color="secondary" numberOfLines={1} style={styles.names}>
        {themes.join(' · ')}
      </AppText>
    </View>
  );
};

const useStyles = makeStyles(() => ({
  drawing: {
    alignItems: 'center',
    borderRadius: radii.full,
    height: DRAWING_SIZE,
    justifyContent: 'center',
    width: DRAWING_SIZE,
  },
  names: {
    flex: 1,
    marginLeft: spacing.xs,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
  },
}));
