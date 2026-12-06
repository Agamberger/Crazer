import React from 'react';
import { Text, View } from 'react-native';
import { getInitials } from '@/shared/components';
import { makeStyles, typography } from '@/shared/theme';
import { OutingMember } from '@/features/outings/types/scheduling';

export interface AvatarStackProps {
  members: OutingMember[];
  /** Avatars shown before the « +N » bubble. */
  max?: number;
  testID?: string;
}

const SIZE = 40;
const OVERLAP = 10;

/** Overlapping initials of the participants, then « +N » for the others. */
export const AvatarStack: React.FC<AvatarStackProps> = ({ members, max = 2, testID }) => {
  const styles = useStyles();
  if (members.length === 0) return null;
  const shown = members.slice(0, max);
  const rest = members.length - shown.length;

  return (
    <View style={styles.row} testID={testID} accessibilityLabel={`${members.length} participants`}>
      {shown.map((member, index) => (
        <View
          key={member.userId}
          style={[styles.bubble, index > 0 && styles.overlap]}
          testID={`${testID ?? 'avatar-stack'}-${member.userId}`}
        >
          <Text style={[styles.text, index % 2 === 1 && styles.textAlt]}>
            {getInitials(member.displayName)}
          </Text>
        </View>
      ))}
      {rest > 0 ? (
        <View style={[styles.bubble, styles.overlap]}>
          <Text style={[styles.text, styles.textRest]}>+{rest}</Text>
        </View>
      ) : null}
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  bubble: {
    alignItems: 'center',
    backgroundColor: colors.background,
    borderColor: colors.secondary,
    borderRadius: SIZE / 2,
    borderWidth: 2,
    height: SIZE,
    justifyContent: 'center',
    width: SIZE,
  },
  overlap: {
    marginLeft: -OVERLAP,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  text: {
    color: colors.primary,
    fontSize: typography.fontSizes.xs,
    ...typography.weight.bold,
  },
  textAlt: {
    color: colors.primaryText,
  },
  textRest: {
    color: colors.textPrimary,
  },
}));
