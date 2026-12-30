import React from 'react';
import { Button } from '@/shared/components';

export interface PickSwitchProps {
  isPicking: boolean;
  /** Label that leads to the choice. */
  title: string;
  onStart: () => void;
  onStop: () => void;
}

/** Lets the organizer keep something else than the winner, or go back to the votes. */
export const PickSwitch: React.FC<PickSwitchProps> = ({ isPicking, title, onStart, onStop }) => (
  <Button
    title={isPicking ? 'Revenir aux votes' : title}
    variant="outline"
    fullWidth
    onPress={isPicking ? onStop : onStart}
    testID="btn-group-pick"
  />
);
