import { StyleSheet } from 'react-native';
import { UseGuestAnswerResult } from '../../hooks/useGuestAnswer';
import { TicketActions } from '../ticket/TicketFrame';

/**
 * The answers to an invitation, on the stub of the ticket and under it.
 * @param choice what the guest ticked, and how to send their answer.
 * @param hasDeclined they can only come after all.
 * @param comeLabel « Je viens », completed with the chosen days.
 */
export const answerActions = (
  { answer, isSaving, stamp }: UseGuestAnswerResult,
  hasDeclined: boolean,
  comeLabel: string,
): TicketActions => ({
  stub: {
    title: hasDeclined ? 'Finalement, je viens' : comeLabel,
    onPress: () => void answer('accepted'),
    loading: isSaving,
    testID: 'answer-accepted',
  },
  secondaryStyle: stamp ? styles.hidden : undefined,
  secondaryActions: hasDeclined
    ? []
    : [
        { title: 'Peut-être', onPress: () => void answer('maybe'), testID: 'answer-maybe' },
        {
          title: 'Je ne peux pas',
          onPress: () => void answer('declined'),
          testID: 'answer-declined',
        },
      ],
});

const styles = StyleSheet.create({
  /** Keeps its room, so that the ticket does not move under the stamp. */
  hidden: {
    opacity: 0,
  },
});
