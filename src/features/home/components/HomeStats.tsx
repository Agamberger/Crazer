import React from 'react';
import { Text, View } from 'react-native';
import { makeStyles, radii, spacing, typography } from '@/shared/theme';
import { HomeStat } from '../utils/homeDashboardUtils';

export interface StatCardProps {
  /** « Sorties · décembre » */
  label: string;
  stat: HomeStat;
  /** « sorties faites », shown after the total. */
  unit?: string;
  barColor: string;
  testID: string;
}

/** A stat card: label, big value over the total, and a progress bar. */
export const StatCard: React.FC<StatCardProps> = ({ label, stat, unit, barColor, testID }) => {
  const styles = useStyles();
  const ratio = stat.total > 0 ? Math.min(stat.value / stat.total, 1) : 0;

  return (
    <View style={styles.card} testID={testID}>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      <Text style={styles.valueRow} testID={`${testID}-value`}>
        <Text style={styles.value}>{stat.value}</Text>
        <Text style={styles.total}>
          {' '}
          / {stat.total}
          {unit ? ` ${unit}` : ''}
        </Text>
      </Text>
      <View style={styles.track}>
        <View
          style={[styles.bar, { backgroundColor: barColor, width: `${Math.round(ratio * 100)}%` }]}
          testID={`${testID}-bar`}
        />
      </View>
    </View>
  );
};

export interface HomeStatsRowProps {
  children: React.ReactNode;
}

/** Two stat cards side by side. */
export const HomeStatsRow: React.FC<HomeStatsRowProps> = ({ children }) => {
  const styles = useStyles();
  return (
    <View style={styles.row} testID="home-stats">
      {children}
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  bar: {
    borderRadius: radii.full,
    height: '100%',
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderWidth: 1,
    flex: 1,
    padding: spacing.md,
  },
  label: {
    color: colors.textSecondary,
    fontSize: typography.fontSizes.xs,
    ...typography.weight.regular,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm + 2,
    marginBottom: spacing.lg,
  },
  total: {
    color: colors.textSecondary,
    fontSize: typography.fontSizes.sm,
    ...typography.weight.regular,
  },
  track: {
    backgroundColor: colors.surfaceLight,
    borderRadius: radii.full,
    height: 6,
    marginTop: spacing.sm,
    overflow: 'hidden',
  },
  value: {
    color: colors.textPrimary,
    fontSize: typography.fontSizes.xxl,
    ...typography.heading,
  },
  valueRow: {
    marginTop: spacing.sm,
  },
}));
