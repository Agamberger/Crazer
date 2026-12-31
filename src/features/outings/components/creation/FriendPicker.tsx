import React, { useRef, useState } from 'react';
import { FlatList, StyleSheet, TextInput, View } from 'react-native';
import { UserSearchResult } from '@/features/profil';
import { Button, EmptyState, SearchBar } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { useFriendSelection } from '../../hooks/useFriendSelection';
import { TicketFlights } from '../../hooks/useTicketFlights';
import { isGroupSelected, ReadyGroup } from '../../utils/friendGroupUtils';
import { FriendTile } from './FriendTile';
import { EditedGroup, GroupEditor } from './GroupEditor';
import { GroupTile } from './GroupTile';

const COLUMNS = 4;
const WAVE_STAGGER_MS = 50;
/** Longer than the wait between two friends of a group, whose landings each start the wave. */
const WAVE_DELAY_MS = 120;

type PickerTile =
  { kind: 'group'; group: ReadyGroup } | { kind: 'friend'; friend: UserSearchResult };

const tileKey = (tile: PickerTile): string =>
  tile.kind === 'group' ? `group-${tile.group.id}` : `friend-${tile.friend.id}`;

export interface FriendPickerProps {
  friends: UserSearchResult[];
  selectedIds: string[];
  /** Chooses these friends, or takes them back when they all are already chosen. */
  onToggle: (ids: ReadonlyArray<string>) => void;
  /** Ticket the faces fly to, if there is one. */
  flights?: TicketFlights;
  /** Groups can be saved, renamed and deleted from here. */
  canManageGroups?: boolean;
  /** What the search is for. */
  searchLabel?: string;
  /** Shown above the choice, out of the way during a search. */
  header?: React.ReactNode;
}

/** « Avec qui ? »: a search, then the groups and every friend in one grid. It scrolls by itself. */
export const FriendPicker: React.FC<FriendPickerProps> = ({
  friends,
  selectedIds,
  onToggle,
  flights,
  canManageGroups = true,
  searchLabel = 'Chercher un ami',
  header,
}) => {
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [editedGroup, setEditedGroup] = useState<EditedGroup | null>(null);
  const selection = useFriendSelection({ friends, selectedIds, onToggle });
  const { query } = selection;

  /** « Done » on the keyboard picks the best match, and is ready for the next name. */
  const submitSearch = () => {
    if (query.trim()) selection.pickFirst();
    else input.current?.blur();
  };

  const greetingOf = (id: string) =>
    flights && selectedIds.includes(id) && !selection.isJustToggled(id)
      ? {
          count: flights.arrivals.who,
          delayMs: WAVE_DELAY_MS + selectedIds.indexOf(id) * WAVE_STAGGER_MS,
        }
      : null;

  const placeholder = selection.hasGroups ? `${searchLabel} ou un groupe` : searchLabel;
  const { exactGroup, canSaveGroup } = selection;
  const tiles: PickerTile[] = [
    ...selection.groups.map((group) => ({ kind: 'group' as const, group })),
    ...selection.friends.map((friend) => ({ kind: 'friend' as const, friend })),
  ];

  const renderTile = (tile: PickerTile) => {
    if (tile.kind === 'group') {
      const { group } = tile;
      return (
        <GroupTile
          group={group}
          selected={isGroupSelected(group, selectedIds)}
          query={query}
          onPress={() => selection.toggleGroup(group)}
          onEdit={canManageGroups ? () => setEditedGroup(group) : undefined}
        />
      );
    }
    const { friend } = tile;
    return (
      <FriendTile
        friend={friend}
        selected={selectedIds.includes(friend.id)}
        query={query}
        hopDelayMs={selection.hopDelayOf(friend.id)}
        onPress={() => selection.toggleFriend(friend.id)}
        faceRef={flights?.originRef('who', friend.id)}
        greeting={greetingOf(friend.id)}
      />
    );
  };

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
        data={tiles}
        extraData={[selectedIds, flights]}
        numColumns={COLUMNS}
        keyExtractor={tileKey}
        renderItem={({ item }) => renderTile(item)}
        ListHeaderComponent={query.trim() ? undefined : <>{header}</>}
        ListEmptyComponent={<EmptyState icon="search-outline" title="Aucun ami à ce nom" />}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        testID="friend-picker"
      />
      {canManageGroups && canSaveGroup ? (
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
      {canManageGroups && exactGroup ? (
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
