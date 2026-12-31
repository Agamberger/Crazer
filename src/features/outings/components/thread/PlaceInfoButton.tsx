import React from 'react';
import { IconButton } from '@/shared/components';
import { useTheme } from '@/shared/theme';

/** As large as the marks and the faces of a line. */
const ICON_SIZE = 28;

export interface PlaceInfoButtonProps {
  /** Name of the place, read aloud. */
  name: string;
  /** On a colored line; the accent color by default. */
  color?: string;
  onPress: () => void;
  testID: string;
}

/**
 * « ⓘ » next to a place: opens its sheet. It has no margin to touch around it, since
 * the line does something else.
 */
export const PlaceInfoButton: React.FC<PlaceInfoButtonProps> = ({
  name,
  color,
  onPress,
  testID,
}) => {
  const { colors } = useTheme();
  return (
    <IconButton
      icon="information-circle"
      iconSize={ICON_SIZE}
      variant="ghost"
      color={color ?? colors.primaryText}
      accessibilityLabel={`Voir la fiche de ${name}`}
      onPress={onPress}
      hitSlop={0}
      testID={testID}
    />
  );
};
