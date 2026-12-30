import React, { useEffect, useState } from 'react';
import { Badge, Button, ChipGroup, InlineAlert } from '@/shared/components';
import { OUTING_STATUS_CONFIG, OutingRow, OutingStatus } from '@/shared/types';
import { OUTING_STATUS_OPTIONS } from '../../../constants';
import { useOutingsStore } from '../../../store/useOutingsStore';
import { PanelFeedback } from '../../../types/hub';

export interface WhatStatusSectionProps {
  outing: OutingRow;
  isOrganizer: boolean;
}

/**
 * Status of the outing: edited by the organizer, read by the members. The description is written
 * in the hub itself, under the name (`OutingHubDescription`).
 */
export const WhatStatusSection: React.FC<WhatStatusSectionProps> = ({ outing, isOrganizer }) => {
  const updateOuting = useOutingsStore((state) => state.updateOuting);
  const [status, setStatus] = useState<OutingStatus>(outing.status);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<PanelFeedback | null>(null);

  useEffect(() => {
    setStatus(outing.status);
  }, [outing.status]);

  if (!isOrganizer) {
    const config = OUTING_STATUS_CONFIG[outing.status];
    return <Badge label={`${config.emoji} ${config.label}`} testID="what-status-badge" />;
  }

  const isDirty = status !== outing.status;

  const save = async () => {
    setIsSaving(true);
    const updated = await updateOuting(outing.id, { status });
    setIsSaving(false);
    setFeedback(
      updated
        ? { tone: 'success', message: 'Le statut est enregistré.' }
        : { tone: 'error', message: 'Impossible d’enregistrer le statut.' },
    );
  };

  return (
    <>
      <ChipGroup
        label="Statut de la sortie"
        options={OUTING_STATUS_OPTIONS}
        value={status}
        onChange={(value) => {
          setFeedback(null);
          setStatus(value);
        }}
        testID="what-status"
      />
      {feedback ? (
        <InlineAlert
          tone={feedback.tone}
          message={feedback.message}
          testID="what-status-feedback"
        />
      ) : null}
      <Button
        title="Enregistrer le statut"
        variant="secondary"
        disabled={!isDirty}
        loading={isSaving}
        onPress={() => void save()}
        testID="btn-what-save-status"
      />
    </>
  );
};
