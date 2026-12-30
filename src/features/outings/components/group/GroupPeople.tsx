import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { OutingMember } from '../../types/scheduling';
import { PersonTile } from '../scheduling/PersonTile';
import { TileGrid } from '../ticket/TileGrid';

const FACE_SIZE = 72;

export interface GroupPeopleProps {
  members: ReadonlyArray<OutingMember>;
  userId: string;
  isOrganizer: boolean;
  /** Invites friends, or changes the answer of the user. */
  onOpenDetails: () => void;
}

/** « Avec » of the ticket: everybody invited, with their answer. */
export const GroupPeople: React.FC<GroupPeopleProps> = ({
  members,
  userId,
  isOrganizer,
  onOpenDetails,
}) => {
  return (
    <View style={styles.container}>
      <TileGrid
        tiles={members.map((member) => ({ id: member.userId, member }))}
        renderTile={({ id, member }) => (
          <PersonTile member={member} isMe={id === userId} size={FACE_SIZE} style={styles.person} />
        )}
      />
      <Button
        title={isOrganizer ? 'Inviter des amis' : 'Changer ma réponse'}
        leftIcon={isOrganizer ? 'person-add-outline' : undefined}
        variant="outline"
        fullWidth
        onPress={onOpenDetails}
        testID="hub-row-who"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: spacing.lg,
  },
  person: {
    flex: 1,
    paddingVertical: spacing.sm,
  },
});
