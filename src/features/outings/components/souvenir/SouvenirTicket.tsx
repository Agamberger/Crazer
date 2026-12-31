import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Screen } from '@/shared/components';
import { ILLUSTRATION_COLORS, radii } from '@/shared/theme';
import { OutingRow } from '@/shared/types';
import { UseOutingHubResult } from '../../hooks/useOutingHub';
import { useOutingLive } from '../../hooks/useOutingLive';
import { useOutingThread } from '../../hooks/useOutingThread';
import { RepeatedOuting } from '../../types/creation';
import { HubSection } from '../../types/hub';
import { attendingMembers, toDayKey } from '../../utils/availabilityUtils';
import { keptSteps } from '../../utils/liveTicketUtils';
import { formatLongDay } from '../../utils/proposalCalendarUtils';
import { repeatedOuting } from '../../utils/repeatUtils';
import { GroupMenu } from '../group/GroupMenu';
import { TicketFrame } from '../ticket/TicketFrame';
import { TicketHeader } from '../ticket/TicketHeader';
import { UnfoldedTicket } from '../ticket/UnfoldedTicket';
import { SouvenirBody } from './SouvenirBody';

export interface SouvenirTicketProps {
  outing: OutingRow;
  hub: UseOutingHubResult;
  userId: string;
  onClose: () => void;
  onOpenSection: (section: HubSection) => void;
  /** Prepares another outing like this one. */
  onRepeat: (repeated: RepeatedOuting) => void;
}

/** The ticket once the outing is over: unfolded and stamped, with what the group did. */
export const SouvenirTicket: React.FC<SouvenirTicketProps> = ({
  outing,
  hub,
  userId,
  onClose,
  onOpenSection,
  onRepeat,
}) => {
  const thread = useOutingThread(outing, hub.scheduling, userId);
  const live = useOutingLive(outing, thread.members, userId);
  const steps = keptSteps(thread.steps);
  const people = attendingMembers(thread.members);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isRepeating, setIsRepeating] = useState(false);

  const repeat = async () => {
    setIsRepeating(true);
    const loaded = await thread.loadSteps();
    setIsRepeating(false);
    if (loaded) onRepeat(repeatedOuting(people, keptSteps(loaded), userId));
  };

  return (
    <Screen
      testID="outing-hub"
      header={
        <TicketHeader
          title="Belle sortie !"
          context={outing.start_date ? formatLongDay(toDayKey(new Date(outing.start_date))) : ''}
          drawing={{ icon: 'heart', color: ILLUSTRATION_COLORS.faces[0] }}
          back={{ icon: 'arrow-back', label: 'Retour', onPress: onClose, testID: 'btn-hub-close' }}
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
    >
      <View style={styles.bottom}>
        <TicketFrame
          style={styles.frame}
          stub={{
            title: 'On remet ça ?',
            onPress: () => void repeat(),
            loading: isRepeating,
            testID: 'btn-repeat-outing',
          }}
          secondaryActions={
            live.canResume
              ? [
                  {
                    title: 'En fait, on continue',
                    onPress: () => void live.resume(),
                    testID: 'btn-resume-outing',
                  },
                ]
              : []
          }
        >
          <UnfoldedTicket testID="souvenir-ticket">
            <SouvenirBody title={outing.title} steps={steps} people={people} />
          </UnfoldedTicket>
        </TicketFrame>
      </View>
      {isMenuOpen ? (
        <GroupMenu
          outing={outing}
          isOrganizer={hub.isOrganizer}
          onRename={hub.rename}
          onOpenDetails={() => {
            setIsMenuOpen(false);
            onOpenSection('what');
          }}
          onDeleted={onClose}
          onClose={() => setIsMenuOpen(false)}
        />
      ) : null}
    </Screen>
  );
};

const styles = StyleSheet.create({
  bottom: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  frame: {
    flexShrink: 1,
  },
  menuButton: {
    borderRadius: radii.full,
  },
});
