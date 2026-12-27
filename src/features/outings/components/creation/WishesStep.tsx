import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Button, Chip, SearchBar } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { OutingWish } from '../../types/creation';
import { isSameWish, MAX_WISH_LENGTH, resolveTypedWish, searchWishes } from '../../utils/wishUtils';

export interface WishesStepProps {
  /** Ticked wishes. */
  wishes: OutingWish[];
  /** Wishes offered on top of the general ideas, ticked or not. */
  offeredWishes: OutingWish[];
  /** Text of the search field, also used to write a new wish. */
  query: string;
  onChangeQuery: (query: string) => void;
  onAdd: (title: string) => void;
  onRemove: (title: string) => void;
  hasInvitees: boolean;
}

/** Step 2 of the creation: everything the organizer feels like doing. Nothing is decided yet. */
export const WishesStep: React.FC<WishesStepProps> = ({
  wishes,
  offeredWishes,
  query,
  onChangeQuery,
  onAdd,
  onRemove,
  hasInvitees,
}) => {
  const typed = query.trim();

  const options = searchWishes(offeredWishes, query);
  const isNew = typed.length > 0 && !options.some(({ title }) => isSameWish(title, typed));

  const add = (title: string) => {
    onAdd(title);
    onChangeQuery('');
  };

  /** « Done » on the keyboard: a text that only filters the ideas stays a search. */
  const submitTyped = () => {
    const title = resolveTypedWish(offeredWishes, query);
    if (title) add(title);
  };

  return (
    <View style={styles.container}>
      <AppText variant="h1">Tu as envie de quoi ?</AppText>
      <AppText color="secondary">
        {hasInvitees
          ? 'Coche tout ce qui te tente. Tes amis feront pareil, et vous choisirez ensemble.'
          : 'Coche tout ce qui te tente. Tu pourras ajouter des amis plus tard.'}
      </AppText>
      <SearchBar
        value={query}
        onChangeText={onChangeQuery}
        onSubmitEditing={submitTyped}
        maxLength={MAX_WISH_LENGTH}
        returnKeyType="done"
        placeholder="Chercher ou écrire une envie"
        accessibilityLabel="Chercher ou écrire une envie"
        testID="input-wish"
      />
      {isNew ? (
        <Button
          title={`Ajouter « ${typed} »`}
          variant="outline"
          size="sm"
          leftIcon="add"
          onPress={() => add(typed)}
          testID="btn-add-wish"
        />
      ) : null}
      <View style={styles.options}>
        {options.map(({ title, emoji }) => {
          const selected = wishes.some((wish) => isSameWish(wish.title, title));
          return (
            <Chip
              key={title}
              label={title}
              emoji={emoji}
              selected={selected}
              onPress={() => (selected ? onRemove(title) : onAdd(title))}
              testID={`wish-${title}`}
            />
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
