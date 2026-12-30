import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Animated, TouchableOpacity, View } from 'react-native';
import { AppText } from '@/shared/components';
import {
  iconSizes,
  makeStyles,
  opacity,
  radii,
  readableTint,
  spacing,
  useTheme,
} from '@/shared/theme';
import { useHop } from '../../hooks/useHop';
import { DayShortcut } from '../../types/creation';
import { MOMENT_ILLUSTRATIONS } from '../../utils/illustrationUtils';

interface ShortcutProps {
  shortcut: DayShortcut;
  selected: boolean;
  onPress: () => void;
}

const Shortcut: React.FC<ShortcutProps> = ({ shortcut, selected, onPress }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const { transform } = useHop(selected);
  const { icon, color } = MOMENT_ILLUSTRATIONS[Object.values(shortcut.moments)[0][0]];
  return (
    <Animated.View style={[styles.item, { transform }]}>
      <TouchableOpacity
        style={[styles.button, selected && styles.buttonSelected]}
        onPress={onPress}
        activeOpacity={opacity.pressed}
        accessibilityRole="button"
        accessibilityLabel={`${shortcut.label}, ${shortcut.detail}`}
        accessibilityState={{ selected }}
        testID={`shortcut-${shortcut.id}`}
      >
        <Ionicons
          name={icon}
          size={iconSizes.lg}
          color={selected ? colors.onPrimary : readableTint(color, colors.surfaceLight)}
        />
        <AppText weight="bold" align="center" style={[styles.label, selected && styles.onPrimary]}>
          {shortcut.label}
        </AppText>
        <AppText
          align="center"
          color="secondary"
          style={[styles.detail, selected && styles.onPrimary]}
        >
          {shortcut.detail}
        </AppText>
      </TouchableOpacity>
    </Animated.View>
  );
};

export interface DayShortcutsProps {
  shortcuts: DayShortcut[];
  isSelected: (shortcut: DayShortcut) => boolean;
  onPress: (shortcut: DayShortcut) => void;
}

/** The most common answers to « Quand ? », in one tap. */
export const DayShortcuts: React.FC<DayShortcutsProps> = ({ shortcuts, isSelected, onPress }) => {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      {shortcuts.map((shortcut) => (
        <Shortcut
          key={shortcut.id}
          shortcut={shortcut}
          selected={isSelected(shortcut)}
          onPress={() => onPress(shortcut)}
        />
      ))}
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  button: {
    alignItems: 'center',
    backgroundColor: colors.surfaceLight,
    borderRadius: radii.xl,
    justifyContent: 'center',
    minHeight: 76,
    paddingHorizontal: spacing.xs,
  },
  buttonSelected: {
    backgroundColor: colors.primary,
  },
  detail: {
    fontSize: 13,
    lineHeight: 18,
  },
  item: {
    flex: 1,
  },
  label: {
    fontSize: 14,
    lineHeight: 19,
  },
  onPrimary: {
    color: colors.onPrimary,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
}));
