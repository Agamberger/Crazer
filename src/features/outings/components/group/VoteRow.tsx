import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { AppText } from '@/shared/components';
import {
  ILLUSTRATION_COLORS,
  makeStyles,
  opacity,
  readableTint,
  spacing,
  useTheme,
} from '@/shared/theme';
import { OutingMember } from '../../types/scheduling';
import { Illustration } from '../../utils/illustrationUtils';
import { Move } from '../../utils/rankingUtils';
import { joinNames } from '../../utils/threadUtils';
import { LeaderBadge } from './LeaderBadge';
import { VoteMark } from './VoteMark';
import { VoterFaces } from './VoterFaces';

const MAX_FACES = 3;

const RING_WIDTH = 2;
const RING_GAP = 2;
const TILE_HEIGHT = { leading: 88, other: 62 };
const RING_HEIGHT = 2 * (RING_WIDTH + RING_GAP);

/** Least height of the line in the lead, and of the others. */
export const VOTE_ROW_HEIGHT = {
  leading: TILE_HEIGHT.leading + RING_HEIGHT,
  other: TILE_HEIGHT.other + RING_HEIGHT,
};

export interface VoteRowData {
  id: string;
  title: string;
  detail?: string;
  /** Title and detail in full, read before the names. */
  spokenTitle: string;
  illustration: Illustration;
  voters: ReadonlyArray<OutingMember>;
  /** Number of people the voters are counted against. */
  total: number;
  /** The user wants it, or keeps it for the group. */
  isChecked: boolean;
  /** Shown instead of the check. */
  mark?: string;
  onPress: () => void;
  testID: string;
}

export interface VoteRowProps {
  row: VoteRowData;
  /** `null` when nobody wants it, or when the choices are not ranked. */
  rank: number | null;
  /** Way it went the last time the ranking changed. */
  move?: Move;
  isLeading: boolean;
  /** Filled with the color of its drawing. */
  isColored: boolean;
  /** Nothing to tick: the choice is only read. */
  isReadOnly: boolean;
  disabled: boolean;
}

/** A choice of the group over the full width, with its rank; the first one is larger and crowned. */
export const VoteRow: React.FC<VoteRowProps> = ({
  row,
  rank,
  move,
  isLeading,
  isColored,
  isReadOnly,
  disabled,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const { voters, total, isChecked, illustration } = row;
  const { ink } = ILLUSTRATION_COLORS;
  const onColor = isColored && styles.onColor;
  const moveColor = move === 'up' ? colors.primaryText : colors.textSecondary;
  const names = joinNames(voters.map(({ displayName }) => displayName)) || 'personne';
  const spokenRank = isLeading ? 'En tête, ' : rank ? `Numéro ${rank}, ` : '';

  return (
    <TouchableOpacity
      style={[styles.ring, isChecked && styles.ringChecked]}
      onPress={row.onPress}
      disabled={disabled || isReadOnly}
      activeOpacity={opacity.pressed}
      accessibilityRole={isReadOnly ? 'text' : 'checkbox'}
      accessibilityLabel={`${row.spokenTitle}. ${spokenRank}${voters.length} sur ${total} : ${names}`}
      accessibilityState={isReadOnly ? undefined : { checked: isChecked, disabled }}
      testID={row.testID}
    >
      <View
        style={[
          styles.row,
          isLeading && styles.rowLeading,
          isColored && { backgroundColor: illustration.color },
        ]}
      >
        {rank ? (
          <View style={styles.rank}>
            <AppText variant="h2" style={[isLeading ? styles.first : styles.number, onColor]}>
              {rank}
            </AppText>
            {move ? (
              <Ionicons
                name={move === 'up' ? 'caret-up' : 'caret-down'}
                size={12}
                color={isColored ? ink : moveColor}
                testID={`${row.testID}-${move}`}
              />
            ) : null}
          </View>
        ) : null}
        <Ionicons
          name={illustration.icon}
          size={26}
          color={isColored ? ink : readableTint(illustration.color, colors.surface)}
        />
        <View style={styles.text}>
          <AppText
            weight="bold"
            numberOfLines={2}
            style={[isLeading ? styles.titleLeading : styles.title, onColor]}
          >
            {row.title}
          </AppText>
          {row.detail ? (
            <AppText numberOfLines={1} style={[styles.detail, onColor]}>
              {row.detail}
            </AppText>
          ) : null}
        </View>
        {voters.length > 0 ? <VoterFaces voters={voters} max={MAX_FACES} /> : null}
        {isReadOnly ? null : (
          <VoteMark
            isChecked={isChecked}
            label={row.mark}
            lineColor={isColored ? illustration.color : null}
          />
        )}
      </View>
      {isLeading ? <LeaderBadge icon="crown" style={styles.crown} /> : null}
    </TouchableOpacity>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  crown: {
    left: 14,
    top: -10,
    transform: [{ rotate: '-12deg' }],
  },
  detail: {
    fontSize: 13,
    lineHeight: 17,
  },
  first: {
    fontSize: 44,
    lineHeight: 48,
  },
  number: {
    fontSize: 28,
    lineHeight: 32,
  },
  onColor: {
    color: ILLUSTRATION_COLORS.ink,
  },
  rank: {
    alignItems: 'center',
    minWidth: 30,
  },
  ring: {
    borderColor: colors.transparent,
    borderRadius: 24,
    borderWidth: RING_WIDTH,
    padding: RING_GAP,
  },
  ringChecked: {
    borderColor: colors.primaryText,
  },
  row: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 20,
    flexDirection: 'row',
    gap: spacing.sm + 2,
    minHeight: TILE_HEIGHT.other,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: 6,
  },
  rowLeading: {
    minHeight: TILE_HEIGHT.leading,
  },
  text: {
    flex: 1,
  },
  title: {
    lineHeight: 21,
  },
  titleLeading: {
    fontSize: 21,
    lineHeight: 25,
  },
}));
