import React from 'react';
import { render, fireEvent, act, waitFor } from '@testing-library/react-native';
import { MapHeaderSearch } from '../components/MapHeaderSearch';
import { PlaceSearchError } from '../services/placeSearch';
import { searchPlaces } from '../services/placeService';
import { getPlaceSearchProvider } from '../services/placeSearch';
import { useMapStore } from '../store/useMapStore';
import { PlaceItem } from '../types/carte';
import { PlaceSearchHit } from '../types/placeSearch';

jest.mock('../services/placeService', () => ({
  ...jest.requireActual('../services/placeService'),
  searchPlaces: jest.fn(),
}));
jest.mock('../services/placeSearch', () => ({
  ...jest.requireActual('../services/placeSearch'),
  getPlaceSearchProvider: jest.fn(),
}));

const mockSearchPlaces = searchPlaces as jest.Mock;
const mockProvider = getPlaceSearchProvider as jest.Mock;
const providerSearch = jest.fn();

const vieilledent: PlaceItem = {
  id: 'osm-tile/18567387531',
  title: 'Brasserie Vieilledent',
  category: 'resto',
  latitude: 43.5751,
  longitude: 1.4517,
  address: '30 Avenue Jules Julien, 31400 Toulouse',
  rating: 0,
  reviewsCount: 0,
};
const vieilledentHit: PlaceSearchHit = { kind: 'place', place: vieilledent };
const toulouseHit: PlaceSearchHit = {
  kind: 'area',
  key: 'relation/35738',
  name: 'Toulouse',
  subtitle: 'Occitanie',
  latitude: 43.6045,
  longitude: 1.4442,
};

const PLACEHOLDER = /Rechercher un lieu/i;

