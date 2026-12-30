import React from 'react';
import { Animated, TouchableOpacity, View } from 'react-native';
import { AppText } from '@/shared/components';
import { usePop } from '@/shared/hooks';
import { makeStyles, opacity, radii, spacing } from '@/shared/theme';
import { DayShortcut } from '../../types/creation';

interface ShortcutProps {
  shortcut: DayShortcut;
  selected: boolean;
  onPress: () => void;
}

const Shortcut: React.FC<ShortcutProps> = ({ shortcut, selected, onPress }) => {
  const styles = useStyles();
  const scale = usePop(selected);
  return (
    <Animated.View style={[styles.item, { transform: [{ scale }] }]}>
      <TouchableOpacity
        style={[styles.button, selected && styles.buttonSelected]}
        onPress={onPress}
        activeOpacity={opacity.pressed}
        accessibilityRole="button"
        accessibilityLabel={`${shortcut.label}, ${shortcut.detail}`}
        accessibilityState={{ selected }}
        testID={`shortcut-${shortcut.id}`}
      >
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
    backgroundColor: colors.surfaceLight,
    borderRadius: radii.lg,
    justifyContent: 'center',
    minHeight: 54,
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
