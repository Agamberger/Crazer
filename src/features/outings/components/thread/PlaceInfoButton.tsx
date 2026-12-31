import React from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import { IconButton } from '@/shared/components';
import { useTheme } from '@/shared/theme';

export interface PlaceInfoButtonProps {
  /** Name of the place, read aloud. */
  name: string;
  /** On a colored line; the accent color by default. */
  color?: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  testID: string;
}

/**
 * « ⓘ » next to a place: opens its sheet. It is only as large as it looks, since the line around
 * it does something else.
 */
export const PlaceInfoButton: React.FC<PlaceInfoButtonProps> = ({
  name,
  color,
  onPress,
  style,
  testID,
}) => {
  const { colors } = useTheme();
  return (
    <IconButton
      icon="information-circle-outline"
      variant="ghost"
      color={color ?? colors.primaryText}
      accessibilityLabel={`Voir la fiche de ${name}`}
      onPress={onPress}
      hitSlop={0}
      style={style}
      testID={testID}
    />
  );
};
