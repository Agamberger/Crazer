import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Button, ListItem, TextField } from '@/shared/components';
import { OsmAttribution } from '@/features/carte/components/OsmAttribution';
import { useLocationSuggestions } from '@/features/carte/hooks/useLocationSuggestions';
import { PlaceItem, UNKNOWN_PLACE_ADDRESS } from '@/features/carte/types/carte';
import { placeLabel } from '@/features/carte/utils/placeLabel';
import { makeStyles, radii, spacing } from '@/shared/theme';
import { ACTIVITY_LOCATION_MAX_LENGTH } from '../../utils/activityUtils';

export interface ActivityLocationFieldProps {
  /** The place or address picked, `null` while nothing is chosen. */
  value: PlaceItem | null;
  onChange: (place: PlaceItem | null) => void;
}

const subtitleOf = (place: PlaceItem): string | undefined =>
  place.address === UNKNOWN_PLACE_ADDRESS || place.address === place.title
    ? undefined
    : place.address;

/**
 * « Lieu ou adresse » of a custom activity: the user types, picks a place or an address among
 * the suggestions (OpenStreetMap), and the choice shows as a removable chip. A choice is needed
 * to put the activity on the map: typed text alone has no position.
 */
export const ActivityLocationField: React.FC<ActivityLocationFieldProps> = ({
  value,
  onChange,
}) => {
  const styles = useStyles();
  const [text, setText] = useState('');
  const { suggestions, isSearching, error, isSettled } = useLocationSuggestions(
    text,
    value === null,
  );

  if (value) {
    return (
      <View style={styles.chip} testID="activity-location-chosen">
        <AppText style={styles.chipText} numberOfLines={2}>
          📍 {placeLabel(value.title, subtitleOf(value))}
        </AppText>
        <Button
          title="Retirer"
          size="sm"
          variant="ghost"
          onPress={() => {
            setText('');
            onChange(null);
          }}
          accessibilityLabel="Retirer le lieu"
          testID="btn-clear-activity-location"
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <TextField
        label="Lieu ou adresse"
        placeholder="Facultatif : 12 rue de la Paix, un parc, un bar…"
        value={text}
        onChangeText={setText}
        maxLength={ACTIVITY_LOCATION_MAX_LENGTH}
        autoCorrect={false}
        testID="input-activity-location"
      />
      <AppText variant="caption" color="muted" testID="activity-location-privacy">
        Ce que tu tapes ici est envoyé à Photon (OpenStreetMap) pour proposer des adresses.
      </AppText>
      {isSearching ? (
        <AppText variant="caption" color="muted" testID="activity-location-searching">
          Recherche…
        </AppText>
      ) : null}
      {error ? (
        <AppText variant="caption" color="error" testID="activity-location-error">
          {error}
        </AppText>
      ) : null}
      {isSettled && suggestions.length > 0 ? (
        <View style={styles.list} testID="activity-location-suggestions">
          {suggestions.map(({ key, place }) => (
            <ListItem
              key={key}
              title={place.title}
              subtitle={subtitleOf(place)}
              left={<AppText>📍</AppText>}
              showChevron={false}
              onPress={() => {
                onChange(place);
                setText('');
              }}
              accessibilityLabel={`Choisir ${place.title}`}
              testID={`activity-location-option-${key}`}
            />
          ))}
          <View style={styles.attribution}>
            <OsmAttribution testID="activity-location-osm-attribution" via="Photon" />
          </View>
        </View>
      ) : isSettled && !error ? (
        <AppText variant="caption" color="muted" testID="activity-location-empty">
          Aucun résultat. L’activité sera créée sans position sur la carte.
        </AppText>
      ) : null}
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  attribution: {
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  chip: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    paddingVertical: spacing.xs,
  },
  chipText: {
    flex: 1,
  },
  container: {
    gap: spacing.xs,
  },
  list: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
}));
