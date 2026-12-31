import React from 'react';
import { OutingRow } from '@/shared/types';
import { UseOutingHubResult } from '../../hooks/useOutingHub';
import { UseOutingLiveResult } from '../../hooks/useOutingLive';
import { HubSection } from '../../types/hub';
import { ThreadStep } from '../../types/thread';
import { GroupMenu } from '../group/GroupMenu';
import { LiveMenuActions } from './LiveMenuActions';

export interface LiveMenuProps {
  outing: OutingRow;
  hub: Pick<UseOutingHubResult, 'isOrganizer' | 'rename' | 'rights'>;
  live: UseOutingLiveResult;
  next: ThreadStep | undefined;
  onOpenSection: (section: HubSection) => void;
  onDeleted: () => void;
  onClose: () => void;
}

/** « … » of the ticket of the steps: the actions of the day, then those of any outing. */
export const LiveMenu: React.FC<LiveMenuProps> = ({
  outing,
  hub,
  live,
  next,
  onOpenSection,
  onDeleted,
  onClose,
}) => (
  <GroupMenu
    outing={outing}
    isOrganizer={hub.isOrganizer}
    onRename={hub.rename}
    onOpenDetails={() => {
      onClose();
      onOpenSection('what');
    }}
    onDeleted={onDeleted}
    onClose={onClose}
  >
    <LiveMenuActions
      live={live}
      next={next}
      canEdit={hub.rights.canEdit}
      onOpenWho={() => onOpenSection('who')}
      onOpenWhen={() => onOpenSection('when')}
      onDone={onClose}
    />
  </GroupMenu>
);
