import React from 'react';
import { StyleSheet, View } from 'react-native';
import { SectionHeader } from '@/shared/components';
import { spacing, useThemeStore } from '@/shared/theme';
import { ThemePicker } from './ThemePicker';

export interface AppearanceSectionProps {
  testID?: string;
}

/** Profile section where the user picks the app colors; the choice is saved on the device. */
export const AppearanceSection: React.FC<AppearanceSectionProps> = ({ testID = 'appearance' }) => {
  const themeName = useThemeStore((state) => state.themeName);
  const setTheme = useThemeStore((state) => state.setTheme);

  return (
    <View style={styles.container} testID={testID}>
      <SectionHeader title="Couleurs de l'app" />
      <ThemePicker value={themeName} onChange={setTheme} testID={`${testID}-picker`} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.lg,
  },
});
