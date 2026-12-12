import React from 'react';
import { Linking, StyleSheet } from 'react-native';
import { AppText } from '@/shared/components';
import { typography } from '@/shared/theme';

/** OpenStreetMap copyright and licence page (ODbL credit target). */
export const OSM_COPYRIGHT_URL = 'https://www.openstreetmap.org/copyright';

export interface OsmAttributionProps {
  testID?: string;
}

/**
 * « © OpenStreetMap contributors » credit required by the ODbL wherever OSM data is shown,
 * with Overpass as the source; links to the OSM copyright page.
 */
export const OsmAttribution: React.FC<OsmAttributionProps> = ({ testID = 'osm-attribution' }) => (
  <AppText
    variant="caption"
    color="muted"
    style={styles.label}
    onPress={() => {
      Linking.openURL(OSM_COPYRIGHT_URL).catch(() => undefined);
    }}
    accessibilityRole="link"
    accessibilityLabel="Données © OpenStreetMap contributors, via Overpass. Ouvrir la page des droits d'auteur OpenStreetMap"
    testID={testID}
  >
    Données © OpenStreetMap contributors · via Overpass
  </AppText>
);

const styles = StyleSheet.create({
  label: {
    fontSize: 12,
    ...typography.weight.regular,
  },
});