describe('MapHeaderSearch', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useMapStore.setState({ places: [], selectedPlaceId: null, searchQuery: '' });
    mockSearchPlaces.mockResolvedValue([]);
    providerSearch.mockResolvedValue([]);
    mockProvider.mockReturnValue({ id: 'fake', search: providerSearch });
  });

  test('renders the search bar and the categories', () => {
    const { getByPlaceholderText, getByText } = render(<MapHeaderSearch />);

    expect(getByPlaceholderText(PLACEHOLDER)).toBeTruthy();
    expect(getByText('Tous')).toBeTruthy();
    expect(getByText('Restos')).toBeTruthy();
    expect(getByText('Bars')).toBeTruthy();
  });

  test('searches Crazer and the OSM provider, never Google', async () => {
    const fetchSpy = jest.spyOn(global, 'fetch');
    providerSearch.mockResolvedValue([vieilledentHit]);

    const { getByPlaceholderText, findByText, getByTestId } = render(<MapHeaderSearch />);
    fireEvent.changeText(getByPlaceholderText(PLACEHOLDER), 'vieilledent');

    expect(await findByText('Brasserie Vieilledent')).toBeTruthy();
    expect(mockSearchPlaces).toHaveBeenCalledWith(
      expect.objectContaining({ query: 'vieilledent' }),
    );
    expect(providerSearch).toHaveBeenCalledWith(
      'vieilledent',
      expect.objectContaining({ latitude: expect.any(Number) }),
      expect.any(AbortSignal),
    );
    expect(getByTestId('search-osm-attribution')).toBeTruthy();
    expect(fetchSpy.mock.calls.some(([url]) => String(url).includes('googleapis'))).toBe(false);
    fetchSpy.mockRestore();
  });

  test('shows the places already on the map and the Crazer ones, without duplicates', async () => {
    useMapStore.setState({ places: [vieilledent] });
    providerSearch.mockResolvedValue([vieilledentHit]);

    const { getByPlaceholderText, findAllByText } = render(<MapHeaderSearch />);
    fireEvent.changeText(getByPlaceholderText(PLACEHOLDER), 'vieilledent');

    expect(await findAllByText('Brasserie Vieilledent')).toHaveLength(1);
  });

  test('choosing a place missing from the map adds it, selects it, centres the map and closes the list', async () => {
    providerSearch.mockResolvedValue([vieilledentHit]);
    const onSelectPlace = jest.fn();

    const { getByPlaceholderText, findByText, queryByTestId } = render(
      <MapHeaderSearch onSelectPlace={onSelectPlace} />,
    );
    fireEvent.changeText(getByPlaceholderText(PLACEHOLDER), 'vieilledent');
    const result = await findByText('Brasserie Vieilledent');
    await act(async () => {
      fireEvent.press(result);
    });

    const state = useMapStore.getState();
    expect(state.selectedPlaceId).toBe('osm-tile/18567387531');
    expect(state.places.map((place) => place.id)).toEqual(['osm-tile/18567387531']);
    expect(state.centerRegion).toMatchObject({ latitude: 43.5751, longitude: 1.4517 });
    expect(onSelectPlace).toHaveBeenCalledWith(vieilledent);
    expect(queryByTestId('autocomplete-dropdown')).toBeNull();
  });

  test('choosing the same place under another id selects the pin already on the map: one pin', async () => {
    const onMap: PlaceItem = { ...vieilledent, id: 'b1111111-1111-1111-1111-111111111111' };
    useMapStore.setState({ places: [onMap] });
    providerSearch.mockResolvedValue([vieilledentHit]);

    const { getByPlaceholderText, findByText } = render(<MapHeaderSearch />);
    fireEvent.changeText(getByPlaceholderText(PLACEHOLDER), 'vieilledent');
    const result = await findByText('Brasserie Vieilledent');
    await act(async () => {
      fireEvent.press(result);
    });

    expect(useMapStore.getState().selectedPlaceId).toBe(onMap.id);
    expect(useMapStore.getState().places).toHaveLength(1);
  });

  test('choosing a town moves the map without selecting a place', async () => {
    providerSearch.mockResolvedValue([toulouseHit]);
    useMapStore.setState({ selectedPlaceId: 'x' });

    const { getByPlaceholderText, findByText } = render(<MapHeaderSearch />);
    fireEvent.changeText(getByPlaceholderText(PLACEHOLDER), 'toulouse');
    const result = await findByText('Toulouse');
    await act(async () => {
      fireEvent.press(result);
    });

    const state = useMapStore.getState();
    expect(state.selectedPlaceId).toBeNull();
    expect(state.places).toEqual([]);
    expect(state.centerRegion).toMatchObject({ latitude: 43.6045, longitude: 1.4442 });
  });

  test('shows what Crazer found when the OSM provider is down', async () => {
    mockSearchPlaces.mockResolvedValue([
      {
        id: 'b2222222-2222-2222-2222-222222222222',
        name: 'Bar Crazer',
        category: 'bar',
        latitude: 43.6,
        longitude: 1.44,
        address: '1 rue X',
        city: 'Toulouse',
        rating: null,
        reviews_count: 0,
        price_range: null,
        images: [],
        tags: [],
        source: 'custom',
        distance_m: 10,
      },
    ]);
    providerSearch.mockRejectedValue(new PlaceSearchError('down'));

    const { getByPlaceholderText, findByText, queryByTestId } = render(<MapHeaderSearch />);
    fireEvent.changeText(getByPlaceholderText(PLACEHOLDER), 'bar');

    expect(await findByText('Bar Crazer')).toBeTruthy();
    expect(queryByTestId('map-search-error')).toBeNull();
  });

  test('shows a message when nothing answers', async () => {
    mockSearchPlaces.mockRejectedValue(new Error('offline'));
    providerSearch.mockRejectedValue(new PlaceSearchError('down'));

    const { getByPlaceholderText, findByTestId } = render(<MapHeaderSearch />);
    fireEvent.changeText(getByPlaceholderText(PLACEHOLDER), 'vieilledent');

    const error = await findByTestId('map-search-error');
    expect(error.props.children).toMatch(/Recherche indisponible/);
  });

  test('remembers a search already made and waits for 2 characters', async () => {
    providerSearch.mockResolvedValue([vieilledentHit]);
    const { getByPlaceholderText, findByText } = render(<MapHeaderSearch />);
    const input = getByPlaceholderText(PLACEHOLDER);

    fireEvent.changeText(input, 'v');
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 400));
    });
    expect(providerSearch).not.toHaveBeenCalled();

    fireEvent.changeText(input, 'vieilledent');
    await findByText('Brasserie Vieilledent');
    fireEvent.changeText(input, '');
    fireEvent.changeText(input, 'vieilledent');
    await findByText('Brasserie Vieilledent');
    await waitFor(() => expect(providerSearch).toHaveBeenCalledTimes(1));
  });

  test('does not reuse the results of a text searched on another part of the map', async () => {
    providerSearch.mockResolvedValue([vieilledentHit]);
    useMapStore.setState({ centerRegion: { latitude: 48.85, longitude: 2.35, zoomLevel: 12 } });
    const { getByPlaceholderText, findByText } = render(<MapHeaderSearch />);
    const input = getByPlaceholderText(PLACEHOLDER);

    fireEvent.changeText(input, 'vieilledent');
    await findByText('Brasserie Vieilledent');
    expect(providerSearch).toHaveBeenCalledTimes(1);

    act(() => {
      useMapStore.setState({ centerRegion: { latitude: 43.6, longitude: 1.44, zoomLevel: 12 } });
    });
    fireEvent.changeText(input, '');
    fireEvent.changeText(input, 'vieilledent');
    await waitFor(() => expect(providerSearch).toHaveBeenCalledTimes(2));
    expect(providerSearch).toHaveBeenLastCalledWith(
      'vieilledent',
      { latitude: 43.6, longitude: 1.44, zoomLevel: 12 },
      expect.any(AbortSignal),
    );
  });
  test('searches around the map centre rounded to 2 decimals, and reuses the answer within the same area', async () => {
    providerSearch.mockResolvedValue([vieilledentHit]);
    useMapStore.setState({
      centerRegion: { latitude: 43.604652, longitude: 1.444209, zoomLevel: 12 },
    });
    const { getByPlaceholderText, findByText } = render(<MapHeaderSearch />);
    const input = getByPlaceholderText(PLACEHOLDER);

    fireEvent.changeText(input, 'vieilledent');
    await findByText('Brasserie Vieilledent');

    expect(providerSearch).toHaveBeenLastCalledWith(
      'vieilledent',
      { latitude: 43.6, longitude: 1.44, zoomLevel: 12 },
      expect.any(AbortSignal),
    );
    expect(mockSearchPlaces).toHaveBeenLastCalledWith(
      expect.objectContaining({ lat: 43.6, lng: 1.44 }),
    );

    act(() => {
      useMapStore.setState({
        centerRegion: { latitude: 43.601, longitude: 1.4449, zoomLevel: 12 },
      });
    });
    fireEvent.changeText(input, '');
    fireEvent.changeText(input, 'vieilledent');
    await findByText('Brasserie Vieilledent');
    expect(providerSearch).toHaveBeenCalledTimes(1);

    act(() => {
      useMapStore.setState({
        centerRegion: { latitude: 43.62, longitude: 1.4449, zoomLevel: 12 },
      });
    });
    fireEvent.changeText(input, '');
    fireEvent.changeText(input, 'vieilledent');
    await waitFor(() => expect(providerSearch).toHaveBeenCalledTimes(2));
    expect(providerSearch).toHaveBeenLastCalledWith(
      'vieilledent',
      { latitude: 43.62, longitude: 1.44, zoomLevel: 12 },
      expect.any(AbortSignal),
    );
  });
});
