import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { NativeMapLibreView } from '../components/NativeMapLibreView';
import { MapRegion, PlaceItem } from '../types/carte';

const mockFlyTo = jest.fn();
jest.mock('../utils/mapLibreModule', () => {
  const { useImperativeHandle } = jest.requireActual<typeof React>('react');
  const actual = jest.requireActual('../utils/mapLibreModule');
  const Camera = ({ ref, ...props }: { ref: React.Ref<unknown> }) => {
    useImperativeHandle(ref, () => ({ flyTo: mockFlyTo }));
    return <actual.MapLibreCamera {...props} />;
  };
  return { ...actual, MapLibreCamera: Camera };
});

const center: MapRegion = { latitude: 48.85, longitude: 2.35, zoomLevel: 12 };

const places: PlaceItem[] = [
  {
    id: 'p1',
    title: 'Le Bar',
    category: 'bar',
    latitude: 48.86,
    longitude: 2.34,
    address: 'Paris',
    rating: 0,
    reviewsCount: 0,
  },
  {
    id: 'p2',
    title: 'Le Resto',
    category: 'resto',
    latitude: 48.87,
    longitude: 2.33,
    address: 'Paris',
    rating: 0,
    reviewsCount: 0,
  },
];

const renderMap = (props: Partial<React.ComponentProps<typeof NativeMapLibreView>> = {}) =>
  render(
    <NativeMapLibreView
      mapStyle="https://example.com/style.json"
      center={center}
      centerVersion={0}
      userLocation={null}
      places={places}
      selectedPlaceId={null}
      onSelectPlace={jest.fn()}
      {...props}
    />,
  );

describe('NativeMapLibreView', () => {
  it('passes the style URL and centres the camera on the region', () => {
    const { getByTestId } = renderMap();

    expect(getByTestId('maplibre-map-view').props.mapStyle).toBe('https://example.com/style.json');
    const camera = getByTestId('maplibre-camera');
    expect(camera.props.centerCoordinate).toEqual([2.35, 48.85]);
    expect(camera.props.zoomLevel).toBe(12);
  });

  it('comes back to the same centre when it is asked for again', () => {
    mockFlyTo.mockClear();
    const { rerender } = renderMap();
    const mapAt = (region: MapRegion, centerVersion: number) => (
      <NativeMapLibreView
        mapStyle="https://example.com/style.json"
        center={region}
        centerVersion={centerVersion}
        userLocation={null}
        places={places}
        selectedPlaceId={null}
        onSelectPlace={jest.fn()}
      />
    );
    rerender(mapAt({ ...center }, 0));
    // Another centre: the camera follows its props.
    rerender(mapAt({ ...center, latitude: 45 }, 1));
    expect(mockFlyTo).not.toHaveBeenCalled();
    rerender(mapAt({ ...center, latitude: 45 }, 2));
    expect(mockFlyTo).toHaveBeenCalledTimes(1);
    expect(mockFlyTo).toHaveBeenCalledWith(expect.objectContaining({ center: [2.35, 45] }));
  });

  it('says when the user moves the map, not when the app does', () => {
    const onUserMove = jest.fn();
    const { getByTestId } = renderMap({ onUserMove });
    const move = (userInteraction: boolean) =>
      fireEvent(getByTestId('maplibre-map-view'), 'regionWillChange', {
        nativeEvent: { userInteraction },
      });
    move(false);
    expect(onUserMove).not.toHaveBeenCalled();
    move(true);
    expect(onUserMove).toHaveBeenCalledTimes(1);
  });

  it('renders one marker per place and forwards the selected place', () => {
    const onSelectPlace = jest.fn();
    const { getByLabelText, queryByLabelText } = renderMap({
      onSelectPlace,
      center: { ...center, zoomLevel: 15 },
    });

    expect(queryByLabelText('Votre position')).toBeNull();
    fireEvent.press(getByLabelText('Sélectionner Le Resto'));
    expect(onSelectPlace).toHaveBeenCalledWith(places[1]);
  });

  it('shows the user position when it is known', () => {
    const { getByLabelText } = renderMap({ userLocation: { latitude: 48.8, longitude: 2.3 } });

    expect(getByLabelText('Votre position')).toBeTruthy();
  });

  it('hides the pins below the neighbourhood zoom, except the selected place', () => {
    const { getByTestId } = renderMap({ selectedPlaceId: 'p2' });

    const hidden = { includeHiddenElements: true };
    expect(getByTestId('native-place-marker-p1', hidden).props.accessibilityElementsHidden).toBe(
      true,
    );
    expect(getByTestId('native-place-marker-p2', hidden).props.accessibilityElementsHidden).toBe(
      false,
    );
  });
});
