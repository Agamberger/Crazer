import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { AppText, ListItem } from '@/shared/components';
import { makeStyles, radii, spacing } from '@/shared/theme';
import { getPlaceCategoryLabel } from '../constants';
import { UNKNOWN_PLACE_ADDRESS } from '../types/carte';
import { PlaceSearchHit } from '../types/placeSearch';
import { CATEGORY_EMOJIS } from '../utils/leafletMap';
import { OsmAttribution } from './OsmAttribution';

export interface PlaceSearchResultsDropdownProps {
  hits: PlaceSearchHit[];
  onSelectHit: (hit: PlaceSearchHit) => void;
}

const keyOf = (hit: PlaceSearchHit): string => (hit.kind === 'place' ? hit.place.id : hit.key);
const iconOf = (hit: PlaceSearchHit): string =>
  hit.kind === 'area' ? '🗺️' : (CATEGORY_EMOJIS[hit.place.category] ?? CATEGORY_EMOJIS.all);
const titleOf = (hit: PlaceSearchHit): string =>
  hit.kind === 'place' ? hit.place.title : hit.name;
const subtitleOf = (hit: PlaceSearchHit): string | undefined => {
  if (hit.kind === 'area') return hit.subtitle;
  const kind = getPlaceCategoryLabel(hit.place.category).name;
  return hit.place.address === UNKNOWN_PLACE_ADDRESS ? kind : `${kind} · ${hit.place.address}`;
};

/**
 * Results of the map search shown under the search bar: places (the emoji of their category, with their kind and address)
 * and areas (🗺️) from Crazer and OpenStreetMap, with the OpenStreetMap credit. Never shows Google content.
 */
export const PlaceSearchResultsDropdown: React.FC<PlaceSearchResultsDropdownProps> = ({
  hits,
  onSelectHit,
}) => {
  const styles = useStyles();

  if (hits.length === 0) return null;

  return (
    <View style={styles.dropdownContainer} testID="autocomplete-dropdown">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled
        style={styles.dropdownScroll}
      >
        {hits.map((hit) => (
          <ListItem
            key={keyOf(hit)}
            title={titleOf(hit)}
            subtitle={subtitleOf(hit)}
            left={<AppText>{iconOf(hit)}</AppText>}
            showChevron={false}
            onPress={() => onSelectHit(hit)}
            accessibilityLabel={`Sélectionner ${titleOf(hit)}`}
            style={styles.dropdownItem}
          />
        ))}
      </ScrollView>
      <View style={styles.attribution}>
        <OsmAttribution testID="search-osm-attribution" via="Photon" />
      </View>
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  attribution: {
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  dropdownContainer: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.md + 2,
    borderWidth: 1,
    elevation: 8,
    marginHorizontal: spacing.md,
    marginTop: spacing.xs,
    maxHeight: 260,
    overflow: 'hidden',
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    zIndex: 20,
  },
  dropdownItem: {
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    minHeight: 0,
    paddingHorizontal: spacing.md,
  },
  dropdownScroll: {
    maxHeight: 220,
  },
}));
