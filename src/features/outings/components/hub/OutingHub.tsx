import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { EmptyState, IconButton, Loader, Screen } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { useMyAnswer } from '../../hooks/useMyAnswer';
import { useNow } from '../../hooks/useNow';
import { useOutingHub } from '../../hooks/useOutingHub';
import { useReturnSection } from '../../hooks/useReturnSection';
import { useOutingsStore } from '../../store/useOutingsStore';
import { RepeatedOuting } from '../../types/creation';
import { HubSection } from '../../types/hub';
import { isAtTicketStage } from '../../utils/guestAnswerUtils';
import { isAtLiveStage } from '../../utils/liveTicketUtils';
import { canStartOuting } from '../../utils/liveUtils';
import { GroupTicket } from '../group/GroupTicket';
import { GuestInvitation } from '../guest/GuestInvitation';
import { LiveTicket } from '../live/LiveTicket';
import { SouvenirTicket } from '../souvenir/SouvenirTicket';
import { AnswerBar } from '../thread/AnswerBar';
import { OutingThread } from '../thread/OutingThread';
import { DeleteOutingButton } from './DeleteOutingButton';
import { WhatPanel } from './WhatPanel';
import { OutingHubTitle } from './OutingHubTitle';
import { WhenPanel } from './WhenPanel';
import { WhoPanel } from './WhoPanel';

export interface OutingHubProps {
  outingId: string;
  onClose: () => void;
  /** Opens the planning of the day. */
  onOpenPlanning: () => void;
  /** Prepares another outing like this one. */
  onRepeat: (repeated: RepeatedOuting) => void;
}

/**
 * Main screen of an outing. While it is prepared, it is a ticket: an invitee answers on theirs
 * (`GuestInvitation`), the group chooses on the common one (`GroupTicket`). On the day, it is the
 * ticket of the steps (`LiveTicket`). In between, once it is over, and for those who have not
 * answered, it is one thread (`OutingThread`), with a bar to answer. The
 * « Quand ? », « Qui ? » and « Quoi ? » panels hold the details of each part.
 */
export const OutingHub: React.FC<OutingHubProps> = ({
  outingId,
  onClose,
  onOpenPlanning,
  onRepeat,
}) => {
  const hub = useOutingHub(outingId);
  const [openSection, setOpenSection] = useState<HubSection | null>(null);
  const returnTo = useReturnSection(setOpenSection);
  const [isTicketHeld, setIsTicketHeld] = useState(false);
  const steps = useOutingsStore((state) => state.plannedOutings);
  const now = useNow(true);
  const { outing } = hub;
  const { myStatus, canAnswer, isSaving, answer } = useMyAnswer(
    outing ?? { id: outingId, created_by: '', status: 'draft' },
    hub.scheduling,
    hub.userId,
    hub.isOrganizer,
    true,
  );

  const header = (
    <View style={styles.header}>
      <IconButton
        icon="arrow-back"
        variant="ghost"
        accessibilityLabel="Retour"
        onPress={onClose}
        testID="btn-hub-close"
      />
    </View>
  );

  /** The ticket or the page comes at once, never one after the other. */
  const isLoading = !hub.error && !(hub.scheduling && hub.hasLoadedProgramme);

  if (!outing || isLoading) {
    return (
      <Screen header={header} testID="outing-hub">
        {hub.error ? (
          <EmptyState
            icon="alert-circle-outline"
            title="Sortie introuvable"
            description={hub.error}
          />
        ) : (
          <Loader fullScreen message="Chargement de la sortie..." />
        )}
      </Screen>
    );
  }

  const isNotComing = myStatus === 'invited' || myStatus === 'declined';
  const answerBar =
    isNotComing && canAnswer ? (
      <AnswerBar status={myStatus} disabled={isSaving} onAnswer={(status) => void answer(status)} />
    ) : undefined;

  const isAtTicket = isAtTicketStage(outing, steps);
  const isOnGuestTicket = isTicketHeld || (isNotComing && isAtTicket);
  // On the day, the ticket of the steps takes over: it is where the outing starts.
  const isOnGroupTicket = !isNotComing && isAtTicket && !canStartOuting(outing, now);
  const isOnSouvenir = !isNotComing && outing.status === 'done';
  const isOnLiveTicket = !isNotComing && isAtLiveStage(outing, steps, now);

  const page = (
    <Screen scrollable avoidKeyboard header={header} footer={answerBar} testID="outing-hub">
      <OutingHubTitle title={outing.title} editable={hub.isOrganizer} onRename={hub.rename} />
      <OutingThread outing={outing} hub={hub} onOpenSection={setOpenSection} />
      {hub.isOrganizer ? (
        <DeleteOutingButton outing={outing} onDeleted={onClose} style={styles.deleteButton} />
      ) : null}
    </Screen>
  );

  return (
    <View style={styles.container}>
      {isOnGuestTicket && hub.scheduling && hub.userId ? (
        <GuestInvitation
          outing={outing}
          scheduling={hub.scheduling}
          userId={hub.userId}
          now={now}
          onClose={onClose}
          onOpenWho={() => setOpenSection('who')}
          onHold={setIsTicketHeld}
        />
      ) : isOnGroupTicket && hub.scheduling && hub.userId ? (
        <GroupTicket
          outing={outing}
          hub={hub}
          userId={hub.userId}
          onClose={onClose}
          onOpenSection={setOpenSection}
        />
      ) : isOnLiveTicket && hub.scheduling && hub.userId ? (
        <LiveTicket
          outing={outing}
          hub={hub}
          userId={hub.userId}
          onClose={onClose}
          onOpenSection={setOpenSection}
        />
      ) : isOnSouvenir && hub.scheduling && hub.userId ? (
        <SouvenirTicket
          onRepeat={onRepeat}
          outing={outing}
          hub={hub}
          userId={hub.userId}
          onClose={onClose}
          onOpenSection={setOpenSection}
        />
      ) : (
        page
      )}
      <WhenPanel
        visible={openSection === 'when'}
        onClose={() => setOpenSection(null)}
        outing={outing}
        scheduling={hub.scheduling}
        recaps={hub.recaps}
        pendingCount={hub.pendingCount}
        userId={hub.userId}
        isOrganizer={hub.isOrganizer}
      />
      <WhatPanel
        visible={openSection === 'what'}
        onClose={() => setOpenSection(null)}
        onLeave={() => {
          returnTo('what');
          setOpenSection(null);
        }}
        outing={outing}
        userId={hub.userId}
        isOrganizer={hub.isOrganizer}
        onOpenPlanning={onOpenPlanning}
      />
      <WhoPanel
        visible={openSection === 'who'}
        onClose={() => setOpenSection(null)}
        outing={outing}
        members={hub.members}
        scheduling={hub.scheduling}
        userId={hub.userId}
        isOrganizer={hub.isOrganizer}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  deleteButton: {
    marginTop: spacing.xl,
  },
  header: {
    flexDirection: 'row',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
});
