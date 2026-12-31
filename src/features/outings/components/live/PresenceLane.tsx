import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import { AppText, Avatar } from '@/shared/components';
import { useReducedMotion } from '@/shared/hooks';
import { makeStyles, radii, spacing, useTheme } from '@/shared/theme';
import { PresenceGroups } from '../../types/live';
import { OutingMember } from '../../types/scheduling';
import { faceColor } from '../../utils/illustrationUtils';
import { joinNames } from '../../utils/threadUtils';

const FACE_SIZE = 34;
const FACE_BORDER = 2;
const FACE_STEP = 26;
const PIN_WIDTH = 40;
const MOVE_DURATION_MS = 700;

interface LaneFaceProps {
  member: OutingMember;
  x: number;
}

/** A face that walks to its new place on the lane. */
const LaneFace: React.FC<LaneFaceProps> = ({ member, x }) => {
  const styles = useStyles();
  const isReduced = useReducedMotion();
  const position = useRef(new Animated.Value(x)).current;

  useEffect(() => {
    const animation = Animated.timing(position, {
      toValue: x,
      duration: isReduced ? 0 : MOVE_DURATION_MS,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [position, x, isReduced]);

  return (
    <Animated.View style={[styles.face, { transform: [{ translateX: position }] }]}>
      <Avatar
        name={member.displayName}
        imageUrl={member.avatarUrl}
        size={FACE_SIZE - 2 * FACE_BORDER}
        tint={faceColor(member.userId)}
      />
    </Animated.View>
  );
};

export interface PresenceLaneProps {
  presence: PresenceGroups;
}

const spoken = (label: string, members: ReadonlyArray<OutingMember>): string =>
  `${label} : ${joinNames(members.map(({ displayName }) => displayName)) || 'personne'}`;

/** From « En route » to « Sur place »: the faces move as people arrive. */
export const PresenceLane: React.FC<PresenceLaneProps> = ({ presence }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const { here, onTheWay, left } = presence;
  const [width, setWidth] = useState(0);
  const room = Math.max(0, width - PIN_WIDTH - FACE_SIZE);
  const step = Math.min(FACE_STEP, room / Math.max(1, here.length + onTheWay.length));

  const faces = [
    ...onTheWay.map((member, index) => ({ member, x: index * step })),
    ...here.map((member, index) => ({ member, x: room - index * step })),
  ].sort((a, b) => a.member.userId.localeCompare(b.member.userId));

  return (
    <View
      style={styles.card}
      accessible
      accessibilityLabel={[
        spoken('En route', onTheWay),
        spoken('Sur place', here),
        ...(left.length > 0 ? [spoken('À la maison', left)] : []),
      ].join('. ')}
      testID="presence-lane"
    >
      <View style={styles.lane} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        <View style={styles.road} />
        {width > 0
          ? faces.map(({ member, x }) => <LaneFace key={member.userId} member={member} x={x} />)
          : null}
        <View style={styles.pin}>
          <Ionicons name="location" size={26} color={colors.primaryText} />
        </View>
      </View>
      <View style={styles.labels}>
        <AppText variant="bodySmall" color="secondary">
          {onTheWay.length > 0 ? `En route : ${onTheWay.length}` : 'Tout le monde est là'}
        </AppText>
        <AppText variant="bodySmall" weight="bold">
          {`Sur place : ${here.length}`}
        </AppText>
      </View>
      {left.length > 0 ? (
        <AppText variant="bodySmall" color="secondary">
          {spoken('À la maison', left)}
        </AppText>
      ) : null}
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    gap: spacing.xs,
    padding: spacing.md,
  },
  face: {
    borderColor: colors.surface,
    borderRadius: radii.full,
    borderWidth: FACE_BORDER,
    left: 0,
    position: 'absolute',
  },
  labels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  lane: {
    height: 40,
    justifyContent: 'center',
  },
  pin: {
    alignItems: 'center',
    position: 'absolute',
    right: 0,
    width: PIN_WIDTH - spacing.sm,
  },
  road: {
    borderColor: colors.border,
    borderStyle: 'dashed',
    borderWidth: 1,
    left: 0,
    position: 'absolute',
    right: PIN_WIDTH,
  },
}));
