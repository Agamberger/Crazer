import React from 'react';
import { StyleSheet, View } from 'react-native';
import { StampedResponse } from '../../hooks/useGuestAnswer';
import { TicketStamp } from '../ticket/TicketStamp';

const STAMP_LABELS: Record<StampedResponse, string> = {
  accepted: 'Je viens',
  maybe: 'Peut-être',
};

/** The answer, stamped on the ticket once it is saved. */
export const AnswerStamp: React.FC<{ response: StampedResponse }> = ({ response }) => (
  <View style={styles.overlay} pointerEvents="none">
    <TicketStamp label={STAMP_LABELS[response]} testID="answer-stamp" />
  </View>
);

const styles = StyleSheet.create({
  overlay: {
    alignItems: 'center',
    bottom: 0,
    justifyContent: 'center',
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
});
