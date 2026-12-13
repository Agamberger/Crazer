# 📍 Feature Carte & Explorer (`src/features/carte`)

Ce module gère l'affichage de la carte interactive, des lieux (Places) et des sélections pour les sorties de groupe.

## 🏗️ Architecture des Composants

- **`MapViewComponent`** : Composant cartographique principal.
  - _Mode Natif (Dev Client)_ : Utilise `@maplibre/maplibre-react-native` pour un rendu vectoriel 3D haute performance.
  - _Expo Go mode (development)_: renders the fallback **Leaflet** map in `react-native-webview`. Its basemap is the same **OpenFreeMap vector style** as on native, drawn by MapLibre GL JS through the `@maplibre/maplibre-gl-leaflet` binding (WebGL required); Leaflet keeps the markers, centring and messages. This gives a **real, fully working map directly in Expo Go**, with no native binary to compile.
  - _Mode Web (`npm run web`)_ : `react-native-webview` n'existe pas sur le web, la même carte Leaflet est donc affichée dans une `<iframe>` (`LeafletWebFrame`). Le HTML n'est rechargé que si le style change : marqueurs, sélection et centrage sont envoyés par `postMessage`, et les clics sur les marqueurs remontent à l'app de la même façon. Le HTML Leaflet commun (WebView et iframe) est généré par `utils/leafletMap.ts`, qui échappe les données des lieux (`serializeForScript`) pour qu'un nom contenant `</script>` ne puisse pas injecter de code.
  - _Comportement commun du fallback Leaflet_ : le HTML n'est construit qu'une fois par style, y compris dans la WebView native ; ensuite tout passe par `injectJavaScript` / `postMessage`. La carte ne se recentre que sur une **nouvelle demande de centrage** (`centerVersion` du store, incrémenté par `setCenterRegion`) : charger des lieux ou changer de filtre ne la ramène plus en arrière après un déplacement manuel. À chaque fin de déplacement ou de zoom (et au chargement), la carte envoie sa **zone visible** (`REGION_CHANGE` : centre, zoom, rayon couvrant l'écran) ; `MapViewComponent` la remonte via `onRegionChange`, et l'écran Carte appelle `usePlaces().loadVisibleArea`, qui recharge les lieux Supabase de cette zone (délai de 400 ms, rayon borné entre 2 km et 1 000 km, 100 lieux max). Les lieux s'affichent donc même sans géolocalisation, et partout où l'on se déplace.
- **`MapHeaderSearch`** : barre de recherche (`SearchBar`) et filtres de catégories (`Chip`). La recherche **n'utilise plus Google** (voir « Search » plus bas) : elle couvre les lieux déjà sur la carte, Crazer et OpenStreetMap.
- **Enregistrement d'un lieu (`services/placeService.ts`)** : `ensurePlaceExists` enregistre un lieu Google par son **seul place ID** via la RPC `ensure_google_place` (`ensureGooglePlace`) ; les lieux Crazer / OSM passent par `upsertPlace` (rapprochement par source, puis même nom à moins de 75 m). `upsertPlace` et `placeItemToCreatePlaceDto` refusent un lieu Google. Aucune photo Google n'est stockée (l'ancien `utils/googlePhotos.ts` a été supprimé avec la migration `places_store_google_place_id_only`).
- **`PlaceNameLabel`** : « 📍 nom · adresse » d'un lieu enregistré (`StoredPlaceRef`) ; un lieu Google est résolu en direct (`useGooglePlaceSummaries`, cache de session) et crédité « Google Maps » ; « Chargement du lieu… » puis « Lieu indisponible » en cas d'échec (quota, réseau, lieu supprimé).
- **Persistance des lieux (`placeService.upsertPlace`)** : un lieu est rattaché à une ligne existante s'il a le même provider + `source_id`, ou le **même nom à moins de 75 m** (casse et accents ignorés, via `search_places`). Sinon il est créé. Un lieu existant n'est jamais réécrit, et les coordonnées invalides (ou `0,0`) sont refusées. Les erreurs Supabase sont propagées au lieu de créer des doublons.
- **Recherche (`search_places`)** : la saisie est découpée en mots (tous requis, en préfixe, sans accents) ; les caractères spéciaux ne provoquent plus d'erreur. Le rayon est borné à 1 000 km et le nombre de résultats à 100 côté SQL.
- **Note d'un lieu** : `rating = 0` signifie « pas de note » ; aucune note n'est inventée et `PlacePeekCard` / `PlaceDetailsSheet` masquent alors la ligne ⭐.
- **Géolocalisation (`usePlaces.requestLocation`)** : la position est demandée « fraîche » (`maximumAge: 0`, délai max 15 s). Sur le web, expo-location acceptait sinon une position en cache de n'importe quel âge, éventuellement prise ailleurs. La dernière position connue n'est utilisée pour un centrage immédiat que si elle a moins de 2 minutes. Les chargements de lieux concurrents sont ordonnés : seule la réponse du plus récent met la carte à jour.
- **`PlacePeekCard`** : petite carte du lieu sélectionné, en bas de la carte (titre, catégorie, ouvert / fermé, adresse, note), avec **`PlacePeekExtras`** : miniature de la première photo de la communauté et horaires (confirmés par la communauté, sinon `opening_hours` OSM brut). **Jamais de contenu Google** sur la carte. Tirée vers le haut, elle s'agrandit sur place (le bas reste fixe, le haut suit le doigt ou la souris ; hook **`useSwipeUp`**) et reprend sa taille au relâchement ; la glisser vers le haut, la toucher (hors boutons) ou « Voir la fiche » ouvre la fiche plein écran, qui monte du bas. La poignée est une simple zone de glisser, pas un bouton. Sur le web, un glisser à la souris commencé hors des boutons capture le pointeur (`capturePointerOutsideButtons`) : sans cela, l'iframe de la carte avale le mouvement et le relâchement dès que la souris passe au-dessus.
- **`PlaceDetailsSheet`** : **la** fiche plein écran, la même pour un lieu touché sur la carte et pour un lieu trouvé par la recherche (**`PlaceSheetFrame`** : panneau dessiné dans l'écran carte, au-dessus de la carte mais sous la barre d'onglets qui reste visible ; il monte du bas (hook **`useSheetRiseAnimation`**), bouton ⌄ ou retour Android « Revenir à la carte »). Elle mélange **Crazer + OpenStreetMap + Google** (**`PlaceDetailsBody`**) : les données Crazer / OSM s'affichent tout de suite, Google s'ajoute à son arrivée. L'ouverture / fermeture est gérée par **`usePlaceSheet`** (fermée à chaque nouvelle sélection).
  - **Google à l'ouverture** (`useMergedPlaceView`) : `resolveGooglePlaceId` (`services/googlePlaceMatcher.ts`) donne le place ID du lieu : celui qu'il a déjà, sinon le lien stocké (`place_google_links`, lu par `googleLinkRepository`), sinon une recherche Google **par nom autour du lieu** (`requestTextSearchIds`, Text Search New, `places.id` seulement = palier gratuit « IDs Only ») dont **un seul** candidat est demandé. Un ID, trouvé ou **déjà stocké**, n'est gardé que si ses détails (ceux que la fiche charge de toute façon) sont le même lieu : **même nom** (`isSameName`) **et à moins de 100 m** ; un lien stocké faux ou mort est donc recherché de nouveau. Si c'est bon, **seul le place ID** est stocké pour tous (`link_google_place`) ; sinon `no_match` (réessayé après 30 jours ; un lien `matched` de plus de 12 mois est revérifié, comme le demande Google). Un lieu n'est résolu qu'une fois par session (les appels simultanés partagent la même recherche).
  - **Fusion** (`utils/mergePlaceView.ts`, `PlaceView`, affichage seulement, jamais enregistré) : adresse, téléphone, site, prix, note : Google d'abord, puis OSM / Crazer ; horaires : communauté confirmée (`PlaceCommunityHours`), puis Google, puis OSM ; photos : communauté, Google (avec leurs auteurs), puis celles du lieu ; réseaux sociaux et puces : OSM (la note Crazer est gardée si le lieu en a une, sinon celle de Google). Le lieu donné aux actions (itinéraire, ajout à une sortie, enregistrement) reste le lieu Crazer / OSM : aucune donnée Google n'y entre.
  - **Crédits** : seulement ceux des sources réellement affichées : « Google Maps » (`GoogleAttribution`) si Google a répondu, « © OpenStreetMap contributors » (`OsmAttribution`) pour un lieu OSM, auteurs des photos Google. Google indisponible : message discret, la fiche reste utilisable.
- **`AddPlaceToOutingModal`** : Modal plein écran (`AppModal`) pour ajouter un lieu à une sortie active, composée de :
  - **`PlaceSummaryBanner`** : rappel du lieu ;
  - **`OutingPickerStep`** : choix d'une sortie existante (réutilise `OutingCard`) ; les sorties dont l'utilisateur est seulement invité ou qu'il a refusées ne sont pas proposées (`useVisibleOutings`) ;
  - **`PlannedStepForm`** : détails de l'étape, préremplis par `buildPlannedStepValues()`.
    Le succès est signalé par un **toast** (`@/shared/store/useToastStore`).
  - **« + Créer une nouvelle sortie »** appelle la prop obligatoire `onCreateNewOuting(place)`. `app/(tabs)/carte.tsx` enregistre alors le lieu (`ensurePlaceExists`) puis ouvre l'assistant `/outing/create?placeId=…&placeName=…` : le titre est prérempli et le lieu devient la première étape de la sortie. En cas d'erreur, le message reste dans la modale (un toast serait masqué par la `Modal` plein écran) ; en cas de succès, la modale se ferme.
- **`constants.ts`** : `PLACE_CATEGORY_LABELS` / `getPlaceCategoryLabel()` (libellés et couleurs des catégories), `MAP_STYLE_URLS` and `MAP_ATTRIBUTION_HTML` (basemap, see below).
- **`StyleSelector`** : map style picker (« Sombre » → `dark`, « Coloré » → `liberty`, « Clair » → `positron`).
- **`useMapStore`** : Store Zustand pour l'état de la carte (Places, filtres, mode de style, centrage).

## 🔎 Google Places (API New, live data only)

Google Maps Platform terms allow storing **only the Google place ID** (indefinitely; refresh it when older than 12 months). Names, addresses, photos, ratings and opening hours must **never** be persisted: they are fetched live and kept in memory for the session. See `docs/SUPABASE.md` (« Lieux Google ») for the storage rule.

- **`services/googlePlaces/`** (public API in `index.ts`):
  - `googlePlacesClient.ts` — REST calls to `https://places.googleapis.com/v1` (Text Search New for place IDs only, Place Details New with an `X-Goog-FieldMask`, photo media URLs). Two tiers: `summary` (`id`, `displayName`, `formattedAddress`, `location`, `types`, `googleMapsUri` → Place Details **Pro** SKU) for lists, `details` (adds rating, hours, phone, website, photos → **Enterprise** SKU) only when a place card opens.
  - `googlePlacesParsers.ts` — narrows the `unknown` JSON into typed values (no `any`).
  - `googlePlacesError.ts` — `GooglePlacesError` with a `kind` (`missing_key`, `invalid_key`, `quota_exceeded`, `not_found`, `invalid_request`, `network`, `invalid_response`) and a French `userMessage`.
  - `googlePlacesRepository.ts` — **session memory cache** (300 places / 1 h, 100 predictions / 5 min, LRU), merged concurrent requests, details reused for summaries, `not_found` remembered, **quota guard** (no Google call for 5 min after a `RESOURCE_EXHAUSTED` / HTTP 429). Emptied at logout (`registerUserScopedReset`). Nothing is written to disk.
  - `googlePlaceMappers.ts` — `googlePlaceToPlaceItem` (category from Google types computed on display, price level, photo URLs with their author in `imageCredits`).
- **Hooks**: `useGooglePlaceSummaries(placeIds)` (lists) and `useGooglePlaceDetails(placeId)` (place card) return `{ status: 'loading' | 'ready' | 'unavailable' }`.
- **Search bar**: no longer uses Google (see « Search » below). Google is only used by the full-screen sheet, which looks the place up by name (`requestTextSearchIds`) and loads its details.
- **Key**: `EXPO_PUBLIC_GOOGLE_PLACES_API_KEY`, with **Places API (New)** enabled (CORS is supported, so the web build calls it directly).

### Google content and the map (EEA terms)

Under the Google Maps Platform **EEA terms** (billing account in the EEA), Places content other than latitude, longitude and place ID must not be shown on or next to a non-Google map (our map is Leaflet / MapLibre on OpenFreeMap):

- **Pins**: `toMapPinPlace` (`utils/mapPins.ts`) reduces a Google place to its location and place ID (label « Lieu Google », neutral category) before it reaches `MapViewComponent`.
- **Over the map**: **`PlacePeekCard`** shows Crazer and OpenStreetMap data only (address, community photo, hours), for every place. The search results list shows no Google content either.
- **Full-screen sheet**: **`PlaceDetailsSheet`** (**`PlaceSheetFrame`**: a panel inside the map screen, so the tab bar stays visible, rising from the bottom; opened by `usePlaceSheet` when the user swipes up or taps the peek card, or taps « Voir la fiche ») merges the live Google details with Crazer and OSM data (`useMergedPlaceView`): photos with their authors (`PlacePhotoGallery` `credits`), rating, open now, contact, hours, **`GoogleAttribution`** (« Google Maps » + « Voir sur Google Maps » link to `googleMapsUri`), and the usual actions.
- **Attributions** elsewhere: in the place summary of `AddPlaceToOutingModal` (`PlaceSummaryBanner`), and in `PlaceNameLabel`.
- **Steps**: `buildPlannedStepValues` pre-fills only the (editable) title for a Google place; its address, phone, hours… are no longer copied into `planned_outings.notes`.
- **Community hours**: `PlaceCommunityHours` (feature `place-contributions`) shows confirmed community hours first with a discreet ✓, Google's hours one tap away; the sheet's footer « Google Maps · Crazer » is the card's only source line.
- **Photos**: `PlaceCommunityPhotos` (feature `place-contributions`) shows one merged strip — « + » tile, community photos, then Google's (or the stored images) — each credited « © author », in `PlaceDetailsSheet`.
- **Map loads**: `usePlaces` keeps the selected Google place when the visible area is reloaded (the database never returns Google places).

## 🧭 OpenStreetMap places on the map

The map would be nearly empty with Crazer places only, so the **OpenStreetMap places of interest of the visible tiles** are added (data © OpenStreetMap contributors, ODbL — credited on the map; storing them is allowed). They are **read from the OpenFreeMap vector tiles the map already loaded**: no API call, no quota, instant.

- `utils/tilePois.ts` — the OpenMapTiles `poi` layer of the `openmaptiles` source. Only the « liberty » style draws it, so an **invisible circle layer** `crazer-tile-pois` (minzoom 14) is added to every style: MapLibre only keeps the data of layers used by the style. `tilePoisToPlaces` keeps the kinds Crazer shows (`categoryOfOsmValue`: restos / cafés / fast food, bars / pubs / nightclubs, cinemas / theatres / museums / galleries / attractions, bowling / escape games / arcades / mini golf / sports centres / theme parks / zoos, parks / gardens / nature reserves / viewpoints), removes duplicates (same feature in several tiles) and orders them by importance (tile `rank`, then id). The **300 limit (`MAX_TILE_POIS`) applies after the category filter** (`capTilePlaces` in `getFilteredPlaces`): « Culture » shows the 300 most important cultural places, not the cultural ones among the 300 most important of all kinds. Crazer / Google places and the selected place are never dropped. Keeping the most important ones (rather than the first ones read) keeps the same places after a small move in a dense area (≈ 1 900 named places on one Paris screen), spread over the screen. On the web, the frame also reads the loaded tiles **half a screen around the view** (`TILE_POIS_AHEAD_RATIO`): those places are marked `isOffscreen` and come after the ones on screen, so the cap keeps what is seen first and a small move finds its pins already drawn (native MapLibre reads the rendered features, so the screen only). The frame reads at most 3 000 places (`MAX_TILE_POIS_READ`); ids are `osm-tile/<feature id>` (saved as source `osm` on first use).
- **Web** (`leafletMap.ts`): the frame script adds the layer on `styledata`, reads `querySourceFeatures` on `idle` (debounced 300 ms, visible bounds, neighbourhood zoom only) and posts a `TILE_POIS` message (`parseLeafletPois`).
- **Native** (`NativeMapLibreView`): `MapLibreLayer` + `queryRenderedFeatures({ layers: ['crazer-tile-pois'] })` 400 ms after `onRegionDidChange` (`parseTilePoiFeature`).
- `usePlaces.showTilePlaces` adds them to the latest Crazer places (`mergeOsmPlaces`: Crazer first, same name within 75 m skipped), keeps them across database reloads, and never duplicates the selected Google place.
- **Card details on demand** (`useOsmPlaceDetails`, `fetchOsmPlaceDetails`): the tiles only carry name and kind, so the details of a tile place are looked up when its card opens, in this order:
  1. **memory** (session cache);
  2. **Crazer's shared cache** (`osm_place_details`, `services/osmDetailsRepository.ts`), fresh for 30 days (`OSM_DETAILS_MAX_AGE_MS`): a place opened by anyone in the last 30 days costs no Overpass request;
  3. **Overpass** (`services/overpassClient.ts`), then the useful tags are stored for every user (`upsert_osm_place_details`, best effort). If Overpass fails, stale stored details are still shown.
  - **Lookup**: the OpenMapTiles feature id is the OSM id × 10 + 1 / 2 / 3 (node / way / relation): `osmElementOfTilePlaceId('osm-tile/18567387531')` → `node 1856738753`, looked up by id (`node(1856738753)`), so a name that differs between the tiles and OSM no longer hides the place. A tile feature without id falls back on the same name within 60 m. The same query reads the municipality around the place (`is_in`, `admin_level=8`), used as the city when the tags give none.
  - **Instances** (`OVERPASS_API_URLS`): overpass-api.de, overpass.private.coffee, maps.mail.ru, overpass.kumi.systems. Any failing instance makes the next one be tried: 429 / 5xx, no answer within 20 s, a 200 answer with a « runtime error » remark, or a 200 **HTML error page** (non-JSON body, e.g. « open64: No such file or directory »; this used to stop the lookup, which is why the Brasserie Vieilledent sheet showed nothing). When every instance fails (other than offline), requests pause for one minute.
  - **Mapping** (`utils/osmTags.ts`, `tagsToDetails`): address from `addr:*`, or `contact:street` / `contact:housenumber` (city from the tags, else the municipality, else left out; no street → no address), `opening_hours`, phone (`phone`, `contact:phone`, `contact:mobile`), website (`http(s)` links only; `www.` gets `https://`), Facebook / Instagram (`contact:*` or bare account names), `cuisine`, `product`, `name:fr`, and facts shown as chips (`utils/osmLabels.ts`): terrace and indoor seating, microbrewery, organic, wheelchair, vegetarian / vegan options, wifi. Tags of no use to the user (`ref:FR:SIRET`, `operator`, `check_date`…) are neither shown nor stored (`USEFUL_OSM_TAG_KEYS`, same list as the database).
  - **Sheet**: `PlaceContactChips` shows the social links next to phone and website, **`OsmPlaceFacts`** the French name, cuisine / products and fact chips, and **`OsmAttribution`** the ODbL credit « Données © OpenStreetMap contributors · via Overpass » (link to https://www.openstreetmap.org/copyright) at the bottom of every OSM place sheet.

## 🔎 Search: places vs. areas

**One pin per place**: a place picked in the search that matches a place already on the map (same id, or similar name within 100 m, `findSamePlace`) selects that pin instead of adding a second one; an OSM / Crazer place arriving later for the selected place (e.g. the saved row of a selected tile place) is dropped. A saved Crazer place linked this way keeps its own row (`ensurePlaceExists`, `useSavedPlaceId`); a Google or OSM tile place finds the row saved for it by `source` / `source_id`. The « Adresse non renseignée » placeholder (`UNKNOWN_PLACE_ADDRESS`) is shown only: it is never stored.

**The search text does not filter the map**: `useMapStore.getFilteredPlaces` (read through `useFilteredPlaces`, which redraws the map as soon as the category changes) filters by category only (the search bar queries Crazer and OpenStreetMap; after « Jules-Julien », all the places of the neighbourhood stay visible). Selecting a place recentres on it at **zoom 17 or the current zoom if the map is already closer** (`selectedPlaceZoom`: selecting a pin up close never zooms out; the maps report their zoom through `MapViewComponent.onZoomChange`) and **the selected place stays on the map** whatever its source, even when it leaves the database results or the tiles.

### Search (Crazer + OpenStreetMap, no Google)

`usePlaceSearch` (bound to `useMapStore.searchQuery`; 300 ms debounce, 2 characters min, stale answers aborted, answers remembered per text for the session) merges, with `mergeSearchHits`: the **places already on the map** (`searchLoadedPlaces`, instant), the **Crazer places** (RPC `search_places` around the map centre, 50 km) and the **OpenStreetMap places and areas** of the search provider. A place found by several sources (same id, or same name within 100 m) is shown once; places come before areas. If the provider fails the other sources still answer; only when nothing answers is `map-search-error` shown.

- **Provider abstraction** (`services/placeSearch/`): `PlaceSearchProvider { id; search(query, bias, signal) → PlaceSearchHit[] }`. `photonProvider.ts` is the only implementation: **Photon** (komoot, OSM geocoder made for search-as-you-type; the public instance is « fair use » without guarantee). It keeps one hit per OSM element (Photon answers once per tag), maps the places Crazer shows to `osm-tile/<id×10+1|2|3>` — **the id the vector tiles give the same place**, so a result and its pin are the same place — and towns, districts and streets to _areas_. `getPlaceSearchProvider()` picks the provider with `EXPO_PUBLIC_PLACE_SEARCH_PROVIDER` (default `photon`, unknown values fall back to it) and `EXPO_PUBLIC_PHOTON_URL` (a self-hosted Photon, for example). Adding Geoapify or another geocoder = one more file implementing the interface plus one line in `placeSearch/index.ts`; the contract tests (`placeSearchProviders.test.ts`) show what it must satisfy. Nominatim is not usable here: its policy forbids search-as-you-type.
- **Choosing a place** adds it to the map if it is not there (or selects the pin of the same place), selects it and centres the map: the small card opens, exactly as after a tap on its pin. **Choosing an area** only moves the map (zoom 15), no pin, no card.
- **Credit**: « Données © OpenStreetMap contributors · via Photon » under the results.

## 📍 Pins

Small pins (26 px on the web, 28 px on native, category emoji) with the **place name underneath**: on the web from zoom 15 (`MARKER_LABEL_MIN_ZOOM`, the selected place always shows it), names HTML-escaped; on native always. A **Google place shows no name** on the map (EEA terms: only its location and place ID may appear on a non-Google map).

**Same zoom rule for every source**: Crazer, OpenStreetMap and Google pins only show from the neighbourhood zoom (`MARKER_MIN_ZOOM` = 14, the zoom tile places are read from); the selected place always shows. Pins **fade in and out** (`MARKER_FADE_MS` = 250 ms) when they appear, leave the map or cross that zoom:

- web: the frame keeps one marker per place id and only adds / removes what changed (a changed pin is redrawn without replaying its fade); CSS classes `show-pins`, `pin-leaving`, `pin-static`. The fade-in animation only plays under `#map.show-pins`: a CSS animation overrides the `opacity: 0` of hidden pins, so a pin added below the minimum zoom (the first Crazer places loaded while the map still shows France) used to flash for 250 ms before disappearing;
- native: `NativePlaceMarker` animates its opacity (`isVisible`, hidden pins can't be pressed), and `useLeavingItems` keeps a removed place mounted for the fade.

## 🗺️ Basemap tiles (OpenFreeMap)

- **Provider**: [OpenFreeMap](https://openfreemap.org) — free OpenStreetMap vector tiles for MapLibre, **no API key, no usage limit, no registration**, open source. It replaced CARTO, whose free tier needs an API key, stops at 1M tile requests/month for commercial use and can be suspended at any time.
- **Styles**: `MAP_STYLE_URLS` (`constants.ts`, `Record<BasemapStyleName, string>`) is the single source of the OpenFreeMap style URLs. `useMapStyle(mode)` (`hooks/useMapStyle.ts`) turns the picked `MapStyleMode` into the `MapStyleSource` (a URL or a style document) drawn by native MapLibre (`NativeMapLibreView`, `mapStyle` prop) and the Leaflet fallback (`buildLeafletHtml`):

  | `MapStyleMode`    | Style                                           | UI label |
  | :---------------- | :---------------------------------------------- | :------- |
  | `theme` (default) | `positron`, recolored with the active app theme | Thème    |
  | `dark`            | `https://tiles.openfreemap.org/styles/dark`     | Sombre   |
  | `liberty`         | `https://tiles.openfreemap.org/styles/liberty`  | Coloré   |
  | `positron`        | `https://tiles.openfreemap.org/styles/positron` | Clair    |

  Other available styles: `bright`, `fiord`.

- **Theme-colored map** (`theme` style): `loadMapStyle` (`services/mapStyleService.ts`) downloads the `positron` style document once per session (validated by `isMapStyleDocument`, failures are not cached). `themeMapStyle(base, palette)` (`utils/themedMapStyle.ts`) recolors its layers by role, matched on the layer id:

  | Role                          | Color                                                               |
  | :---------------------------- | :------------------------------------------------------------------ |
  | Land (background)             | `palette.background`                                                |
  | Water, parks / woods          | blue / green tints (`MAP_NATURE_TINTS`) blended into the background |
  | Residential areas, buildings  | `surfaceAlt` blended into the background, outlines `line`           |
  | Roads (minor / major, casing) | `surface` / `surfaceAlt` (dark) or `surface` (light), casing `line` |
  | Railways, boundaries          | `line`, `textMuted`                                                 |
  | Place names, road names       | `text`, `textMuted`, with a halo of the background                  |

  Layers with no role (road shields…) keep their colors; transparent colors and zoom `interpolate` / `step` stops keep their alpha and stops, so roads still fade in at low zoom. Until the base style is downloaded, or if it cannot be, the map uses the plain OpenFreeMap style of the theme's brightness (`dark` or `positron`); a download is given up after `MAP_STYLE_TIMEOUT_MS` (10 s) and tried again every `MAP_STYLE_RETRY_MS` (15 s). Picking another app theme redraws the map in its colors. On web / Expo Go, a new style or theme rebuilds the Leaflet document at the view the map last reported (`withReportedView`), unless a recentring was requested since. Unit tests never download the style: `jest.setup.js` stubs `mapStyleService` (its own tests and `useMapStyle`'s use the real module).

- **Attribution (required)**: « © OpenFreeMap © OpenMapTiles Data from OpenStreetMap ». On web / Expo Go it is passed explicitly to the Leaflet attribution control (`MAP_ATTRIBUTION_HTML`); on native, MapLibre's attribution control (`attributionEnabled`) shows the attribution declared by the style's tile source. Never hide either control.
- **Terms**: the public instance is provided **as-is, without SLA**; the data is © OpenStreetMap contributors (ODbL). See the [terms of use](https://openfreemap.org/tos/) and the [quick start](https://openfreemap.org/quick_start/).
- **Pinned browser builds** (fallback map document, `LEAFLET_MAP_ASSETS`): Leaflet 1.9.4, MapLibre GL JS 5.24.1, `@maplibre/maplibre-gl-leaflet` 0.1.3, loaded from unpkg.
- **Self-hosting option**: if the public instance ever becomes a risk, OpenFreeMap can be self-hosted (open-source scripts on a single server, see [github.com/hyperknot/openfreemap](https://github.com/hyperknot/openfreemap)); only `OPENFREEMAP_STYLES_BASE_URL` in `constants.ts` would change.

### Sous-composants (découpage des composants de plus de 200 lignes)

- **`utils/mapLibreModule.ts`** : résolution sûre de `@maplibre/maplibre-react-native` (`isMapLibreAvailable`, `MapLibreMap`, `MapLibreCamera`, `MapLibreMarker`). Sur le web ou dans Expo Go, les composants retombent sur `View` et `MapViewComponent` affiche le fallback Leaflet.
- **`NativeMapLibreView`** : carte vectorielle MapLibre native (caméra, position de l'utilisateur, marqueurs), rendue par `MapViewComponent` quand le module natif est présent. Elle s'appuie sur **`NativePlaceMarker`** (petit pin de 28 px avec l'emoji de catégorie et le nom du lieu dessous ; aucun nom pour un lieu Google) et **`UserLocationMarker`** (point bleu « Votre position »).
- **`PlannedStepEditStep`** : seconde étape de `AddPlaceToOutingModal` (rappel de la sortie choisie, bouton « Changer », `PlannedStepForm`).
- **`TargetOutingBanner`** : bannière « 🎯 Ajout à la sortie » de l'écran Carte (`app/(tabs)/carte.tsx`) quand des lieux sont ajoutés à une sortie précise, ou « 💡 Proposer une activité pour » quand `useMapStore.targetKind` vaut `'activity'` (the place card button then reads « + Proposer comme activité » and the screen opens `ProposePlaceActivityModal` from the outings feature).
- **`PlaceDetailsBody`** se compose de **`PlaceDetailHeader`** (catégorie, prix, ouvert / fermé, bouton enregistrer), **`PlaceCommunityPhotos`** (photos), **`PlaceContactChips`** (appel et site web), **`PlaceCommunityHours`** (horaires) et **`PlaceDetailActions`** (« Itinéraire », « Ajouter à une sortie »).
- **`MapHeaderSearch`** délègue la recherche au hook **`usePlaceSearch`** et affiche **`PlaceSearchResultsDropdown`** (résultats, crédit OpenStreetMap) et **`CategoryFilterChips`** (filtres `MAP_CATEGORY_FILTERS`).

Tests associés : `mapLibreModule.test.ts`, `NativeMapLibreView.test.tsx`, `NativePlaceMarker.test.tsx`, `UserLocationMarker.test.tsx`, `PlannedStepEditStep.test.tsx`, `TargetOutingBanner.test.tsx`, `PlaceDetailHeader.test.tsx`, `PlacePeekCard.test.tsx`, `PlaceDetailsSheet.test.tsx`, `usePlaceSheet.test.ts`, `useSwipeUp.test.ts`, `pointerCapture.test.ts`, `PlaceSheetFrame.test.tsx`, `useSheetRiseAnimation.test.ts`, `PlacePhotoGallery.test.tsx`, `PlaceContactChips.test.tsx`, `PlaceDetailActions.test.tsx`, `PlaceSearchResultsDropdown.test.tsx`, `CategoryFilterChips.test.tsx`.

## 🧪 Tests

Les tests unitaires et de composants se trouvent dans `src/features/carte/__tests__/` :

- `MapViewComponent.test.tsx`
- `PlacePeekCard.test.tsx`, `PlaceDetailsSheet.test.tsx` (peek card, unified full-screen sheet), `mergePlaceView.test.ts` (source priorities), `googlePlaceMatcher.test.ts` (Google place ID resolution), `googleLinkRepository.test.ts`
- `AddPlaceToOutingModal.test.tsx`
- `MapHeaderSearch.test.tsx` (search: loaded, Crazer and OSM places, no Google call), `mergeSearchHits.test.ts`, `placeSearchProviders.test.ts` (Photon, provider contract)
- `placeService.test.ts`
- `osmPlaces.test.ts` (OSM categories, card details through Overpass: cache, instances, timeout, pause; tile places parsing; merge without duplicates), `osmVieilledentReproduction.test.ts` (the Brasserie Vieilledent bugs), `osmTags.test.ts` (tag mapping, OSM ids), `osmDetailsCache.test.ts` (shared cache: database first, Overpass, stale fallback), `osmDetailsRepository.test.ts`, `OsmPlaceFacts.test.tsx` (facts and credit), `tilePoisReading.test.tsx` (native tile reading, details hook), `leafletMapScript.test.ts` (tile places layer and messages)
- `googlePlacesClient.test.ts`, `googlePlacesRepository.test.ts` (cache, quota guard, logout), `sessionMemoryCache.test.ts`, `googlePlaceMappers.test.ts`, `useGooglePlaces.test.ts`
- `usePlaces.test.ts`
- `leafletMapScript.test.ts` (exécute le script Leaflet avec un faux `L` : centrage, zone visible, marqueurs, fond de carte OpenFreeMap)
- `leafletTiles.test.tsx` (OpenFreeMap style URLs, attribution, no CARTO / raster tiles)
- `StyleSelector.test.tsx`
- `useMapStore.test.ts`
- `PlaceNameLabel.test.tsx` (lieu Crazer, lieu Google résolu en direct, Google indisponible)
- `googleMapCompliance.test.tsx` (neutral pins, teaser, sheet hook, attributions, photo credits, step pre-fill)
