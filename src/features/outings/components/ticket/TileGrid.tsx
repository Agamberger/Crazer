import React from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing } from '@/shared/theme';

const MAX_COLUMNS = 3;

const columnsFor = (count: number): number => (count === 4 ? 2 : Math.min(count, MAX_COLUMNS));

export interface TileGridProps<T extends { id: string }> {
  tiles: ReadonlyArray<T>;
  renderTile: (tile: T) => React.ReactNode;
}

/** Rows of tiles of the same width: three columns, or two for four tiles. */
export const TileGrid = <T extends { id: string }>({ tiles, renderTile }: TileGridProps<T>) => {
  const columns = columnsFor(tiles.length);
  const rows = Array.from({ length: Math.ceil(tiles.length / columns) }, (_row, index) =>
    tiles.slice(index * columns, (index + 1) * columns),
  );
  return (
    <View style={styles.grid}>
      {rows.map((row) => (
        <View key={row[0].id} style={styles.row}>
          {row.map((tile) => (
            <React.Fragment key={tile.id}>{renderTile(tile)}</React.Fragment>
          ))}
          {Array.from({ length: columns - row.length }, (_gap, index) => (
            <View key={index} style={styles.gap} />
          ))}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  gap: {
    flex: 1,
  },
  grid: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
});
