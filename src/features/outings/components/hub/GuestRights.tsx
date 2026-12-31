import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Toggle } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { OutingRow } from '@/shared/types';
import { useOutingSettings } from '../../hooks/useOutingSettings';
import { OutingSettings } from '../../types/outingRights';

interface GuestRight {
  name: keyof OutingSettings;
  label: string;
  description: string;
}

const GUEST_RIGHTS: ReadonlyArray<GuestRight> = [
  {
    name: 'guests_can_edit',
    label: 'Modifier le programme',
    description: 'Les heures, le lieu gardé pour tous, retirer une étape.',
  },
  {
    name: 'guests_can_choose_day',
    label: 'Choisir le jour',
    description: 'Garder un jour pour tous, ou en changer.',
  },
  {
    name: 'guests_can_invite',
    label: 'Ajouter leurs amis',
    description: 'Ces amis verront le programme et ses adresses.',
  },
];

export interface GuestRightsProps {
  outing: OutingRow;
}

/** What the organizer lets the people who come change; each switch is saved at once. */
export const GuestRights: React.FC<GuestRightsProps> = ({ outing }) => {
  const { settings, isSaving, change } = useOutingSettings(outing);
  return (
    <View style={styles.container} testID="guest-rights">
      <AppText color="secondary">
        Tout le monde peut voter, proposer et ajouter une étape. En plus, ceux qui viennent peuvent
        :
      </AppText>
      {GUEST_RIGHTS.map(({ name, label, description }) => (
        <Toggle
          key={name}
          label={label}
          description={description}
          value={settings[name]}
          disabled={isSaving}
          onValueChange={(isOpen) => void change(name, isOpen)}
          testID={`toggle-${name.replaceAll('_', '-')}`}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
});
