import React from 'react';
import { AppText } from '@/shared/components';
import { ThreadStep } from '../../types/thread';
import { formatOutingDate } from '../../utils/hubSummaryUtils';
import { outingSummary } from '../../utils/liveUtils';
import { ThreadCard } from './ThreadCard';

/** The outing is over: what it was. */
export const EndCard: React.FC<{ steps: ThreadStep[] }> = ({ steps }) => (
  <ThreadCard
    mark="✓"
    tone="done"
    status="Sortie terminée"
    title="Belle sortie !"
    testID="thread-end"
  >
    <AppText color="secondary">{outingSummary(steps.map(({ step }) => step))}</AppText>
  </ThreadCard>
);

/** The organizer called the outing off. */
export const CancelledCard: React.FC<{ startDate: string | null }> = ({ startDate }) => (
  <ThreadCard
    mark="✕"
    tone="past"
    status="Elle n’aura pas lieu"
    title="Sortie annulée"
    testID="thread-cancelled"
  >
    {startDate ? (
      <AppText color="secondary">{`Elle était prévue ${formatOutingDate(startDate)}.`}</AppText>
    ) : null}
  </ThreadCard>
);
