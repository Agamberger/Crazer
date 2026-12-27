import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, ConfirmDialog, EmptyState, IconButton, Loader, Screen } from '@/shared/components';
import { toast } from '@/shared/store/useToastStore';
import { spacing } from '@/shared/theme';
import { useMyAnswer } from '../../hooks/useMyAnswer';
import { useOutingHub } from '../../hooks/useOutingHub';
import { useOutingsStore } from '../../store/useOutingsStore';
import { HubSection } from '../../types/hub';
import { AnswerBar } from '../thread/AnswerBar';
import { OutingThread } from '../thread/OutingThread';
import { WhatPanel } from './WhatPanel';
import { OutingHubTitle } from './OutingHubTitle';
import { WhenPanel } from './WhenPanel';
import { WhoPanel } from './WhoPanel';

export interface OutingHubProps {
  outingId: string;
  onClose: () => void;
  /** Opens the planning of the day. */
  onOpenPlanning: () => void;
}

/**
 * Main screen of an outing, the same for the organizer and the guests: its name, then one thread
 * (`OutingThread`). An invitee reads it before answering, from the bar at the bottom. The
 * « Quand ? », « Qui ? » and « Quoi ? » panels hold the details of each part.
 */
export const OutingHub: React.FC<OutingHubProps> = ({ outingId, onClose, onOpenPlanning }) => {
  const hub = useOutingHub(outingId);
  const [openSection, setOpenSection] = useState<HubSection | null>(null);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const deleteOuting = useOutingsStore((state) => state.deleteOuting);
  const { outing } = hub;
  const { myStatus, isSaving, answer } = useMyAnswer(
    outing ?? { id: outingId, created_by: '' },
    hub.scheduling,
    hub.userId,
    hub.isOrganizer,
    true,
  );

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

  const answerBar =
    myStatus === 'invited' || myStatus === 'declined' ? (
      <AnswerBar status={myStatus} disabled={isSaving} onAnswer={(status) => void answer(status)} />
    ) : undefined;

  return (
    <Screen scrollable avoidKeyboard header={header} footer={answerBar} testID="outing-hub">
      <OutingHubTitle title={outing.title} editable={hub.isOrganizer} onRename={hub.rename} />
      <OutingThread outing={outing} hub={hub} onOpenSection={setOpenSection} />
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
});
