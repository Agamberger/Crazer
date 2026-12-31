import { DEFAULT_THEME_NAME, THEMES, ThemeColors, withAlpha } from '@/shared/theme';
import { MAP_ATTRIBUTION_HTML } from '../constants';
import { MapRegion, PlaceItem } from '../types/carte';
import { MapStyleSource } from './themedMapStyle';
import {
  LEAFLET_POIS_MESSAGE,
  MAX_TILE_POIS_READ,
  TILE_POIS_AHEAD_RATIO,
  TILE_POIS_LAYER_ID,
  TILE_POIS_MIN_ZOOM,
  TILE_POIS_SOURCE,
  TILE_POIS_SOURCE_LAYER,
} from './tilePois';
import { KEPT_OSM_VALUES } from '../services/osmPlacesService';

/**
 * Fallback Leaflet map drawing OpenFreeMap vector tiles through MapLibre GL JS, used when
 * native MapLibre is unavailable: in a WebView on Expo Go, in an <iframe> on the web.
 */

/** Pinned browser builds loaded by the Leaflet map document. */
export const LEAFLET_MAP_ASSETS = {
  leafletCss: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  leafletJs: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
  mapLibreCss: 'https://unpkg.com/maplibre-gl@5.24.1/dist/maplibre-gl.css',
  mapLibreJs: 'https://unpkg.com/maplibre-gl@5.24.1/dist/maplibre-gl.js',
  mapLibreLeafletJs: 'https://unpkg.com/@maplibre/maplibre-gl-leaflet@0.1.3/leaflet-maplibre-gl.js',
} as const;

export interface LeafletMapState {
  places: PlaceItem[];
  selectedPlaceId: string | null;
  center: MapRegion;
  /**
   * Numéro de la dernière demande de centrage (`useMapStore.centerVersion`).
   * La carte ne se recentre que lorsqu'il change : une simple mise à jour des lieux
   * ou de la sélection ne la ramène donc pas en arrière après un déplacement manuel.
   */
  centerVersion: number;
  /** Pins stay visible when zoomed out (map of a few places, read once with the page). */
  alwaysShowPins?: boolean;
  userLocation: { latitude: number; longitude: number } | null;
}

/** Zone affichée par la carte : son centre, son zoom et le rayon qui couvre l'écran (mètres). */
export interface MapVisibleArea extends MapRegion {
  radiusM: number;
}

/** View last reported by a Leaflet map, and the `centerVersion` it was reported under. */
export interface LeafletReportedView {
  region: MapRegion;
  centerVersion: number;
}

/**
 * State to rebuild a Leaflet map with, so a new style or theme keeps the user's view.
 * @param state the current map state.
 * @param view the view the map last reported, if any.
 * @returns the state centred on that view, unless a newer recentring was requested since.
 */
export const withReportedView = (
  state: LeafletMapState,
  view: LeafletReportedView | null,
): LeafletMapState =>
  view && view.centerVersion === state.centerVersion
    ? {
        ...state,
        center: {
          latitude: view.region.latitude,
          longitude: view.region.longitude,
          zoomLevel: view.region.zoomLevel,
        },
      }
    : state;

/** Zoom from which place names are written under the pins (the selected place always shows it). */
export const MARKER_LABEL_MIN_ZOOM = 15;
/**
 * Zoom from which place pins are shown, for every source (Crazer, OpenStreetMap, Google): the
 * neighbourhood zoom the tile places are read from. The selected place is always shown.
 */
export const MARKER_MIN_ZOOM = TILE_POIS_MIN_ZOOM;
/** Duration of the fade of a pin appearing or disappearing (ms). */
export const MARKER_FADE_MS = 250;

export const CATEGORY_EMOJIS: Record<string, string> = {
  resto: '🍕',
  bar: '🍸',
  activite: '🎯',
  nature: '🌲',
  culture: '🎨',
  all: '📍',
};

/** Type du message envoyé par la page parente (web) pour mettre la carte à jour sans la recharger. */
export const LEAFLET_UPDATE_MESSAGE = 'UPDATE_MAP';

/** Type du message envoyé par la carte quand la zone visible change (chargement, déplacement, zoom). */
export const LEAFLET_REGION_MESSAGE = 'REGION_CHANGE';

/** Message sent by the map when the user moves it (drag or zoom), not when the app centres it. */
const LEAFLET_USER_MOVE_MESSAGE = JSON.stringify({ type: 'USER_MOVE' });

/** Whether a message of the map says that the user moves it. */
export const isLeafletUserMove = (data: unknown): boolean => data === LEAFLET_USER_MOVE_MESSAGE;

