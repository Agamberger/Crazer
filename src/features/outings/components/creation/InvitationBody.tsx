import React from 'react';
import { View } from 'react-native';
import { useAuth } from '@/features/auth';
import { AppText, TextField } from '@/shared/components';
import { makeStyles, spacing, typography } from '@/shared/theme';
import { getFirstName } from '@/shared/utils/nameUtils';
import { UseCreateOutingResult } from '../../hooks/useCreateOuting';
import { TicketPerson } from '../../types/creation';
import { formatMoments, MAX_OUTING_TITLE_LENGTH } from '../../utils/momentUtils';
import { formatLongDay } from '../../utils/proposalCalendarUtils';
import { InvitationDays, InvitationPeople, InvitationWishes } from './InvitationDetails';
import { InvitationNote } from './InvitationNote';
import { InvitationRow } from './InvitationRow';

const NOTHING_CHOSEN = 'rien de choisi';

export interface InvitationBodyProps {
  creation: UseCreateOutingResult;
  people: ReadonlyArray<TicketPerson>;
  onOpenWhen: () => void;
}

/** What the friends will read: the name, a word, then who, when and the wishes, all editable. */
export const InvitationBody: React.FC<InvitationBodyProps> = ({ creation, people, onOpenWhen }) => {
  const styles = useStyles();
  const { user } = useAuth();
  const { wishes, isSubmitting } = creation;
  const { days, momentsByDay } = creation.proposals;
  const organizer = getFirstName(user?.fullName, user?.email);
  const editLabel = (what: string, chosen: string[]) =>
    `Modifier ${what} : ${chosen.join(', ') || NOTHING_CHOSEN}`;

  return (
    <View style={styles.container}>
      <View>
        {organizer && people.length > 0 ? (
          <AppText style={styles.organizer}>{organizer} t’invite</AppText>
        ) : null}
        <TextField
          variant="title"
          tone="onPrimary"
          rightIcon="pencil"
          placeholder={creation.suggestedTitle}
          value={creation.title}
          onChangeText={creation.setTitle}
          editable={!isSubmitting}
          maxLength={MAX_OUTING_TITLE_LENGTH}
          accessibilityLabel="Nom de la sortie"
          containerStyle={styles.name}
          style={styles.nameText}
          testID="input-outing-name"
        />
        <InvitationNote value={creation.note} onChange={creation.setNote} disabled={isSubmitting} />
      </View>
      <View style={styles.rows} testID="invitation-preview">
        <InvitationRow
          label="Avec"
          accessibilityLabel={editLabel(
            'les invités',
            people.map(({ name }) => name),
          )}
          emptyText="Personne pour l’instant"
          isEmpty={people.length === 0}
          onPress={() => creation.goTo('whoWhen')}
          disabled={isSubmitting}
          testID="invitation-who"
        >
          <InvitationPeople people={people} />
        </InvitationRow>
        <InvitationRow
          label="Quand ça t’arrange ?"
          accessibilityLabel={editLabel(
            'les moments',
            days.map(
              (day) => `${formatLongDay(day)} (${formatMoments(momentsByDay[day]).toLowerCase()})`,
            ),
          )}
          emptyText="On décidera ensemble"
          isEmpty={days.length === 0}
          onPress={onOpenWhen}
          disabled={isSubmitting}
          testID="invitation-when"
        >
          <InvitationDays days={days} momentsByDay={momentsByDay} />
        </InvitationRow>
        <InvitationRow
          label="Envies, on choisira ensemble"
          accessibilityLabel={editLabel(
            'les envies',
            wishes.map(({ title }) => title),
          )}
          emptyText="Toutes les idées sont bonnes"
          isEmpty={wishes.length === 0}
          onPress={() => creation.goTo('wishes')}
          disabled={isSubmitting}
          testID="invitation-wishes"
        >
          <InvitationWishes wishes={wishes} />
        </InvitationRow>
      </View>
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  container: {
    gap: spacing.md,
  },
  name: {
    marginBottom: spacing.sm,
  },
  nameText: {
    fontSize: 24,
  },
  organizer: {
    color: colors.onPrimary,
    fontSize: typography.fontSizes.sm,
    ...typography.weight.semibold,
  },
  rows: {
    gap: 18,
  },
}));
