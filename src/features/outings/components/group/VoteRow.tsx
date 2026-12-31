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
import { ChoiceSheet } from '../../utils/placeSheetUtils';
import { joinNames } from '../../utils/threadUtils';
import { PlaceInfoButton } from '../thread/PlaceInfoButton';
import { LeaderBadge } from './LeaderBadge';
import { VoteMark } from './VoteMark';
import { VoteRank } from './VoteRank';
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

/** A choice of the group over the full width, with its rank; the first one is larger and crowned. */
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
  const { colors } = useTheme();
  const { voters, total, isChecked, illustration } = row;
  const { ink } = ILLUSTRATION_COLORS;
  const onColor = isColored && styles.onColor;
  const names = joinNames(voters.map(({ displayName }) => displayName)) || 'personne';
  const hasLittleRoomForName = isLeading && row.sheet !== undefined;
  const spokenRank = isLeading ? 'En tête, ' : rank ? `Numéro ${rank}, ` : '';

  return (
    <View style={[styles.ring, isChecked && styles.ringChecked]}>
      <View style={[styles.row, isColored && { backgroundColor: illustration.color }]}>
        <TouchableOpacity
          style={[styles.choice, isLeading && styles.choiceLeading, row.sheet && styles.beside]}
          onPress={row.onPress}
          disabled={disabled || isReadOnly}
          activeOpacity={opacity.pressed}
          accessibilityRole={isReadOnly ? 'text' : 'checkbox'}
          accessibilityLabel={`${row.spokenTitle}. ${spokenRank}${voters.length} sur ${total} : ${names}`}
          accessibilityState={isReadOnly ? undefined : { checked: isChecked, disabled }}
          testID={row.testID}
        >
          {rank ? (
            <VoteRank
              rank={rank}
              move={move}
              isLeading={isLeading}
              isColored={isColored}
              testID={row.testID}
            />
          ) : null}
          {row.isIconHidden || hasLittleRoomForName ? null : (
            <Ionicons
              name={illustration.icon}
              size={26}
              color={isColored ? ink : readableTint(illustration.color, colors.surface)}
            />
          )}
          <View style={styles.text}>
            <AppText
              weight="bold"
              numberOfLines={2}
              style={[
                isLeading ? styles.titleLeading : styles.title,
                hasLittleRoomForName && styles.titleTight,
                onColor,
              ]}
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
        </TouchableOpacity>
        {row.sheet ? (
          <PlaceInfoButton
            name={row.title}
            color={isColored ? ink : undefined}
            onPress={onOpenSheet}
            style={styles.info}
            testID={`${row.testID}-info`}
          />
        ) : null}
      </View>
      {isLeading ? <LeaderBadge icon="crown" style={styles.crown} /> : null}
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  /** Leaves the end of the line to the button. */
  beside: {
    paddingRight: 0,
  },
  choice: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: spacing.sm + 2,
    minHeight: TILE_HEIGHT.other,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: 6,
  },
  choiceLeading: {
    minHeight: TILE_HEIGHT.leading,
  },
  crown: {
    left: 14,
    top: -10,
    transform: [{ rotate: '-12deg' }],
  },
  detail: {
    fontSize: 13,
    lineHeight: 17,
  },
  info: {
    marginRight: spacing.xs,
  },
  onColor: {
    color: ILLUSTRATION_COLORS.ink,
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
  titleTight: {
    fontSize: 18,
    lineHeight: 22,
  },
}));
