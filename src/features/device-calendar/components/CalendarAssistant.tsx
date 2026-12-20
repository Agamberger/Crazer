import React from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import {
  AppText,
  Badge,
  Button,
  Card,
  formatTimeLabel,
  InlineAlert,
  TimeRange,
} from '@/shared/components';
import { spacing } from '@/shared/theme';
import { useCalendarAssistant } from '../hooks/useCalendarAssistant';
import { DayKey, DaySuggestion } from '../types';
import { formatDayLabel, formatEventLine } from '../utils/formatUtils';

export interface CalendarAssistantProps {
  /** Candidate days of the outing. */
  days: DayKey[];
  /** Receives the suggested slot of each day (`null` = busy all day, so not available). */
  onApply: (slots: Record<DayKey, TimeRange | null>) => void;
}

/** Events listed per day before « +n ». */
const MAX_EVENTS_SHOWN = 3;

const DayRow: React.FC<{ suggestion: DaySuggestion; isBest: boolean }> = ({
  suggestion,
  isBest,
}) => {
  const { day, slot, busyEvents } = suggestion;
  const hidden = busyEvents.length - MAX_EVENTS_SHOWN;
  return (
    <View style={styles.day} testID={`calendar-day-${day}`}>
      <View style={styles.dayHeader}>
        <AppText weight="semibold">{formatDayLabel(day)}</AppText>
        {isBest ? (
          <Badge label="Meilleur jour" tone="success" testID={`calendar-best-${day}`} />
        ) : null}
      </View>
      {busyEvents.slice(0, MAX_EVENTS_SHOWN).map((event) => (
        <AppText key={event.id} variant="caption" color="secondary">
          {formatEventLine(event)}
        </AppText>
      ))}
      {hidden > 0 ? (
        <AppText
          variant="caption"
          color="muted"
        >{`+${hidden} autre${hidden > 1 ? 's' : ''}`}</AppText>
      ) : null}
      <AppText
        variant="bodySmall"
        color={slot ? 'accent' : 'warning'}
        testID={`calendar-slot-${day}`}
      >
        {slot
          ? `Libre de ${formatTimeLabel(slot.start)} à ${formatTimeLabel(slot.end)}`
          : 'Pas de créneau libre ce jour-là'}
      </AppText>
    </View>
  );
};

/**
 * « Mon agenda » block of the availability panel: connects the device calendar, shows what
 * is already planned on each candidate day and fills my slots with the free time.
 * Renders nothing where the device calendar does not exist (web).
 */
export const CalendarAssistant: React.FC<CalendarAssistantProps> = ({ days, onApply }) => {
  const { access, requestAccess, isLoading, hasError, suggestions, bestDay } =
    useCalendarAssistant(days);

  if (access === 'unsupported' || days.length === 0) return null;

  if (access === 'denied') {
    return (
      <Card style={styles.card} testID="calendar-denied">
        <AppText variant="bodySmall" color="secondary">
          L’accès à ton agenda est désactivé. Autorise-le dans les réglages pour caler la sortie sur
          tes disponibilités.
        </AppText>
        <Button
          title="Ouvrir les réglages"
          variant="outline"
          size="sm"
          leftIcon="settings-outline"
          onPress={() => void Linking.openSettings().catch(() => undefined)}
          testID="btn-calendar-settings"
        />
      </Card>
    );
  }

  if (access !== 'granted') {
    return (
      <Card style={styles.card} testID="calendar-connect">
        <AppText variant="bodySmall" color="secondary">
          Connecte ton agenda pour voir ce que tu as déjà prévu et trouver le meilleur moment. Tes
          événements restent sur ton appareil.
        </AppText>
        <Button
          title="Connecter mon agenda"
          variant="secondary"
          size="sm"
          leftIcon="calendar-outline"
          onPress={() => void requestAccess()}
          testID="btn-calendar-connect"
        />
      </Card>
    );
  }

  const apply = () => onApply(Object.fromEntries(suggestions.map(({ day, slot }) => [day, slot])));

  return (
    <Card style={styles.card} testID="calendar-assistant">
      {hasError ? (
        <InlineAlert tone="error" message="Impossible de lire ton agenda pour le moment." />
      ) : null}
      {isLoading ? (
        <AppText variant="caption" color="muted">
          Lecture de ton agenda…
        </AppText>
      ) : null}
      {suggestions.map((suggestion) => (
        <DayRow key={suggestion.day} suggestion={suggestion} isBest={suggestion.day === bestDay} />
      ))}
      <Button
        title="Remplir mes dispos avec mon agenda"
        variant="secondary"
        size="sm"
        leftIcon="sparkles-outline"
        disabled={isLoading || hasError}
        onPress={apply}
        testID="btn-calendar-apply"
      />
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
  },
  day: {
    gap: 2,
  },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
});
