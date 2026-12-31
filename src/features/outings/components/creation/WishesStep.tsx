import React, { useRef, useState } from 'react';
import { StyleSheet, TextInput, View, ViewStyle } from 'react-native';
import { Button, SearchBar } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { TicketFlights } from '../../hooks/useTicketFlights';
import { OutingWish } from '../../types/creation';
import { isSameWish, MAX_WISH_LENGTH, resolveTypedWish, searchWishes } from '../../utils/wishUtils';
import { AddressSheet } from '../address/AddressSheet';
import { AddWishTile } from './AddWishTile';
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
  onAddPlace: (wish: OutingWish) => void;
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
  onAddPlace,
  onRemove,
  flights,
}) => {
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [isAddressOpen, setIsAddressOpen] = useState(false);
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

  const openAddress = () => setIsAddressOpen(true);
  const freeColumns = COLUMNS - (options.length % COLUMNS);
  const hasRoomForBoth = freeColumns > 1;
  const addressTile = (columns: number) => (
    <AddWishTile
      title="Une adresse"
      icon="home-outline"
      onPress={openAddress}
      style={spanColumns(columns)}
      testID="btn-wish-address"
    />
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
      {typed ? (
        <Button
          title="Ajouter une adresse"
          variant="outline"
          leftIcon="home-outline"
          onPress={openAddress}
          testID="btn-wish-address"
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
            {isLast && !typed ? (
              <AddWishTile
                title="Autre idée"
                icon="add"
                onPress={() => input.current?.focus()}
                style={spanColumns(1)}
                testID="btn-other-wish"
              />
            ) : null}
            {isLast && !typed && hasRoomForBoth ? addressTile(freeColumns - 1) : null}
            {isLast && typed ? <View style={spanColumns(COLUMNS - row.length)} /> : null}
          </View>
        );
      })}
      {typed || hasRoomForBoth ? null : <View style={styles.row}>{addressTile(COLUMNS)}</View>}
      {isAddressOpen ? (
        <AddressSheet
          initialName={typed}
          actionTitle="Ajouter"
          onClose={() => setIsAddressOpen(false)}
          onSubmit={async (title, placeId) => {
            onAddPlace({ title, placeId });
            return true;
          }}
          onDone={() => {
            setIsAddressOpen(false);
            onChangeQuery('');
          }}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: GAP,
  },
  row: {
    flexDirection: 'row',
    gap: GAP,
  },
  search: {
    marginBottom: spacing.xs,
    minHeight: 50,
  },
});
