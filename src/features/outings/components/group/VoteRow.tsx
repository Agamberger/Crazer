import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Animated, TouchableOpacity, View } from 'react-native';
import { AppText } from '@/shared/components';
import { usePop } from '@/shared/hooks';
import { makeStyles, mix, opacity, radii, readableTint, spacing, useTheme } from '@/shared/theme';
import { useFillAnimation } from '../../hooks/useFillAnimation';
import { OutingMember } from '../../types/scheduling';
import { shareOf } from '../../utils/groupTicketUtils';
import { Illustration } from '../../utils/illustrationUtils';
import { joinNames } from '../../utils/threadUtils';
import { VoterFaces } from './VoterFaces';

/** Share of the empty color in the filling of a row: its text stays readable over it. */
export const VOTE_FILL_LIGHTNESS = { leading: 0.65, other: 0.85 };

export interface VoteRowData {
  id: string;
  title: string;
  detail?: string;
  /** Title and detail in full, read before the names. */
  spokenTitle: string;
  illustrations: ReadonlyArray<Illustration>;
  voters: ReadonlyArray<OutingMember>;
  /** Number of people the voters are counted against. */
  total: number;
  isLeading: boolean;
  /** The user wants it, or keeps it for the group. */
  isChecked: boolean;
  /** Rank shown instead of the check. */
  mark?: string;
  /** It cannot be chosen. */
  isUnavailable?: boolean;
  onPress: () => void;
  testID: string;
}

export interface VoteRowProps {
  row: VoteRowData;
  disabled: boolean;
}

/** A choice of the group, over the full width: it fills up with the people who want it. */
export const VoteRow: React.FC<VoteRowProps> = ({ row, disabled }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const { voters, total, isLeading, isChecked } = row;
  const isDisabled = disabled || row.isUnavailable;
  const fill = useFillAnimation(shareOf(voters.length, total));
  const checkScale = usePop(isChecked);
  const fillColor = mix(
    colors.primary,
    colors.surface,
    isLeading ? VOTE_FILL_LIGHTNESS.leading : VOTE_FILL_LIGHTNESS.other,
  );
  const count = isLeading ? `En tête : ${voters.length}` : `${voters.length} sur ${total}`;
  const names = joinNames(voters.map(({ displayName }) => displayName)) || 'personne';

  return (
    <TouchableOpacity
      style={[styles.row, isChecked && styles.rowChecked]}
      onPress={row.onPress}
      disabled={isDisabled}
      activeOpacity={opacity.pressed}
      accessibilityRole="checkbox"
      accessibilityLabel={`${row.spokenTitle}. ${count} : ${names}`}
      accessibilityState={{ checked: isChecked, disabled: isDisabled }}
      testID={row.testID}
    >
      <Animated.View
        style={[styles.fill, { backgroundColor: fillColor, transform: [{ scaleX: fill }] }]}
      />
      <View style={styles.icons}>
        {row.illustrations.map(({ icon, color }) => (
          <Ionicons
            key={icon}
            name={icon}
            size={row.illustrations.length > 1 ? 18 : 24}
            color={readableTint(color, voters.length > 0 ? fillColor : colors.surface)}
          />
        ))}
      </View>
      <View style={styles.text}>
        <AppText weight="bold" numberOfLines={2} style={styles.title}>
          {row.title}
        </AppText>
        {row.detail ? (
          <AppText numberOfLines={1} style={styles.small}>
            {row.detail}
          </AppText>
        ) : null}
      </View>
      <View style={styles.votes}>
        {voters.length > 0 ? <VoterFaces voters={voters} /> : null}
        <AppText weight={isLeading ? 'bold' : 'regular'} style={styles.small}>
          {count}
        </AppText>
      </View>
      <Animated.View
        style={[
          styles.check,
          isChecked && styles.checkFilled,
          row.isUnavailable && styles.checkUnavailable,
          { transform: [{ scale: checkScale }] },
        ]}
      >
        {isChecked && row.mark ? (
          <AppText weight="bold" style={styles.mark}>
            {row.mark}
          </AppText>
        ) : isChecked ? (
          <Ionicons name="checkmark" size={17} color={colors.onPrimary} />
        ) : null}
      </Animated.View>
    </TouchableOpacity>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  check: {
    alignItems: 'center',
    borderColor: colors.textSecondary,
    borderRadius: radii.full,
    borderWidth: 2,
    height: 28,
    justifyContent: 'center',
    width: 28,
  },
  checkFilled: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  checkUnavailable: {
    opacity: 0,
  },
  fill: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
    transformOrigin: 'left',
  },
  icons: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    width: 38,
  },
  mark: {
    color: colors.onPrimary,
    fontSize: 14,
    lineHeight: 18,
  },
  row: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.transparent,
    borderRadius: 20,
    borderWidth: 2,
    flexDirection: 'row',
    gap: spacing.sm + 2,
    minHeight: 68,
    overflow: 'hidden',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
  },
  rowChecked: {
    borderColor: colors.primary,
  },
  small: {
    fontSize: 13,
    lineHeight: 17,
  },
  text: {
    flex: 1,
  },
  title: {
    lineHeight: 21,
  },
  votes: {
    alignItems: 'flex-end',
  },
}));
