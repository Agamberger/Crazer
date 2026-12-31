import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Screen } from '@/shared/components';
import { useScrollReveal } from '@/shared/hooks';
import { ILLUSTRATION_COLORS, radii, spacing } from '@/shared/theme';
import { OutingRow } from '@/shared/types';
import { useGroupTicket } from '../../hooks/useGroupTicket';
import { useNow } from '../../hooks/useNow';
import { useReminders } from '../../hooks/useReminders';
import { UseOutingHubResult } from '../../hooks/useOutingHub';
import { GroupTab } from '../../types/groupTicket';
import { HubSection } from '../../types/hub';
import { InvitePeople } from '../scheduling/InvitePeople';
import { IdeaSheet } from '../thread/IdeaSheet';
import { Ticket } from '../ticket/Ticket';
import { TicketHeader, TicketHeaderProps } from '../ticket/TicketHeader';
import { GroupDays } from './GroupDays';
import { GroupMenu } from './GroupMenu';
import { GroupPeople } from './GroupPeople';
import { groupTicketParts } from './groupTicketParts';
import { GroupWishes } from './GroupWishes';

const { faces, sky, wishes: wishColors } = ILLUSTRATION_COLORS;

const TAB_HEADERS: Record<GroupTab, Required<Pick<TicketHeaderProps, 'title' | 'drawing'>>> = {
  who: { title: 'Qui vient ?', drawing: { icon: 'people', color: faces[0] } },
  when: { title: 'Quand ?', drawing: { icon: 'calendar', color: sky.evening } },
  wishes: { title: 'On fait quoi ?', drawing: { icon: 'sparkles', color: wishColors.bar } },
};

export interface GroupTicketProps {
  outing: OutingRow;
  hub: UseOutingHubResult;
  userId: string;
  onClose: () => void;
  onOpenSection: (section: HubSection) => void;
}

/**
 * The ticket while the group prepares the outing: each part shows what everybody answered, and
 * the stub is the one thing to do next. Nothing blocks: every part can be opened at any time.
 */
export const GroupTicket: React.FC<GroupTicketProps> = ({
  outing,
  hub,
  userId,
  onClose,
  onOpenSection,
}) => {
  const { isOrganizer, rights, recaps } = hub;
  const now = useNow(true);
  const scroll = useScrollReveal();
  const ticket = useGroupTicket({
    outing,
    hub,
    userId,
    now,
    onProposeDays: () => onOpenSection('when'),
  });
  const { thread, moments, decision, invitation, tab, openTab, stub, addWish } = ticket;
  const { members, wishes } = thread;
  /** The list of friends scrolls by itself. */
  const isInviting = tab === 'who' && rights.canInvite;
  const reminders = useReminders(outing, tab === 'who');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { title, drawing } = TAB_HEADERS[tab];
  const people = (
    <GroupPeople
      members={members}
      userId={userId}
      reminders={reminders}
      onChangeAnswer={isOrganizer ? undefined : () => onOpenSection('who')}
    />
  );

  return (
    <Screen
      scrollable={!isInviting}
      avoidKeyboard
      testID="outing-hub"
      header={
        <TicketHeader
          title={tab === 'when' && outing.start_date ? 'C’est calé !' : title}
          context={outing.title}
          contextTestID="hub-title"
          drawing={drawing}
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
      footer={
        <Ticket
          parts={groupTicketParts({
            tab,
            startDate: outing.start_date,
            members,
            recaps,
            wishes,
            onOpen: openTab,
          })}
          stub={stub}
        />
      }
      footerVariant="floating"
      scrollRef={scroll.scrollRef}
      scrollEvents={scroll.scrollEvents}
      contentStyle={styles.content}
    >
      <View ref={scroll.contentRef} style={isInviting && styles.fill}>
        {isInviting ? <InvitePeople invitation={invitation}>{people}</InvitePeople> : null}
        {tab === 'who' && !isInviting ? people : null}
        {tab === 'when' ? (
          <GroupDays
            startDate={outing.start_date}
            moments={moments}
            members={members}
            userId={userId}
            isOrganizer={isOrganizer}
            canChooseDay={rights.canChooseDay}
            now={now}
            decision={decision}
            onOpenDetails={() => onOpenSection('when')}
            onPanelShown={scroll.reveal}
          />
        ) : null}
        {tab === 'wishes' ? (
          <GroupWishes
            wishes={wishes}
            members={members}
            places={thread.places}
            isOrganizer={isOrganizer}
            canEdit={rights.canEdit}
            disabled={thread.isSaving || decision.isSaving}
            decision={decision}
            onToggle={(id) => void thread.toggleWish(id)}
            onAdd={addWish.open}
          />
        ) : null}
      </View>
      {addWish.isOpen ? (
        <IdeaSheet
          title="Une envie ?"
          around={thread.places}
          showSuggestions
          onClose={addWish.close}
          onSubmit={thread.addWish}
        />
      ) : null}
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
        />
      ) : null}
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {
    paddingTop: spacing.sm,
  },
  fill: {
    flex: 1,
  },
  menuButton: {
    borderRadius: radii.full,
  },
});
