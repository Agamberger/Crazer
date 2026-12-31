import React, { useState } from 'react';
import { AppModal, Button } from '@/shared/components';
import { PlannedOutingRow, PlannedOutingUpdate } from '@/shared/types';
import { useOutingPlannedOutings } from '../../../hooks/useOutingPlannedOutings';
import { useOutingsStore } from '../../../store/useOutingsStore';
import { PlannedOutingEditForm } from '../../PlannedOutingEditForm';
import { PlannedOutingsTimeline } from '../../PlannedOutingsTimeline';
import { ProgrammeDropSlot } from './ProgrammeDragParts';

export interface WhatStepsSectionProps {
  outingId: string;
  outingTitle: string;
  userId: string | null;
  /** The programme can be changed by the user: else, only the steps they added. */
  canEdit: boolean;
  /** Closes the panel, then runs a navigation (map, planning screen). */
  onLeave: (navigate: () => void) => void;
  onOpenPlanning: () => void;
}

/**
 * Steps of the outing (timeline): add one (custom or from the map), edit or delete it in a
 * slide-over page, or open the planning of the day. The hub keeps its outing selected in the
 * outings store, which holds the steps of the selected outing only.
 */
export const WhatStepsSection: React.FC<WhatStepsSectionProps> = ({
  outingId,
  outingTitle,
  userId,
  canEdit,
  onLeave,
  onOpenPlanning,
}) => {
  const editedStepId = useOutingsStore((state) => state.selectedPlannedOutingId);
  const setEditedStepId = useOutingsStore((state) => state.setSelectedPlannedOutingId);
  const updatePlannedOuting = useOutingsStore((state) => state.updatePlannedOuting);
  const deletePlannedOuting = useOutingsStore((state) => state.deletePlannedOuting);
  const isSavingStep = useOutingsStore((state) => state.isLoadingPlannedOutings);
  const [failure, setFailure] = useState<string | null>(null);

  const openStep = (stepId: string | null) => {
    setFailure(null);
    setEditedStepId(stepId);
  };
  const closeEdition = () => openStep(null);
  const canEditStep = (step: PlannedOutingRow) => canEdit || step.created_by === userId;

  const timeline = useOutingPlannedOutings(outingId, {
    onSelectPlannedOuting: (step) => openStep(step.id),
  });
  const editedStep = timeline.plannedOutings.find(
    (step) => step.id === editedStepId && canEditStep(step),
  );

  const saveStep = async (updates: PlannedOutingUpdate) => {
    if (!editedStep) return;
    if (Object.keys(updates).length === 0) {
      closeEdition();
      return;
    }
    setFailure(null);
    if (await updatePlannedOuting(editedStep.id, updates)) closeEdition();
    else {
      setFailure(
        'Impossible d’enregistrer cette étape. Vérifie qu’elle ne commence pas avant la sortie.',
      );
    }
  };

  const deleteStep = async (id: string) => {
    setFailure(null);
    if (await deletePlannedOuting(id)) closeEdition();
    else setFailure('Impossible de supprimer cette étape.');
  };

  return (
    <>
      <PlannedOutingsTimeline
        plannedOutings={timeline.plannedOutings}
        isLoading={timeline.isLoading}
        onAddPlannedOuting={() => void timeline.addPlannedOuting()}
        onAddFromMap={() => onLeave(timeline.addFromMap)}
        onSelectPlannedOuting={timeline.selectPlannedOuting}
        isSelectable={canEditStep}
        renderDropSlot={(index) => <ProgrammeDropSlot index={index} />}
      />
      <Button
        title="Planifier la journée"
        variant="secondary"
        leftIcon="time-outline"
        onPress={() => onLeave(onOpenPlanning)}
        testID="btn-what-planning"
      />
      <AppModal
        visible={editedStep !== undefined}
        onClose={closeEdition}
        variant="slideOver"
        title="Étape"
        testID="what-step-panel"
      >
        {editedStep ? (
          <PlannedOutingEditForm
            plannedOuting={editedStep}
            parentOutingTitle={outingTitle}
            onSubmit={saveStep}
            onDelete={deleteStep}
            onCancel={closeEdition}
            isLoading={isSavingStep}
            error={failure}
          />
        ) : null}
      </AppModal>
    </>
  );
};
