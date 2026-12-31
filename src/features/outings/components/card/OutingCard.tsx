import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Badge } from '@/shared/components';
import { UNDATED_OUTING_LABEL } from '@/shared/constants/outings';
import { spacing, useTheme } from '@/shared/theme';
import { OutingRow } from '@/shared/types';
import { OutingSummary } from '../../types/outingSummary';
import { invitationWhenLabel } from '../../utils/guestAnswerUtils';
import { formatOutingDate } from '../../utils/hubSummaryUtils';
import { companyLabel, isOutingOver, outingTag } from '../../utils/outingSummaryUtils';
import { joinNames } from '../../utils/threadUtils';
import { FoldedTicket } from '../ticket/FoldedTicket';
import { OutingCompany } from './OutingCompany';
import { OutingStub, outingStubColor } from './OutingStub';
import { OutingThemes } from './OutingThemes';

export interface OutingCardProps {
  outing: OutingRow;
  /** What the group does and who comes; the card is shown without it while it loads. */
  summary?: OutingSummary;
  now?: Date;
  onPress: () => void;
  testID?: string;
}

/** An outing in a list, as a small ticket: its day, what the group does and who comes. */
export const OutingCard: React.FC<OutingCardProps> = ({
  outing,
  summary,
  now = new Date(),
  onPress,
  testID,
}) => {
  const { colors } = useTheme();
  const themes = summary?.themes ?? [];
  const isOver = isOutingOver(outing, now);
  const tag = outingTag(outing, now);
  const company = summary ? companyLabel(summary, isOver) : null;
  const proposedDays = summary?.proposedDays ?? [];
  const daysLabel = outing.start_date
    ? null
    : proposedDays.length > 0
      ? invitationWhenLabel({ outing, proposedDays }, now)
      : UNDATED_OUTING_LABEL;

  const spoken = [
    `Ouvrir la sortie ${outing.title}`,
    outing.start_date ? formatOutingDate(outing.start_date) : daysLabel,
    joinNames(themes),
    company,
    tag,
  ];

  return (
    <FoldedTicket
      stub={<OutingStub startDate={outing.start_date} themes={themes} isOver={isOver} />}
      stubSide="left"
      stubColor={outingStubColor(colors, themes, isOver)}
      stubStyle={styles.stub}
      bodyColor={colors.surface}
      dashCount={8}
      onPress={onPress}
      accessibilityLabel={spoken.filter(Boolean).join(', ')}
      style={styles.card}
      testID={testID}
    >
      <View style={styles.header}>
        <AppText variant="h3" numberOfLines={2} style={styles.title}>
          {outing.title}
        </AppText>
        {tag ? <Badge label={tag} tone={isOver ? 'neutral' : 'primary'} /> : null}
      </View>
      {daysLabel ? (
        <AppText variant="bodySmall" weight="semibold" numberOfLines={1}>
          {daysLabel}
        </AppText>
      ) : null}
      {themes.length > 0 ? (
        <OutingThemes themes={themes} />
      ) : outing.description ? (
        <AppText variant="bodySmall" color="secondary" numberOfLines={2} ellipsizeMode="tail">
          {outing.description}
        </AppText>
      ) : null}
      {summary && company ? <OutingCompany people={summary.coming} label={company} /> : null}
    </FoldedTicket>
  );
};

const styles = StyleSheet.create({
  card: {
    marginBottom: spacing.sm + spacing.xs,
    minHeight: 112,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  stub: {
    paddingHorizontal: spacing.xs,
    width: 78,
  },
  title: {
    flex: 1,
  },
});
