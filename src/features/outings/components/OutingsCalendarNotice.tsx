import React from 'react';
import { AppText } from '@/shared/components';
import { makeStyles, spacing } from '@/shared/theme';

export interface OutingsCalendarNoticeProps {
  /** Outings given to the agenda. */
  outingsCount: number;
  /** Outings the agenda cannot place (no date, cancelled). */
  hiddenOutingsCount: number;
  testID: string;
}

const hiddenOutingsMessage = (count: number): string =>
  count === 1
    ? '1 sortie sans date ou annulée n’est pas affichée dans l’agenda.'
    : `${count} sorties sans date ou annulées ne sont pas affichées dans l’agenda.`;

/** Message under the agenda header: no outing at all, or outings left out of the agenda. */
export const OutingsCalendarNotice: React.FC<OutingsCalendarNoticeProps> = ({
  outingsCount,
  hiddenOutingsCount,
  testID,
}) => {
  const styles = useStyles();

  if (outingsCount === 0) {
    return (
      <AppText variant="bodySmall" color="muted" style={styles.notice} testID={`${testID}-empty`}>
        Aucune sortie pour le moment.
      </AppText>
    );
  }
  if (hiddenOutingsCount > 0) {
    return (
      <AppText variant="bodySmall" color="muted" style={styles.notice} testID={`${testID}-hidden`}>
        {hiddenOutingsMessage(hiddenOutingsCount)}
      </AppText>
    );
  }
  return null;
};

const useStyles = makeStyles(() => ({
  notice: {
    paddingBottom: spacing.xs,
  },
}));
