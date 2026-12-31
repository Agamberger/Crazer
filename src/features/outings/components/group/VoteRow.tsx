import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { ILLUSTRATION_COLORS, makeStyles, opacity, spacing } from '@/shared/theme';
import { OutingMember } from '../../types/scheduling';
import { Illustration } from '../../utils/illustrationUtils';
import { Move } from '../../utils/rankingUtils';
import { ChoiceSheet } from '../../utils/placeSheetUtils';
import { joinNames } from '../../utils/threadUtils';
import { PlaceInfoButton } from '../thread/PlaceInfoButton';
import { LeaderBadge } from './LeaderBadge';
import { VoteLabel } from './VoteLabel';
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
  /** The drawing is the same on every line, and already at the top of the page. */
  isIconHidden?: boolean;
  /** The choice is a place that has a sheet. */
  sheet?: ChoiceSheet;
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
  onOpenSheet: () => void;
}

/**
 * A choice of the group over the full width, with its rank; the first one is larger and crowned.
 * « ⓘ » follows the name of a place: a tap on either side of it chooses the place.
 */
export const VoteRow: React.FC<VoteRowProps> = ({
  row,
  rank,
  move,
  isLeading,
  isColored,
  isReadOnly,
  disabled,
  onOpenSheet,
}) => {
  const styles = useStyles();
  const { voters, total, isChecked, illustration } = row;
  const names = joinNames(voters.map(({ displayName }) => displayName)) || 'personne';
  const spokenRank = isLeading ? 'En tête, ' : rank ? `Numéro ${rank}, ` : '';
  const height = isLeading ? styles.leading : styles.other;
  const press = {
    onPress: row.onPress,
    disabled: disabled || isReadOnly,
    activeOpacity: opacity.pressed,
  };
  const votes = (
    <>
      {voters.length > 0 ? <VoterFaces voters={voters} max={MAX_FACES} /> : null}
      {isReadOnly ? null : (
        <VoteMark
          isChecked={isChecked}
          label={row.mark}
          lineColor={isColored ? illustration.color : null}
        />
      )}
    </>
  );

  return (
    <View style={[styles.ring, isChecked && styles.ringChecked]}>
      <View style={[styles.row, isColored && { backgroundColor: illustration.color }]}>
        <TouchableOpacity
          {...press}
          style={[styles.side, height, row.sheet ? styles.name : styles.whole]}
          accessibilityRole={isReadOnly ? 'text' : 'checkbox'}
          accessibilityLabel={`${row.spokenTitle}. ${spokenRank}${voters.length} sur ${total} : ${names}`}
          accessibilityState={isReadOnly ? undefined : { checked: isChecked, disabled }}
          testID={row.testID}
        >
          <VoteLabel
            row={row}
            rank={rank}
            move={move}
            isLeading={isLeading}
            isColored={isColored}
          />
          {row.sheet ? null : votes}
        </TouchableOpacity>
        {row.sheet ? (
          <>
            <PlaceInfoButton
              name={row.title}
              color={isColored ? ILLUSTRATION_COLORS.ink : undefined}
              onPress={onOpenSheet}
              testID={`${row.testID}-info`}
            />
            <TouchableOpacity
              {...press}
              style={[styles.side, height, styles.votes]}
              accessible={false}
              focusable={false}
              aria-hidden
              importantForAccessibility="no-hide-descendants"
              testID={`${row.testID}-votes`}
            >
              {votes}
            </TouchableOpacity>
          </>
        ) : null}
      </View>
      {isLeading ? <LeaderBadge icon="crown" style={styles.crown} /> : null}
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  crown: {
    left: 14,
    top: -10,
    transform: [{ rotate: '-12deg' }],
  },
  leading: {
    minHeight: TILE_HEIGHT.leading,
  },
  name: {
    flexShrink: 1,
    paddingRight: 0,
  },
  other: {
    minHeight: TILE_HEIGHT.other,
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
  },
  side: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm + 2,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: 6,
  },
  votes: {
    flexGrow: 1,
    justifyContent: 'flex-end',
    paddingLeft: 0,
  },
  whole: {
    flex: 1,
  },
}));
