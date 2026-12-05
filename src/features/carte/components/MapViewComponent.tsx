import React from 'react';
import { Platform, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { makeStyles, useTheme } from '@/shared/theme';
import { PlaceItem } from '../types/carte';
import { MAP_STYLE_URLS } from '../constants';
import { useMapStore } from '../store/useMapStore';
import {
  buildLeafletHtml,
  leafletMapColors,
  buildLeafletUpdateScript,
  LeafletMapState,
  MapVisibleArea,
  parseLeafletRegion,
  parseLeafletSelection,
} from '../utils/leafletMap';
import { isMapLibreAvailable } from '../utils/mapLibreModule';
import { parseLeafletPois, tilePoisToPlaces } from '../utils/tilePois';
import { LeafletWebFrame } from './LeafletWebFrame';
import { NativeMapLibreView } from './NativeMapLibreView';

export interface MapViewComponentProps {
  places?: PlaceItem[];
  pois?: PlaceItem[];
  onSelectPlace?: (place: PlaceItem) => void;
  onSelectPoi?: (poi: PlaceItem) => void;
  /** Zone visible de la carte Leaflet (chargement, déplacement, zoom), pour y charger les lieux. */
  onRegionChange?: (area: MapVisibleArea) => void;
  /** OpenStreetMap places read from the visible map tiles (no network request). */
  onTilePlaces?: (places: PlaceItem[]) => void;
  /** Zoom of the map after each move (every map implementation). */
  onZoomChange?: (zoom: number) => void;
}

export const MapViewComponent: React.FC<MapViewComponentProps> = ({
  places,
  pois,
  onSelectPlace,
  onSelectPoi,
  onRegionChange,
  onTilePlaces,
  onZoomChange,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();

  const handleRegionChange = (area: MapVisibleArea) => {
    onZoomChange?.(area.zoomLevel);
    onRegionChange?.(area);
  };
  const activePlaces = React.useMemo(() => places || pois || [], [places, pois]);
  const handleSelect = onSelectPlace || onSelectPoi || (() => {});

  const mapStyleMode = useMapStore((state) => state.mapStyleMode);
  const selectedPlaceId = useMapStore((state) => state.selectedPlaceId);
  const centerRegion = useMapStore((state) => state.centerRegion);
  const centerVersion = useMapStore((state) => state.centerVersion);
  const userLocation = useMapStore((state) => state.userLocation);

  const styleURL = MAP_STYLE_URLS[mapStyleMode];

  const webViewRef = React.useRef<React.ComponentRef<typeof WebView>>(null);

  const leafletState: LeafletMapState = React.useMemo(
    () => ({
      places: activePlaces,
      selectedPlaceId,
      center: centerRegion,
      centerVersion,
      userLocation,
    }),
    [activePlaces, selectedPlaceId, centerRegion, centerVersion, userLocation],
  );
  const leafletStateRef = React.useRef(leafletState);
  leafletStateRef.current = leafletState;

  // Fallback Leaflet + OpenFreeMap vector tiles (Expo Go via WebView, web via iframe).
  // The HTML is only rebuilt when the map style or the app theme changes: otherwise each new
  // place reloaded the whole map and cancelled the user's panning. The rest goes through
  // injectJavaScript.
  const leafletHtmlSource = React.useMemo(
    () => ({
      html: buildLeafletHtml(mapStyleMode, leafletStateRef.current, leafletMapColors(colors)),
    }),
    [mapStyleMode, colors],
  );

  const selectPlaceById = (id: string) => {
    const place = activePlaces.find((p) => p.id === id);
    if (place) handleSelect(place);
  };

  // Update WebView map markers & center position dynamically without reloading HTML
  React.useEffect(() => {
    if (!isMapLibreAvailable && webViewRef.current) {
      webViewRef.current.injectJavaScript(buildLeafletUpdateScript(leafletState));
    }
  }, [leafletState]);

  // Handle messages sent from WebView Leaflet map
  const handleWebViewMessage = (event: { nativeEvent: { data: string } }) => {
    const id = parseLeafletSelection(event.nativeEvent.data);
    if (id) {
      selectPlaceById(id);
      return;
    }
    const area = parseLeafletRegion(event.nativeEvent.data);
    if (area) {
      handleRegionChange(area);
      return;
    }
    const pois = parseLeafletPois(event.nativeEvent.data);
    if (pois) onTilePlaces?.(tilePoisToPlaces(pois));
  };

  // Web : react-native-webview n'a pas d'implémentation, la carte Leaflet passe par une iframe.
  if (Platform.OS === 'web') {
    return (
      <View style={styles.container} testID="map-view-container">
        <LeafletWebFrame
          mapStyleMode={mapStyleMode}
          state={leafletState}
          onSelectPlaceId={selectPlaceById}
          onRegionChange={handleRegionChange}
          onTilePlaces={onTilePlaces}
        />
      </View>
    );
  }

  // If MapLibre Native Module is available (native dev client build), render native MapLibre vector map
  if (isMapLibreAvailable) {
    return (
      <View style={styles.container} testID="map-view-container">
        <NativeMapLibreView
          styleURL={styleURL}
          center={centerRegion}
          userLocation={userLocation}
          places={activePlaces}
          selectedPlaceId={selectedPlaceId}
          onSelectPlace={handleSelect}
          onTilePlaces={onTilePlaces}
          onZoomChange={onZoomChange}
        />
      </View>
    );
  }

  return (
    <View style={styles.container} testID="map-view-container">
      <WebView
        ref={webViewRef}
        originWhitelist={['*']}
        source={leafletHtmlSource}
        style={styles.webView}
        onMessage={handleWebViewMessage}
        onLoadEnd={() => {
          webViewRef.current?.injectJavaScript(buildLeafletUpdateScript(leafletStateRef.current));
        }}
        testID="leaflet-webview-map"
      />
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  container: {
    backgroundColor: colors.background,
    flex: 1,
  },
  webView: {
    backgroundColor: colors.background,
    flex: 1,
  },
}));
