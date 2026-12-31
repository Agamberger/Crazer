import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { PlaceCategoryFilter } from '@/features/carte/types/carte';
import { AppModal, Button, Chip, InlineAlert, ListItem, SearchBar } from '@/shared/components';
import { makeStyles, spacing } from '@/shared/theme';
import { SubmitIdea, useIdeaSubmission } from '../../hooks/useIdeaSubmission';
import { usePlaceIdeas } from '../../hooks/usePlaceIdeas';
import { useSavedAddresses } from '../../hooks/useSavedAddresses';
import { OutingPlace } from '../../types/thread';
import { MAX_WISH_LENGTH, WISH_SUGGESTIONS } from '../../utils/wishUtils';
import { AddressSheet } from '../address/AddressSheet';
import { SavedAddresses } from '../address/SavedAddresses';
import { PlacePicker } from './PlacePicker';

export interface IdeaSheetProps {
  title: string;
  /** Offers the general ideas (« Resto », « Ciné »…) while nothing is typed. */
  showSuggestions?: boolean;
  /** Places of the outing: the map opens on them. */
  around: ReadonlyArray<OutingPlace>;
  /** Places the group already has to choose from, shown on the map. */
  proposed?: ReadonlyArray<OutingPlace>;
  /** Kind of place the map shows first. */
  category?: PlaceCategoryFilter;
  onClose: () => void;
  /** Saves the idea; resolves `true` once done (the sheet then closes). */
  onSubmit: SubmitIdea;
}

/** Proposes something to the group: a general idea, a place found by name, an address, or free text. */
export const IdeaSheet: React.FC<IdeaSheetProps> = ({
  title,
  showSuggestions = false,
  around,
  proposed,
  category,
  onClose,
  onSubmit,
}) => {
  const styles = useStyles();
  const [query, setQuery] = useState('');
  const [isMapOpen, setIsMapOpen] = useState(false);
  const [isAddressOpen, setIsAddressOpen] = useState(false);
  const saved = useSavedAddresses();
  const { isSaving, hasFailed, submit } = useIdeaSubmission(onSubmit, onClose);
  const { places, isSearching } = usePlaceIdeas(query);
  const typed = query.trim();

  return (
    <AppModal visible onClose={onClose} variant="sheet" title={title} testID="idea-sheet">
      <ScrollView
        style={styles.list}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <SearchBar
          value={query}
          onChangeText={setQuery}
          loading={isSearching}
          maxLength={MAX_WISH_LENGTH}
          returnKeyType="done"
          placeholder="Un lieu ou une idée"
          accessibilityLabel="Un lieu ou une idée"
          testID="input-idea"
        />
        <View style={styles.ways}>
          <Button
            title="Carte"
            accessibilityLabel="Choisir sur la carte"
            leftIcon="map-outline"
            variant="outline"
            disabled={isSaving}
            onPress={() => setIsMapOpen(true)}
            style={styles.way}
            testID="btn-idea-map"
          />
          <Button
            title="Adresse"
            accessibilityLabel="Proposer une adresse"
            leftIcon="home-outline"
            variant="outline"
            disabled={isSaving}
            onPress={() => setIsAddressOpen(true)}
            style={styles.way}
            testID="btn-idea-address"
          />
        </View>
        {hasFailed ? (
          <InlineAlert message="Impossible d’enregistrer cette idée. Réessaie." />
        ) : null}
        {typed ? (
          <Button
            title={`Proposer « ${typed} »`}
            leftIcon="add"
            variant="outline"
            loading={isSaving}
            onPress={() => void submit(typed, null)}
            testID="btn-propose-idea"
          />
        ) : null}
        {!typed && showSuggestions ? (
          <View style={styles.chips}>
            {WISH_SUGGESTIONS.map(({ value, emoji }) => (
              <Chip
                key={value}
                label={value}
                emoji={emoji}
                style={styles.chip}
                disabled={isSaving}
                onPress={() => void submit(value, null)}
                testID={`idea-${value}`}
              />
            ))}
          </View>
        ) : null}
        <SavedAddresses
          addresses={saved.addresses}
          query={typed}
          disabled={isSaving}
          onPick={({ id, name }) => void submit(name, { kind: 'saved', placeId: id })}
          onRemove={(id) => void saved.remove(id)}
        />
        {places.map((place) => (
          <ListItem
            key={place.id}
            title={place.title}
            subtitle={place.address}
            onPress={() => void submit(place.title, { kind: 'map', place })}
            testID={`idea-place-${place.id}`}
          />
        ))}
      </ScrollView>
      {isMapOpen ? (
        <PlacePicker
          title={title}
          around={around}
          proposed={proposed}
          category={category}
          onClose={() => setIsMapOpen(false)}
          onSubmit={onSubmit}
          onDone={onClose}
        />
      ) : null}
      {isAddressOpen ? (
        <AddressSheet
          initialName={typed}
          actionTitle="Proposer"
          onClose={() => setIsAddressOpen(false)}
          onSubmit={onSubmit}
          onDone={onClose}
        />
      ) : null}
    </AppModal>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  chip: {
    backgroundColor: colors.surfaceLight,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  content: {
    gap: spacing.md,
  },
  list: {
    maxHeight: 420,
  },
  way: {
    flex: 1,
  },
  ways: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
}));
