import React, { useState } from 'react';
import { Keyboard, ScrollView, View } from 'react-native';
import { CategoryFilterChips } from '@/features/carte/components/CategoryFilterChips';
import { MapViewComponent } from '@/features/carte/components/MapViewComponent';
import { PlaceCategoryFilter, PlaceItem } from '@/features/carte/types/carte';
import { AppModal, AppText, Button, InlineAlert, ListItem, SearchBar } from '@/shared/components';
import { makeStyles, radii, spacing } from '@/shared/theme';
import { SubmitIdea, useIdeaSubmission } from '../../hooks/useIdeaSubmission';
import { usePlacePicker } from '../../hooks/usePlacePicker';
import { OutingPlace } from '../../types/thread';
import { PlaceSheet } from './PlaceSheet';

const MIN_QUERY_LENGTH = 2;

export interface PlacePickerProps {
  title: string;
  /** Places of the outing: the map opens on them. */
  around: ReadonlyArray<OutingPlace>;
  /** Places the group already has to choose from. */
  proposed?: ReadonlyArray<OutingPlace>;
  /** Kind of place shown first. */
  category?: PlaceCategoryFilter;
  onClose: () => void;
  onSubmit: SubmitIdea;
  /** Called once the place is saved. */
  onDone: () => void;
}

const NONE: ReadonlyArray<OutingPlace> = [];

/** Full-page map to pick a place for the group: touch it, or find it by its name. */
export const PlacePicker: React.FC<PlacePickerProps> = ({
  title,
  around,
  proposed = NONE,
  category = 'all',
  onClose,
  onSubmit,
  onDone,
}) => {
  const styles = useStyles();
  const picker = usePlacePicker(around, proposed, category);
  const { selected, query, found, isSearching } = picker;
  const { isSaving, hasFailed, submit } = useIdeaSubmission(onSubmit, onDone);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const known = proposed.find(({ id }) => id === selected?.id);
  const pickTitle = known ? 'Je choisis ce lieu' : 'Proposer ce lieu';
  const pick = (place: PlaceItem) => void submit(place.title, { kind: 'map', place });
  const isLookingUp = query.trim().length >= MIN_QUERY_LENGTH;

  return (
    <AppModal visible onClose={onClose} variant="slideOver" title={title} testID="place-picker">
      <View style={styles.page}>
        <SearchBar
          value={query}
          onChangeText={picker.setQuery}
          loading={isSearching}
          placeholder="Chercher un lieu"
          accessibilityLabel="Chercher un lieu"
          testID="input-picker-search"
        />
        {isLookingUp ? (
          <ScrollView style={styles.results} keyboardShouldPersistTaps="handled">
            {found.map((place) => (
              <ListItem
                key={place.id}
                title={place.title}
                subtitle={place.address}
                onPress={() => {
                  Keyboard.dismiss();
                  picker.selectFound(place);
                }}
                testID={`picker-found-${place.id}`}
              />
            ))}
            {found.length === 0 && !isSearching ? (
              <AppText color="secondary">Aucun lieu trouvé.</AppText>
            ) : null}
          </ScrollView>
        ) : (
          <View style={styles.filters}>
            <CategoryFilterChips
              selectedCategory={picker.category}
              onSelectCategory={picker.setCategory}
            />
          </View>
        )}
        <View style={styles.map}>
          <MapViewComponent
            places={picker.pins}
            onSelectPlace={picker.selectPin}
            onRegionChange={picker.loadArea}
            onUserMove={picker.stopFollowing}
            onTilePlaces={picker.showTilePlaces}
            camera={picker.camera}
          />
        </View>
        {hasFailed ? <InlineAlert message="Impossible d’enregistrer ce lieu. Réessaie." /> : null}
        {selected ? (
          <View style={styles.selected} testID="picker-selected">
            <AppText weight="semibold" numberOfLines={1}>
              {selected.title}
            </AppText>
            {selected.address ? (
              <AppText color="secondary" numberOfLines={1}>
                {selected.address}
              </AppText>
            ) : null}
            <View style={styles.buttons}>
              {selected.isPrivate ? null : (
                <Button
                  title="Voir la fiche"
                  variant="outline"
                  onPress={() => setIsSheetOpen(true)}
                  style={styles.button}
                  testID="btn-picker-info"
                />
              )}
              <Button
                title={pickTitle}
                loading={isSaving}
                onPress={() => pick(selected)}
                style={styles.button}
                testID="btn-pick-place"
              />
            </View>
          </View>
        ) : (
          <AppText color="secondary" style={styles.hint}>
            Touche un lieu sur la carte.
          </AppText>
        )}
      </View>
      {selected && isSheetOpen ? (
        <PlaceSheet
          place={known ?? selected}
          action={{ title: pickTitle, disabled: isSaving, onPress: () => pick(selected) }}
          onClose={() => setIsSheetOpen(false)}
        />
      ) : null}
    </AppModal>
  );
};

const useStyles = makeStyles(() => ({
  button: {
    flexGrow: 1,
    flexShrink: 1,
  },
  buttons: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  /** Scrolls up to the edges of the page. */
  filters: {
    marginHorizontal: -spacing.md,
  },
  hint: {
    textAlign: 'center',
  },
  map: {
    borderRadius: radii.xl,
    flex: 1,
    overflow: 'hidden',
  },
  page: {
    flex: 1,
    gap: spacing.sm,
  },
  results: {
    flexGrow: 0,
    maxHeight: 240,
  },
  selected: {
    gap: spacing.xs,
  },
}));
