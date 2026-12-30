import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, TextField } from '@/shared/components';
import { spacing } from '@/shared/theme';

export interface OutingHubDescriptionProps {
  /** Saved description of the outing (`null` when there is none). */
  description: string | null;
  /** Only the organizer edits the description. */
  editable: boolean;
  /**
   * Saves the new description (`null` to clear it); resolves with `false` when it was not saved
   * (the typed text is kept, and sent again on the next blur or when the hub closes).
   */
  onSave: (description: string | null) => Promise<boolean>;
}

/**
 * Description of the outing under its name in the hub: written in place by the organizer, read-only
 * for the members (nothing is shown while there is nothing to read).
 *
 * The text is saved on blur, and also when the hub closes: on mobile a tap on a button (« Retour »,
 * a section row…) does not blur the field (`keyboardShouldPersistTaps="handled"`), so the pending
 * text would otherwise be lost with the screen.
 */
export const OutingHubDescription: React.FC<OutingHubDescriptionProps> = ({
  description,
  editable,
  onSave,
}) => {
  const [value, setValue] = useState(description ?? '');
  /** Latest typed text, readable from the unmount cleanup. */
  const valueRef = useRef(value);
  /** Text known to be saved, or being saved: what a blur / close compares the typed text with. */
  const savedRef = useRef(description ?? '');
  const editableRef = useRef(editable);
  const onSaveRef = useRef(onSave);
  editableRef.current = editable;
  onSaveRef.current = onSave;

  const changeValue = (text: string) => {
    valueRef.current = text;
    setValue(text);
  };

  /** A description saved elsewhere replaces the field, unless the organizer has typed since. */
  useEffect(() => {
    const hasUnsavedText = valueRef.current.trim() !== savedRef.current;
    savedRef.current = description ?? '';
    if (!hasUnsavedText) {
      valueRef.current = description ?? '';
      setValue(description ?? '');
    }
  }, [description]);

  /** Sends the typed text if it differs from the saved one; a failure leaves it to retry later. */
  const flush = useCallback(async () => {
    const next = valueRef.current.trim();
    if (!editableRef.current || next === savedRef.current) return;
    const previous = savedRef.current;
    savedRef.current = next;
    const saved = await onSaveRef.current(next ? next : null);
    if (!saved && savedRef.current === next) savedRef.current = previous;
  }, []);

  useEffect(
    () => () => {
      void flush();
    },
    [flush],
  );

  if (!editable) {
    if (!description) return null;
    return (
      <View style={styles.block}>
        <AppText testID="hub-description">{description}</AppText>
      </View>
    );
  }

  return (
    <TextField
      value={value}
      onChangeText={changeValue}
      onBlur={() => void flush()}
      multiline
      minHeight={72}
      placeholder="Ajoute une description : programme, lieu de rendez-vous..."
      accessibilityLabel="Description de la sortie"
      containerStyle={styles.block}
      testID="hub-description-input"
    />
  );
};

const styles = StyleSheet.create({
  block: {
    marginTop: spacing.md,
  },
});
