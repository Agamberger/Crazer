import React, { useRef, useState } from 'react';
import { FlatList, StyleSheet, TextInput, View } from 'react-native';
import { UserSearchResult } from '@/features/profil';
import { Button, EmptyState, Loader, SearchBar } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { FriendsStatus } from '../../hooks/useCreateOuting';
import { useFriendSelection } from '../../hooks/useFriendSelection';
import { TicketFlights } from '../../hooks/useTicketFlights';
import { FriendTile } from './FriendTile';
import { EditedGroup, GroupEditor } from './GroupEditor';
import { GroupGrid } from './GroupGrid';

const COLUMNS = 4;
const WAVE_STAGGER_MS = 50;
/** Longer than the wait between two friends of a group, whose landings each start the wave. */
const WAVE_DELAY_MS = 120;

export interface FriendPickerProps {
  friends: UserSearchResult[];
  selectedIds: string[];
  /** Chooses these friends, or takes them back when they all are already chosen. */
  onToggle: (ids: ReadonlyArray<string>) => void;
  flights: TicketFlights;
  status: FriendsStatus;
  onRetry: () => void;
}

/** « Avec qui ? »: a search, the groups, then every friend in a grid. It scrolls by itself. */
export const FriendPicker: React.FC<FriendPickerProps> = ({
  friends,
  selectedIds,
  onToggle,
  flights,
  status,
  onRetry,
}) => {
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [editedGroup, setEditedGroup] = useState<EditedGroup | null>(null);
  const selection = useFriendSelection({ friends, selectedIds, onToggle });
  const { query } = selection;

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

  /** « Done » on the keyboard picks the best match, and is ready for the next name. */
  const submitSearch = () => {
    if (query.trim()) selection.pickFirst();
    else input.current?.blur();
  };

  const greetingOf = (id: string) =>
    selectedIds.includes(id) && !selection.isJustToggled(id)
      ? {
          count: flights.arrivals.who,
          delayMs: WAVE_DELAY_MS + selectedIds.indexOf(id) * WAVE_STAGGER_MS,
        }
      : null;

  const placeholder = selection.hasGroups ? 'Chercher un ami ou un groupe' : 'Chercher un ami';
  const { exactGroup, canSaveGroup } = selection;

  return (
    <View style={styles.container}>
      <SearchBar
        ref={input}
        value={query}
        onChangeText={selection.setQuery}
        onSubmitEditing={submitSearch}
        submitBehavior="submit"
        returnKeyType="done"
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        containerStyle={styles.search}
        testID="input-friend-search"
      />
      <FlatList
        data={selection.friends}
        extraData={[selectedIds, flights]}
        numColumns={COLUMNS}
        keyExtractor={(friend) => friend.id}
        renderItem={({ item }) => (
          <FriendTile
            friend={item}
            selected={selectedIds.includes(item.id)}
            query={query}
            hopDelayMs={selection.hopDelayOf(item.id)}
            onPress={() => selection.toggleFriend(item.id)}
            faceRef={flights.originRef('who', item.id)}
            greeting={greetingOf(item.id)}
          />
        )}
        ListHeaderComponent={
          selection.groups.length > 0 ? (
            <GroupGrid
              groups={selection.groups}
              selectedIds={selectedIds}
              query={query}
              onToggle={selection.toggleGroup}
              onEdit={setEditedGroup}
            />
          ) : undefined
        }
        ListEmptyComponent={
          selection.groups.length > 0 ? undefined : (
            <EmptyState icon="search-outline" title="Aucun ami à ce nom" />
          )
        }
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        testID="friend-picker"
      />
      {canSaveGroup ? (
        <Button
          title="Enregistrer ce groupe"
          variant="ghost"
          leftIcon="bookmark-outline"
          onPress={() =>
            setEditedGroup({
              id: null,
              name: '',
              members: friends.filter(({ id }) => selectedIds.includes(id)),
            })
          }
          testID="btn-new-group"
        />
      ) : null}
      {exactGroup ? (
        <Button
          title={`Modifier « ${exactGroup.name} »`}
          variant="ghost"
          leftIcon="create-outline"
          onPress={() => setEditedGroup(exactGroup)}
          testID="btn-edit-group"
        />
      ) : null}
      {editedGroup ? (
        <GroupEditor group={editedGroup} onClose={() => setEditedGroup(null)} />
      ) : null}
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
