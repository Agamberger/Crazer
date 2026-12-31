import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { View } from 'react-native';
import { AppText } from '@/shared/components';
import { ILLUSTRATION_COLORS, makeStyles, readableTint, useTheme } from '@/shared/theme';
import { Move } from '../../utils/rankingUtils';
import { VoteRank } from './VoteRank';
import { VoteRowData } from './VoteRow';

export interface VoteLabelProps {
  row: VoteRowData;
  rank: number | null;
  move?: Move;
  isLeading: boolean;
  isColored: boolean;
}

/**
 * Rank, drawing and name of a choice. A place with a sheet leaves room for its « ⓘ »: its name is
 * only as wide as it needs, and the larger line has no drawing.
 */
export const VoteLabel: React.FC<VoteLabelProps> = ({ row, rank, move, isLeading, isColored }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const { ink } = ILLUSTRATION_COLORS;
  const onColor = isColored && styles.onColor;
  const hasSheet = row.sheet !== undefined;
  const hasLittleRoom = isLeading && hasSheet;
  return (
    <>
      {rank ? (
        <VoteRank
          rank={rank}
          move={move}
          isLeading={isLeading}
          isColored={isColored}
          testID={row.testID}
        />
      ) : null}
      {row.isIconHidden || hasLittleRoom ? null : (
        <Ionicons
          name={row.illustration.icon}
          size={26}
          color={isColored ? ink : readableTint(row.illustration.color, colors.surface)}
        />
      )}
      <View style={hasSheet ? styles.fitted : styles.filling}>
        <AppText
          weight="bold"
          numberOfLines={2}
          style={[
            isLeading ? styles.titleLeading : styles.title,
            hasLittleRoom && styles.titleTight,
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
    </>
  );
};

const useStyles = makeStyles(() => ({
  detail: {
    fontSize: 13,
    lineHeight: 17,
  },
  filling: {
    flex: 1,
  },
  fitted: {
    flexShrink: 1,
  },
  onColor: {
    color: ILLUSTRATION_COLORS.ink,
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
