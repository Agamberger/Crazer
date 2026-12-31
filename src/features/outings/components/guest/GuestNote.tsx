import React from 'react';
import { View } from 'react-native';
import { AppText, Avatar } from '@/shared/components';
import { ILLUSTRATION_COLORS, makeStyles, mix, spacing } from '@/shared/theme';
import { TicketPerson } from '../../types/creation';
import { faceColor } from '../../utils/illustrationUtils';

const BUBBLE_LIGHTNESS = 0.45;

export interface GuestNoteProps {
  note: string | null;
  organizer: TicketPerson | undefined;
}

/** The word of the organizer, in a bubble next to their face; hidden when there is none. */
export const GuestNote: React.FC<GuestNoteProps> = ({ note, organizer }) => {
  const styles = useStyles();
  const words = note?.trim();
  if (!words) return null;
  return (
    <View style={styles.note}>
      {organizer ? (
        <Avatar
          name={organizer.name}
          imageUrl={organizer.avatarUrl}
          size={34}
          tint={faceColor(organizer.id)}
        />
      ) : null}
      <AppText weight="semibold" style={styles.bubble} testID="guest-note">
        {words}
      </AppText>
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  bubble: {
    backgroundColor: mix(colors.primary, ILLUSTRATION_COLORS.paper, BUBBLE_LIGHTNESS),
    borderRadius: 16,
    borderTopLeftRadius: 4,
    color: ILLUSTRATION_COLORS.ink,
    flexShrink: 1,
    overflow: 'hidden',
    paddingHorizontal: spacing.sm + spacing.xs,
    paddingVertical: spacing.sm,
  },
  note: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.sm,
  },
}));
