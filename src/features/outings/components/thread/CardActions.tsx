import React from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing } from '@/shared/theme';

export interface CardActionsProps {
  children: React.ReactNode;
}

/** Buttons at the bottom of a card, side by side, on several lines when they do not fit. */
export const CardActions: React.FC<CardActionsProps> = ({ children }) => (
  <View style={styles.row}>{children}</View>
);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
