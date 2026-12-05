import React from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  makeStyles,
  MIN_TOUCH_TARGET,
  PALETTES,
  Palette,
  radii,
  spacing,
  THEME_NAMES,
  ThemeName,
  typography,
} from '@/shared/theme';

export interface ThemePickerProps {
  value: ThemeName;
  onChange: (name: ThemeName) => void;
  testID?: string;
}

interface ThemeSwatchProps {
  name: ThemeName;
  palette: Palette;
  selected: boolean;
  onPress: () => void;
  testID?: string;
}

/** One theme preview: its background, three color dots and its name, drawn in its own colors. */
const ThemeSwatch: React.FC<ThemeSwatchProps> = React.memo(
  ({ name, palette, selected, onPress, testID }) => {
    const styles = useStyles();
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="radio"
        accessibilityState={{ checked: selected }}
        accessibilityLabel={`Thème ${palette.label}`}
        style={[styles.ring, selected && styles.ringSelected]}
        testID={testID ? `${testID}-${name}` : undefined}
      >
        <View style={[styles.swatch, { backgroundColor: palette.background }]}>
          <View style={styles.dots}>
            {[palette.accent, palette.accentAlt, palette.surface].map((color) => (
              <View
                key={color}
                style={[styles.dot, { backgroundColor: color, borderColor: palette.line }]}
              />
            ))}
          </View>
          <Text style={[styles.label, { color: palette.text }]}>{palette.label}</Text>
        </View>
      </Pressable>
    );
  },
);
ThemeSwatch.displayName = 'ThemeSwatch';

/** Grid of every available theme; the selected one is ringed. */
export const ThemePicker: React.FC<ThemePickerProps> = ({ value, onChange, testID }) => {
  const styles = useStyles();
  return (
    <View
      style={styles.grid}
      accessibilityRole="radiogroup"
      accessibilityLabel="Couleurs de l'app"
      testID={testID}
    >
      {THEME_NAMES.map((name) => (
        <View key={name} style={styles.cell}>
          <ThemeSwatch
            name={name}
            palette={PALETTES[name]}
            selected={name === value}
            onPress={() => onChange(name)}
            testID={testID}
          />
        </View>
      ))}
    </View>
  );
};

const DOT_SIZE = 30;
const RING_WIDTH = 2;
const RING_GAP = 3;

const useStyles = makeStyles(({ colors }) => ({
  cell: {
    flexBasis: '47%',
    flexGrow: 1,
  },
  dot: {
    borderRadius: DOT_SIZE / 2,
    borderWidth: 1,
    height: DOT_SIZE,
    width: DOT_SIZE,
  },
  dots: {
    flexDirection: 'row',
    gap: spacing.xs + 2,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md - 2,
  },
  label: {
    fontSize: typography.fontSizes.md,
    ...typography.weight.bold,
  },
  // Outer ring (text color) around a gap (page background), as in the design.
  ring: {
    borderColor: colors.transparent,
    borderRadius: radii.xl - 2 + RING_GAP + RING_WIDTH,
    borderWidth: RING_WIDTH,
    padding: RING_GAP,
  },
  ringSelected: {
    borderColor: colors.textPrimary,
  },
  swatch: {
    borderRadius: radii.xl - 2,
    gap: spacing.md - 4,
    minHeight: MIN_TOUCH_TARGET * 2,
    padding: spacing.md - 2,
  },
}));
