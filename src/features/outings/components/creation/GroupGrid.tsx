import React from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing } from '@/shared/theme';
import { isGroupSelected, ReadyGroup } from '../../utils/friendGroupUtils';
import { GroupTile } from './GroupTile';

export interface GroupGridProps {
  groups: ReadonlyArray<ReadyGroup>;
  selectedIds: ReadonlyArray<string>;
  query: string;
  onToggle: (group: ReadyGroup) => void;
  onEdit: (group: ReadyGroup) => void;
}

/** Groups of friends, three by row, above the friends themselves. */
export const GroupGrid: React.FC<GroupGridProps> = ({
  groups,
  selectedIds,
  query,
  onToggle,
  onEdit,
}) => (
  <View style={styles.grid} testID="friend-groups">
    {groups.map((group) => (
      <GroupTile
        key={group.id}
        group={group}
        selected={isGroupSelected(group, selectedIds)}
        query={query}
        onPress={() => onToggle(group)}
        onEdit={() => onEdit(group)}
      />
    ))}
  </View>
);

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -spacing.xs,
  },
});
