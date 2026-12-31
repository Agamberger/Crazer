import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Avatar } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { OutingMember } from '../../types/scheduling';
import { joinNames } from '../../utils/threadUtils';

export interface MemberFacesProps {
  members: OutingMember[];
  /** Shown when there is nobody. */
  emptyLabel?: string;
}

const MAX_FACES = 5;

/** Small avatars of the people behind a choice, read as a list of names. */
export const MemberFaces: React.FC<MemberFacesProps> = ({ members, emptyLabel }) => {
  if (members.length === 0) {
    return emptyLabel ? (
      <AppText variant="caption" color="secondary">
        {emptyLabel}
      </AppText>
    ) : null;
  }
  const hidden = members.length - MAX_FACES;
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={joinNames(members.map((member) => member.displayName))}
    >
      {members.slice(0, MAX_FACES).map((member) => (
        <Avatar
          key={member.userId}
          name={member.displayName}
          imageUrl={member.avatarUrl}
          size="xs"
        />
      ))}
      {hidden > 0 ? (
        <AppText variant="caption" color="secondary">
          +{hidden}
        </AppText>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
  },
});
