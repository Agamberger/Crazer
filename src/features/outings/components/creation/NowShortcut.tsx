import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Animated, TouchableOpacity } from 'react-native';
import { AppText } from '@/shared/components';
import {
  iconSizes,
  makeStyles,
  opacity,
  radii,
  readableTint,
  spacing,
  typography,
  useTheme,
} from '@/shared/theme';
import { useHop } from '../../hooks/useHop';
import { NOW_ILLUSTRATION } from '../../utils/illustrationUtils';

export interface NowShortcutProps {
  selected: boolean;
  onPress: () => void;
}

/** « Maintenant »: nothing to vote on, the outing is for right away. */
export const NowShortcut: React.FC<NowShortcutProps> = ({ selected, onPress }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const { transform } = useHop(selected);
  const { icon, color } = NOW_ILLUSTRATION;
  return (
    <Animated.View style={{ transform }}>
      <TouchableOpacity
        style={[styles.button, selected && styles.buttonSelected]}
        onPress={onPress}
        activeOpacity={opacity.pressed}
        accessibilityRole="button"
        accessibilityLabel="Maintenant, on se retrouve tout de suite"
        accessibilityState={{ selected }}
        testID="shortcut-now"
      >
        <Ionicons
          name={icon}
          size={iconSizes.lg}
          color={selected ? colors.onPrimary : readableTint(color, colors.surfaceLight)}
        />
        <AppText weight="bold" style={[styles.label, selected && styles.onPrimary]}>
          Maintenant
        </AppText>
        <AppText color="secondary" style={[styles.detail, selected && styles.onPrimary]}>
          On se retrouve tout de suite
        </AppText>
      </TouchableOpacity>
    </Animated.View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  button: {
    alignItems: 'center',
    backgroundColor: colors.surfaceLight,
    borderRadius: radii.xl,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 52,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  buttonSelected: {
    backgroundColor: colors.primary,
  },
  detail: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'right',
  },
  label: {
    fontSize: typography.fontSizes.md,
  },
  onPrimary: {
    color: colors.onPrimary,
  },
}));
