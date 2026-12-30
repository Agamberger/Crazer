import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { AppText, Card, IconButton, Screen } from '@/shared/components';
import { ILLUSTRATION_COLORS, radii, spacing } from '@/shared/theme';
import { OutingRow } from '@/shared/types';
import { useHardwareBack } from '../../hooks/useHardwareBack';
import { useLiveTicket } from '../../hooks/useLiveTicket';
import { UseOutingHubResult } from '../../hooks/useOutingHub';
import { HubSection } from '../../types/hub';
import { LiveStage } from '../../types/liveTicket';
import { ThreadStep } from '../../types/thread';
import { wishIllustration } from '../../utils/illustrationUtils';
import { stepTheme, ticketStatus } from '../../utils/liveTicketUtils';
import { GroupMenu } from '../group/GroupMenu';
import { NextCard, NextCardProps, NextIdeas } from '../thread/NextCard';
import { OutingMap } from '../thread/OutingMap';
import { ThreadSheet, ThreadSheets } from '../thread/ThreadSheets';
import { Ticket } from '../ticket/Ticket';
import { TicketHeader } from '../ticket/TicketHeader';
import { LiveMenuActions } from './LiveMenuActions';
import { LiveNow } from './LiveNow';
import { LivePlan } from './LivePlan';
import { LiveStep } from './LiveStep';
import { liveTicketParts } from './liveTicketParts';

const NOW_TITLES: Record<LiveStage, string> = {
  undated: 'Le programme',
  later: 'C’est calé !',
  today: 'Prêts ?',
  live: 'On est partis !',
};

/** A place chosen for everybody is named on its own card, under what the step is about. */
const shownTitle = (item: ThreadStep): string =>
  item.kind === 'fixed' && item.isDecided ? stepTheme(item) : item.step.title;

export interface LiveTicketProps {
  outing: OutingRow;
  hub: UseOutingHubResult;
  userId: string;
  onClose: () => void;
  onOpenSection: (section: HubSection) => void;
}

/**
 * The ticket once there is a programme: its parts are the steps, filled as the group goes on the
 * day, and its stub is what to do now. Any step can be opened, and the programme can change until the end.
 */
export const LiveTicket: React.FC<LiveTicketProps> = ({
  outing,
  hub,
  userId,
  onClose,
  onOpenSection,
}) => {
  const { isOrganizer } = hub;
  const ticket = useLiveTicket(outing, hub, () => onOpenSection('when'));
  const { thread, live, current, next, stage, view, shown } = ticket;
  const [sheet, setSheet] = useState<ThreadSheet | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const goBack = view === 'now' ? null : ticket.backToNow;
  useHardwareBack(goBack);
  const openStep = (stepId: string) =>
    ticket.open(stepId === current?.step.id ? { kind: 'now' } : { kind: 'step', stepId });

  const title = view === 'add' ? 'Et après ?' : shown ? shownTitle(shown) : NOW_TITLES[stage];
  const status = ticketStatus(outing, stage, view === 'add' ? undefined : shown, live.now);
  const illustration = shown
    ? wishIllustration(stepTheme(shown), true)
    : { icon: 'sparkles' as const, color: ILLUSTRATION_COLORS.wishes.bar };
  const step = { thread, live, pick: ticket.pick, userId, isOrganizer, onOpenSheet: setSheet };

  const add = async (action: Promise<boolean>) => {
    if (await action) ticket.backToNow();
  };
  const ideas: NextCardProps = {
    wishes: thread.wishes,
    placedTitles: thread.steps.map(stepTheme),
    disabled: thread.isSaving,
    onAddWish: (id) => void add(thread.addSteps([id])),
    onAddIdea: (idea) => void add(thread.addNext(idea, null)),
    onOther: () => setSheet({ kind: 'add-next' }),
  };

  return (
    <Screen
      scrollable
      testID="outing-hub"
      header={
        <TicketHeader
          title={title}
          context={outing.title}
          contextTestID="hub-title"
          drawing={illustration}
          back={{
            icon: 'arrow-back',
            label: goBack ? 'Retour au programme' : 'Retour',
            onPress: goBack ?? onClose,
            testID: 'btn-hub-close',
          }}
          action={
            <IconButton
              icon="ellipsis-horizontal"
              accessibilityLabel="Plus d’actions"
              onPress={() => setIsMenuOpen(true)}
              style={styles.menuButton}
              testID="btn-group-menu"
            />
          }
        />
      }
      footer={
        <Ticket
          parts={liveTicketParts({
            steps: thread.steps,
            presence: live.presence,
            hasDate: outing.start_date !== null,
            shownId: shown?.step.id,
            onOpen: openStep,
          })}
          addition={{
            label: 'Ajouter une étape',
            isCurrent: view === 'add',
            onPress: () => ticket.open({ kind: 'add' }),
          }}
          stub={ticket.stub}
        />
      }
      footerVariant="floating"
      contentStyle={styles.content}
    >
      {status ? (
        <AppText color="secondary" testID="live-status">
          {status}
        </AppText>
      ) : null}
      {view === 'step' && shown ? <LiveStep key={shown.step.id} item={shown} {...step} /> : null}
      {view === 'now' && live.isLive ? (
        <LiveNow current={current} next={next} onOpenStep={openStep} {...step} />
      ) : null}
      {view === 'now' && !live.isLive ? (
        <LivePlan steps={thread.steps} startDate={outing.start_date} onOpenStep={openStep} />
      ) : null}
      {view === 'add' ? (
        <Card>
          <NextIdeas {...ideas} />
        </Card>
      ) : null}
      {view === 'now' && !next ? <NextCard {...ideas} /> : null}
      {view === 'now' ? <OutingMap places={thread.places} /> : null}

      <ThreadSheets sheet={sheet} thread={thread} onClose={() => setSheet(null)} />
      {isMenuOpen ? (
        <GroupMenu
          outing={outing}
          isOrganizer={isOrganizer}
          onRename={hub.rename}
          onOpenDetails={() => {
            setIsMenuOpen(false);
            onOpenSection('what');
          }}
          onDeleted={onClose}
          onClose={() => setIsMenuOpen(false)}
        >
          <LiveMenuActions
            live={live}
            next={next}
            onOpenWho={() => onOpenSection('who')}
            onOpenWhen={() => onOpenSection('when')}
            onDone={() => setIsMenuOpen(false)}
          />
        </GroupMenu>
      ) : null}
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
    paddingTop: spacing.sm,
  },
  menuButton: {
    borderRadius: radii.full,
  },
});
