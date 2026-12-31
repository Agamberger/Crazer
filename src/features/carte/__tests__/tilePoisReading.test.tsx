import React from 'react';
import { View } from 'react-native';
import { act, render, renderHook, waitFor } from '@testing-library/react-native';
import { NativeMapLibreView } from '../components/NativeMapLibreView';
import { useOsmPlaceDetails } from '../hooks/useOsmPlaceDetails';
import * as osmService from '../services/osmPlacesService';
import { useMapStore } from '../store/useMapStore';
import { PlaceItem } from '../types/carte';

const mockMap = {
  getZoom: jest.fn<Promise<number>, []>(),
  queryRenderedFeatures: jest.fn<Promise<unknown[]>, [{ layers: string[] }]>(),
};
let mockMapProps: Record<string, unknown> = {};
const mockLayerProps: Record<string, unknown>[] = [];

jest.mock('../utils/mapLibreModule', () => {
  const ReactModule: typeof React = jest.requireActual('react');
  const { View: MockView } = jest.requireActual('react-native');
  const MapLibreMap = ReactModule.forwardRef(
    (props: Record<string, unknown> & { children?: React.ReactNode }, ref: React.Ref<unknown>) => {
      mockMapProps = props;
      ReactModule.useImperativeHandle(ref, () => mockMap);
      return ReactModule.createElement(MockView, null, props.children);
    },
  );
  return {
    isMapLibreAvailable: true,
    MapLibreMap,
    MapLibreCamera: MockView,
    MapLibreMarker: MockView,
    MapLibreLayer: (props: Record<string, unknown>) => {
      mockLayerProps.push(props);
      return null;
    },
  };
});

jest.mock('../services/osmPlacesService', () => ({
  ...jest.requireActual('../services/osmPlacesService'),
  fetchOsmPlaceDetails: jest.fn(),
}));

const renderNative = (onTilePlaces: jest.Mock) =>
  render(
    <View>
      <NativeMapLibreView
        mapStyle="https://tiles.openfreemap.org/styles/dark"
        center={{ latitude: 43.6, longitude: 1.44, zoomLevel: 15 }}
        centerVersion={0}
        userLocation={null}
        places={[]}
        selectedPlaceId={null}
        onSelectPlace={jest.fn()}
        onTilePlaces={onTilePlaces}
      />
    </View>,
  );

describe('NativeMapLibreView — tile places', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockLayerProps.length = 0;
  });
  afterEach(() => jest.useRealTimers());

  it('adds the invisible layer that loads the tile places', () => {
    renderNative(jest.fn());
    expect(mockLayerProps[0]).toMatchObject({
      id: 'crazer-tile-pois',
      type: 'circle',
      source: 'openmaptiles',
      'source-layer': 'poi',
      minzoom: 14,
    });
  });

  it('reports the zoom of the map after a camera move', async () => {
    mockMap.getZoom.mockResolvedValue(18);
    mockMap.queryRenderedFeatures.mockResolvedValue([]);
    const onZoomChange = jest.fn();
    render(
      <NativeMapLibreView
        mapStyle="https://tiles.openfreemap.org/styles/dark"
        center={{ latitude: 43.6, longitude: 1.44, zoomLevel: 15 }}
        centerVersion={0}
        userLocation={null}
        places={[]}
        selectedPlaceId={null}
        onSelectPlace={jest.fn()}
        onZoomChange={onZoomChange}
      />,
    );

    await act(async () => {
      (mockMapProps.onRegionDidChange as () => void)();
      jest.advanceTimersByTime(400);
    });

    await waitFor(() => expect(onZoomChange).toHaveBeenCalledWith(18));
  });

  it('reads the rendered tile places after a camera move', async () => {
    mockMap.getZoom.mockResolvedValue(15);
    mockMap.queryRenderedFeatures.mockResolvedValue([
      {
        id: 7,
        properties: { name: 'Le Pub', class: 'beer', subclass: 'pub' },
        geometry: { type: 'Point', coordinates: [1.44, 43.6] },
      },
      {
        properties: { name: 'Banque', subclass: 'bank' },
        geometry: { type: 'Point', coordinates: [1, 2] },
      },
    ]);
    const onTilePlaces = jest.fn();
    renderNative(onTilePlaces);

    await act(async () => {
      (mockMapProps.onRegionDidChange as () => void)();
      await jest.advanceTimersByTimeAsync(400);
    });

    expect(mockMap.queryRenderedFeatures).toHaveBeenCalledWith({ layers: ['crazer-tile-pois'] });
    expect(onTilePlaces).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'osm-tile/7', title: 'Le Pub', category: 'bar' }),
    ]);
  });

  it('ignores a tile read that answers after a newer one', async () => {
    const feature = (id: number, name: string) => ({
      id,
      properties: { name, subclass: 'pub' },
      geometry: { type: 'Point', coordinates: [1.44, 43.6] },
    });
    let answerFirstRead: (features: unknown[]) => void = () => undefined;
    mockMap.getZoom.mockResolvedValue(15);
    mockMap.queryRenderedFeatures
      .mockImplementationOnce(() => new Promise((resolve) => (answerFirstRead = resolve)))
      .mockResolvedValueOnce([feature(2, 'Nouveau')]);
    const onTilePlaces = jest.fn();
    renderNative(onTilePlaces);
    const moveCamera = mockMapProps.onRegionDidChange as () => void;

    await act(async () => {
      moveCamera();
      await jest.advanceTimersByTimeAsync(400);
      moveCamera();
      await jest.advanceTimersByTimeAsync(400);
    });
    await act(async () => {
      answerFirstRead([feature(1, 'Ancien')]);
      await Promise.resolve();
    });

    expect(onTilePlaces).toHaveBeenCalledTimes(1);
    expect(onTilePlaces).toHaveBeenLastCalledWith([expect.objectContaining({ id: 'osm-tile/2' })]);
  });

  it('clears the tile places when the map is zoomed out', async () => {
    mockMap.getZoom.mockResolvedValue(10);
    const onTilePlaces = jest.fn();
    renderNative(onTilePlaces);

    await act(async () => {
      (mockMapProps.onRegionDidChange as () => void)();
      await jest.advanceTimersByTimeAsync(400);
    });

    expect(onTilePlaces).toHaveBeenCalledWith([]);
    expect(mockMap.queryRenderedFeatures).not.toHaveBeenCalled();
  });
});

