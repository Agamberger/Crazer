import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Animated, TouchableOpacity, View } from 'react-native';
import { AppText } from '@/shared/components';
import {
  ILLUSTRATION_COLORS,
  makeStyles,
  opacity,
  radii,
  readableTint,
  spacing,
  useTheme,
} from '@/shared/theme';
import { useHop } from '../../hooks/useHop';
import { wishIllustration } from '../../utils/illustrationUtils';
import { Sparks } from './Sparks';

export interface WishTileProps {
  title: string;
  isPlace: boolean;
  selected: boolean;
  onPress: () => void;
  tileRef?: (view: React.ComponentRef<typeof View> | null) => void;
}

/** An idea to tick: it fills with its color once chosen. */
export const WishTile: React.FC<WishTileProps> = ({
  title,
  isPlace,
  selected,
  onPress,
  tileRef,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const hop = useHop(selected);
  const { icon, color } = wishIllustration(title, isPlace);
  const { ink, paper } = ILLUSTRATION_COLORS;
  return (
    <View ref={tileRef} style={styles.item}>
      {selected ? <Sparks clock={hop.clock} /> : null}
      <Animated.View style={{ transform: hop.transform }}>
        <TouchableOpacity
          style={[styles.tile, selected && [styles.tileSelected, { backgroundColor: color }]]}
          onPress={onPress}
          activeOpacity={opacity.pressed}
          accessibilityRole="checkbox"
          accessibilityLabel={title}
          accessibilityState={{ checked: selected }}
          testID={`wish-${title}`}
        >
          <View style={selected && styles.iconSelected}>
            <Ionicons
              name={icon}
              size={30}
              color={selected ? ink : readableTint(color, colors.surface)}
            />
          </View>
          <AppText
            weight="bold"
            align="center"
            numberOfLines={2}
            style={[styles.title, selected && styles.titleSelected]}
          >
            {title}
          </AppText>
          {selected ? (
            <View style={styles.check}>
              <Ionicons name="checkmark" size={13} color={paper} />
            </View>
          ) : null}
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  check: {
    alignItems: 'center',
    backgroundColor: ILLUSTRATION_COLORS.ink,
    borderRadius: 10,
    height: 20,
    justifyContent: 'center',
    position: 'absolute',
    right: 7,
    top: 7,
    width: 20,
  },
  iconSelected: {
    transform: [{ rotate: '-6deg' }, { scale: 1.08 }],
  },
  item: {
    flex: 1,
  },
  tile: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.transparent,
    borderRadius: radii.xl,
    borderWidth: 1.5,
    gap: 7,
    justifyContent: 'center',
    minHeight: 86,
    paddingHorizontal: spacing.xs,
  },
  tileSelected: {
    borderColor: ILLUSTRATION_COLORS.ink,
  },
  title: {
    fontSize: 14,
    lineHeight: 17,
  },
  titleSelected: {
    color: ILLUSTRATION_COLORS.ink,
  },
}));
