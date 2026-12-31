import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, InlineAlert } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { InvitationTicket, InvitationTicketProps } from './InvitationTicket';

/** Last look before creating (and inviting), with a text left in the wishes field asked about. */
export const InvitationStep: React.FC<InvitationTicketProps> = (props) => {
  const { creation } = props;
  const leftover = creation.wishQuery.trim();

  const addLeftover = () => {
    creation.addWishTitle(leftover);
    creation.setWishQuery('');
  };

  return (
    <View style={styles.container}>
      {leftover && !creation.sending ? (
        <View style={styles.leftover} testID="invitation-leftover">
          <InlineAlert tone="info" message={`« ${leftover} » n’est pas dans tes envies.`} />
          <Button
            title={`Ajouter « ${leftover} »`}
            variant="outline"
            size="sm"
            leftIcon="add"
            disabled={creation.isSubmitting}
            onPress={addLeftover}
            testID="btn-add-leftover"
          />
        </View>
      ) : null}
      <InvitationTicket {...props} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  leftover: {
    gap: spacing.xs,
    marginBottom: spacing.sm,
    marginHorizontal: spacing.md,
  },
});
