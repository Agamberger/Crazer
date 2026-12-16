import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Chip } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { OsmPlaceDetails } from '../types/osm';
import { formatOsmValues, OSM_FEATURE_LABELS } from '../utils/osmLabels';

export interface OsmPlaceFactsProps {
  details: OsmPlaceDetails;
}

/**
 * OpenStreetMap facts of a place: French name, cuisine or products, and chips (terrace,
 * accessibility, diet, wifi…). Renders nothing when OSM gives none of them.
 */
export const OsmPlaceFacts: React.FC<OsmPlaceFactsProps> = ({ details }) => {
  const { frenchName, cuisines, products, features } = details;
  if (!frenchName && cuisines.length === 0 && products.length === 0 && features.length === 0) {
    return null;
  }

  return (
    <View style={styles.container} testID="osm-place-facts">
      {frenchName ? (
        <AppText variant="bodySmall" color="secondary" testID="osm-place-french-name">
          🇫🇷 {frenchName}
        </AppText>
      ) : null}
      {cuisines.length > 0 ? (
        <AppText variant="bodySmall" color="secondary" testID="osm-place-cuisine">
          🍽️ Cuisine : {formatOsmValues(cuisines)}
        </AppText>
      ) : null}
      {products.length > 0 ? (
        <AppText variant="bodySmall" color="secondary" testID="osm-place-products">
          🛍️ Produits : {formatOsmValues(products)}
        </AppText>
      ) : null}
      {features.length > 0 ? (
        <View style={styles.chips} testID="osm-place-features">
          {features.map((feature) => (
            <Chip
              key={feature}
              label={OSM_FEATURE_LABELS[feature].label}
              emoji={OSM_FEATURE_LABELS[feature].emoji}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  container: {
    gap: spacing.xs,
  },
});
