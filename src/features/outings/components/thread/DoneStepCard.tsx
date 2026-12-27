import React from 'react';
import { ThreadStep } from '../../types/thread';
import { liveStatus } from '../../utils/liveUtils';
import { PlaceLine } from './PlaceLine';
import { ThreadCard } from './ThreadCard';

export interface DoneStepCardProps {
  item: ThreadStep;
  /** Its day, when it is not the one of the step before. */
  day?: string;
  now: Date;
}

/** A step that is over: where the group was, when, and for how long. */
export const DoneStepCard: React.FC<DoneStepCardProps> = ({ item, day, now }) => {
  const title =
    item.kind === 'split'
      ? item.groups.map(({ option }) => option.title).join(' / ')
      : item.step.title;
  const status = liveStatus(item.step, now);
  return (
    <ThreadCard
      mark="✓"
      tone="past"
      status={day ? `${day} · ${status}` : status}
      title={title}
      testID={`thread-done-${item.step.id}`}
    >
      {item.kind === 'fixed' && item.place ? <PlaceLine title={title} place={item.place} /> : null}
    </ThreadCard>
  );
};
