import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Animated, TouchableOpacity, View } from 'react-native';
import { getUserDisplayName, UserSearchResult } from '@/features/profil';
import { Avatar } from '@/shared/components';
import { usePlayback } from '@/shared/hooks';
import { makeStyles, opacity, radii, spacing, useTheme } from '@/shared/theme';
import { followAngle, followKeyframes } from '@/shared/utils/keyframes';
import { useHop } from '../../hooks/useHop';
import { shownFriendName } from '../../utils/friendSearch';
import { faceColor } from '../../utils/illustrationUtils';
import { MatchedName } from './MatchedName';
import { Sparks } from './Sparks';

const FACE_SIZE = 60;

const WAVE_DURATION_MS = 500;
const WAVE = {
  translateY: [
    { at: 0, value: 0 },
    { at: 0.4, value: -12 },
    { at: 0.7, value: 0 },
    { at: 1, value: 0 },
  ],
  rotate: [
    { at: 0, value: 0 },
    { at: 0.4, value: -8 },
    { at: 0.7, value: 5 },
    { at: 1, value: 0 },
  ],
};

export interface FriendTileProps {
  friend: UserSearchResult;
  selected: boolean;
  /** Search in progress: the letters it matches are highlighted. */
  query: string;
  /** Wait before hopping, when several friends are chosen at once. */
  hopDelayMs: number;
  onPress: () => void;
  faceRef?: (view: React.ComponentRef<typeof View> | null) => void;
  /** Waves each time it changes, to greet whoever joins; `null` for who does not wave. */
  greeting: { count: number; delayMs: number } | null;
}

/** A friend to tick, by their face and first name. */
export const FriendTile: React.FC<FriendTileProps> = ({
  friend,
  selected,
  query,
  hopDelayMs,
  onPress,
  faceRef,
  greeting,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const hop = useHop(selected, hopDelayMs);
  const wave = usePlayback(greeting?.count ?? 0, {
    durationMs: WAVE_DURATION_MS,
    delayMs: greeting?.delayMs,
  });
  const fullName = getUserDisplayName(friend);
  return (
    <TouchableOpacity
      style={styles.tile}
      onPress={onPress}
      activeOpacity={opacity.pressed}
      accessibilityRole="checkbox"
      accessibilityLabel={fullName}
      accessibilityState={{ checked: selected }}
      testID={`friend-${friend.id}`}
    >
      <Animated.View
        ref={faceRef}
        style={{
          transform: [
            { translateY: followKeyframes(wave, WAVE.translateY) },
            { rotate: followAngle(wave, WAVE.rotate) },
          ],
        }}
      >
        {selected ? <Sparks clock={hop.clock} /> : null}
        <Animated.View
          style={[styles.ring, selected && styles.ringSelected, { transform: hop.transform }]}
        >
          <Avatar
            name={fullName}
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
      </Animated.View>
      <MatchedName name={shownFriendName(friend, query)} query={query} />
    </TouchableOpacity>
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
  ring: {
    borderColor: colors.transparent,
    borderRadius: radii.full,
    borderWidth: 3,
    padding: 3,
  },
  ringSelected: {
    borderColor: colors.primaryText,
  },
  tile: {
    alignItems: 'center',
    gap: spacing.xs,
    width: '25%',
  },
}));
