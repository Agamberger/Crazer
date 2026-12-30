import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, ConfirmDialog, EmptyState, IconButton, Loader, Screen } from '@/shared/components';
import { toast } from '@/shared/store/useToastStore';
import { spacing } from '@/shared/theme';
import { useOutingHub } from '../../hooks/useOutingHub';
import { useOutingsStore } from '../../store/useOutingsStore';
import { HubSection } from '../../types/hub';
import { ParticipantAvatars } from '../scheduling/ParticipantAvatars';
import { WhatPanel } from './WhatPanel';
import { WhatSummaryView } from './WhatSummaryView';
import { HubSectionRow } from './HubSectionRow';
import { OutingHubDescription } from './OutingHubDescription';
import { OutingHubTitle } from './OutingHubTitle';
import { WhenPanel } from './WhenPanel';
import { WhenSummaryView } from './WhenSummaryView';
import { WhoPanel } from './WhoPanel';

export interface OutingHubProps {
  outingId: string;
  onClose: () => void;
  /** Opens the planning of the day. */
  onOpenPlanning: () => void;
}

/**
 * Main screen of an outing, for its creation and its edition: the name at the top, then the
 * « Quand ? », « Qui ? » and « Quoi ? » sections, each with a visual summary of its content.
 */
export const OutingHub: React.FC<OutingHubProps> = ({ outingId, onClose, onOpenPlanning }) => {
  const hub = useOutingHub(outingId);
  const [openSection, setOpenSection] = useState<HubSection | null>(null);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const deleteOuting = useOutingsStore((state) => state.deleteOuting);
  const { outing } = hub;

  const confirmDelete = async () => {
    setIsDeleting(true);
    const deleted = await deleteOuting(outingId);
    setIsDeleting(false);
    setIsConfirmingDelete(false);
    if (deleted) onClose();
    else toast.error('Impossible de supprimer la sortie.', { title: 'Erreur' });
  };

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

  if (!outing) {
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

  return (
    <Screen scrollable avoidKeyboard header={header} testID="outing-hub">
      <OutingHubTitle title={outing.title} editable={hub.isOrganizer} onRename={hub.rename} />
      <OutingHubDescription
        description={outing.description}
        editable={hub.isOrganizer}
        onSave={hub.saveDescription}
      />
      <View style={styles.sections}>
        <HubSectionRow
          emoji="📅"
          title="Quand ?"
          onPress={() => setOpenSection('when')}
          accessibilityLabel="Ouvrir Quand ?"
          testID="hub-row-when"
        >
          <WhenSummaryView summary={hub.when} />
        </HubSectionRow>
        <HubSectionRow
          emoji="👥"
          title="Qui ?"
          onPress={() => setOpenSection('who')}
          accessibilityLabel="Ouvrir Qui ?"
          testID="hub-row-who"
        >
          <ParticipantAvatars members={hub.members} testID="hub-who-avatars" />
        </HubSectionRow>
        <HubSectionRow
          emoji="🎯"
          title="Quoi ?"
          onPress={() => setOpenSection('what')}
          accessibilityLabel="Ouvrir Quoi ?"
          testID="hub-row-what"
        >
          <WhatSummaryView summary={hub.what} />
        </HubSectionRow>
      </View>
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
        outing={outing}
        userId={hub.userId}
        isOrganizer={hub.isOrganizer}
        onOpenPlanning={onOpenPlanning}
      />
      {hub.isOrganizer ? (
        <Button
          title="Supprimer la sortie"
          variant="danger"
          leftIcon="trash-outline"
          fullWidth
          loading={isDeleting}
          onPress={() => setIsConfirmingDelete(true)}
          style={styles.deleteButton}
          testID="btn-hub-delete"
        />
      ) : null}
      <ConfirmDialog
        visible={isConfirmingDelete}
        title="Supprimer la sortie"
        message={`Êtes-vous sûr de vouloir supprimer "${outing.title}" ? Cette action est définitive.`}
        confirmLabel="Supprimer"
        destructive
        loading={isDeleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setIsConfirmingDelete(false)}
        testID="confirm-delete-outing"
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
    </Screen>
  );
};

const styles = StyleSheet.create({
  deleteButton: {
    marginTop: spacing.xl,
  },
  header: {
    flexDirection: 'row',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  sections: {
    gap: spacing.md,
    marginTop: spacing.lg,
  },
});
