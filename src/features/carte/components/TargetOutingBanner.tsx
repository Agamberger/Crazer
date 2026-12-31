import React from 'react';
import { View } from 'react-native';
import { AppText, IconButton } from '@/shared/components';
import { makeStyles, radii, spacing, useTheme } from '@/shared/theme';
import { OutingTargetKind } from '../types/carte';

export interface TargetOutingBannerProps {
  /** Title of the outing that places are being added to. */
  outingTitle: string;
  /** Places become steps (default) or activity proposals. */
  kind?: OutingTargetKind;
  /** Goes back to the outing without adding anything. */
  onClear: () => void;
}

/** Map banner shown while places are being added to a specific outing. */
export const TargetOutingBanner: React.FC<TargetOutingBannerProps> = ({
  outingTitle,
  kind = 'step',
  onClear,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.targetBanner} testID="target-outing-banner">
      <IconButton
        icon="arrow-back"
        color={colors.textPrimary}
        onPress={onClear}
        accessibilityLabel="Retour à la sortie"
        testID="btn-clear-target-outing"
      />
      <View style={styles.targetBannerContent}>
        <AppText variant="caption" color="accent" weight="bold">
          {kind === 'activity' ? '💡 Proposer une activité pour' : '🎯 Ajout à la sortie'}
        </AppText>
        <AppText variant="bodySmall" weight="semibold" numberOfLines={1}>
          {outingTitle}
        </AppText>
      </View>
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  targetBanner: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.primary,
    borderRadius: radii.md,
    borderWidth: 1.5,
    elevation: 4,
    flexDirection: 'row',
    marginHorizontal: spacing.md,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 2,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  targetBannerContent: {
    flex: 1,
    marginLeft: spacing.sm,
  },
}));
