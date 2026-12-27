import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { useLeavingItems } from '../hooks/useLeavingItems';
import { MapRegion, PlaceItem } from '../types/carte';
import { MARKER_FADE_MS, MARKER_MIN_ZOOM } from '../utils/leafletMap';
import { MapLibreCamera, MapLibreLayer, MapLibreMap } from '../utils/mapLibreModule';
import {
  parseTilePoiFeature,
  TILE_POIS_LAYER_ID,
  TILE_POIS_MIN_ZOOM,
  TILE_POIS_SOURCE,
  TILE_POIS_SOURCE_LAYER,
  TilePoi,
  tilePoisToPlaces,
} from '../utils/tilePois';
import { MapStyleSource } from '../utils/themedMapStyle';
import { NativePlaceMarker } from './NativePlaceMarker';
import { UserLocationMarker } from './UserLocationMarker';

/** Delay after a camera move before reading the places of the rendered tiles (ms). */
const TILE_POIS_QUERY_DELAY_MS = 400;

const placeKey = (place: PlaceItem): string => place.id;

/** The part of the native map ref used to read the tile places. */
interface TilePoisMapRef {
  getZoom: () => Promise<number>;
  queryRenderedFeatures: (options: { layers: string[] }) => Promise<unknown[]>;
}

export interface NativeMapLibreViewProps {
  /** Style URL, or style document (theme colors). */
  mapStyle: MapStyleSource;
  center: MapRegion;
  userLocation: { latitude: number; longitude: number } | null;
  places: PlaceItem[];
  selectedPlaceId: string | null;
  onSelectPlace: (place: PlaceItem) => void;
  /** OpenStreetMap places read from the visible tiles (no network request). */
  onTilePlaces?: (places: PlaceItem[]) => void;
  /** Zoom of the map after each camera move. */
  onZoomChange?: (zoom: number) => void;
  /** Pins stay visible when zoomed out (map of a few places). */
  alwaysShowPins?: boolean;
}

/**
 * Native MapLibre vector map (dev client builds), with the user position, place markers and
 * an invisible layer that loads the OpenStreetMap places of the tiles so they can be read.
 * Pins show from the neighbourhood zoom (the selected one always) and fade in and out.
 */
export const NativeMapLibreView: React.FC<NativeMapLibreViewProps> = ({
  mapStyle,
  center,
  userLocation,
  places,
  selectedPlaceId,
  onSelectPlace,
  onTilePlaces,
  onZoomChange,
  alwaysShowPins = false,
}) => {
  const mapRef = useRef<TilePoisMapRef | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const readIdRef = useRef(0);
  const [zoom, setZoom] = useState(center.zoomLevel);
  const shownPlaces = useLeavingItems(places, placeKey, MARKER_FADE_MS);

  const readCamera = useCallback(async (): Promise<void> => {
    const map = mapRef.current;
    if (!map) return;
    const readId = ++readIdRef.current;
    const isLatestRead = () => readId === readIdRef.current;
    try {
      const currentZoom = await map.getZoom();
      if (!isLatestRead()) return;
      setZoom(currentZoom);
      onZoomChange?.(currentZoom);
      if (!onTilePlaces) return;
      if (currentZoom < TILE_POIS_MIN_ZOOM) {
        onTilePlaces([]);
        return;
      }
      const features = await map.queryRenderedFeatures({ layers: [TILE_POIS_LAYER_ID] });
      if (!isLatestRead()) return;
      const pois = features.map(parseTilePoiFeature).filter((poi): poi is TilePoi => poi !== null);
      onTilePlaces(tilePoisToPlaces(pois));
    } catch (error: unknown) {
      console.warn('[NativeMapLibreView] Lieux des tuiles illisibles', error);
    }
  }, [onTilePlaces, onZoomChange]);

  const scheduleRead = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => void readCamera(), TILE_POIS_QUERY_DELAY_MS);
  }, [readCamera]);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  return (
    <MapLibreMap
      ref={mapRef}
      style={styles.map}
      mapStyle={mapStyle}
      logo={false}
      logoEnabled={false}
      attribution={true}
      attributionEnabled={true}
      compass={true}
      compassEnabled={true}
      onRegionDidChange={scheduleRead}
      onDidFinishLoadingMap={scheduleRead}
      testID="maplibre-map-view"
    >
      <MapLibreCamera
        center={[center.longitude, center.latitude]}
        centerCoordinate={[center.longitude, center.latitude]}
        zoom={center.zoomLevel}
        zoomLevel={center.zoomLevel}
        animationMode="flyTo"
        animationDuration={1000}
      />

      <MapLibreLayer
        id={TILE_POIS_LAYER_ID}
        type="circle"
        source={TILE_POIS_SOURCE}
        source-layer={TILE_POIS_SOURCE_LAYER}
        minzoom={TILE_POIS_MIN_ZOOM}
        paint={{ 'circle-radius': 4, 'circle-opacity': 0 }}
      />

      {userLocation && <UserLocationMarker key="user-location-marker" location={userLocation} />}

      {shownPlaces.map(({ item: place, isLeaving }) => {
        const isSelected = selectedPlaceId === place.id;
        return (
          <NativePlaceMarker
            key={place.id}
            place={place}
            isSelected={isSelected}
            isVisible={!isLeaving && (isSelected || alwaysShowPins || zoom >= MARKER_MIN_ZOOM)}
            onSelect={onSelectPlace}
          />
        );
      })}
    </MapLibreMap>
  );
};

const styles = StyleSheet.create({
  map: {
    flex: 1,
  },
});
