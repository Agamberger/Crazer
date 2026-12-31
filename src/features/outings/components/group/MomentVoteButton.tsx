import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Animated, TouchableOpacity, View } from 'react-native';
import { AppText } from '@/shared/components';
import { usePop } from '@/shared/hooks';
import {
  ILLUSTRATION_COLORS,
  makeStyles,
  opacity,
  radii,
  readableTint,
  useTheme,
} from '@/shared/theme';
import { MomentChoice } from '../../types/groupTicket';
import { OutingMember } from '../../types/scheduling';
import { MOMENT_ILLUSTRATIONS } from '../../utils/illustrationUtils';
import { choiceId } from '../../utils/momentVoteUtils';
import { spokenChoice } from '../../utils/proposalCalendarUtils';
import { joinNames } from '../../utils/threadUtils';
import { LeaderBadge } from './LeaderBadge';
import { VoterFaces } from './VoterFaces';

const MAX_FACES = 3;

export interface MomentVoteButtonProps {
  choice: MomentChoice;
  label: string;
  /** People who can. */
  voters: ReadonlyArray<OutingMember>;
  /** Number of people they are counted against. */
  total: number;
  /** I can, or it is the one being kept. */
  isMarked: boolean;
  isLeading: boolean;
  isPast: boolean;
  disabled: boolean;
  onPress: () => void;
}

/** A moment of the open day: who can, or an invitation to propose it. */
export const MomentVoteButton: React.FC<MomentVoteButtonProps> = ({
  choice,
  label,
  voters,
  total,
  isMarked,
  isLeading,
  isPast,
  disabled,
  onPress,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const scale = usePop(isMarked);
  const { icon, color } = MOMENT_ILLUSTRATIONS[choice.moment];
  const { ink } = ILLUSTRATION_COLORS;
  const hasVotes = voters.length > 0;
  const isDisabled = disabled || isPast;
  const names = joinNames(voters.map(({ displayName }) => displayName));
  const spokenVotes = hasVotes ? `${voters.length} sur ${total} : ${names}` : 'à proposer';
  return (
    <Animated.View style={[styles.item, { transform: [{ scale }] }]}>
      <TouchableOpacity
        style={[styles.ring, isMarked && styles.ringMarked]}
        onPress={onPress}
        disabled={isDisabled}
        activeOpacity={opacity.pressed}
        accessibilityRole="checkbox"
        accessibilityLabel={`${spokenChoice(choice)}. ${isPast ? 'Passé' : spokenVotes}`}
        accessibilityState={{ checked: isMarked, disabled: isDisabled }}
        testID={`vote-${choiceId(choice)}`}
      >
        <View
          style={[
            styles.tile,
            hasVotes && [styles.voted, { backgroundColor: color }],
            isPast && styles.past,
          ]}
        >
          <View style={styles.name}>
            <Ionicons
              name={icon}
              size={18}
              color={hasVotes ? ink : readableTint(color, colors.background)}
            />
            <AppText weight="bold" style={hasVotes && styles.onColor}>
              {label}
            </AppText>
          </View>
          {hasVotes ? (
            <VoterFaces voters={voters} max={MAX_FACES} />
          ) : (
            <AppText style={styles.hint}>{isPast ? 'Passé' : '+ Proposer'}</AppText>
          )}
        </View>
      </TouchableOpacity>
      {isLeading ? <LeaderBadge style={styles.leader} /> : null}
    </Animated.View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  hint: {
    fontSize: 13,
    lineHeight: 30,
  },
  item: {
    flex: 1,
  },
  leader: {
    right: -6,
    top: -8,
  },
  name: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 5,
  },
  onColor: {
    color: ILLUSTRATION_COLORS.ink,
  },
  past: {
    borderColor: colors.transparent,
    opacity: opacity.disabled,
  },
  ring: {
    borderColor: colors.transparent,
    borderRadius: radii.lg + 4,
    borderWidth: 2.5,
    padding: 1.5,
  },
  ringMarked: {
    borderColor: colors.primaryText,
  },
  tile: {
    alignItems: 'center',
    backgroundColor: colors.background,
    borderColor: colors.textMuted,
    borderRadius: radii.lg,
    borderStyle: 'dashed',
    borderWidth: 1.5,
    gap: 4,
    justifyContent: 'center',
    minHeight: 76,
  },
  voted: {
    borderColor: colors.transparent,
  },
}));
