import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Button, Card } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { OutingRow } from '@/shared/types';
import { UseLiveTicketResult } from '../../hooks/useLiveTicket';
import { HourChange, LiveRole } from '../../types/liveTicket';
import { stepTheme } from '../../utils/liveTicketUtils';
import { canMoveStep } from '../../utils/stepMoveUtils';
import { NextCard, NextCardProps, NextIdeas } from '../thread/NextCard';
import { OutingMap } from '../thread/OutingMap';
import { ThreadSheet } from '../thread/ThreadSheets';
import { LiveNow } from './LiveNow';
import { LivePlan } from './LivePlan';
import { LiveStep } from './LiveStep';

export interface LiveTicketBodyProps {
  outing: OutingRow;
  ticket: UseLiveTicketResult;
  /** When it is, in words. */
  status: string | null;
  role: LiveRole;
  /** The programme can be changed by the user. */
  canEdit: boolean;
  userId: string;
  onOpenStep: (stepId: string) => void;
  onOpenSheet: (sheet: ThreadSheet) => void;
  /** Under the status. */
  children?: React.ReactNode;
}

/** What is above the ticket of the steps: the programme, where the group is, or one step. */
export const LiveTicketBody: React.FC<LiveTicketBodyProps> = ({
  outing,
  ticket,
  status,
  role,
  canEdit,
  userId,
  onOpenStep,
  onOpenSheet,
  children,
}) => {
  const { thread, live, current, next, view, shown } = ticket;
  const step = { thread, live, pick: ticket.pick, userId, role, canEdit, onOpenSheet };
  const hourChangeOf: HourChange = (item) =>
    canEdit && canMoveStep(outing, item.step, live.now)
      ? () => onOpenSheet({ kind: 'step-hour', stepId: item.step.id })
      : undefined;
  const changeShownHour = view === 'step' && shown ? hourChangeOf(shown) : undefined;

  const add = async (action: Promise<boolean>) => {
    if (await action) ticket.backToNow();
  };
  const ideas: NextCardProps = {
    wishes: thread.wishes,
    placedTitles: thread.steps.map(stepTheme),
    disabled: thread.isSaving,
    onAddWish: (id) => void add(thread.addSteps([id])),
    onAddIdea: (idea) => void add(thread.addNext(idea, null)),
    onOther: () => onOpenSheet({ kind: 'add-next' }),
  };

  return (
    <>
      {status ? (
        <View style={styles.status}>
          <AppText color="secondary" style={styles.statusText} testID="live-status">
            {status}
          </AppText>
          {changeShownHour ? (
            <Button
              title="Changer l’heure"
              leftIcon="time-outline"
              variant="outline"
              size="sm"
              onPress={changeShownHour}
              testID="btn-step-hour"
            />
          ) : null}
        </View>
      ) : null}
      {children}
      {view === 'step' && shown ? <LiveStep key={shown.step.id} item={shown} {...step} /> : null}
      {view === 'now' && live.isLive ? (
        <LiveNow
          current={current}
          next={next}
          onOpenStep={onOpenStep}
          hourChangeOf={hourChangeOf}
          {...step}
        />
      ) : null}
      {view === 'now' && !live.isLive ? (
        <LivePlan
          steps={thread.steps}
          startDate={outing.start_date}
          role={role}
          onOpenStep={onOpenStep}
          hourChangeOf={hourChangeOf}
        />
      ) : null}
      {view === 'add' ? (
        <Card>
          <NextIdeas {...ideas} />
        </Card>
      ) : null}
      {view === 'now' && !next && role !== 'invitee' ? <NextCard {...ideas} /> : null}
      {view === 'now' ? <OutingMap places={thread.places} /> : null}
    </>
  );
};

const styles = StyleSheet.create({
  status: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  statusText: {
    flex: 1,
  },
});
