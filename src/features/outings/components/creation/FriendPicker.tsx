import React, { useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, TextInput, View } from 'react-native';
import { UserSearchResult } from '@/features/profil';
import { EmptyState, Loader, SearchBar } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { FriendsStatus } from '../../hooks/useCreateOuting';
import { TicketFlights } from '../../hooks/useTicketFlights';
import { searchFriends } from '../../utils/friendSearch';
import { FriendTile } from './FriendTile';

const COLUMNS = 4;
const WAVE_STAGGER_MS = 50;

export interface FriendPickerProps {
  friends: UserSearchResult[];
  selectedIds: string[];
  /** Friend chosen last: the others wave at them. */
  lastSelectedId: string | null;
  onToggle: (id: string) => void;
  flights: TicketFlights;
  status: FriendsStatus;
  onRetry: () => void;
}

/** « Avec qui ? »: a search, then every friend in a grid. It scrolls by itself. */
export const FriendPicker: React.FC<FriendPickerProps> = ({
  friends,
  selectedIds,
  lastSelectedId,
  onToggle,
  flights,
  status,
  onRetry,
}) => {
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [query, setQuery] = useState('');
  const matches = useMemo(() => searchFriends(friends, query), [friends, query]);

  if (friends.length === 0) {
    if (status === 'loading') return <Loader message="Chargement des amis..." />;
    return status === 'error' ? (
      <EmptyState
        icon="cloud-offline-outline"
        title="Impossible de charger tes amis"
        description="Réessaie, ou continue et invite-les plus tard."
        actionLabel="Réessayer"
        onAction={onRetry}
      />
    ) : (
      <EmptyState
        icon="people-outline"
        title="Pas encore d’amis"
        description="Prépare la sortie maintenant, tu inviteras des amis plus tard."
      />
    );
  }

  const toggle = (id: string) => {
    onToggle(id);
    setQuery('');
  };

  /** « Done » on the keyboard picks the best match, and is ready for the next name. */
  const pickFirst = () => {
    if (!query.trim()) {
      input.current?.blur();
      return;
    }
    const first = matches.find(({ id }) => !selectedIds.includes(id));
    if (first) toggle(first.id);
  };

  const greetingOf = (id: string) =>
    selectedIds.includes(id) && id !== lastSelectedId
      ? { count: flights.arrivals.who, delayMs: selectedIds.indexOf(id) * WAVE_STAGGER_MS }
      : null;

  return (
    <View style={styles.container}>
      <SearchBar
        ref={input}
        value={query}
        onChangeText={setQuery}
        onSubmitEditing={pickFirst}
        submitBehavior="submit"
        returnKeyType="done"
        placeholder="Chercher un ami"
        accessibilityLabel="Chercher un ami"
        containerStyle={styles.search}
        testID="input-friend-search"
      />
      <FlatList
        data={matches}
        extraData={[selectedIds, flights]}
        numColumns={COLUMNS}
        keyExtractor={(friend) => friend.id}
        renderItem={({ item }) => (
          <FriendTile
            friend={item}
            selected={selectedIds.includes(item.id)}
            query={query}
            onPress={() => toggle(item.id)}
            faceRef={flights.originRef('who', item.id)}
            greeting={greetingOf(item.id)}
          />
        )}
        ListEmptyComponent={<EmptyState icon="search-outline" title="Aucun ami à ce nom" />}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        testID="friend-picker"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: spacing.md,
    paddingTop: spacing.lg,
    rowGap: spacing.md,
  },
  search: {
    minHeight: 48,
  },
});
