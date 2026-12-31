import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Animated, TouchableOpacity, View } from 'react-native';
import { AppText } from '@/shared/components';
import { usePop } from '@/shared/hooks';
import { ILLUSTRATION_COLORS, makeStyles, mix, opacity, spacing, useTheme } from '@/shared/theme';
import { Illustration } from '../../utils/illustrationUtils';
import { TileGrid } from '../ticket/TileGrid';

const TILE_LIGHTNESS = 0.45;

export interface ChoiceTileData {
  id: string;
  title: string;
  detail?: string;
  accessibilityLabel: string;
  illustrations: ReadonlyArray<Illustration>;
  isSelected: boolean;
  onPress: () => void;
  testID: string;
}

const ChoiceTile: React.FC<{ tile: ChoiceTileData; disabled: boolean }> = ({ tile, disabled }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const { ink, paper } = ILLUSTRATION_COLORS;
  const { isSelected, illustrations } = tile;
  const scale = usePop(isSelected);
  const textStyle = { color: isSelected ? paper : ink };
  return (
    <Animated.View style={[styles.item, { transform: [{ scale }] }]}>
      <TouchableOpacity
        style={[
          styles.tile,
          { backgroundColor: isSelected ? ink : mix(colors.primary, paper, TILE_LIGHTNESS) },
        ]}
        onPress={tile.onPress}
        disabled={disabled}
        activeOpacity={opacity.pressed}
        accessibilityRole="checkbox"
        accessibilityLabel={tile.accessibilityLabel}
        accessibilityState={{ checked: isSelected, disabled }}
        testID={tile.testID}
      >
        <View style={styles.icons}>
          {illustrations.map(({ icon, color }) => (
            <Ionicons
              key={icon}
              name={icon}
              size={illustrations.length > 1 ? 20 : 25}
              color={isSelected ? color : ink}
            />
          ))}
        </View>
        <AppText weight="bold" align="center" numberOfLines={2} style={[styles.title, textStyle]}>
          {tile.title}
        </AppText>
        {tile.detail ? (
          <AppText align="center" numberOfLines={2} style={[styles.detail, textStyle]}>
            {tile.detail}
          </AppText>
        ) : null}
      </TouchableOpacity>
    </Animated.View>
  );
};

/** Large tiles to tick on the ticket, as many as wanted. */
export const ChoiceTiles: React.FC<{
  tiles: ReadonlyArray<ChoiceTileData>;
  disabled: boolean;
}> = ({ tiles, disabled }) => (
  <TileGrid tiles={tiles} renderTile={(tile) => <ChoiceTile tile={tile} disabled={disabled} />} />
);

const useStyles = makeStyles(() => ({
  detail: {
    fontSize: 13,
    lineHeight: 16,
  },
  icons: {
    flexDirection: 'row',
    gap: 3,
  },
  item: {
    flex: 1,
  },
  tile: {
    alignItems: 'center',
    borderRadius: 18,
    flexGrow: 1,
    gap: 3,
    justifyContent: 'center',
    minHeight: 80,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.sm,
  },
  title: {
    fontSize: 14,
    lineHeight: 18,
  },
}));
