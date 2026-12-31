import React from 'react';
import { Platform, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { makeStyles, useTheme } from '@/shared/theme';
import { MapRegion, PlaceItem } from '../types/carte';
import { useMapStyle } from '../hooks/useMapStyle';
import { useMapStore } from '../store/useMapStore';
import {
  buildLeafletHtml,
  leafletMapColors,
  buildLeafletUpdateScript,
  isLeafletUserMove,
  LeafletMapState,
  LeafletReportedView,
  MapVisibleArea,
  parseLeafletRegion,
  parseLeafletSelection,
  withReportedView,
} from '../utils/leafletMap';
import { isMapLibreAvailable } from '../utils/mapLibreModule';
import { parseLeafletPois, tilePoisToPlaces } from '../utils/tilePois';
import { LeafletWebFrame } from './LeafletWebFrame';
import { NativeMapLibreView } from './NativeMapLibreView';

/** View of a map that does not follow the map tab. Its pins are shown at any zoom. */
export interface MapCamera {
  center: MapRegion;
  /** The map goes to `center` each time it changes, even when `center` does not. */
  version: number;
  selectedPlaceId: string | null;
}

export interface MapViewComponentProps {
  places?: PlaceItem[];
  pois?: PlaceItem[];
  onSelectPlace?: (place: PlaceItem) => void;
  onSelectPoi?: (poi: PlaceItem) => void;
  /** Zone visible de la carte Leaflet (chargement, déplacement, zoom), pour y charger les lieux. */
  onRegionChange?: (area: MapVisibleArea) => void;
  /** The user moves the map (drag or zoom): not called when the app centres it. */
  onUserMove?: () => void;
  /** OpenStreetMap places read from the visible map tiles (no network request). */
  onTilePlaces?: (places: PlaceItem[]) => void;
  /** Zoom of the map after each move (every map implementation). */
  onZoomChange?: (zoom: number) => void;
  /** Own centre and selection, instead of those of the map tab (`useMapStore`). */
  camera?: MapCamera;
}

export const MapViewComponent: React.FC<MapViewComponentProps> = ({
  places,
  pois,
  onSelectPlace,
  onSelectPoi,
  onRegionChange,
  onUserMove,
  onTilePlaces,
  onZoomChange,
  camera,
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
  const storeSelectedPlaceId = useMapStore((state) => state.selectedPlaceId);
  const storeCenterRegion = useMapStore((state) => state.centerRegion);
  const storeCenterVersion = useMapStore((state) => state.centerVersion);
  const selectedPlaceId = camera ? camera.selectedPlaceId : storeSelectedPlaceId;
  const centerRegion = camera?.center ?? storeCenterRegion;
  const hasOwnCamera = camera !== undefined;
  const centerVersion = camera?.version ?? storeCenterVersion;
  const userLocation = useMapStore((state) => state.userLocation);

  const mapStyle = useMapStyle(mapStyleMode);

  const webViewRef = React.useRef<React.ComponentRef<typeof WebView>>(null);

  const leafletState: LeafletMapState = React.useMemo(
    () => ({
      places: activePlaces,
      selectedPlaceId,
      center: centerRegion,
      centerVersion,
      userLocation,
      alwaysShowPins: hasOwnCamera,
    }),
    [activePlaces, selectedPlaceId, centerRegion, centerVersion, userLocation, hasOwnCamera],
  );
  const leafletStateRef = React.useRef(leafletState);
  leafletStateRef.current = leafletState;
  const reportedViewRef = React.useRef<LeafletReportedView | null>(null);
  const lastInjectedScriptRef = React.useRef<string | null>(null);

  // Fallback Leaflet + OpenFreeMap vector tiles (Expo Go via WebView, web via iframe).
  // The HTML is only rebuilt when the map style or the app theme changes: otherwise each new
  // place reloaded the whole map and cancelled the user's panning. The rest goes through
  // injectJavaScript.
  const leafletHtmlSource = React.useMemo(
    () => ({
      html: buildLeafletHtml(
        mapStyle,
        withReportedView(leafletStateRef.current, reportedViewRef.current),
        leafletMapColors(colors),
      ),
    }),
    [mapStyle, colors],
  );

  const selectPlaceById = (id: string) => {
    const place = activePlaces.find((p) => p.id === id);
    if (place) handleSelect(place);
  };

  // Update WebView map markers & center position dynamically without reloading HTML
  React.useEffect(() => {
    if (!isMapLibreAvailable && webViewRef.current) {
      const script = buildLeafletUpdateScript(leafletState);
      if (script === lastInjectedScriptRef.current) return;
      lastInjectedScriptRef.current = script;
      webViewRef.current.injectJavaScript(script);
    }
  }, [leafletState]);

  // Handle messages sent from WebView Leaflet map
  const handleWebViewMessage = (event: { nativeEvent: { data: string } }) => {
    if (isLeafletUserMove(event.nativeEvent.data)) {
      onUserMove?.();
      return;
    }
    const id = parseLeafletSelection(event.nativeEvent.data);
    if (id) {
      selectPlaceById(id);
      return;
    }
    const area = parseLeafletRegion(event.nativeEvent.data);
    if (area) {
      reportedViewRef.current = { region: area, centerVersion: leafletState.centerVersion };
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
          mapStyle={mapStyle}
          state={leafletState}
          onSelectPlaceId={selectPlaceById}
          onRegionChange={handleRegionChange}
          onUserMove={onUserMove}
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
          mapStyle={mapStyle}
          center={centerRegion}
          centerVersion={centerVersion}
          userLocation={userLocation}
          places={activePlaces}
          selectedPlaceId={selectedPlaceId}
          onSelectPlace={handleSelect}
          onTilePlaces={onTilePlaces}
          onZoomChange={onZoomChange}
          onUserMove={onUserMove}
          alwaysShowPins={hasOwnCamera}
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
          const script = buildLeafletUpdateScript(leafletStateRef.current);
          lastInjectedScriptRef.current = script;
          webViewRef.current?.injectJavaScript(script);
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
