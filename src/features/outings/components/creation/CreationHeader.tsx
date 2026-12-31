import React from 'react';
import { TicketHeader, TicketHeaderProps } from '../ticket/TicketHeader';

export interface CreationHeaderProps extends Pick<
  TicketHeaderProps,
  'title' | 'context' | 'drawing' | 'disabled'
> {
  isFirst: boolean;
  /** Back on the previous step, or close on the first one. */
  onBack: () => void;
  onClose: () => void;
}

/** Top of a creation step: its drawing reacts to the last choice. */
export const CreationHeader: React.FC<CreationHeaderProps> = ({
  isFirst,
  onBack,
  onClose,
  ...header
}) => (
  <TicketHeader
    {...header}
    back={{
      icon: isFirst ? 'close' : 'arrow-back',
      label: isFirst ? 'Fermer' : 'Étape précédente',
      onPress: isFirst ? onClose : onBack,
      testID: 'btn-wizard-back',
    }}
    titleTestID="creation-title"
  />
);