/**
 * Sérialise une valeur pour l'insérer dans un <script> inline.
 * `<` est échappé pour qu'un nom de lieu contenant `</script>` ne puisse pas fermer la balise,
 * et U+2028 / U+2029 car ils terminent une ligne dans du JavaScript ancien.
 */
export const serializeForScript = (value: unknown): string =>
  JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

/** What the map draws of a place: nothing else is sent, so each update stays small. */
export type LeafletPin = Pick<
  PlaceItem,
  'id' | 'title' | 'category' | 'latitude' | 'longitude' | 'googlePlaceId'
>;

/**
 * Reduces a place to the fields the Leaflet map draws a pin with.
 *
 * @param place - place of the map
 * @returns the pin; `googlePlaceId` is only present for a Google place
 */
export const toLeafletPin = (place: PlaceItem): LeafletPin => {
  const pin: LeafletPin = {
    id: place.id,
    title: place.title,
    category: place.category,
    latitude: place.latitude,
    longitude: place.longitude,
  };
  if (place.googlePlaceId) pin.googlePlaceId = place.googlePlaceId;
  return pin;
};

const stateArgs = (state: LeafletMapState): string =>
  [
    serializeForScript(state.places.map(toLeafletPin)),
    serializeForScript(state.selectedPlaceId),
    serializeForScript(state.center),
    serializeForScript(state.userLocation),
    serializeForScript(state.centerVersion),
  ].join(', ');

/** Script qui met à jour une carte déjà chargée (WebView native : `injectJavaScript`). */
export const buildLeafletUpdateScript = (state: LeafletMapState): string =>
  `if (typeof updateMapState === 'function') { updateMapState(${stateArgs(state)}); } true;`;

/** Theme colors the Leaflet document needs (it is a separate web page, so it gets plain values). */
export interface LeafletMapColors {
  background: string;
  pin: string;
  pinBorder: string;
  pinSelected: string;
  pinSelectedBorder: string;
  userDot: string;
  userHalo: string;
  label: string;
  labelHalo: string;
  attributionBackground: string;
  attributionText: string;
}

/** Map colors of a theme: pins follow the accent, the user's position the second accent. */
export const leafletMapColors = (colors: ThemeColors): LeafletMapColors => ({
  background: colors.background,
  pin: colors.surface,
  pinBorder: colors.primary,
  pinSelected: colors.primary,
  pinSelectedBorder: colors.white,
  userDot: colors.secondary,
  userHalo: withAlpha(colors.secondary, 0.3),
  // Labels sit on map tiles, not on the app background: white with a dark halo reads on all of them.
  label: colors.white,
  labelHalo: colors.black,
  attributionBackground: withAlpha(colors.black, 0.6),
  attributionText: withAlpha(colors.white, 0.8),
});

const DEFAULT_MAP_COLORS = leafletMapColors(THEMES[DEFAULT_THEME_NAME].colors);

/**
 * Complete HTML document of the Leaflet map.
 * @param style the basemap style: an OpenFreeMap URL or a style document (theme colors).
 * @param state places, selection, center and user position drawn first.
 * @param colors theme colors of the pins, labels and attribution.
 * @returns the HTML page.
 */
