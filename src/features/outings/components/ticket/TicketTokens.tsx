import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Animated, View } from 'react-native';
import { AppText, Avatar } from '@/shared/components';
import { usePop } from '@/shared/hooks';
import { ILLUSTRATION_COLORS, makeStyles } from '@/shared/theme';
import { DayMoment, OutingWish, TicketPerson } from '../../types/creation';
import { DayKey } from '../../types/scheduling';
import { dayKeyToDate } from '../../utils/availabilityUtils';
import { faceColor, wishIllustration } from '../../utils/illustrationUtils';
import { SkyFill } from './SkyFill';

const TOKEN_SIZE = 28;

interface TokenRowProps<T> {
  items: ReadonlyArray<T>;
  /** Most tokens that fit; beyond, the last ones are counted (« +3 »). */
  max: number;
  keyOf: (item: T) => string;
  renderToken: (item: T) => React.ReactNode;
  overlap?: boolean;
}

const Token: React.FC<{ overlap: boolean; children: React.ReactNode }> = ({
  overlap,
  children,
}) => {
  const styles = useStyles();
  const scale = usePop(true, { onMount: true });
  return (
    <Animated.View style={[overlap && styles.overlapping, { transform: [{ scale }] }]}>
      {children}
    </Animated.View>
  );
};

const TokenRow = <T,>({ items, max, keyOf, renderToken, overlap = false }: TokenRowProps<T>) => {
  const styles = useStyles();
  const shown = items.length > max ? items.slice(0, 2) : items;
  const hidden = items.length - shown.length;
  return (
    <View style={[styles.row, overlap ? styles.rowOverlapping : styles.rowSpaced]}>
      {shown.map((item) => (
        <Token key={keyOf(item)} overlap={overlap}>
          {renderToken(item)}
        </Token>
      ))}
      {hidden > 0 ? (
        <AppText weight="bold" style={[styles.more, overlap && styles.moreOverlapping]}>
          +{hidden}
        </AppText>
      ) : null}
    </View>
  );
};

/** Faces on the « Avec » part of the ticket. */
export const PeopleTokens: React.FC<{ people: ReadonlyArray<TicketPerson> }> = ({ people }) => {
  const styles = useStyles();
  return (
    <TokenRow
      items={people}
      max={3}
      overlap
      keyOf={({ id }) => id}
      renderToken={({ id, name, avatarUrl }) => (
        <View style={styles.ring}>
          <Avatar name={name} imageUrl={avatarUrl} size={TOKEN_SIZE} tint={faceColor(id)} />
        </View>
      )}
    />
  );
};

/** Days on the « Quand » part of the ticket, in the colors of their sky. */
export const DayTokens: React.FC<{
  days: ReadonlyArray<DayKey>;
  momentsByDay: Readonly<Record<DayKey, DayMoment[]>>;
}> = ({ days, momentsByDay }) => {
  const styles = useStyles();
  return (
    <TokenRow
      items={days}
      max={2}
      keyOf={(day) => day}
      renderToken={(day) => (
        <View style={styles.day}>
          <SkyFill moments={momentsByDay[day] ?? []} />
          <View style={styles.dayDisc}>
            <AppText weight="bold" style={styles.dayNumber}>
              {dayKeyToDate(day).getDate()}
            </AppText>
          </View>
        </View>
      )}
    />
  );
};

/** Wishes on the « Envies » part of the ticket. */
export const WishTokens: React.FC<{ wishes: ReadonlyArray<OutingWish> }> = ({ wishes }) => {
  const styles = useStyles();
  return (
    <TokenRow
      items={wishes}
      max={3}
      overlap
      keyOf={({ title }) => title}
      renderToken={({ title, placeId }) => {
        const { icon, color } = wishIllustration(title, placeId !== null);
        return (
          <View style={styles.ring}>
            <View style={[styles.wish, { backgroundColor: color }]}>
              <Ionicons name={icon} size={15} color={ILLUSTRATION_COLORS.ink} />
            </View>
          </View>
        );
      }}
    />
  );
};

const RING_WIDTH = 2;

const useStyles = makeStyles(({ colors }) => ({
  day: {
    alignItems: 'center',
    borderRadius: 9,
    height: TOKEN_SIZE,
    justifyContent: 'center',
    overflow: 'hidden',
    width: TOKEN_SIZE,
  },
  dayDisc: {
    alignItems: 'center',
    backgroundColor: ILLUSTRATION_COLORS.ink,
    borderRadius: 11,
    height: 21,
    justifyContent: 'center',
    width: 21,
  },
  dayNumber: {
    color: ILLUSTRATION_COLORS.paper,
    fontSize: 12,
    lineHeight: 15,
  },
  more: {
    color: colors.onPrimary,
    fontSize: 13,
    lineHeight: 16,
  },
  moreOverlapping: {
    marginLeft: 11,
  },
  overlapping: {
    marginRight: -10,
  },
  ring: {
    borderColor: colors.primary,
    borderRadius: TOKEN_SIZE,
    borderWidth: RING_WIDTH,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  rowOverlapping: {
    paddingRight: 10,
  },
  rowSpaced: {
    gap: 3,
  },
  wish: {
    alignItems: 'center',
    borderRadius: TOKEN_SIZE / 2,
    height: TOKEN_SIZE,
    justifyContent: 'center',
    width: TOKEN_SIZE,
  },
}));
