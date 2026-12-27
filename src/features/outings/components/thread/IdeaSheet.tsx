import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useAuth } from '@/features/auth';
import { ensurePlaceExists } from '@/features/carte/services/placeService';
import { PlaceItem } from '@/features/carte/types/carte';
import { AppModal, Button, Chip, InlineAlert, ListItem, SearchBar } from '@/shared/components';
import { makeStyles, spacing } from '@/shared/theme';
import { usePlaceIdeas } from '../../hooks/usePlaceIdeas';
import { MAX_WISH_LENGTH, WISH_SUGGESTIONS } from '../../utils/wishUtils';

export interface IdeaSheetProps {
  title: string;
  /** Offers the general ideas (« Resto », « Ciné »…) while nothing is typed. */
  showSuggestions?: boolean;
  onClose: () => void;
  /** Saves the idea; resolves `true` once done (the sheet then closes). */
  onSubmit: (title: string, placeId: string | null) => Promise<boolean>;
}

/** Proposes something to the group: a general idea, a place found by name, or free text. */
export const IdeaSheet: React.FC<IdeaSheetProps> = ({
  title,
  showSuggestions = false,
  onClose,
  onSubmit,
}) => {
  const styles = useStyles();
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const { places, isSearching } = usePlaceIdeas(query);
  const typed = query.trim();
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const submit = async (idea: string, place: PlaceItem | null) => {
    if (isSaving) return;
    setIsSaving(true);
    setHasFailed(false);
    let saved = false;
    try {
      const placeId = place ? await ensurePlaceExists(place, user?.id) : null;
      saved = await onSubmit(idea.slice(0, MAX_WISH_LENGTH), placeId);
    } catch {
      saved = false;
    }
    // Dismissed during the save: another sheet may be open by now.
    if (!isMounted.current) return;
    if (saved) {
      onClose();
      return;
    }
    setIsSaving(false);
    setHasFailed(true);
  };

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
