import React from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Chip } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { OsmSocialLink } from '../types/osm';
import { OSM_SOCIAL_LABELS } from '../utils/osmLabels';

export interface PlaceContactChipsProps {
  phone?: string;
  website?: string;
  /** Social profiles of the place (OpenStreetMap). */
  socialLinks?: readonly OsmSocialLink[];
}

const openUrl = (url: string) => {
  Linking.openURL(url).catch(() => {});
};

/**
 * "Call", "website" and social profile shortcuts of a place. Renders nothing without any of
 * them.
 */
export const PlaceContactChips: React.FC<PlaceContactChipsProps> = ({
  phone,
  website,
  socialLinks = [],
}) => {
  if (!phone && !website && socialLinks.length === 0) return null;

  return (
    <View style={styles.contactRow} testID="contact-buttons-row">
      {phone ? (
        <Chip
          label={phone}
          emoji="📞"
          onPress={() => openUrl(`tel:${phone}`)}
          accessibilityLabel="Appeler l'établissement"
        />
      ) : null}
      {website ? (
        <Chip
          label="Site Web"
          emoji="🌐"
          onPress={() => openUrl(website)}
          accessibilityLabel="Visiter le site internet"
        />
      ) : null}
      {socialLinks.map(({ network, url }) => (
        <Chip
          key={network}
          label={OSM_SOCIAL_LABELS[network].label}
          emoji={OSM_SOCIAL_LABELS[network].emoji}
          onPress={() => openUrl(url)}
          accessibilityLabel={`Ouvrir la page ${OSM_SOCIAL_LABELS[network].label} du lieu`}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  contactRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
});