describe('useOsmPlaceDetails', () => {
  const fetchDetails = osmService.fetchOsmPlaceDetails as jest.Mock;
  const tilePlace: PlaceItem = {
    id: 'osm-tile/1',
    title: 'Le Comptoir',
    category: 'resto',
    latitude: 48.86,
    longitude: 2.35,
    address: 'Adresse non renseignée',
    rating: 0,
    reviewsCount: 0,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    useMapStore.setState({ places: [tilePlace] });
  });

  it('completes a tile place with its OSM address, hours and contact', async () => {
    const details = {
      address: '12 Rue X, 75001 Paris',
      openingHours: ['Mo-Sa 12:00-23:00'],
      phone: '+33 1 02',
      socialLinks: [],
      cuisines: [],
      products: [],
      features: ['outdoor_seating'],
    };
    fetchDetails.mockResolvedValue(details);

    const { result } = renderHook(() => useOsmPlaceDetails(tilePlace));

    await waitFor(() => expect(result.current).toBe('ready'));
    expect(fetchDetails).toHaveBeenCalledWith('osm-tile/1', 'Le Comptoir', 48.86, 2.35);
    expect(useMapStore.getState().places[0]).toMatchObject({
      address: '12 Rue X, 75001 Paris',
      openingHours: ['Mo-Sa 12:00-23:00'],
      phone: '+33 1 02',
      osmDetails: details,
    });
  });

  it('stays ready once the details are applied to the place read from the store', async () => {
    fetchDetails.mockResolvedValue({
      address: '12 Rue X, 75001 Paris',
      socialLinks: [],
      cuisines: [],
      products: [],
      features: [],
    });

    const { result } = renderHook(() =>
      useOsmPlaceDetails(useMapStore((state) => state.places[0] ?? null)),
    );

    await waitFor(() =>
      expect(useMapStore.getState().places[0].address).toBe('12 Rue X, 75001 Paris'),
    );
    expect(result.current).toBe('ready');
  });

  it('completes a saved OSM place (its row only keeps name and position) by name and position', async () => {
    const savedOsmPlace: PlaceItem = { ...tilePlace, id: 'uuid-1', source: 'osm' };
    useMapStore.setState({ places: [savedOsmPlace] });
    fetchDetails.mockResolvedValue({
      address: '12 Rue X, 75001 Paris',
      phone: '+33 1 02',
      socialLinks: [],
      cuisines: [],
      products: [],
      features: [],
    });

    const { result } = renderHook(() => useOsmPlaceDetails(savedOsmPlace));

    await waitFor(() => expect(result.current).toBe('ready'));
    expect(fetchDetails).toHaveBeenCalledWith('uuid-1', 'Le Comptoir', 48.86, 2.35);
    expect(useMapStore.getState().places[0]).toMatchObject({
      id: 'uuid-1',
      address: '12 Rue X, 75001 Paris',
      phone: '+33 1 02',
    });
  });

  it('looks a saved OSM place up by its OSM element, not by its name', async () => {
    const savedOsmPlace: PlaceItem = {
      ...tilePlace,
      id: 'uuid-1',
      source: 'osm',
      osmTileId: 'osm-tile/18567387531',
    };
    useMapStore.setState({ places: [savedOsmPlace] });
    fetchDetails.mockResolvedValue({
      address: '12 Rue X, 75001 Paris',
      socialLinks: [],
      cuisines: [],
      products: [],
      features: [],
    });

    const { result } = renderHook(() => useOsmPlaceDetails(savedOsmPlace));

    await waitFor(() => expect(result.current).toBe('ready'));
    expect(fetchDetails).toHaveBeenCalledWith('osm-tile/18567387531', 'Le Comptoir', 48.86, 2.35);
    expect(useMapStore.getState().places[0]).toMatchObject({
      id: 'uuid-1',
      address: '12 Rue X, 75001 Paris',
    });
  });

  it('does nothing for a place that already has its details or is not an OSM place', () => {
    const osmDetails = { socialLinks: [], cuisines: [], products: [], features: [] };
    renderHook(() => useOsmPlaceDetails({ ...tilePlace, address: '12 Rue X', osmDetails }));
    renderHook(() => useOsmPlaceDetails({ ...tilePlace, id: 'uuid-1' }));
    renderHook(() => useOsmPlaceDetails({ ...tilePlace, id: 'uuid-2', source: 'custom' }));
    renderHook(() => useOsmPlaceDetails(null));
    expect(fetchDetails).not.toHaveBeenCalled();
  });

  it('reports the details as unavailable when Overpass fails or knows nothing', async () => {
    fetchDetails.mockRejectedValueOnce(new Error('overloaded'));
    const { result } = renderHook(() => useOsmPlaceDetails(tilePlace));
    await waitFor(() => expect(result.current).toBe('unavailable'));
    expect(useMapStore.getState().places[0].address).toBe('Adresse non renseignée');
  });
});