export const buildLeafletHtml = (
  style: MapStyleSource,
  state: LeafletMapState,
  colors: LeafletMapColors = DEFAULT_MAP_COLORS,
): string => {
  const { center } = state;
  const basemapOptions = {
    style,
    attributionControl: { customAttribution: MAP_ATTRIBUTION_HTML },
  };

  return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
        <link rel="stylesheet" href="${LEAFLET_MAP_ASSETS.leafletCss}" />
        <link rel="stylesheet" href="${LEAFLET_MAP_ASSETS.mapLibreCss}" />
        <script src="${LEAFLET_MAP_ASSETS.leafletJs}"></script>
        <script src="${LEAFLET_MAP_ASSETS.mapLibreJs}"></script>
        <script src="${LEAFLET_MAP_ASSETS.mapLibreLeafletJs}"></script>
        <style>
          body, html, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: ${colors.background}; }
          .leaflet-control-attribution { font-size: 9px !important; background: ${colors.attributionBackground} !important; color: ${colors.attributionText} !important; }
          .leaflet-control-attribution a { color: ${colors.label} !important; }
          .place-pin { transition: opacity ${MARKER_FADE_MS}ms ease; animation: pin-fade-in ${MARKER_FADE_MS}ms ease; }
          .place-pin.pin-static { animation: none; }
          .place-pin.pin-leaving, #map:not(.show-pins) .place-pin:not(.selected-pin) { opacity: 0; pointer-events: none; }
          @keyframes pin-fade-in { from { opacity: 0; } to { opacity: 1; } }
          .marker-wrap { position: relative; width: 26px; height: 26px; }
          .custom-marker {
            display: flex;
            align-items: center;
            justify-content: center;
            width: 26px;
            height: 26px;
            border-radius: 13px;
            background-color: ${colors.pin};
            border: 1.5px solid ${colors.pinBorder};
            box-sizing: border-box;
            font-size: 13px;
            box-shadow: 0 2px 5px rgba(0,0,0,0.4);
            transition: transform 0.2s ease;
          }
          .custom-marker.selected {
            background-color: ${colors.pinSelected};
            border-color: ${colors.pinSelectedBorder};
            transform: scale(1.3);
            z-index: 9999 !important;
          }
          .marker-label {
            display: none;
            position: absolute;
            top: 28px;
            left: 50%;
            transform: translateX(-50%);
            max-width: 110px;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            font: 600 10px/1.2 -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            color: ${colors.label};
            text-shadow: 0 0 3px ${colors.labelHalo}, 0 0 2px ${colors.labelHalo}, 0 1px 2px ${colors.labelHalo};
            pointer-events: none;
          }
          .show-labels .marker-label, .marker-label.selected { display: block; }
          .user-marker {
            display: flex;
            align-items: center;
            justify-content: center;
            width: 14px;
            height: 14px;
            border-radius: 7px;
            background-color: ${colors.userDot};
            border: 2px solid ${colors.pinSelectedBorder};
            box-shadow: 0 0 0 5px ${colors.userHalo}, 0 2px 5px rgba(0,0,0,0.3);
          }
        </style>
      </head>
      <body>
        <div id="map"></div>
        <script>
          var EMOJIS = ${serializeForScript(CATEGORY_EMOJIS)};
          var map = L.map('map', { zoomControl: false }).setView([${Number(center.latitude)}, ${Number(center.longitude)}], ${Number(center.zoomLevel)});
          // Le centre initial est déjà appliqué : seules les demandes suivantes recentrent la carte.
          var lastCenterVersion = ${serializeForScript(state.centerVersion)};
          var markersLayer = L.layerGroup().addTo(map);
          var userLayer = L.layerGroup().addTo(map);

          var glLayer = L.maplibreGL(${serializeForScript(basemapOptions)});
          glLayer.addTo(map);
          var POI_LAYER = ${serializeForScript(TILE_POIS_LAYER_ID)};
          var POI_SOURCE = ${serializeForScript(TILE_POIS_SOURCE)};
          var POI_SOURCE_LAYER = ${serializeForScript(TILE_POIS_SOURCE_LAYER)};
          var POI_MIN_ZOOM = ${serializeForScript(TILE_POIS_MIN_ZOOM)};
          var POI_MAX = ${serializeForScript(MAX_TILE_POIS_READ)};
          var POI_AHEAD_RATIO = ${serializeForScript(TILE_POIS_AHEAD_RATIO)};
          var POI_KINDS = {};
          ${serializeForScript(KEPT_OSM_VALUES)}.forEach(function (kind) { POI_KINDS[kind] = true; });
          var poiTimer = null;
          var lastPoisSignature = null;
          var LABEL_MIN_ZOOM = ${serializeForScript(MARKER_LABEL_MIN_ZOOM)};
          var PIN_MIN_ZOOM = ${serializeForScript(state.alwaysShowPins ? 0 : MARKER_MIN_ZOOM)};
          var PIN_FADE_MS = ${serializeForScript(MARKER_FADE_MS)};
          // Pins shown, by place id: only added or removed places fade in / out.
          var pinsById = {};
          function escapeHtml(text) {
            return String(text).replace(/[&<>"']/g, function (c) {
              return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
            });
          }
          function toggleClass(element, name, enabled) {
            if (enabled) element.classList.add(name);
            else element.classList.remove(name);
          }
          function updateZoomClasses() {
            var container = map.getContainer();
            toggleClass(container, 'show-pins', map.getZoom() >= PIN_MIN_ZOOM);
            toggleClass(container, 'show-labels', map.getZoom() >= LABEL_MIN_ZOOM);
          }
          map.on('zoomend', updateZoomClasses);

          // WebView native (Expo Go) ou page parente (iframe sur le web).
          function notify(payload) {
            var message = JSON.stringify(payload);
            if (window.ReactNativeWebView) {
              window.ReactNativeWebView.postMessage(message);
            } else if (window.parent && window.parent !== window) {
              window.parent.postMessage(message, '*');
            }
          }

          // The app is centring the map: only a drag is then a move of the user.
          var isCentring = false;
          function notifyUserMove() { notify(${LEAFLET_USER_MOVE_MESSAGE}); }
          map.on('dragstart', notifyUserMove);
          map.on('movestart', function () { if (!isCentring) notifyUserMove(); });
          map.on('moveend', function () { isCentring = false; });

          function updateMapState(placesData, selectedId, center, userLoc, centerVersion) {
            if (centerVersion !== lastCenterVersion && center && center.latitude && center.longitude) {
              lastCenterVersion = centerVersion;
              isCentring = true;
              map.flyTo([center.latitude, center.longitude], center.zoomLevel || map.getZoom());
            }
            userLayer.clearLayers();
            if (userLoc && userLoc.latitude && userLoc.longitude) {
              var userIcon = L.divIcon({
                className: '',
                html: '<div class="user-marker" title="Votre position"></div>',
                iconSize: [14, 14],
                iconAnchor: [7, 7]
              });
              L.marker([userLoc.latitude, userLoc.longitude], { icon: userIcon, zIndexOffset: 1000 }).addTo(userLayer);
            }
            var nextPins = {};
            (placesData || []).forEach(function(place) {
              var isSelected = place.id === selectedId;
              var key = JSON.stringify([place.latitude, place.longitude, place.category, place.title, place.googlePlaceId || null, isSelected]);
              var pin = pinsById[place.id];
              if (pin && pin.key === key) {
                nextPins[place.id] = pin;
                return;
              }
              if (pin) {
                // Place already shown and changed (selection, name…): redrawn without a fade.
                pin.marker.setLatLng([place.latitude, place.longitude]);
                pin.marker.setIcon(buildPinIcon(place, isSelected, true));
                pin.key = key;
                nextPins[place.id] = pin;
                return;
              }
              var marker = L.marker([place.latitude, place.longitude], { icon: buildPinIcon(place, isSelected, false), title: place.title }).addTo(markersLayer);
              marker.on('click', function() {
                notify({ type: 'SELECT_PLACE', id: place.id });
              });
              nextPins[place.id] = { marker: marker, key: key };
            });
            Object.keys(pinsById).forEach(function(id) {
              if (!nextPins[id]) fadeOutPin(pinsById[id].marker);
            });
            pinsById = nextPins;
          }

          function buildPinIcon(place, isSelected, isStatic) {
            var emoji = EMOJIS[place.category] || EMOJIS.all;
            // No name on the map for a Google place (EEA terms): the pin only.
            var label = place.googlePlaceId
              ? ''
              : '<div class="marker-label' + (isSelected ? ' selected' : '') + '">' + escapeHtml(place.title) + '</div>';
            return L.divIcon({
              className: 'place-pin' + (isStatic ? ' pin-static' : '') + (isSelected ? ' selected-pin' : ''),
              html: '<div class="marker-wrap"><div class="custom-marker ' + (isSelected ? 'selected' : '') + '">' + emoji + '</div>' + label + '</div>',
              iconSize: [26, 26],
              iconAnchor: [13, 13]
            });
          }

          function fadeOutPin(marker) {
            var element = marker.getElement();
            if (element) element.classList.add('pin-leaving');
            setTimeout(function() { markersLayer.removeLayer(marker); }, PIN_FADE_MS);
          }

          // Web : la page parente envoie les mises à jour par postMessage.
          window.addEventListener('message', function(event) {
            if (event.source !== window.parent) return;
            try {
              var data = typeof event.data === 'string' ? JSON.parse(event.data) : null;
              if (data && data.type === '${LEAFLET_UPDATE_MESSAGE}') {
                updateMapState(data.places, data.selectedPlaceId, data.center, data.userLocation, data.centerVersion);
              }
            } catch (e) {}
          });

          // Signale la zone visible pour que l'app charge les lieux qui s'y trouvent.
          function notifyRegion() {
            var c = map.getCenter();
            notify({
              type: '${LEAFLET_REGION_MESSAGE}',
              latitude: c.lat,
              longitude: c.lng,
              zoomLevel: map.getZoom(),
              radiusM: Math.round(map.distance(c, map.getBounds().getNorthEast()))
            });
          }
          map.on('moveend', notifyRegion);

          // OpenStreetMap places of the loaded tiles (« poi » layer): no network request.
          // An invisible layer loads them in every style (the dark style does not draw them).
          function addPoiLayer(gl) {
            if (gl.getLayer(POI_LAYER) || !gl.getSource(POI_SOURCE)) return;
            gl.addLayer({
              id: POI_LAYER,
              type: 'circle',
              source: POI_SOURCE,
              'source-layer': POI_SOURCE_LAYER,
              minzoom: POI_MIN_ZOOM,
              paint: { 'circle-radius': 1, 'circle-opacity': 0 }
            });
          }
          function collectPois(gl) {
            if (map.getZoom() < POI_MIN_ZOOM) return [];
            // Around the screen too: the pins are already there after a small move.
            var bounds = map.getBounds();
            var around = bounds.pad(POI_AHEAD_RATIO);
            var seen = {};
            var pois = [];
            var features = gl.querySourceFeatures(POI_SOURCE, { sourceLayer: POI_SOURCE_LAYER });
            for (var i = 0; i < features.length; i++) {
              var f = features[i];
              var p = f.properties || {};
              var coords = f.geometry && f.geometry.type === 'Point' ? f.geometry.coordinates : null;
              var kind = POI_KINDS[p.subclass] ? p.subclass : POI_KINDS[p['class']] ? p['class'] : null;
              if (!p.name || !kind || !coords || !around.contains([coords[1], coords[0]])) continue;
              var id = f.id !== undefined && f.id !== null
                ? String(f.id)
                : p.name + '@' + coords[1].toFixed(5) + ',' + coords[0].toFixed(5);
              if (seen[id]) continue;
              seen[id] = true;
              var poi = { id: id, name: p.name, kind: kind, lat: coords[1], lng: coords[0] };
              if (typeof p.rank === 'number') poi.rank = p.rank;
              if (!bounds.contains([coords[1], coords[0]])) poi.offscreen = true;
              pois.push(poi);
            }
            // On screen first, then the most important (tile rank): the app keeps the first ones after
            // the category filter, so the same ones stay after a small move.
            pois.sort(function (a, b) {
              var byScreen = (a.offscreen ? 1 : 0) - (b.offscreen ? 1 : 0);
              if (byScreen) return byScreen;
              var byRank = (a.rank === undefined ? Infinity : a.rank) - (b.rank === undefined ? Infinity : b.rank);
              return byRank || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
            });
            pois = pois.slice(0, POI_MAX);
            return pois;
          }
          function schedulePois(gl) {
            if (poiTimer) clearTimeout(poiTimer);
            poiTimer = setTimeout(function () {
              var pois = collectPois(gl);
              // Same places as the last message: the app has nothing to process again.
              var signature = pois.map(function (poi) { return poi.id + (poi.offscreen ? '*' : ''); }).join('|');
              if (signature === lastPoisSignature) return;
              lastPoisSignature = signature;
              notify({ type: ${serializeForScript(LEAFLET_POIS_MESSAGE)}, pois: pois });
            }, 300);
          }
          var gl = glLayer && glLayer.getMaplibreMap ? glLayer.getMaplibreMap() : null;
          if (gl) {
            gl.on('styledata', function () { addPoiLayer(gl); });
            gl.on('idle', function () { schedulePois(gl); });
          }

          updateMapState(${stateArgs(state)});
          updateZoomClasses();
          notifyRegion();
        </script>
      </body>
      </html>
    `;
};

/** Message de mise à jour envoyé à l'iframe (web). */
export const buildLeafletUpdateMessage = (state: LeafletMapState): string =>
  JSON.stringify({
    type: LEAFLET_UPDATE_MESSAGE,
    ...state,
    places: state.places.map(toLeafletPin),
  });

/** Extrait l'id du lieu cliqué d'un message de la carte, ou `null` si le message est invalide. */
export const parseLeafletSelection = (data: unknown): string | null => {
  if (typeof data !== 'string') return null;
  try {
    const parsed: unknown = JSON.parse(data);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const { type, id } = parsed as { type?: unknown; id?: unknown };
    if ((type === 'SELECT_PLACE' || type === 'SELECT_POI') && typeof id === 'string') return id;
    return null;
  } catch {
    return null;
  }
};

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

/** Extrait la zone visible d'un message de la carte, ou `null` si le message est invalide. */
export const parseLeafletRegion = (data: unknown): MapVisibleArea | null => {
  if (typeof data !== 'string') return null;
  try {
    const parsed: unknown = JSON.parse(data);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const { type, latitude, longitude, zoomLevel, radiusM } = parsed as Record<string, unknown>;
    if (type !== LEAFLET_REGION_MESSAGE) return null;
    if (
      !isFiniteNumber(latitude) ||
      !isFiniteNumber(longitude) ||
      !isFiniteNumber(zoomLevel) ||
      !isFiniteNumber(radiusM)
    ) {
      return null;
    }
    return { latitude, longitude, zoomLevel, radiusM };
  } catch {
    return null;
  }
};
