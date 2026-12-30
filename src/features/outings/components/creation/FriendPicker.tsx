import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Animated, FlatList, TouchableOpacity, View } from 'react-native';
import { AppText, Avatar, EmptyState, Loader, SearchBar } from '@/shared/components';
import { getUserDisplayName, UserSearchResult } from '@/features/profil';
import { usePop } from '@/shared/hooks';
import { makeStyles, opacity, radii, spacing, useTheme } from '@/shared/theme';
import { FriendsStatus } from '../../hooks/useCreateOuting';
import { faceColor } from '../../utils/illustrationUtils';
import { normalizeText } from '../../utils/wishUtils';

/** From this number of friends on, the row is long enough to need a search. */
const SEARCH_THRESHOLD = 6;

const FACE_SIZE = 60;

export interface FriendPickerProps {
  friends: UserSearchResult[];
  selectedIds: string[];
  onToggle: (id: string) => void;
  status: FriendsStatus;
  onRetry: () => void;
}

interface FriendItemProps {
  friend: UserSearchResult;
  selected: boolean;
  /** Someone else is chosen: steps back a little. */
  isDimmed: boolean;
  onToggle: (id: string) => void;
}

const FriendItem: React.FC<FriendItemProps> = ({ friend, selected, isDimmed, onToggle }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const scale = usePop(selected);
  const name = getUserDisplayName(friend);
  return (
    <TouchableOpacity
      style={styles.friend}
      onPress={() => onToggle(friend.id)}
      activeOpacity={opacity.pressed}
      accessibilityRole="checkbox"
      accessibilityLabel={name}
      accessibilityState={{ checked: selected }}
      testID={`friend-${friend.id}`}
    >
      <Animated.View
        style={[
          styles.ring,
          selected && styles.ringSelected,
          isDimmed && styles.dimmed,
          { transform: [{ scale }] },
        ]}
      >
        <Avatar
          name={name}
          imageUrl={friend.avatarUrl}
          size={FACE_SIZE}
          tint={faceColor(friend.id)}
        />
        {selected ? (
          <View style={styles.check}>
            <Ionicons name="checkmark" size={15} color={colors.onPrimary} />
          </View>
        ) : null}
      </Animated.View>
      <AppText
        variant="bodySmall"
        weight={selected ? 'bold' : 'semibold'}
        color={selected ? 'primary' : 'secondary'}
        align="center"
        numberOfLines={1}
      >
        {name.split(' ')[0]}
      </AppText>
    </TouchableOpacity>
  );
};

/** Friends to go out with: a row of faces to tap, with a search when there are many. */
export const FriendPicker: React.FC<FriendPickerProps> = ({
  friends,
  selectedIds,
  onToggle,
  status,
  onRetry,
}) => {
  const styles = useStyles();
  const [query, setQuery] = useState('');
  const matches = useMemo(
    () =>
      friends.filter((friend) =>
        normalizeText(getUserDisplayName(friend)).includes(normalizeText(query)),
      ),
    [friends, query],
  );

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

  return (
    <View style={styles.container}>
      {friends.length >= SEARCH_THRESHOLD ? (
        <SearchBar
          value={query}
          onChangeText={setQuery}
          placeholder="Chercher un ami"
          accessibilityLabel="Chercher un ami"
          testID="input-friend-search"
        />
      ) : null}
      {matches.length === 0 ? <AppText color="secondary">Aucun ami à ce nom.</AppText> : null}
      <FlatList
        horizontal
        data={matches}
        extraData={selectedIds}
        keyExtractor={(friend) => friend.id}
        renderItem={({ item }) => (
          <FriendItem
            friend={item}
            selected={selectedIds.includes(item.id)}
            isDimmed={selectedIds.length > 0 && !selectedIds.includes(item.id)}
            onToggle={onToggle}
          />
        )}
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        testID="friend-picker"
      />
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  check: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderColor: colors.background,
    borderRadius: radii.full,
    borderWidth: 3,
    bottom: -4,
    height: 28,
    justifyContent: 'center',
    position: 'absolute',
    right: -4,
    width: 28,
  },
  container: {
    gap: spacing.sm,
  },
  dimmed: {
    opacity: 0.62,
  },
  friend: {
    alignItems: 'center',
    gap: spacing.xs,
    width: 82,
  },
  list: {
    // The row scrolls up to the edges of the screen.
    marginHorizontal: -spacing.md,
  },
  listContent: {
    paddingHorizontal: spacing.sm,
  },
  ring: {
    borderColor: colors.transparent,
    borderRadius: radii.full,
    borderWidth: 3,
    padding: 3,
  },
  ringSelected: {
    borderColor: colors.primaryText,
  },
}));
