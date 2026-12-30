import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Animated, TouchableOpacity, View } from 'react-native';
import { getUserDisplayName } from '@/features/profil';
import { AppText, Avatar } from '@/shared/components';
import { makeStyles, opacity, radii, spacing, useTheme } from '@/shared/theme';
import { getFirstName } from '@/shared/utils/nameUtils';
import { useHop } from '../../hooks/useHop';
import { ReadyGroup } from '../../utils/friendGroupUtils';
import { faceColor } from '../../utils/illustrationUtils';
import { joinNames } from '../../utils/threadUtils';
import { MatchedName } from './MatchedName';

const FACE_SIZE = 32;
const MAX_FACES = 3;

export interface GroupTileProps {
  group: ReadyGroup;
  selected: boolean;
  /** Search in progress: the letters it matches are highlighted. */
  query: string;
  onPress: () => void;
  /** Renaming or deleting, by a long press. */
  onEdit: () => void;
}

/** A group of friends to tick at once, by their faces and its name. */
export const GroupTile: React.FC<GroupTileProps> = ({
  group,
  selected,
  query,
  onPress,
  onEdit,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const { transform } = useHop(selected);
  const { name, members } = group;
  const shown = members.length > MAX_FACES ? members.slice(0, MAX_FACES - 1) : members;
  const hiddenCount = members.length - shown.length;
  const firstNames = members.map((member) => getFirstName(getUserDisplayName(member)));
  return (
    <Animated.View style={[styles.item, { transform }]}>
      <TouchableOpacity
        style={[styles.tile, selected && styles.tileSelected]}
        onPress={onPress}
        onLongPress={onEdit}
        activeOpacity={opacity.pressed}
        accessibilityRole="checkbox"
        accessibilityLabel={`${name} : ${joinNames(firstNames)}`}
        accessibilityState={{ checked: selected }}
        accessibilityActions={[{ name: 'edit', label: 'Modifier le groupe' }]}
        onAccessibilityAction={({ nativeEvent }) => {
          if (nativeEvent.actionName === 'edit') onEdit();
        }}
        testID={`friend-group-${group.id}`}
      >
        <View style={styles.faces}>
          {shown.map((member) => (
            <View key={member.id} style={[styles.face, selected && styles.faceSelected]}>
              <Avatar
                name={getUserDisplayName(member)}
                imageUrl={member.avatarUrl}
                size={FACE_SIZE}
                tint={faceColor(member.id)}
              />
            </View>
          ))}
          {hiddenCount > 0 ? (
            <AppText weight="bold" style={[styles.more, selected && styles.moreSelected]}>
              +{hiddenCount}
            </AppText>
          ) : null}
        </View>
        <MatchedName name={name} query={query} color={selected ? colors.onPrimary : undefined} />
        {selected ? (
          <View style={styles.check}>
            <Ionicons name="checkmark" size={13} color={colors.primary} />
          </View>
        ) : null}
      </TouchableOpacity>
    </Animated.View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  check: {
    alignItems: 'center',
    backgroundColor: colors.onPrimary,
    borderRadius: 11,
    height: 22,
    justifyContent: 'center',
    position: 'absolute',
    right: -4,
    top: -4,
    width: 22,
  },
  face: {
    borderColor: colors.surface,
    borderRadius: radii.full,
    borderWidth: 2,
    marginLeft: -9,
  },
  faceSelected: {
    borderColor: colors.primary,
  },
  faces: {
    alignItems: 'center',
    flexDirection: 'row',
    paddingLeft: 9,
  },
  item: {
    padding: spacing.xs,
    width: '33.33%',
  },
  more: {
    fontSize: 13,
    marginLeft: 3,
  },
  moreSelected: {
    color: colors.onPrimary,
  },
  tile: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    flex: 1,
    gap: spacing.xs,
    justifyContent: 'center',
    minHeight: 84,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.sm,
  },
  tileSelected: {
    backgroundColor: colors.primary,
  },
}));
