import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Toggle } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { OutingSettings } from '../../types/outingRights';
import { GUEST_RIGHTS } from '../../utils/outingRightsUtils';

export interface GuestRightsFieldsProps {
  settings: OutingSettings;
  onChange: (name: keyof OutingSettings, isOpen: boolean) => void;
  disabled?: boolean;
}

/** One switch for each thing the people who come may change. */
export const GuestRightsFields: React.FC<GuestRightsFieldsProps> = ({
  settings,
  onChange,
  disabled = false,
}) => (
  <View style={styles.container} testID="guest-rights">
    <AppText color="secondary">
      Tout le monde peut voter, proposer et ajouter une étape. En plus, ceux qui viennent peuvent :
    </AppText>
    {GUEST_RIGHTS.map(({ name, label, description }) => (
      <Toggle
        key={name}
        label={label}
        description={description}
        value={settings[name]}
        disabled={disabled}
        onValueChange={(isOpen) => onChange(name, isOpen)}
        testID={`toggle-${name.replaceAll('_', '-')}`}
      />
    ))}
  </View>
);

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
});
