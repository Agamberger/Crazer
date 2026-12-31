import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Badge, SectionHeader } from '@/shared/components';
import { makeStyles, opacity, radii, spacing, typography } from '@/shared/theme';
import { OUTING_STATUS_CONFIG, OutingRow } from '@/shared/types';
import { HomeAgendaEntry, getDateTile } from '../utils/homeDashboardUtils';

export interface HomeAgendaSectionProps {
  entries: HomeAgendaEntry[];
  onOpenOuting: (outing: OutingRow) => void;
  onSeeAll: () => void;
}

/** « Sorties prévues »: the upcoming outings; hidden when empty. */
export const HomeAgendaSection: React.FC<HomeAgendaSectionProps> = ({
  entries,
  onOpenOuting,
  onSeeAll,
}) => {
  const styles = useStyles();
  if (entries.length === 0) return null;

  return (
    <View testID="home-agenda">
      <SectionHeader title="Sorties prévues" actionLabel="Tout voir" onAction={onSeeAll} />
      {entries.map(({ outing, subtitle }) => {
        const tile = getDateTile(outing.start_date);
        const status = OUTING_STATUS_CONFIG[outing.status];
        return (
          <TouchableOpacity
            key={outing.id}
            style={styles.row}
            onPress={() => onOpenOuting(outing)}
            activeOpacity={opacity.pressed}
            accessibilityRole="button"
            accessibilityLabel={`Ouvrir ${outing.title}`}
            testID={`home-agenda-${outing.id}`}
          >
            <View style={styles.tile}>
              {tile ? (
                <>
                  <Text style={styles.tileWeekday}>{tile.weekday}</Text>
                  <Text style={styles.tileDay}>{tile.day}</Text>
                </>
              ) : (
                <Text style={styles.tileDay}>?</Text>
              )}
            </View>
            <View style={styles.texts}>
              <Text style={styles.title} numberOfLines={2}>
                {outing.title}
              </Text>
              <Text style={styles.subtitle} numberOfLines={2}>
                {subtitle}
              </Text>
            </View>
            <Badge label={status?.label ?? outing.status} tone="info" />
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  row: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.sm,
    padding: spacing.md,
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: typography.fontSizes.sm,
    marginTop: 2,
    ...typography.weight.regular,
  },
  texts: {
    flex: 1,
  },
  tile: {
    alignItems: 'center',
    backgroundColor: colors.surfaceLight,
    borderRadius: radii.md,
    height: 60,
    justifyContent: 'center',
    width: 56,
  },
  tileDay: {
    color: colors.textPrimary,
    fontSize: typography.fontSizes.xl,
    ...typography.heading,
  },
  tileWeekday: {
    color: colors.textSecondary,
    fontSize: typography.fontSizes.xs,
    ...typography.weight.semibold,
  },
  title: {
    color: colors.textPrimary,
    fontSize: typography.fontSizes.md,
    ...typography.weight.bold,
  },
}));
