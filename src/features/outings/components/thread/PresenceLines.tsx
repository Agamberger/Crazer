import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { PresenceGroups } from '../../types/live';
import { OutingMember } from '../../types/scheduling';
import { MemberFaces } from './MemberFaces';

export interface PresenceLinesProps {
  presence: PresenceGroups;
}

/** Who is at the step in progress, who is coming, who went home. */
export const PresenceLines: React.FC<PresenceLinesProps> = ({ presence }) => {
  const line = (label: string, members: OutingMember[], testID: string) =>
    members.length > 0 ? (
      <View style={styles.line} testID={testID}>
        <AppText variant="bodySmall" color="secondary" style={styles.label}>
          {label}
        </AppText>
        <MemberFaces members={members} />
      </View>
    ) : null;

  return (
    <View style={styles.lines}>
      {line('Sur place', presence.here, 'presence-here')}
      {line('En route', presence.onTheWay, 'presence-on-the-way')}
      {line('Rentrés', presence.left, 'presence-left')}
    </View>
  );
};

const LABEL_WIDTH = 72;

const styles = StyleSheet.create({
  label: {
    width: LABEL_WIDTH,
  },
  line: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  lines: {
    gap: spacing.sm,
  },
});
