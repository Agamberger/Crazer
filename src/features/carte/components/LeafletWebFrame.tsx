import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { useTheme } from '@/shared/theme';
import { PlaceItem } from '../types/carte';
import {
  buildLeafletHtml,
  leafletMapColors,
  buildLeafletUpdateMessage,
  isLeafletUserMove,
  LeafletMapState,
  LeafletReportedView,
  MapVisibleArea,
  parseLeafletRegion,
  parseLeafletSelection,
  withReportedView,
} from '../utils/leafletMap';
import { parseLeafletPois, tilePoisToPlaces } from '../utils/tilePois';
import { MapStyleSource } from '../utils/themedMapStyle';

export interface LeafletWebFrameProps {
  mapStyle: MapStyleSource;
  state: LeafletMapState;
  onSelectPlaceId: (id: string) => void;
  onRegionChange?: (area: MapVisibleArea) => void;
  /** The user moves the map (drag or zoom). */
  onUserMove?: () => void;
  /** OpenStreetMap places read from the visible tiles. */
  onTilePlaces?: (places: PlaceItem[]) => void;
}

const FRAME_STYLE = { border: 0, display: 'block', height: '100%', width: '100%' } as const;

/**
 * Carte Leaflet / OpenStreetMap pour le web, où `react-native-webview` n'existe pas.
 * Le HTML n'est rechargé que si le style change : les marqueurs et le centrage
 * sont mis à jour par `postMessage`.
 */
export const LeafletWebFrame: React.FC<LeafletWebFrameProps> = ({
  mapStyle,
  state,
  onSelectPlaceId,
  onRegionChange,
  onUserMove,
  onTilePlaces,
}) => {
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const onSelectRef = useRef(onSelectPlaceId);
  onSelectRef.current = onSelectPlaceId;
  const onRegionRef = useRef(onRegionChange);
  onRegionRef.current = onRegionChange;
  const onUserMoveRef = useRef(onUserMove);
  onUserMoveRef.current = onUserMove;
  const onTilePlacesRef = useRef(onTilePlaces);
  onTilePlacesRef.current = onTilePlaces;
  const reportedViewRef = useRef<LeafletReportedView | null>(null);
  const lastSentMessageRef = useRef<string | null>(null);

  // L'état initial est lu au moment du (re)chargement ; ensuite tout passe par postMessage.
  const { colors } = useTheme();
  const html = useMemo(
    () =>
      buildLeafletHtml(
        mapStyle,
        withReportedView(stateRef.current, reportedViewRef.current),
        leafletMapColors(colors),
      ),
    [mapStyle, colors],
  );

  /**
   * Sends the map state to the frame, unless the frame already has exactly this state: a new
   * array holding the same places must not make the frame parse and compare every pin again.
   *
   * @param isForced - send even an unchanged state (the frame has just been (re)loaded)
   */
  const pushState = useCallback((isForced: boolean = false) => {
    const message = buildLeafletUpdateMessage(stateRef.current);
    if (!isForced && message === lastSentMessageRef.current) return;
    lastSentMessageRef.current = message;
    frameRef.current?.contentWindow?.postMessage(message, '*');
  }, []);

  useEffect(() => {
    pushState();
  }, [state, pushState]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
      return undefined;
    }
    const handleMessage = (event: MessageEvent) => {
      // On n'écoute que notre propre iframe.
      if (!frameRef.current || event.source !== frameRef.current.contentWindow) return;
      if (isLeafletUserMove(event.data)) {
        onUserMoveRef.current?.();
        return;
      }
      const id = parseLeafletSelection(event.data);
      if (id) {
        onSelectRef.current(id);
        return;
      }
      const area = parseLeafletRegion(event.data);
      if (area) {
        reportedViewRef.current = { region: area, centerVersion: stateRef.current.centerVersion };
        onRegionRef.current?.(area);
        return;
      }
      const pois = parseLeafletPois(event.data);
      if (pois) onTilePlacesRef.current?.(tilePoisToPlaces(pois));
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  return React.createElement('iframe', {
    ref: frameRef,
    srcDoc: html,
    title: 'Carte OpenStreetMap',
    style: FRAME_STYLE,
    // Rattrape une mise à jour arrivée pendant le chargement de l'iframe.
    onLoad: () => pushState(true),
    'data-testid': 'leaflet-web-map',
  });
};
