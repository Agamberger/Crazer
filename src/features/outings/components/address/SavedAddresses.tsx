import React, { useState } from 'react';
import { View } from 'react-native';
import { AppText, ConfirmDialog, IconButton, ListItem } from '@/shared/components';
import { SavedAddress } from '../../types/savedAddress';
import { normalizeText } from '../../utils/wishUtils';

export interface SavedAddressesProps {
  addresses: ReadonlyArray<SavedAddress>;
  /** Only the addresses containing this text, in their name or street, are listed. */
  query: string;
  disabled: boolean;
  onPick: (address: SavedAddress) => void;
  onRemove: (id: string) => void;
}

/** The addresses the user saved, to propose again or to delete; hidden when there is none. */
export const SavedAddresses: React.FC<SavedAddressesProps> = ({
  addresses,
  query,
  disabled,
  onPick,
  onRemove,
}) => {
  const [removed, setRemoved] = useState<SavedAddress | null>(null);
  const wanted = normalizeText(query);
  const listed = addresses.filter(({ name, address }) =>
    normalizeText(`${name} ${address}`).includes(wanted),
  );
  if (listed.length === 0) return null;

  return (
    <View testID="saved-addresses">
      <AppText variant="label" color="secondary" accessibilityRole="header">
        Tes adresses
      </AppText>
      {listed.map((saved) => (
        <ListItem
          key={saved.id}
          title={saved.name}
          subtitle={saved.address}
          icon="home-outline"
          disabled={disabled}
          onPress={() => onPick(saved)}
          right={
            <IconButton
              icon="trash-outline"
              variant="ghost"
              accessibilityLabel={`Supprimer l’adresse ${saved.name}`}
              disabled={disabled}
              onPress={() => setRemoved(saved)}
              testID={`btn-remove-address-${saved.id}`}
            />
          }
          testID={`saved-address-${saved.id}`}
        />
      ))}
      <ConfirmDialog
        visible={removed !== null}
        title="Supprimer cette adresse"
        message={`« ${removed?.name ?? ''} » ne sera plus dans tes adresses, et l’adresse disparaîtra des sorties où tu l’as proposée.`}
        confirmLabel="Supprimer"
        destructive
        onConfirm={() => {
          if (removed) onRemove(removed.id);
          setRemoved(null);
        }}
        onCancel={() => setRemoved(null)}
        testID="confirm-remove-address"
      />
    </View>
  );
};
