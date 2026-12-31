import React, { useState } from 'react';
import { Keyboard, ScrollView, View } from 'react-native';
import { OsmAttribution } from '@/features/carte/components/OsmAttribution';
import { AddressHit } from '@/features/carte/types/placeSearch';
import {
  AppModal,
  AppText,
  Button,
  InlineAlert,
  ListItem,
  SearchBar,
  TextField,
} from '@/shared/components';
import { makeStyles, spacing } from '@/shared/theme';
import { useAddressSearch } from '../../hooks/useAddressSearch';
import { SubmitIdea, useIdeaSubmission } from '../../hooks/useIdeaSubmission';
import { MAX_WISH_LENGTH } from '../../utils/wishUtils';

export interface AddressSheetProps {
  /** Text already typed for the idea. */
  initialName: string;
  actionTitle: string;
  onClose: () => void;
  onSubmit: SubmitIdea;
  /** Called once the idea is saved with its address. */
  onDone: () => void;
}

/** An idea at a precise address (« Soirée chez Tom »), saved to be proposed again. */
export const AddressSheet: React.FC<AddressSheetProps> = ({
  initialName,
  actionTitle,
  onClose,
  onSubmit,
  onDone,
}) => {
  const styles = useStyles();
  const [name, setName] = useState(initialName);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<AddressHit | null>(null);
  const { addresses, status } = useAddressSearch(picked ? '' : query);
  const { isSaving, hasFailed, submit } = useIdeaSubmission(onSubmit, onDone);

  const pick = (hit: AddressHit) => {
    Keyboard.dismiss();
    setPicked(hit);
    setQuery(hit.address);
  };

  return (
    <AppModal visible onClose={onClose} variant="sheet" title="Une adresse" testID="address-sheet">
      <View style={styles.container}>
        <TextField
          label="C’est quoi ?"
          value={name}
          onChangeText={setName}
          autoFocus={!initialName}
          editable={!isSaving}
          maxLength={MAX_WISH_LENGTH}
          placeholder="Soirée chez Tom"
          accessibilityLabel="Nom de la proposition"
          containerStyle={styles.name}
          testID="input-address-name"
        />
        <SearchBar
          value={query}
          onChangeText={(text) => {
            setPicked(null);
            setQuery(text);
          }}
          autoFocus={Boolean(initialName)}
          editable={!isSaving}
          loading={status === 'searching'}
          placeholder="Numéro, rue et ville"
          accessibilityLabel="Adresse"
          testID="input-address"
        />
        {addresses.length > 0 ? (
          <View>
            <ScrollView style={styles.results} keyboardShouldPersistTaps="handled">
              {addresses.map((hit) => {
                const [street, ...city] = hit.address.split(', ');
                return (
                  <ListItem
                    key={hit.address}
                    title={street}
                    subtitle={city.join(', ')}
                    icon="location-outline"
                    showChevron={false}
                    onPress={() => pick(hit)}
                    testID={`address-${hit.address}`}
                  />
                );
              })}
            </ScrollView>
            <OsmAttribution testID="address-osm-attribution" via="Photon" />
          </View>
        ) : null}
        {status === 'done' && addresses.length === 0 ? (
          <AppText color="secondary">Aucune adresse trouvée. Ajoute la ville.</AppText>
        ) : null}
        {status === 'failed' ? (
          <InlineAlert message="Recherche d’adresse indisponible. Réessaie dans un instant." />
        ) : null}
        {hasFailed ? (
          <InlineAlert message="Impossible d’enregistrer cette adresse. Réessaie." />
        ) : null}
        <AppText variant="bodySmall" color="secondary">
          Seuls les invités de la sortie la verront. Tu la retrouveras la prochaine fois.
        </AppText>
        <Button
          title={actionTitle}
          disabled={!picked || !name.trim()}
          loading={isSaving}
          onPress={() => {
            if (picked) void submit(name, { kind: 'address', hit: picked });
          }}
          testID="btn-submit-address"
        />
      </View>
    </AppModal>
  );
};

const useStyles = makeStyles(() => ({
  container: {
    gap: spacing.md,
  },
  name: {
    marginBottom: 0,
  },
  results: {
    flexGrow: 0,
    maxHeight: 220,
  },
}));
