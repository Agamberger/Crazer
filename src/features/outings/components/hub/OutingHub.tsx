import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { EmptyState, IconButton, Loader, Screen } from '@/shared/components';
import { spacing } from '@/shared/theme';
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
import { LiveInvitation } from '../live/LiveInvitation';
import { LiveTicket } from '../live/LiveTicket';
import { SouvenirTicket } from '../souvenir/SouvenirTicket';
import { OutingThread } from '../thread/OutingThread';
import { DeleteOutingButton } from './DeleteOutingButton';
import { OutingHubPanels } from './OutingHubPanels';
import { OutingHubTitle } from './OutingHubTitle';

export interface OutingHubProps {
  outingId: string;
  onClose: () => void;
  /** Opens the planning of the day. */
  onOpenPlanning: () => void;
  /** Prepares another outing like this one. */
  onRepeat: (repeated: RepeatedOuting) => void;
}

/** The two tickets an invitee answers on. */
type InvitationTicket = 'guest' | 'live';

/**
 * Main screen of an outing: a ticket. While it is prepared, an invitee answers on theirs
 * (`GuestInvitation`), the group chooses on the common one (`GroupTicket`). With a programme, it is
 * the ticket of the steps (`LiveTicket`), where an invitee answers too (`LiveInvitation`). Once it
 * is over, it is a souvenir (`SouvenirTicket`). An outing called off, or over for somebody who did
 * not come, is a page to read (`OutingThread`). The « Quand ? », « Qui ? » and « Quoi ? » panels
 * hold the details of each part.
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
  const [heldTicket, setHeldTicket] = useState<InvitationTicket | null>(null);
  const holdGuest = useCallback((isHeld: boolean) => setHeldTicket(isHeld ? 'guest' : null), []);
  const holdLive = useCallback((isHeld: boolean) => setHeldTicket(isHeld ? 'live' : null), []);
  const steps = useOutingsStore((state) => state.plannedOutings);
  const now = useNow(true);
  const { outing } = hub;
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

  const me = hub.members.find(({ userId }) => userId === hub.userId);
  const isNotComing = !hub.isOrganizer && (me?.status === 'invited' || me?.status === 'declined');
  const isAtTicket = isAtTicketStage(outing, steps);
  const isAtLive = isAtLiveStage(outing, steps, now);
  const isOnGuestTicket = heldTicket === 'guest' || (!heldTicket && isNotComing && isAtTicket);
  const isOnLiveInvitation =
    heldTicket === 'live' || (!heldTicket && isNotComing && isAtLive && !isAtTicket);
  // On the day, the ticket of the steps takes over: it is where the outing starts.
  const isOnGroupTicket = !isNotComing && isAtTicket && !canStartOuting(outing, now);
  const isOnSouvenir = !isNotComing && outing.status === 'done';
  const isOnLiveTicket = !isNotComing && isAtLive;

  const page = (
    <Screen scrollable avoidKeyboard header={header} testID="outing-hub">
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
          onHold={holdGuest}
        />
      ) : isOnLiveInvitation && hub.scheduling && hub.userId ? (
        <LiveInvitation
          outing={outing}
          hub={hub}
          scheduling={hub.scheduling}
          userId={hub.userId}
          now={now}
          onClose={onClose}
          onOpenSection={setOpenSection}
          onHold={holdLive}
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
      <OutingHubPanels
        outing={outing}
        hub={hub}
        openSection={openSection}
        onClose={() => setOpenSection(null)}
        onLeave={(section) => {
          returnTo(section);
          setOpenSection(null);
        }}
        onOpenPlanning={onOpenPlanning}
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
