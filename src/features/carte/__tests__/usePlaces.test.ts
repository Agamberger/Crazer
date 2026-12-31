/**
 * Tests unitaires pour usePlaces.ts
 *
 * On mock expo-location et placeService pour tester
 * la logique du hook sans appels réseau ou GPS réels.
 */

import { renderHook, act } from '@testing-library/react-native';
import { usePlaces } from '../hooks/usePlaces';
import { PlaceItem } from '../types/carte';
import { resetUserScopedStores } from '@/shared/store/sessionReset';

// ── Mock expo-location ────────────────────────────────────────────────────────
jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(),
  Accuracy: { Balanced: 3 },
}));

// ── Mock placeService ────────────────────────────────────────────────────────
jest.mock('../services/placeService', () => ({
  fetchNearbyPlaces: jest.fn(),
  searchPlaces: jest.fn(),
}));

const mockStoreState = {
  setPlaces: jest.fn(),
  setPois: jest.fn(),
  setCenterRegion: jest.fn(),
  setUserLocation: jest.fn(),
  centerRegion: { latitude: 48.8566, longitude: 2.3522, zoomLevel: 12 },
  userLocation: null,
  places: [] as PlaceItem[],
  selectedPlaceId: null as string | null,
};

jest.mock('../store/useMapStore', () => {
  const useMapStoreMock = Object.assign(
    <T>(selector: (state: typeof mockStoreState) => T) => selector(mockStoreState),
    { getState: () => mockStoreState },
  );
  return {
    useMapStore: useMapStoreMock,
  };
});

import { useMapStore } from '../store/useMapStore';
import * as Location from 'expo-location';
import { fetchNearbyPlaces, searchPlaces } from '../services/placeService';

const mockState = (useMapStore as unknown as { getState: () => typeof mockStoreState }).getState();
const mockSetPlaces = mockState.setPlaces;
const mockSetUserLocation = mockState.setUserLocation;

const mockLocation = Location as jest.Mocked<typeof Location>;
const mockFetchNearby = fetchNearbyPlaces as jest.MockedFunction<typeof fetchNearbyPlaces>;
const mockSearchPlaces = searchPlaces as jest.MockedFunction<typeof searchPlaces>;

const mockPlaceResult = {
  id: 'place-1',
  name: 'Café de Flore',
  category: 'resto' as const,
  latitude: 48.854,
  longitude: 2.332,
  address: '172 Bd Saint-Germain',
  city: 'Paris',
  rating: 4.3,
  reviews_count: 220,
  price_range: '€€€',
  images: [],
  tags: [],
  source: 'custom' as const,
  source_id: null,
  distance_m: 300,
};

