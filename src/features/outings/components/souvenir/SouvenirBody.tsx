import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { View } from 'react-native';
import { AppText } from '@/shared/components';
import { ILLUSTRATION_COLORS, makeStyles, spacing } from '@/shared/theme';
import { OutingMember } from '../../types/scheduling';
import { ThreadStep } from '../../types/thread';
import { memberToTicketPerson } from '../../utils/guestAnswerUtils';
import { wishIllustration } from '../../utils/illustrationUtils';
import { stepTheme } from '../../utils/liveTicketUtils';
import { outingSummary } from '../../utils/liveUtils';
import { joinNames, stepTime } from '../../utils/threadUtils';
import { TicketStamp } from '../ticket/TicketStamp';
import { PeopleTokens } from '../ticket/TicketTokens';

const STAMP_DELAY_MS = 550;

export interface SouvenirBodyProps {
  title: string;
  /** What the group did. */
  steps: ReadonlyArray<ThreadStep>;
  people: ReadonlyArray<OutingMember>;
}

const placeOf = (item: ThreadStep): string | undefined => {
  if (item.kind === 'split') return item.groups.map(({ option }) => option.title).join(' / ');
  return item.kind === 'fixed' ? (item.place?.address ?? undefined) : undefined;
};

/** What is written on the ticket once the outing is over: who, when, where, and the stamp. */
export const SouvenirBody: React.FC<SouvenirBodyProps> = ({ title, steps, people }) => {
  const styles = useStyles();
  return (
    <View style={styles.container}>
      <AppText variant="h1" style={styles.name} testID="hub-title">
        {title}
      </AppText>
      <AppText style={styles.text}>{outingSummary(steps.map(({ step }) => step))}</AppText>
      <View
        accessible
        accessibilityLabel={`Avec ${joinNames(people.map(({ displayName }) => displayName))}`}
        testID="souvenir-people"
      >
        <PeopleTokens people={people.map(memberToTicketPerson)} />
      </View>
      {steps.map((item) => {
        const { icon, color } = wishIllustration(stepTheme(item), true);
        const place = placeOf(item);
        return (
          <View key={item.step.id} style={styles.step} testID={`souvenir-step-${item.step.id}`}>
            <View style={[styles.disc, { backgroundColor: color }]}>
              <Ionicons name={icon} size={20} color={ILLUSTRATION_COLORS.ink} />
            </View>
            <View style={styles.stepText}>
              <AppText weight="bold" style={styles.text}>
                {item.step.title}
              </AppText>
              {place ? (
                <AppText variant="bodySmall" numberOfLines={1} style={styles.text}>
                  {place}
                </AppText>
              ) : null}
            </View>
            <AppText weight="bold" style={styles.text}>
              {stepTime(item.step)}
            </AppText>
          </View>
        );
      })}
      <View style={styles.stamp}>
        <TicketStamp label="On y était" isCompact delay={STAMP_DELAY_MS} testID="souvenir-stamp" />
      </View>
    </View>
  );
};

const DISC_SIZE = 38;

const useStyles = makeStyles(({ colors }) => ({
  container: {
    gap: spacing.md,
  },
  disc: {
    alignItems: 'center',
    borderRadius: DISC_SIZE / 2,
    height: DISC_SIZE,
    justifyContent: 'center',
    width: DISC_SIZE,
  },
  name: {
    color: colors.onPrimary,
    fontSize: 28,
    lineHeight: 34,
  },
  stamp: {
    alignItems: 'flex-end',
    paddingVertical: spacing.sm,
  },
  step: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm + spacing.xs,
  },
  stepText: {
    flex: 1,
  },
  text: {
    color: colors.onPrimary,
  },
}));
