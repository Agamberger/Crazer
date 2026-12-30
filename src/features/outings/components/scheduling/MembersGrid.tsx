import React from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing } from '@/shared/theme';
import { OutingMember } from '../../types/scheduling';
import { PersonTile } from './PersonTile';

const FACE_SIZE = 60;

export interface MembersGridProps {
  members: ReadonlyArray<OutingMember>;
  userId: string | null;
}

/** Everybody invited with their answer, four by row like the friends to invite. */
export const MembersGrid: React.FC<MembersGridProps> = ({ members, userId }) => (
  <View style={styles.grid} accessibilityLabel="Participants" testID="members-grid">
    {members.map((member) => (
      <PersonTile
        key={member.userId}
        member={member}
        isMe={member.userId === userId}
        size={FACE_SIZE}
        style={styles.person}
      />
    ))}
  </View>
);

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: spacing.md,
  },
  person: {
    width: '25%',
  },
});
