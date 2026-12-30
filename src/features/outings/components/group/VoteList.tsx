import React from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing } from '@/shared/theme';
import { VoteRow, VoteRowData } from './VoteRow';

export interface VoteListProps {
  rows: ReadonlyArray<VoteRowData>;
  disabled: boolean;
}

/** The choices of the group, one per line. */
export const VoteList: React.FC<VoteListProps> = ({ rows, disabled }) => (
  <View style={styles.list}>
    {rows.map((row) => (
      <VoteRow key={row.id} row={row} disabled={disabled} />
    ))}
  </View>
);

const styles = StyleSheet.create({
  list: {
    gap: spacing.sm,
  },
});
