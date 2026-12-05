import React from 'react';
import { TouchableOpacity, View, ViewProps } from 'react-native';
import { makeStyles, opacity, radii, spacing } from '@/shared/theme';

export type CardVariant = 'default' | 'elevated' | 'outlined';

export interface CardProps extends ViewProps {
  children: React.ReactNode;
  variant?: CardVariant;
  /** Rend la carte cliquable (TouchableOpacity, role « button »). */
  onPress?: () => void;
  disabled?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  variant = 'default',
  onPress,
  disabled,
  style,
  ...props
}) => {
  const styles = useStyles();

  const cardStyle = [
    styles.card,
    variant === 'elevated' && styles.elevated,
    variant === 'outlined' && styles.outlined,
    style,
  ];

  if (onPress) {
    return (
      <TouchableOpacity
        style={cardStyle}
        onPress={onPress}
        disabled={disabled}
        activeOpacity={opacity.pressed}
        accessibilityRole="button"
        {...props}
      >
        {children}
      </TouchableOpacity>
    );
  }

  return (
    <View style={cardStyle} {...props}>
      {children}
    </View>
  );
};

const useStyles = makeStyles(({ colors, scheme }) => ({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    padding: spacing.md + 2,
  },
  elevated: {
    elevation: 6,
    shadowColor: colors.shadow,
    shadowOffset: { height: 4, width: 0 },
    // Shadows need to be softer on light backgrounds.
    shadowOpacity: scheme === 'dark' ? 0.3 : 0.08,
    shadowRadius: 12,
  },
  outlined: {
    backgroundColor: colors.transparent,
    borderColor: colors.border,
    borderWidth: 1.5,
  },
}));
