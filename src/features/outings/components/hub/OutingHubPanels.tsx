import React from 'react';
import { UseOutingHubResult } from '../../hooks/useOutingHub';
import { HubSection } from '../../types/hub';
import { OutingRow } from '@/shared/types';
import { WhatPanel } from './WhatPanel';
import { WhenPanel } from './WhenPanel';
import { WhoPanel } from './WhoPanel';

export interface OutingHubPanelsProps {
  outing: OutingRow;
  hub: UseOutingHubResult;
  /** The panel open, one at a time. */
  openSection: HubSection | null;
  onClose: () => void;
  /** Closes a panel to open another screen, which leads back to it. */
  onLeave: (section: HubSection) => void;
  onOpenPlanning: () => void;
}

/** « Quand ? », « Quoi ? » and « Qui ? »: the details of each part of an outing. */
export const OutingHubPanels: React.FC<OutingHubPanelsProps> = ({
  outing,
  hub,
  openSection,
  onClose,
  onLeave,
  onOpenPlanning,
}) => {
  const { userId, isOrganizer, rights, scheduling } = hub;
  return (
    <>
      <WhenPanel
        visible={openSection === 'when'}
        onClose={onClose}
        outing={outing}
        scheduling={scheduling}
        recaps={hub.recaps}
        pendingCount={hub.pendingCount}
        userId={userId}
        canChooseDay={rights.canChooseDay}
      />
      <WhatPanel
        visible={openSection === 'what'}
        onClose={onClose}
        onLeave={() => onLeave('what')}
        outing={outing}
        userId={userId}
        isOrganizer={isOrganizer}
        canEdit={rights.canEdit}
        onOpenPlanning={onOpenPlanning}
      />
      <WhoPanel
        visible={openSection === 'who'}
        onClose={onClose}
        outing={outing}
        members={hub.members}
        scheduling={scheduling}
        userId={userId}
        isOrganizer={isOrganizer}
        rights={rights}
      />
    </>
  );
};
