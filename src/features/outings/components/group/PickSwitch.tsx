import React from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import { Button, ButtonProps } from '@/shared/components';

export interface KeepButtonProps {
  /** Names what is about to be kept, or says to choose something. */
  title: string;
  /** Something is chosen. */
  canKeep: boolean;
  disabled?: boolean;
  isSaving?: boolean;
  onPress: () => void;
}

/** Confirms, next to the choices, what the organizer keeps for everybody. */
export const KeepButton: React.FC<KeepButtonProps> = ({
  title,
  canKeep,
  disabled = false,
  isSaving = false,
  onPress,
}) => (
  <Button
    title={title}
    fullWidth
    loading={isSaving}
    disabled={disabled || !canKeep}
    onPress={onPress}
    testID="btn-group-keep"
  />
);

export interface PickToggleProps {
  isPicking: boolean;
  /** Label that leads to the choice. */
  title: string;
  size?: ButtonProps['size'];
  isSaving?: boolean;
  style?: StyleProp<ViewStyle>;
  onStart: () => void;
  onStop: () => void;
}

/** Goes from the votes to the choice of the organizer, and back. */
export const PickToggle: React.FC<PickToggleProps> = ({
  isPicking,
  title,
  size,
  isSaving = false,
  style,
  onStart,
  onStop,
}) => (
  <Button
    title={isPicking ? 'Revenir aux votes' : title}
    variant="outline"
    size={size}
    style={style}
    fullWidth
    disabled={isSaving}
    onPress={isPicking ? onStop : onStart}
    testID="btn-group-pick"
  />
);

export interface PickSwitchProps
  extends PickToggleProps, Pick<KeepButtonProps, 'canKeep' | 'disabled'> {
  keepTitle: string;
  onKeep: () => void;
}

/** Under a list: what is ticked above is confirmed here, the votes are still one tap away. */
export const PickSwitch: React.FC<PickSwitchProps> = ({
  keepTitle,
  canKeep,
  disabled,
  onKeep,
  ...toggle
}) => (
  <>
    {toggle.isPicking ? (
      <KeepButton
        title={keepTitle}
        canKeep={canKeep}
        disabled={disabled}
        isSaving={toggle.isSaving}
        onPress={onKeep}
      />
    ) : null}
    <PickToggle {...toggle} />
  </>
);
