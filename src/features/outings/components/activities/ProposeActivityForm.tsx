import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Button, TextField } from '@/shared/components';
import { PlaceItem } from '@/features/carte/types/carte';
import { spacing } from '@/shared/theme';
import { ProposeActivityInput } from '../../hooks/useActivityVotes';
import { ACTIVITY_NOTE_MAX_LENGTH, ACTIVITY_TITLE_MAX_LENGTH } from '../../utils/activityUtils';
import { ActivityLocationField } from './ActivityLocationField';

/** A saved place the proposal is about (picked on the map). */
export interface ProposalPlace {
  id: string;
  name: string;
}

export interface ProposeActivityFormProps {
  /** Place picked on the map: prefills the title and is linked to the proposal. */
  place?: ProposalPlace | null;
  /** Resolves `true` when the activity was saved (the form is then cleared). */
  onSubmit: (input: ProposeActivityInput) => Promise<boolean>;
  isSaving: boolean;
}

/**
 * « Proposer une activité » : title and optional note of an activity added to the pool. A place
 * picked on the map is fixed; otherwise the user can pick a place or an address
 * (`ActivityLocationField`), saved with the activity.
 */
export const ProposeActivityForm: React.FC<ProposeActivityFormProps> = ({
  place = null,
  onSubmit,
  isSaving,
}) => {
  const [title, setTitle] = useState(place?.name ?? '');
  const [note, setNote] = useState('');
  const [location, setLocation] = useState<PlaceItem | null>(null);

  const pickLocation = (picked: PlaceItem | null) => {
    setLocation(picked);
    // A place (a bar, a park…) is a good title; a bare address is not.
    if (picked && picked.category !== 'all' && title.trim().length === 0) setTitle(picked.title);
  };

  const submit = async () => {
    const saved = await onSubmit({
      title,
      note,
      placeId: place?.id ?? null,
      place: place ? null : location,
    });
    if (saved) {
      setTitle('');
      setNote('');
      setLocation(null);
    }
  };

  return (
    <View style={styles.container} testID="propose-activity-form">
      {place ? (
        <AppText color="secondary" testID="propose-activity-place">
          📍 {place.name}
        </AppText>
      ) : null}
      <TextField
        label="Activité"
        placeholder="Bowling, resto, balade..."
        value={title}
        onChangeText={setTitle}
        maxLength={ACTIVITY_TITLE_MAX_LENGTH}
        testID="input-activity-title"
      />
      {place ? null : <ActivityLocationField value={location} onChange={pickLocation} />}
      <TextField
        placeholder="Un détail ? (facultatif)"
        value={note}
        onChangeText={setNote}
        maxLength={ACTIVITY_NOTE_MAX_LENGTH}
        testID="input-activity-note"
      />
      <Button
        title="Proposer"
        fullWidth
        disabled={title.trim().length === 0}
        loading={isSaving}
        onPress={() => void submit()}
        testID="btn-propose-activity"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
});
