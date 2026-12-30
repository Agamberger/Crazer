import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { AppText, IconName } from '@/shared/components';
import { makeStyles, useTheme } from '@/shared/theme';
import { ActivityResult } from '../../types/activities';
import { GroupTab } from '../../types/groupTicket';
import { DayRecap, OutingMember } from '../../types/scheduling';
import { toDayKey } from '../../utils/availabilityUtils';
import {
  answeredMembers,
  countPeople,
  involvedMembers,
  shareOf,
  wishVoters,
} from '../../utils/groupTicketUtils';
import { formatOutingDate } from '../../utils/hubSummaryUtils';
import { formatShortDay } from '../../utils/proposalCalendarUtils';
import { TicketPartData } from '../ticket/TicketPart';

const PartContent: React.FC<{ icon: IconName; text: string; isFilled: boolean }> = ({
  icon,
  text,
  isFilled,
}) => {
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

export interface GroupTicketPartsInput {
  tab: GroupTab;
  startDate: string | null;
  members: ReadonlyArray<OutingMember>;
  recaps: ReadonlyArray<DayRecap>;
  wishes: ReadonlyArray<ActivityResult>;
  onOpen: (tab: GroupTab) => void;
}

/** The three parts of the ticket, filled by the answers of the group. */
export const groupTicketParts = ({
  tab,
  startDate,
  members,
  recaps,
  wishes,
  onOpen,
}: GroupTicketPartsInput): TicketPartData[] => {
  const total = involvedMembers(members).length;
  const answered = answeredMembers(members).length;
  const free = countPeople(recaps.map((recap) => involvedMembers(recap.availableMembers)));
  const inspired = countPeople(wishes.map((wish) => wishVoters(wish, members)));

  const part = (
    id: GroupTab,
    label: string,
    icon: IconName,
    {
      text,
      summary,
      share,
      isFilled,
    }: Record<'text' | 'summary', string> & {
      share: number;
      isFilled: boolean;
    },
  ): TicketPartData => ({
    id,
    label,
    summary,
    share,
    isFilled,
    isCurrent: tab === id,
    emptyShape: 'circle',
    content: <PartContent icon={icon} text={text} isFilled={isFilled} />,
    onPress: () => onOpen(id),
  });

  return [
    part('who', 'Avec', 'people', {
      text: `${answered}/${members.length}`,
      summary: `${answered} sur ${members.length} ont répondu`,
      share: shareOf(answered, members.length),
      isFilled: answered === members.length,
    }),
    part('when', 'Quand', 'calendar', {
      text: startDate ? formatShortDay(toDayKey(new Date(startDate))) : `${free}/${total}`,
      summary: startDate ? formatOutingDate(startDate) : `${free} sur ${total} ont dit quand`,
      share: startDate ? 1 : shareOf(free, total),
      isFilled: startDate !== null,
    }),
    part('wishes', 'Envies', 'sparkles', {
      text: `${inspired}/${total}`,
      summary: `${inspired} sur ${total} ont choisi`,
      share: shareOf(inspired, total),
      isFilled: false,
    }),
  ];
};

const useStyles = makeStyles(() => ({
  text: {
    fontSize: 15,
    lineHeight: 20,
    marginLeft: 5,
  },
}));
