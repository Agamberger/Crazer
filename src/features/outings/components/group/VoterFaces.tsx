import React from 'react';
import { Animated, View } from 'react-native';
import { AppText, Avatar } from '@/shared/components';
import { usePop } from '@/shared/hooks';
import { makeStyles, radii } from '@/shared/theme';
import { OutingMember } from '../../types/scheduling';
import { faceColor } from '../../utils/illustrationUtils';

const FACE_SIZE = 26;
const FACE_OVERLAP = 9;
const DEFAULT_MAX_FACES = 4;

const Face: React.FC<{ member: OutingMember }> = ({ member }) => {
  const styles = useStyles();
  const scale = usePop(true, { onMount: true });
  return (
    <Animated.View style={[styles.face, { transform: [{ scale }] }]}>
      <Avatar
        name={member.displayName}
        imageUrl={member.avatarUrl}
        size={FACE_SIZE}
        tint={faceColor(member.userId)}
      />
    </Animated.View>
  );
};

export interface VoterFacesProps {
  voters: ReadonlyArray<OutingMember>;
  /** Circles shown at most, the number of the others included. */
  max?: number;
}

/** Faces of the people who want something, side by side; the last ones are counted (« +3 »). */
export const VoterFaces: React.FC<VoterFacesProps> = ({ voters, max = DEFAULT_MAX_FACES }) => {
  const styles = useStyles();
  const shown = voters.length > max ? voters.slice(0, max - 1) : voters;
  const hidden = voters.length - shown.length;
  return (
    <View style={styles.faces}>
      {shown.map((member) => (
        <Face key={member.userId} member={member} />
      ))}
      {hidden > 0 ? (
        <AppText weight="bold" style={styles.more}>
          +{hidden}
        </AppText>
      ) : null}
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  face: {
    borderColor: colors.surface,
    borderRadius: radii.full,
    borderWidth: 2,
    marginLeft: -FACE_OVERLAP,
  },
  faces: {
    alignItems: 'center',
    flexDirection: 'row',
    minHeight: FACE_SIZE + 4,
    paddingLeft: FACE_OVERLAP,
  },
  more: {
    fontSize: 13,
    lineHeight: 16,
    marginLeft: 3,
  },
}));
