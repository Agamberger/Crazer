import { Ionicons } from '@expo/vector-icons';
import React, { useRef } from 'react';
import { TextInput, TouchableOpacity, View, ViewStyle } from 'react-native';
import { AppText, Button, SearchBar } from '@/shared/components';
import { iconSizes, makeStyles, opacity, radii, spacing, useTheme } from '@/shared/theme';
import { TicketFlights } from '../../hooks/useTicketFlights';
import { OutingWish } from '../../types/creation';
import { isSameWish, MAX_WISH_LENGTH, resolveTypedWish, searchWishes } from '../../utils/wishUtils';
import { WishTile } from './WishTile';

const COLUMNS = 3;
const GAP = spacing.sm;

/** Takes the place of several tiles, with the gaps between them. */
const spanColumns = (count: number): ViewStyle => ({
  flexBasis: Math.max(0, count - 1) * GAP,
  flexGrow: count,
});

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
  flights: TicketFlights;
}

/** Step 2 of the creation: everything the organizer feels like doing. Nothing is decided yet. */
export const WishesStep: React.FC<WishesStepProps> = ({
  wishes,
  offeredWishes,
  query,
  onChangeQuery,
  onAdd,
  onRemove,
  flights,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const typed = query.trim();
  const options = searchWishes(offeredWishes, query);
  const isNew = typed.length > 0 && !options.some(({ title }) => isSameWish(title, typed));
  const rows = Array.from({ length: Math.floor(options.length / COLUMNS) + 1 }, (_row, index) =>
    options.slice(index * COLUMNS, (index + 1) * COLUMNS),
  );

  const add = (title: string) => {
    onAdd(title);
    onChangeQuery('');
  };

  /** « Done » on the keyboard: a text that only filters the ideas stays a search. */
  const submitTyped = () => {
    const title = resolveTypedWish(offeredWishes, query);
    if (title) add(title);
  };

  const otherIdea = (
    <TouchableOpacity
      style={[styles.other, spanColumns(COLUMNS - (options.length % COLUMNS))]}
      onPress={() => input.current?.focus()}
      activeOpacity={opacity.pressed}
      accessibilityRole="button"
      accessibilityLabel="Autre idée"
      testID="btn-other-wish"
    >
      <Ionicons name="add" size={iconSizes.lg} color={colors.textSecondary} />
      <AppText weight="bold" color="secondary">
        Autre idée
      </AppText>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <SearchBar
        ref={input}
        value={query}
        onChangeText={onChangeQuery}
        onSubmitEditing={submitTyped}
        maxLength={MAX_WISH_LENGTH}
        returnKeyType="done"
        placeholder="Chercher ou écrire une envie"
        accessibilityLabel="Chercher ou écrire une envie"
        containerStyle={styles.search}
        testID="input-wish"
      />
      {isNew ? (
        <Button
          title={`Ajouter « ${typed} »`}
          variant="outline"
          leftIcon="add"
          onPress={() => add(typed)}
          testID="btn-add-wish"
        />
      ) : null}
      {rows.map((row, index) => {
        const isLast = index === rows.length - 1;
        if (row.length === 0 && typed) return null;
        return (
          <View key={row[0]?.title ?? 'other'} style={styles.row}>
            {row.map(({ title, isPlace }) => {
              const selected = wishes.some((wish) => isSameWish(wish.title, title));
              return (
                <WishTile
                  key={title}
                  title={title}
                  isPlace={isPlace}
                  selected={selected}
                  tileRef={flights.originRef('wishes', title)}
                  onPress={() => {
                    if (selected) onRemove(title);
                    else add(title);
                  }}
                />
              );
            })}
            {isLast && !typed ? otherIdea : null}
            {isLast && typed ? <View style={spanColumns(COLUMNS - row.length)} /> : null}
          </View>
        );
      })}
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  container: {
    gap: GAP,
  },
  other: {
    alignItems: 'center',
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderStyle: 'dashed',
    borderWidth: 2,
    gap: spacing.xs,
    justifyContent: 'center',
    minHeight: 86,
  },
  row: {
    flexDirection: 'row',
    gap: GAP,
  },
  search: {
    marginBottom: spacing.xs,
    minHeight: 50,
  },
}));
