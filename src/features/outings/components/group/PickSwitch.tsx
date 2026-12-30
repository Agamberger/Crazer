import React from 'react';
import { Button } from '@/shared/components';

export interface PickSwitchProps {
  isPicking: boolean;
  /** Label that leads to the choice. */
  title: string;
  /** Names what is about to be kept, or says to tick something. */
  keepTitle: string;
  /** Something is ticked. */
  canKeep: boolean;
  disabled?: boolean;
  isSaving?: boolean;
  onStart: () => void;
  onKeep: () => void;
  onStop: () => void;
}

/**
 * Lets the organizer choose for everybody. While they do, what is ticked above is confirmed here,
 * next to the choices; the votes are still one tap away.
 */
export const PickSwitch: React.FC<PickSwitchProps> = ({
  isPicking,
  title,
  keepTitle,
  canKeep,
  disabled = false,
  isSaving = false,
  onStart,
  onKeep,
  onStop,
}) => (
  <>
    {isPicking ? (
      <Button
        title={keepTitle}
        fullWidth
        loading={isSaving}
        disabled={disabled || !canKeep}
        onPress={onKeep}
        testID="btn-group-keep"
      />
    ) : null}
    <Button
      title={isPicking ? 'Revenir aux votes' : title}
      variant="outline"
      fullWidth
      disabled={isSaving}
      onPress={isPicking ? onStop : onStart}
      testID="btn-group-pick"
    />
  </>
);
