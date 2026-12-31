import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Screen } from '@/shared/components';
import { ILLUSTRATION_COLORS, radii, spacing } from '@/shared/theme';
import { OutingRow } from '@/shared/types';
import { StampedResponse } from '../../hooks/useGuestAnswer';
import { useHardwareBack } from '../../hooks/useHardwareBack';
import { useLiveTicket } from '../../hooks/useLiveTicket';
import { UseOutingHubResult } from '../../hooks/useOutingHub';
import { HubSection } from '../../types/hub';
import { LiveRole, LiveStage } from '../../types/liveTicket';
import { ThreadStep } from '../../types/thread';
import { wishIllustration } from '../../utils/illustrationUtils';
import { stepTheme, ticketStatus } from '../../utils/liveTicketUtils';
import { AnswerStamp } from '../guest/AnswerStamp';
import { ThreadSheet, ThreadSheets } from '../thread/ThreadSheets';
import { Ticket } from '../ticket/Ticket';
import { TicketActions } from '../ticket/TicketFrame';
import { TicketHeader } from '../ticket/TicketHeader';
import { LiveMenu } from './LiveMenu';
import { LiveTicketBody } from './LiveTicketBody';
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

/** « Alice t’invite · sam. 2 janv. · 18:00 » */
const joinStatus = (...parts: ReadonlyArray<string | null>): string =>
  parts.filter(Boolean).join(' · ');

/** What the ticket asks to somebody who has not said yes: they read it, and answer. */
export interface TicketInvitation {
  title: string;
  /** « Alice t’invite », before the date. */
  invitedBy: string;
  /** Who comes and which days are proposed, above the programme. */
  introduction: React.ReactNode;
  /** The answers, instead of the next thing to do. */
  actions: TicketActions;
  stamp: StampedResponse | null;
}

export interface LiveTicketProps {
  outing: OutingRow;
  hub: UseOutingHubResult;
  userId: string;
  invitation?: TicketInvitation;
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
  invitation,
  onClose,
  onOpenSection,
}) => {
  const ticket = useLiveTicket(outing, hub, () => onOpenSection('when'));
  const { thread, live, current, next, stage, view } = ticket;
  const [sheet, setSheet] = useState<ThreadSheet | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const goBack = view === 'now' ? null : ticket.backToNow;
  useHardwareBack(goBack);
  const openStep = (stepId: string) =>
    ticket.open(stepId === current?.step.id ? { kind: 'now' } : { kind: 'step', stepId });

  const role: LiveRole = invitation ? 'invitee' : hub.isOrganizer ? 'organizer' : 'guest';
  // The invitation is about the whole outing, even when a step is in progress.
  const shown = invitation && view === 'now' ? undefined : ticket.shown;
  const nowTitle = invitation?.title ?? NOW_TITLES[stage];
  const title = view === 'add' ? 'Et après ?' : shown ? shownTitle(shown) : nowTitle;
  const status = ticketStatus(outing, stage, view === 'add' ? undefined : shown, live.now);
  const illustration = shown
    ? wishIllustration(stepTheme(shown), true)
    : { icon: 'sparkles' as const, color: ILLUSTRATION_COLORS.wishes.bar };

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
            invitation ? null : (
              <IconButton
                icon="ellipsis-horizontal"
                accessibilityLabel="Plus d’actions"
                onPress={() => setIsMenuOpen(true)}
                style={styles.menuButton}
                testID="btn-group-menu"
              />
            )
          }
        />
      }
      footer={
        <View>
          <Ticket
            parts={liveTicketParts({
              steps: thread.steps,
              presence: live.presence,
              hasDate: outing.start_date !== null,
              shownId: shown?.step.id,
              onOpen: openStep,
            })}
            addition={
              invitation
                ? undefined
                : {
                    label: 'Ajouter une étape',
                    isCurrent: view === 'add',
                    onPress: () => ticket.open({ kind: 'add' }),
                  }
            }
            {...(invitation?.actions ?? { stub: ticket.stub })}
          />
          {invitation?.stamp ? <AnswerStamp response={invitation.stamp} /> : null}
        </View>
      }
      footerVariant="floating"
      contentStyle={styles.content}
    >
      <LiveTicketBody
        outing={outing}
        ticket={ticket}
        status={view === 'now' && invitation ? joinStatus(invitation.invitedBy, status) : status}
        role={role}
        canEdit={hub.rights.canEdit}
        userId={userId}
        onOpenStep={openStep}
        onOpenSheet={setSheet}
      >
        {view === 'now' ? invitation?.introduction : null}
      </LiveTicketBody>
      <ThreadSheets
        outing={outing}
        now={live.now}
        sheet={sheet}
        thread={thread}
        canChooseDay={hub.rights.canChooseDay}
        onClose={() => setSheet(null)}
      />
      {isMenuOpen ? (
        <LiveMenu
          outing={outing}
          hub={hub}
          live={live}
          next={next}
          onOpenSection={onOpenSection}
          onDeleted={onClose}
          onClose={() => setIsMenuOpen(false)}
        />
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
