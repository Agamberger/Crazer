import React, { useEffect } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { Button, Screen } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { CreationPlace, useCreateOuting } from '../../hooks/useCreateOuting';
import { InvitationStep } from '../creation/InvitationStep';
import { WhoWhenStep } from '../creation/WhoWhenStep';
import { WishesStep } from '../creation/WishesStep';
import { WizardHeader } from '../scheduling/WizardHeader';

export interface CreateOutingScreenProps {
  onCreated: (outingId: string) => void;
  onClose: () => void;
  /** Place the outing is created around: added as its first wish. */
  place?: CreationPlace | null;
  /** Name the outing starts with (e.g. a not retained activity turned into an outing). */
  initialTitle?: string;
}

const STEP_COUNT = 2;

/**
 * New outing in two steps: who and when, then the wishes. The outing is then reviewed, and
 * the invitation sent explicitly; every step can be left empty and completed later from the outing hub.
 */
export const CreateOutingScreen: React.FC<CreateOutingScreenProps> = ({
  onCreated,
  onClose,
  place = null,
  initialTitle,
}) => {
  const creation = useCreateOuting(onCreated, place, initialTitle);
  const { stage, isSubmitting, back } = creation;
  const inviteeCount = creation.inviteeIds.length;
  const hasInvitees = inviteeCount > 0;

  // Android back button: previous step instead of losing the draft; ignored while saving.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (isSubmitting) return true;
      if (stage === 'whoWhen') return false;
      back();
      return true;
    });
    return () => subscription.remove();
  }, [stage, isSubmitting, back]);

  const footer = {
    whoWhen: (
      <Button
        title={hasInvitees ? 'Continuer' : 'Continuer sans amis'}
        variant={hasInvitees ? 'primary' : 'outline'}
        fullWidth
        onPress={creation.next}
        testID="btn-creation-next"
      />
    ),
    wishes: (
      <Button
        title={hasInvitees ? 'Voir l’invitation' : 'Continuer'}
        fullWidth
        onPress={creation.next}
        testID="btn-creation-next"
      />
    ),
    invitation: hasInvitees ? (
      <View style={styles.actions}>
        <Button
          title={`Inviter ${inviteeCount} ami${inviteeCount > 1 ? 's' : ''}`}
          fullWidth
          loading={isSubmitting}
          onPress={() => void creation.submit({ invite: true })}
          testID="btn-send-invitation"
        />
        <Button
          title="Créer sans inviter"
          variant="ghost"
          size="sm"
          fullWidth
          disabled={isSubmitting}
          onPress={() => void creation.submit({ invite: false })}
          testID="btn-create-outing"
        />
      </View>
    ) : (
      <Button
        title="Créer la sortie"
        fullWidth
        loading={isSubmitting}
        onPress={() => void creation.submit({ invite: false })}
        testID="btn-create-outing"
      />
    ),
  }[stage];

  return (
    <Screen
      // Each stage starts from the top.
      key={stage}
      scrollable
      avoidKeyboard
      header={
        <WizardHeader
          title={stage === 'invitation' && hasInvitees ? 'Invitation' : 'Nouvelle sortie'}
          stepIndex={stage === 'whoWhen' ? 0 : 1}
          stepCount={stage === 'invitation' ? 1 : STEP_COUNT}
          onBack={back}
          onClose={onClose}
          disabled={isSubmitting}
        />
      }
      footer={footer}
      testID="create-outing-screen"
    >
      {stage === 'whoWhen' ? <WhoWhenStep creation={creation} /> : null}
      {stage === 'wishes' ? (
        <WishesStep
          wishes={creation.wishes}
          offeredWishes={creation.offeredWishes}
          query={creation.wishQuery}
          onChangeQuery={creation.setWishQuery}
          onAdd={creation.addWishTitle}
          onRemove={creation.removeWishTitle}
          hasInvitees={hasInvitees}
        />
      ) : null}
      {stage === 'invitation' ? <InvitationStep creation={creation} /> : null}
    </Screen>
  );
};

const styles = StyleSheet.create({
  actions: {
    gap: spacing.xs,
  },
});
