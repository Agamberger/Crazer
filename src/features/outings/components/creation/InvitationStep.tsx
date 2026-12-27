import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Button, Card, InlineAlert, TextField } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { UseCreateOutingResult } from '../../hooks/useCreateOuting';
import { formatDayLabel } from '../../utils/availabilityUtils';
import { formatMoments } from '../../utils/momentUtils';

export interface InvitationStepProps {
  creation: UseCreateOutingResult;
}

/** Last look before creating (and inviting): the name, the days and the wishes. */
export const InvitationStep: React.FC<InvitationStepProps> = ({ creation }) => {
  const hasInvitees = creation.inviteeIds.length > 0;
  const leftover = creation.wishQuery.trim();

  const addLeftover = () => {
    creation.addWishTitle(leftover);
    creation.setWishQuery('');
  };

  return (
    <View style={styles.container}>
      <AppText variant="h1">{hasInvitees ? 'Ton invitation' : 'Ta sortie'}</AppText>
      {hasInvitees ? (
        <AppText color="secondary" testID="invitation-recipients">
          Pour {creation.inviteeNames.join(', ')}
        </AppText>
      ) : null}
      <TextField
        variant="title"
        placeholder={creation.suggestedTitle}
        value={creation.title}
        onChangeText={creation.setTitle}
        maxLength={80}
        accessibilityLabel="Nom de la sortie"
        testID="input-outing-name"
      />
      <Card style={styles.card} testID="invitation-preview">
        <View style={styles.block}>
          <AppText variant="label" color="secondary">
            Moments proposés
          </AppText>
          {creation.days.length === 0 ? <AppText weight="bold">À décider plus tard</AppText> : null}
          {creation.days.map((day) => (
            <AppText key={day} weight="bold">
              {formatDayLabel(day)} · {formatMoments(creation.momentsByDay[day] ?? [])}
            </AppText>
          ))}
        </View>
        <View style={styles.block}>
          <AppText variant="label" color="secondary">
            Les envies, on choisira ensemble
          </AppText>
          <AppText weight="bold">
            {creation.wishes.length > 0
              ? creation.wishes.map((wish) => wish.title).join(', ')
              : 'Aucune pour l’instant'}
          </AppText>
        </View>
      </Card>
      {leftover ? (
        <View style={styles.block} testID="invitation-leftover">
          <InlineAlert tone="info" message={`« ${leftover} » n’est pas dans tes envies.`} />
          <Button
            title={`Ajouter « ${leftover} »`}
            variant="outline"
            size="sm"
            leftIcon="add"
            onPress={addLeftover}
            testID="btn-add-leftover"
          />
        </View>
      ) : null}
      <AppText variant="bodySmall" color="secondary">
        {hasInvitees
          ? 'Personne n’est prévenu tant que tu n’envoies pas. Tout reste modifiable ensuite.'
          : 'Tout reste modifiable ensuite, et tu pourras inviter des amis quand tu veux.'}
      </AppText>
    </View>
  );
};

const styles = StyleSheet.create({
  block: {
    gap: spacing.xs,
  },
  card: {
    gap: spacing.md,
  },
  container: {
    gap: spacing.md,
  },
});