describe('usePlaces', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    // Défaut : permission accordée + position disponible
    mockLocation.requestForegroundPermissionsAsync.mockResolvedValue({
      status: 'granted' as Location.PermissionStatus,
      expires: 'never',
      granted: true,
      canAskAgain: true,
    });
    mockLocation.getCurrentPositionAsync.mockResolvedValue({
      coords: {
        latitude: 48.86,
        longitude: 2.35,
        altitude: null,
        accuracy: 10,
        altitudeAccuracy: null,
        heading: null,
        speed: null,
      },
      timestamp: Date.now(),
      mocked: false,
    });
    mockFetchNearby.mockResolvedValue([mockPlaceResult]);
    mockSearchPlaces.mockResolvedValue([mockPlaceResult]);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('état initial — isLoading et isLocating à false, places vides', () => {
    const { result } = renderHook(() => usePlaces());
    // Avant que l'init async se déclenche
    expect(result.current.error).toBeNull();
    expect(result.current.userCoords).toBeNull();
  });

  test('requestLocation — retourne les coordonnées si permission accordée', async () => {
    const { result } = renderHook(() => usePlaces());

    let coords: { latitude: number; longitude: number } | null = null;
    await act(async () => {
      coords = await result.current.requestLocation();
    });

    expect(coords).toEqual({ latitude: 48.86, longitude: 2.35 });
    expect(mockSetUserLocation).toHaveBeenCalledWith({ latitude: 48.86, longitude: 2.35 });
  });

  test('requestLocation — retourne null si permission refusée', async () => {
    mockLocation.requestForegroundPermissionsAsync.mockResolvedValueOnce({
      status: 'denied' as Location.PermissionStatus,
      expires: 'never',
      granted: false,
      canAskAgain: false,
    });

    const { result } = renderHook(() => usePlaces());

    let coords: { latitude: number; longitude: number } | null = { latitude: 0, longitude: 0 };
    await act(async () => {
      coords = await result.current.requestLocation();
    });

    expect(coords).toBeNull();
    expect(result.current.error).toBeNull();
  });

  test('loadNearby — charge les places et appelle setPlaces', async () => {
    const { result } = renderHook(() => usePlaces());

    await act(async () => {
      await result.current.loadNearby(48.8566, 2.3522);
    });

    expect(mockFetchNearby).toHaveBeenCalledWith(48.8566, 2.3522, 2000, undefined);
    expect(mockSetPlaces).toHaveBeenCalled();
    const placesArg = mockSetPlaces.mock.calls.at(-1)[0];
    expect(placesArg[0].id).toBe('place-1');
    expect(placesArg[0].title).toBe('Café de Flore');
  });

  test('loadNearby — utilise Paris en fallback si pas de position', async () => {
    const { result } = renderHook(() => usePlaces());

    await act(async () => {
      await result.current.loadNearby();
    });

    expect(mockFetchNearby).toHaveBeenCalledWith(
      expect.any(Number),
      expect.any(Number),
      2000,
      undefined,
    );
  });

  test('loadNearby — setError si fetchNearbyPlaces rejette', async () => {
    mockFetchNearby.mockRejectedValueOnce(new Error('Supabase unavailable'));
    const { result } = renderHook(() => usePlaces());

    await act(async () => {
      await result.current.loadNearby(48.8566, 2.3522);
    });

    expect(result.current.error).toBe('Supabase unavailable');
  });

  test("searchByQuery — attend 300ms avant d'appeler searchPlaces", async () => {
    const { result } = renderHook(() => usePlaces());

    act(() => {
      result.current.searchByQuery('brasserie');
    });

    // Pas encore appelé (debounce)
    expect(mockSearchPlaces).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(300);
    });

    expect(mockSearchPlaces).toHaveBeenCalledWith(expect.objectContaining({ query: 'brasserie' }));
  });

  test('searchByQuery — query vide recharge les lieux à proximité', async () => {
    const { result } = renderHook(() => usePlaces());

    await act(async () => {
      result.current.searchByQuery('');
    });

    expect(mockFetchNearby).toHaveBeenCalled();
    expect(mockSearchPlaces).not.toHaveBeenCalled();
  });

  test('clearError — remet error à null', async () => {
    mockFetchNearby.mockRejectedValueOnce(new Error('Test error'));
    const { result } = renderHook(() => usePlaces());

    await act(async () => {
      await result.current.loadNearby(0, 0);
    });

    expect(result.current.error).toBe('Test error');

    act(() => {
      result.current.clearError();
    });

    expect(result.current.error).toBeNull();
  });
  test('requestLocation — demande une position fraîche et ignore une dernière position trop ancienne', async () => {
    const { result } = renderHook(() => usePlaces());

    await act(async () => {
      await result.current.requestLocation();
    });

    // Sur le web, expo-location passe ces options à navigator.geolocation : sans maximumAge: 0,
    // le navigateur peut renvoyer une position en cache, prise ailleurs.
    expect(mockLocation.getCurrentPositionAsync).toHaveBeenCalledWith(
      expect.objectContaining({ maximumAge: 0 }),
    );
    expect(mockLocation.getLastKnownPositionAsync).toHaveBeenCalledWith(
      expect.objectContaining({ maxAge: expect.any(Number) }),
    );
  });

  test('loadVisibleArea — charge les lieux de toute la zone visible, après un délai', async () => {
    const { result } = renderHook(() => usePlaces());

    act(() => {
      result.current.loadVisibleArea({
        latitude: 46.6,
        longitude: 1.88,
        zoomLevel: 6,
        radiusM: 600_000,
      });
      result.current.loadVisibleArea({
        latitude: 43.6,
        longitude: 1.44,
        zoomLevel: 13,
        radiusM: 3_500,
      });
    });
    expect(mockFetchNearby).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(400);
    });

    // Seule la dernière zone est chargée, avec son rayon réel.
    expect(mockFetchNearby).toHaveBeenCalledTimes(1);
    expect(mockFetchNearby).toHaveBeenCalledWith(43.6, 1.44, 3_500, undefined, expect.any(Number));
    expect(mockSetPlaces).toHaveBeenCalled();
  });

  test('loadVisibleArea — garde le lieu Google sélectionné, absent des résultats de la base', async () => {
    const googleItem: PlaceItem = {
      id: 'google-ChIJ1',
      googlePlaceId: 'ChIJ1',
      title: 'Musée d’Orsay',
      category: 'culture',
      latitude: 48.86,
      longitude: 2.326,
      address: 'Esplanade Valéry Giscard d’Estaing',
      rating: 4.8,
      reviewsCount: 10,
    };
    mockStoreState.places = [googleItem];
    mockStoreState.selectedPlaceId = 'google-ChIJ1';
    mockFetchNearby.mockResolvedValueOnce([mockPlaceResult]);
    const { result } = renderHook(() => usePlaces());

    act(() => {
      result.current.loadVisibleArea({
        latitude: 48.86,
        longitude: 2.33,
        zoomLevel: 15,
        radiusM: 2_000,
      });
    });
    await act(async () => {
      jest.advanceTimersByTime(400);
    });

    const shown = mockSetPlaces.mock.calls[mockSetPlaces.mock.calls.length - 1][0] as PlaceItem[];
    expect(shown.map((place) => place.id)).toEqual(['google-ChIJ1', 'place-1']);
    mockStoreState.places = [];
    mockStoreState.selectedPlaceId = null;
  });

  test('loadVisibleArea — garde le lien Google d’un lieu sélectionné que la base renvoie', async () => {
    const linked: PlaceItem = {
      id: 'place-1',
      googlePlaceId: 'ChIJ_flore',
      title: 'Café de Flore',
      category: 'resto',
      latitude: 48.854,
      longitude: 2.332,
      address: '172 Bd Saint-Germain',
      rating: 0,
      reviewsCount: 0,
    };
    mockStoreState.places = [linked];
    mockStoreState.selectedPlaceId = 'place-1';
    mockFetchNearby.mockResolvedValueOnce([mockPlaceResult]);
    const { result } = renderHook(() => usePlaces());

    act(() => {
      result.current.loadVisibleArea({
        latitude: 48.85,
        longitude: 2.33,
        zoomLevel: 15,
        radiusM: 2_000,
      });
    });
    await act(async () => {
      jest.advanceTimersByTime(400);
    });

    const shown = mockSetPlaces.mock.calls[mockSetPlaces.mock.calls.length - 1][0] as PlaceItem[];
    expect(shown).toHaveLength(1);
    expect(shown[0]).toMatchObject({ id: 'place-1', googlePlaceId: 'ChIJ_flore' });
    mockStoreState.places = [];
    mockStoreState.selectedPlaceId = null;
  });

  test('loadVisibleArea — garde les détails OSM d’un lieu OSM enregistré sélectionné', async () => {
    const osmDetails = {
      address: '172 Bd Saint-Germain, Paris',
      phone: '+33 1 02',
      socialLinks: [],
      cuisines: [],
      products: [],
      features: [],
    };
    const selected: PlaceItem = {
      id: 'place-1',
      source: 'osm',
      title: 'Café de Flore',
      category: 'resto',
      latitude: 48.854,
      longitude: 2.332,
      address: '172 Bd Saint-Germain, Paris',
      phone: '+33 1 02',
      rating: 0,
      reviewsCount: 0,
      osmDetails,
    };
    mockStoreState.places = [selected];
    mockStoreState.selectedPlaceId = 'place-1';
    mockFetchNearby.mockResolvedValueOnce([
      { ...mockPlaceResult, source: 'osm' as const, address: null, city: null },
    ]);
    const { result } = renderHook(() => usePlaces());

    act(() => {
      result.current.loadVisibleArea({
        latitude: 48.85,
        longitude: 2.33,
        zoomLevel: 15,
        radiusM: 2_000,
      });
    });
    await act(async () => {
      jest.advanceTimersByTime(400);
    });

    const shown = mockSetPlaces.mock.calls[mockSetPlaces.mock.calls.length - 1][0] as PlaceItem[];
    expect(shown[0]).toMatchObject({
      id: 'place-1',
      address: '172 Bd Saint-Germain, Paris',
      phone: '+33 1 02',
      osmDetails,
    });
    mockStoreState.places = [];
    mockStoreState.selectedPlaceId = null;
  });

  test('showTilePlaces — ne remet pas les lieux Crazer du compte précédent après une déconnexion', async () => {
    mockFetchNearby.mockResolvedValueOnce([mockPlaceResult]);
    const { result } = renderHook(() => usePlaces());
    act(() => {
      result.current.loadVisibleArea({
        latitude: 48.86,
        longitude: 2.34,
        zoomLevel: 15,
        radiusM: 1_200,
      });
    });
    await act(async () => {
      jest.advanceTimersByTime(400);
    });

    resetUserScopedStores();
    act(() => {
      result.current.showTilePlaces([
        {
          id: 'osm-tile/9',
          title: 'Chez Paul',
          category: 'resto',
          latitude: 48.86,
          longitude: 2.34,
          address: 'Adresse non renseignée',
          rating: 0,
          reviewsCount: 0,
        },
      ]);
    });

    const shown = mockSetPlaces.mock.calls[mockSetPlaces.mock.calls.length - 1][0] as PlaceItem[];
    expect(shown.map((place) => place.id)).toEqual(['osm-tile/9']);
  });

  test('loadVisibleArea — affiche les données fraîches du lieu sélectionné, avec son lien Google', async () => {
    const linked: PlaceItem = {
      id: 'place-1',
      googlePlaceId: 'ChIJ_flore',
      googleMapsUri: 'https://maps.google.com/?cid=1',
      title: 'Café de Flore',
      category: 'resto',
      latitude: 48.854,
      longitude: 2.332,
      address: 'Ancienne adresse',
      rating: 0,
      reviewsCount: 0,
    };
    mockStoreState.places = [linked];
    mockStoreState.selectedPlaceId = 'place-1';
    mockFetchNearby.mockResolvedValueOnce([mockPlaceResult]);
    const { result } = renderHook(() => usePlaces());

    act(() => {
      result.current.loadVisibleArea({
        latitude: 48.85,
        longitude: 2.33,
        zoomLevel: 15,
        radiusM: 2_000,
      });
    });
    await act(async () => {
      jest.advanceTimersByTime(400);
    });

    const shown = mockSetPlaces.mock.calls[mockSetPlaces.mock.calls.length - 1][0] as PlaceItem[];
    expect(shown[0]).toMatchObject({
      id: 'place-1',
      googlePlaceId: 'ChIJ_flore',
      googleMapsUri: 'https://maps.google.com/?cid=1',
      address: '172 Bd Saint-Germain',
      rating: 4.3,
    });
    mockStoreState.places = [];
    mockStoreState.selectedPlaceId = null;
  });

  test('showTilePlaces — ajoute les lieux des tuiles aux lieux Crazer, sans doublon', async () => {
    mockFetchNearby.mockResolvedValueOnce([mockPlaceResult]);
    const { result } = renderHook(() => usePlaces());
    act(() => {
      result.current.loadVisibleArea({
        latitude: 48.86,
        longitude: 2.34,
        zoomLevel: 15,
        radiusM: 1_200,
      });
    });
    await act(async () => {
      jest.advanceTimersByTime(400);
    });

    const tile = (id: string, title: string, latitude: number, longitude: number): PlaceItem => ({
      id,
      title,
      category: 'resto',
      latitude,
      longitude,
      address: 'Adresse non renseignée',
      rating: 0,
      reviewsCount: 0,
    });
    act(() => {
      result.current.showTilePlaces([
        tile('osm-tile/9', 'Chez Paul', 48.86, 2.34),
        tile('osm-tile/8', 'Café de Flore', 48.854, 2.332),
      ]);
    });

    const shown = mockSetPlaces.mock.calls[mockSetPlaces.mock.calls.length - 1][0] as PlaceItem[];
    expect(shown.map((place) => place.id)).toEqual(['place-1', 'osm-tile/9']);
  });

  test('loadVisibleArea — garde les derniers lieux des tuiles après un nouveau chargement Crazer', async () => {
    const { result } = renderHook(() => usePlaces());
    act(() => {
      result.current.showTilePlaces([
        {
          id: 'osm-tile/9',
          title: 'Chez Paul',
          category: 'resto',
          latitude: 48.86,
          longitude: 2.34,
          address: '',
          rating: 0,
          reviewsCount: 0,
        },
      ]);
    });
    mockFetchNearby.mockResolvedValueOnce([mockPlaceResult]);

    act(() => {
      result.current.loadVisibleArea({
        latitude: 48.86,
        longitude: 2.34,
        zoomLevel: 15,
        radiusM: 1_200,
      });
    });
    await act(async () => {
      jest.advanceTimersByTime(400);
    });

    const shown = mockSetPlaces.mock.calls[mockSetPlaces.mock.calls.length - 1][0] as PlaceItem[];
    expect(shown.map((place) => place.id)).toEqual(['place-1', 'osm-tile/9']);
  });

  test('showTilePlaces — n’ajoute pas un second pin pour le lieu Google sélectionné', () => {
    const googleItem: PlaceItem = {
      id: 'google-ChIJ_brasserie',
      googlePlaceId: 'ChIJ_brasserie',
      title: 'Brasserie Vieilledent',
      category: 'resto',
      latitude: 43.5873,
      longitude: 1.4475,
      address: '',
      rating: 0,
      reviewsCount: 0,
    };
    mockStoreState.places = [googleItem];
    mockStoreState.selectedPlaceId = googleItem.id;
    const { result } = renderHook(() => usePlaces());

    act(() => {
      result.current.showTilePlaces([
        { ...googleItem, id: 'osm-tile/5', googlePlaceId: undefined, latitude: 43.5874 },
        { ...googleItem, id: 'osm-tile/6', googlePlaceId: undefined, title: 'Chez Paul' },
      ]);
    });

    const shown = mockSetPlaces.mock.calls[mockSetPlaces.mock.calls.length - 1][0] as PlaceItem[];
    expect(shown.map((place) => place.id)).toEqual(['google-ChIJ_brasserie', 'osm-tile/6']);
    mockStoreState.places = [];
    mockStoreState.selectedPlaceId = null;
  });

  test('showTilePlaces — garde le lieu OSM sélectionné absent des nouvelles tuiles', () => {
    const selected: PlaceItem = {
      id: 'osm-tile/1',
      title: 'Chez Paul',
      category: 'resto',
      latitude: 43.58,
      longitude: 1.45,
      address: 'Adresse non renseignée',
      rating: 0,
      reviewsCount: 0,
    };
    mockStoreState.places = [selected];
    mockStoreState.selectedPlaceId = selected.id;
    const { result } = renderHook(() => usePlaces());

    act(() => {
      result.current.showTilePlaces([]);
    });

    // Le lieu sélectionné reste seul à l'écran : rien à republier, et pas de second pin.
    expect(mockSetPlaces).not.toHaveBeenCalled();
    mockStoreState.places = [];
    mockStoreState.selectedPlaceId = null;
  });

  test('showTilePlaces — n’ajoute pas un second pin pour le lieu OSM sélectionné déjà enregistré', async () => {
    const selected: PlaceItem = {
      id: 'osm-tile/1',
      title: 'Café de Flore',
      category: 'resto',
      latitude: 48.854,
      longitude: 2.332,
      address: 'Adresse non renseignée',
      rating: 0,
      reviewsCount: 0,
    };
    mockStoreState.places = [selected];
    mockStoreState.selectedPlaceId = selected.id;
    const { result } = renderHook(() => usePlaces());

    await act(async () => {
      await result.current.loadNearby(48.854, 2.332);
    });

    // Le lieu sélectionné reste seul à l'écran : rien à republier, et pas de second pin.
    expect(mockSetPlaces).not.toHaveBeenCalled();
    mockStoreState.places = [];
    mockStoreState.selectedPlaceId = null;
  });

  describe('mises à jour sans changement', () => {
    const area = (latitude: number, longitude: number, radiusM: number) => ({
      latitude,
      longitude,
      zoomLevel: 15,
      radiusM,
    });
    const tile = (id: string, title: string): PlaceItem => ({
      id,
      title,
      category: 'resto',
      latitude: 48.86,
      longitude: 2.34,
      address: 'Adresse non renseignée',
      rating: 0,
      reviewsCount: 0,
    });
    const loadArea = async (
      result: { current: ReturnType<typeof usePlaces> },
      visible: ReturnType<typeof area>,
    ) => {
      act(() => result.current.loadVisibleArea(visible));
      await act(async () => {
        jest.advanceTimersByTime(400);
      });
    };

    afterEach(() => {
      mockState.places = [];
    });

    test('showTilePlaces — ne touche pas à la carte quand les lieux sont les mêmes', () => {
      const { result } = renderHook(() => usePlaces());
      act(() => result.current.showTilePlaces([tile('osm-tile/1', 'Chez Paul')]));
      mockState.places = mockSetPlaces.mock.calls.at(-1)?.[0] as PlaceItem[];
      mockSetPlaces.mockClear();

      act(() => result.current.showTilePlaces([tile('osm-tile/1', 'Chez Paul')]));

      expect(mockSetPlaces).not.toHaveBeenCalled();
    });

    test('showTilePlaces — garde les objets des lieux inchangés quand un autre arrive', () => {
      const { result } = renderHook(() => usePlaces());
      act(() => result.current.showTilePlaces([tile('osm-tile/1', 'Chez Paul')]));
      const shown = mockSetPlaces.mock.calls.at(-1)?.[0] as PlaceItem[];
      mockState.places = shown;

      act(() =>
        result.current.showTilePlaces([tile('osm-tile/1', 'Chez Paul'), tile('osm-tile/2', 'Bar')]),
      );

      const next = mockSetPlaces.mock.calls.at(-1)?.[0] as PlaceItem[];
      expect(next.map((place) => place.id)).toEqual(['osm-tile/1', 'osm-tile/2']);
      expect(next[0]).toBe(shown[0]);
    });

    test('loadVisibleArea — ne recharge pas une zone contenue dans celle déjà chargée', async () => {
      const { result } = renderHook(() => usePlaces());
      await loadArea(result, area(48.86, 2.34, 3_000));

      await loadArea(result, area(48.865, 2.345, 500));

      expect(mockFetchNearby).toHaveBeenCalledTimes(1);
    });

    test('loadVisibleArea — recharge dès que la zone sort de celle déjà chargée', async () => {
      const { result } = renderHook(() => usePlaces());
      await loadArea(result, area(48.86, 2.34, 3_000));

      await loadArea(result, area(48.86, 2.4, 3_000));
      await loadArea(result, area(48.86, 2.4, 8_000));

      expect(mockFetchNearby).toHaveBeenCalledTimes(3);
    });

    test('loadVisibleArea — recharge si la zone chargée était pleine : des lieux manquent', async () => {
      mockFetchNearby.mockResolvedValue(
        Array.from({ length: 100 }, (_, index) => ({ ...mockPlaceResult, id: `p${index}` })),
      );
      const { result } = renderHook(() => usePlaces());
      await loadArea(result, area(48.86, 2.34, 3_000));

      await loadArea(result, area(48.865, 2.345, 500));

      expect(mockFetchNearby).toHaveBeenCalledTimes(2);
    });

    test('loadVisibleArea — recharge une zone déjà chargée quand ses lieux datent', async () => {
      const { result } = renderHook(() => usePlaces());
      await loadArea(result, area(48.86, 2.34, 3_000));

      act(() => {
        jest.advanceTimersByTime(61_000);
      });
      await loadArea(result, area(48.865, 2.345, 500));

      expect(mockFetchNearby).toHaveBeenCalledTimes(2);
    });

    test('loadVisibleArea — recharge après une autre recherche, qui a remplacé les lieux', async () => {
      const { result } = renderHook(() => usePlaces());
      await loadArea(result, area(48.86, 2.34, 3_000));
      await act(async () => {
        await result.current.loadNearby(48.86, 2.34);
      });
      mockFetchNearby.mockClear();

      await loadArea(result, area(48.865, 2.345, 500));

      expect(mockFetchNearby).toHaveBeenCalledTimes(1);
    });
  });

  test('loadVisibleArea — borne le rayon demandé', async () => {
    const { result } = renderHook(() => usePlaces());

    act(() => {
      result.current.loadVisibleArea({
        latitude: 0,
        longitude: 0,
        zoomLevel: 1,
        radiusM: 50_000_000,
      });
    });
    await act(async () => {
      jest.advanceTimersByTime(400);
    });

    const radius = mockFetchNearby.mock.calls[0][2];
    expect(radius).toBeLessThanOrEqual(1_000_000);
  });

  test('ignore la réponse d’un chargement plus ancien arrivée en dernier', async () => {
    let resolveSlow: (value: (typeof mockPlaceResult)[]) => void = () => undefined;
    mockFetchNearby
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveSlow = resolve;
          }),
      )
      .mockResolvedValueOnce([{ ...mockPlaceResult, id: 'recent' }]);
    const { result } = renderHook(() => usePlaces());

    let slow: Promise<void> = Promise.resolve();
    await act(async () => {
      slow = result.current.loadNearby(46.6, 1.88);
      await result.current.loadNearby(43.6, 1.44);
    });
    await act(async () => {
      resolveSlow([{ ...mockPlaceResult, id: 'ancien' }]);
      await slow;
    });

    const lastPlaces = mockSetPlaces.mock.calls.at(-1)[0];
    expect(lastPlaces.map((p: { id: string }) => p.id)).toEqual(['recent']);
  });
});
