import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, ChipGroup, InlineAlert } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { isDeviceCalendarSupported } from '../services/deviceCalendarService';
import { useAddToCalendar } from '../hooks/useAddToCalendar';
import { NewCalendarEvent } from '../types';

export interface AddToCalendarButtonProps {
  event: NewCalendarEvent;
}

interface Feedback {
  tone: 'success' | 'warning' | 'error';
  message: string;
}

/**
 * « Ajouter à mon agenda »: puts the outing in a calendar of the device (Apple, Google…).
 * When several calendars can receive it, the person picks one (remembered). Hidden on web.
 */
export const AddToCalendarButton: React.FC<AddToCalendarButtonProps> = ({ event }) => {
  const { access, calendars, selectedCalendarId, selectCalendar, isAdding, add } =
    useAddToCalendar();
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [addedStart, setAddedStart] = useState<number | null>(null);

  if (!isDeviceCalendarSupported()) return null;

  const isAdded = addedStart === event.start.getTime();

  const onPress = async () => {
    setFeedback(null);
    const result = await add(event);
    if (result.status === 'added') {
      setAddedStart(event.start.getTime());
      setFeedback({
        tone: 'success',
        message: result.calendarTitle
          ? `La sortie est dans ton agenda « ${result.calendarTitle} ».`
          : 'La sortie est dans ton agenda.',
      });
    } else if (result.status === 'denied') {
      setFeedback({
        tone: 'warning',
        message: 'Autorise l’accès à ton agenda dans les réglages pour y ajouter la sortie.',
      });
    } else {
      setFeedback({ tone: 'error', message: 'Impossible d’ajouter la sortie à ton agenda.' });
    }
  };

  return (
    <View style={styles.container}>
      {access === 'granted' && calendars.length > 1 ? (
        <ChipGroup
          label="Agenda"
          options={calendars.map((c) => ({
            value: c.id,
            label: c.accountName ? `${c.title} (${c.accountName})` : c.title,
          }))}
          value={selectedCalendarId}
          onChange={selectCalendar}
          testID="calendar-choice"
        />
      ) : null}
      <Button
        title={isAdded ? 'Ajoutée à mon agenda' : 'Ajouter à mon agenda'}
        variant="outline"
        size="sm"
        leftIcon={isAdded ? 'checkmark' : 'calendar-outline'}
        loading={isAdding}
        disabled={isAdded}
        onPress={() => void onPress()}
        testID="btn-add-to-calendar"
      />
      {feedback ? (
        <InlineAlert tone={feedback.tone} message={feedback.message} testID="calendar-feedback" />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
});
