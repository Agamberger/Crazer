import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { PlaceCategoryFilter } from '@/features/carte/types/carte';
import { AppModal, Button, Chip, InlineAlert, ListItem, SearchBar } from '@/shared/components';
import { makeStyles, spacing } from '@/shared/theme';
import { SubmitIdea, useIdeaSubmission } from '../../hooks/useIdeaSubmission';
import { usePlaceIdeas } from '../../hooks/usePlaceIdeas';
import { OutingPlace } from '../../types/thread';
import { MAX_WISH_LENGTH, WISH_SUGGESTIONS } from '../../utils/wishUtils';
import { PlacePicker } from './PlacePicker';

export interface IdeaSheetProps {
  title: string;
  /** Offers the general ideas (« Resto », « Ciné »…) while nothing is typed. */
  showSuggestions?: boolean;
  /** Places of the outing: the map opens on them. */
  around: ReadonlyArray<OutingPlace>;
  /** Kind of place the map shows first. */
  category?: PlaceCategoryFilter;
  onClose: () => void;
  /** Saves the idea; resolves `true` once done (the sheet then closes). */
  onSubmit: SubmitIdea;
}

/** Proposes something to the group: a general idea, a place found by name, or free text. */
export const IdeaSheet: React.FC<IdeaSheetProps> = ({
  title,
  showSuggestions = false,
  around,
  category,
  onClose,
  onSubmit,
}) => {
  const styles = useStyles();
  const [query, setQuery] = useState('');
  const [isMapOpen, setIsMapOpen] = useState(false);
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
        <Button
          title="Choisir sur la carte"
          leftIcon="map-outline"
          variant="outline"
          disabled={isSaving}
          onPress={() => setIsMapOpen(true)}
          testID="btn-idea-map"
        />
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
        {places.map((place) => (
          <ListItem
            key={place.id}
            title={place.title}
            subtitle={place.address}
            onPress={() => void submit(place.title, place)}
            testID={`idea-place-${place.id}`}
          />
        ))}
      </ScrollView>
      {isMapOpen ? (
        <PlacePicker
          title={title}
          around={around}
          category={category}
          onClose={() => setIsMapOpen(false)}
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
}));
