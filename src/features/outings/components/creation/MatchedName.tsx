import React from 'react';
import { AppText } from '@/shared/components';
import { makeStyles } from '@/shared/theme';
import { splitMatch } from '../../utils/friendSearch';

export interface MatchedNameProps {
  name: string;
  /** Search in progress: the letters it matches are highlighted. */
  query: string;
  /** Color of the whole name, where the usual ones cannot be read. */
  color?: string;
}

/** Name under a face, with the letters found by the search. */
export const MatchedName: React.FC<MatchedNameProps> = ({ name, query, color }) => {
  const styles = useStyles();
  const { before, match, after } = splitMatch(name, query);
  return (
    <AppText
      variant="bodySmall"
      weight="semibold"
      align="center"
      numberOfLines={2}
      style={color ? { color } : undefined}
    >
      {before}
      {match ? (
        <AppText variant="bodySmall" weight="bold" style={color ? { color } : styles.match}>
          {match}
        </AppText>
      ) : null}
      {after}
    </AppText>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  match: {
    color: colors.primaryText,
  },
}));
