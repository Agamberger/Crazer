import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing } from '@/shared/theme';
import { useSettledRanking } from '../../hooks/useSettledRanking';
import { useStackedLayout } from '../../hooks/useStackedLayout';
import { directionsUrl } from '../../utils/liveUtils';
import { PlaceSheet } from '../thread/PlaceSheet';
import { SlidingLine } from './SlidingLine';
import { VOTE_ROW_HEIGHT, VoteRow, VoteRowData } from './VoteRow';

export interface VoteListProps {
  /** In the order they were proposed. */
  rows: ReadonlyArray<VoteRowData>;
  /** The choices are groups that go separate ways, not a vote: they keep their order. */
  isSplit?: boolean;
  /** Off when the lines carry another number. */
  showRanks?: boolean;
  /** Nothing to tick: the choices are only read. */
  isReadOnly?: boolean;
  disabled: boolean;
}

/**
 * The choices of the group, one per line, from the most wanted to the least. « ⓘ » opens the sheet
 * of a place, where it can be chosen too.
 */
export const VoteList: React.FC<VoteListProps> = ({
  rows,
  isSplit = false,
  showRanks = true,
  isReadOnly = false,
  disabled,
}) => {
  const { ranking, moves } = useSettledRanking(
    rows.map(({ id, voters }) => ({ id, count: isSplit ? 0 : voters.length })),
  );
  const layout = useStackedLayout(
    ranking.map(({ id, isLeading }) => ({
      id,
      estimate: isLeading ? VOTE_ROW_HEIGHT.leading : VOTE_ROW_HEIGHT.other,
    })),
    spacing.sm,
  );
  const [openId, setOpenId] = useState<string | null>(null);
  const open = rows.find(({ id }) => id === openId);
  const { place, actionTitle } = open?.sheet ?? {};
  return (
    <View style={[styles.list, { height: layout.height }]}>
      {ranking.map(({ id, rank, isLeading }) => {
        const row = rows.find((candidate) => candidate.id === id);
        return row ? (
          <SlidingLine
            key={id}
            top={layout.topOf[id]}
            isAnimated={layout.isMeasured}
            onHeight={(height) => layout.onHeight(id, height)}
          >
            <VoteRow
              row={row}
              rank={showRanks ? rank : null}
              move={moves[id]}
              isLeading={isLeading}
              isColored={isLeading || (isSplit && row.voters.length > 0)}
              isReadOnly={isReadOnly}
              disabled={disabled}
              onOpenSheet={() => setOpenId(id)}
            />
          </SlidingLine>
        ) : null;
      })}
      {open && place ? (
        <PlaceSheet
          place={place}
          directions={directionsUrl(place)}
          action={
            actionTitle && !isReadOnly
              ? { title: actionTitle, disabled, onPress: open.onPress }
              : undefined
          }
          onClose={() => setOpenId(null)}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  list: {
    // Room for the crown of the first line.
    marginTop: spacing.sm,
  },
});
