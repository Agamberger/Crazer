import React from 'react';
import { AppText } from '@/shared/components';
import { makeStyles } from '@/shared/theme';
import { splitMatch } from '../../utils/friendSearch';

export interface MatchedNameProps {
  name: string;
  /** Search in progress: the letters it matches are highlighted. */
  query: string;
}

/** Name under a face, with the letters found by the search. */
export const MatchedName: React.FC<MatchedNameProps> = ({ name, query }) => {
  const styles = useStyles();
  const { before, match, after } = splitMatch(name, query);
  return (
    <AppText variant="bodySmall" weight="semibold" align="center" numberOfLines={2}>
      {before}
      {match ? (
        <AppText variant="bodySmall" weight="bold" style={styles.match}>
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
