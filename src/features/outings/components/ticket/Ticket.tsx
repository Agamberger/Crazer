import React from 'react';
import { View } from 'react-native';
import { makeStyles } from '@/shared/theme';
import { TICKET_CORNER_RADIUS, TicketFrame, TicketFrameProps } from './TicketFrame';
import { TicketPartData } from './TicketPart';
import { TicketAddition, TicketStrip } from './TicketStrip';

/** Height of the folded ticket, above its stub. */
export const TICKET_PARTS_HEIGHT = 70;

export interface TicketProps extends Pick<TicketFrameProps, 'stub'> {
  parts: TicketPartData[];
  /** Adds a part, once there can be more. */
  addition?: TicketAddition;
}

/**
 * The ticket of an outing, fixed at the bottom of the screen: its parts fill up and lead back to
 * what they hold, and its stub is the one main action.
 */
export const Ticket: React.FC<TicketProps> = ({ parts, addition, stub }) => {
  const styles = useStyles();
  return (
    <TicketFrame stub={stub}>
      <View style={styles.parts}>
        <TicketStrip parts={parts} addition={addition} disabled={Boolean(stub.loading)} />
      </View>
    </TicketFrame>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  parts: {
    backgroundColor: colors.surfaceLight,
    borderTopLeftRadius: TICKET_CORNER_RADIUS,
    borderTopRightRadius: TICKET_CORNER_RADIUS,
    flexDirection: 'row',
    height: TICKET_PARTS_HEIGHT,
    overflow: 'hidden',
  },
}));
