import React from 'react';
import { Animated, ScrollView, View } from 'react-native';
import { makeStyles } from '@/shared/theme';
import { useUnfold } from '../../hooks/useUnfold';
import { TICKET_PARTS_HEIGHT } from './Ticket';
import { TICKET_CORNER_RADIUS } from './TicketFrame';

export interface UnfoldedTicketProps {
  children: React.ReactNode;
  testID: string;
}

/** Upper part of a ticket, which unfolds; it scrolls inside when the screen is too small. */
export const UnfoldedTicket: React.FC<UnfoldedTicketProps> = ({ children, testID }) => {
  const styles = useStyles();
  const { onLayout, opacity, translateY } = useUnfold(TICKET_PARTS_HEIGHT);
  return (
    <View style={styles.window}>
      <Animated.View
        style={[styles.body, { opacity, transform: [{ translateY }] }]}
        onLayout={onLayout}
        testID={testID}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      </Animated.View>
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  body: {
    backgroundColor: colors.primary,
    borderTopLeftRadius: TICKET_CORNER_RADIUS,
    borderTopRightRadius: TICKET_CORNER_RADIUS,
    flexShrink: 1,
    overflow: 'hidden',
  },
  content: {
    padding: 20,
  },
  scroll: {
    flexGrow: 0,
  },
  window: {
    flexShrink: 1,
    overflow: 'hidden',
  },
}));
