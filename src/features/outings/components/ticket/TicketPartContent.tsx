import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { AppText, IconName } from '@/shared/components';
import { makeStyles, useTheme } from '@/shared/theme';

export interface TicketPartContentProps {
  icon: IconName;
  text: string;
  isFilled: boolean;
}

/** Icon and short text held by a part of the ticket. */
export const TicketPartContent: React.FC<TicketPartContentProps> = ({ icon, text, isFilled }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const color = isFilled ? colors.onPrimary : colors.textPrimary;
  return (
    <>
      <Ionicons name={icon} size={18} color={color} />
      <AppText weight="bold" numberOfLines={1} style={[styles.text, { color }]}>
        {text}
      </AppText>
    </>
  );
};

const useStyles = makeStyles(() => ({
  text: {
    fontSize: 15,
    lineHeight: 20,
    marginLeft: 5,
  },
}));
