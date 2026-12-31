import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { View } from 'react-native';
import { AppText } from '@/shared/components';
import { ILLUSTRATION_COLORS, makeStyles, useTheme } from '@/shared/theme';
import { Move } from '../../utils/rankingUtils';

export interface VoteRankProps {
  rank: number;
  /** Way it went the last time the ranking changed. */
  move?: Move;
  isLeading: boolean;
  /** On a line filled with a color. */
  isColored: boolean;
  testID: string;
}

/** Rank of a choice, with a small arrow once it has moved. */
export const VoteRank: React.FC<VoteRankProps> = ({ rank, move, isLeading, isColored, testID }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const { ink } = ILLUSTRATION_COLORS;
  const moveColor = move === 'up' ? colors.primaryText : colors.textSecondary;
  return (
    <View style={styles.rank}>
      <AppText
        variant="h2"
        style={[isLeading ? styles.first : styles.number, isColored && { color: ink }]}
      >
        {rank}
      </AppText>
      {move ? (
        <Ionicons
          name={move === 'up' ? 'caret-up' : 'caret-down'}
          size={12}
          color={isColored ? ink : moveColor}
          testID={`${testID}-${move}`}
        />
      ) : null}
    </View>
  );
};

const useStyles = makeStyles(() => ({
  first: {
    fontSize: 44,
    lineHeight: 48,
  },
  number: {
    fontSize: 28,
    lineHeight: 32,
  },
  rank: {
    alignItems: 'center',
    minWidth: 30,
  },
}));
