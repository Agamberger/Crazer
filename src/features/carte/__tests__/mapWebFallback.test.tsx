import React from 'react';
import { Platform } from 'react-native';
import { act, render } from '@testing-library/react-native';
import { useThemeStore } from '@/shared/theme';
import { MapViewComponent } from '../components/MapViewComponent';
import { PlaceItem } from '../types/carte';

const place: PlaceItem = {
  id: 'place-1',
  title: 'Pizza Mama',
  category: 'resto',
  latitude: 48.8566,
  longitude: 2.3522,
  address: '12 Rue de Rivoli, Paris',
  rating: 4.8,
  reviewsCount: 140,
};

/**
 * Sur le web, `react-native-webview` n'a pas d'implémentation et MapLibre est natif :
 * la carte doit retomber sur Leaflet + OpenStreetMap dans une <iframe>.
 */
describe('MapViewComponent — fallback web', () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'web');
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const mountWithFrame = (onRegionChange: jest.Mock) => {
    const frameWindow = { postMessage: jest.fn() };
    let messageHandler: (event: { source: unknown; data: unknown }) => void = () => undefined;
    // L'environnement de test n'a pas d'API d'événements DOM sur `window`.
    Object.assign(window, {
      addEventListener: (type: string, handler: typeof messageHandler) => {
        if (type === 'message') messageHandler = handler;
      },
      removeEventListener: () => undefined,
    });
    const utils = render(
      <MapViewComponent
        places={[place]}
        onSelectPlace={jest.fn()}
        onRegionChange={onRegionChange}
      />,
      {
        createNodeMock: (element) =>
          element.type === 'iframe' ? { contentWindow: frameWindow } : null,
      },
    );
    const send = (source: unknown, data: unknown) => act(() => messageHandler({ source, data }));
    return { ...utils, frameWindow, send };
  };

  test('affiche la carte Leaflet dans une iframe, sans WebView ni MapLibre', () => {
    const { UNSAFE_root, queryByTestId } = render(
      <MapViewComponent places={[place]} onSelectPlace={jest.fn()} />,
    );

    const iframes = UNSAFE_root.findAll((node) => node.type === 'iframe');
    expect(iframes).toHaveLength(1);
    expect(String(iframes[0].props.srcDoc)).toContain('L.maplibreGL(');
    expect(String(iframes[0].props.srcDoc)).toContain('Pizza Mama');
    expect(queryByTestId('leaflet-webview-map')).toBeNull();
    expect(queryByTestId('maplibre-map-view')).toBeNull();
  });
  test('transmet la zone visible envoyée par la carte, et seulement par elle', () => {
    const onRegionChange = jest.fn();
    const { frameWindow, send } = mountWithFrame(onRegionChange);
    const region = {
      type: 'REGION_CHANGE',
      latitude: 43.6,
      longitude: 1.44,
      zoomLevel: 13,
      radiusM: 3500,
    };

    send({}, JSON.stringify(region));
    expect(onRegionChange).not.toHaveBeenCalled();

    send(frameWindow, JSON.stringify(region));
    expect(onRegionChange).toHaveBeenCalledWith({
      latitude: 43.6,
      longitude: 1.44,
      zoomLevel: 13,
      radiusM: 3500,
    });
  });

  test('ne recharge pas la carte quand les lieux changent : ils passent par postMessage', () => {
    const { UNSAFE_root, rerender, frameWindow } = mountWithFrame(jest.fn());
    const srcDoc = () => UNSAFE_root.findAll((node) => node.type === 'iframe')[0].props.srcDoc;
    const before = srcDoc();

    rerender(
      <MapViewComponent
        places={[
          place,
          { ...place, id: 'place-2', title: 'Chez Toulouse', latitude: 43.6, longitude: 1.44 },
        ]}
        onSelectPlace={jest.fn()}
      />,
    );

    expect(srcDoc()).toBe(before);
    expect(String(frameWindow.postMessage.mock.calls.at(-1)?.[0])).toContain('Chez Toulouse');
  });

  test('ne renvoie pas à la carte un état identique : un nouveau tableau aux mêmes lieux ne coûte rien', () => {
    const { rerender, frameWindow } = mountWithFrame(jest.fn());
    const sentBefore = frameWindow.postMessage.mock.calls.length;

    rerender(<MapViewComponent places={[{ ...place }]} onSelectPlace={jest.fn()} />);
    rerender(<MapViewComponent places={[{ ...place }]} onSelectPlace={jest.fn()} />);

    expect(frameWindow.postMessage).toHaveBeenCalledTimes(sentBefore);
  });

  test('renvoie l’état à la carte dès qu’un lieu change vraiment', () => {
    const { rerender, frameWindow } = mountWithFrame(jest.fn());
    const sentBefore = frameWindow.postMessage.mock.calls.length;

    rerender(
      <MapViewComponent places={[{ ...place, title: 'Pizza Papa' }]} onSelectPlace={jest.fn()} />,
    );

    expect(frameWindow.postMessage).toHaveBeenCalledTimes(sentBefore + 1);
    expect(String(frameWindow.postMessage.mock.calls.at(-1)?.[0])).toContain('Pizza Papa');
  });

  test('n’envoie à la carte que ce qu’elle dessine : pas d’adresse, de note ni d’avis', () => {
    const { frameWindow } = mountWithFrame(jest.fn());

    const message = String(frameWindow.postMessage.mock.calls.at(-1)?.[0]);

    expect(message).toContain('Pizza Mama');
    expect(message).not.toContain('12 Rue de Rivoli');
    expect(message).not.toContain('reviewsCount');
    expect(message).not.toContain('rating');
  });

  test('garde la vue de l’utilisateur quand la carte est redessinée (thème changé)', () => {
    const { UNSAFE_root, frameWindow, send } = mountWithFrame(jest.fn());
    const srcDoc = () =>
      String(UNSAFE_root.findAll((node) => node.type === 'iframe')[0].props.srcDoc);
    send(
      frameWindow,
      JSON.stringify({
        type: 'REGION_CHANGE',
        latitude: 43.6,
        longitude: 1.44,
        zoomLevel: 13,
        radiusM: 3500,
      }),
    );

    act(() => useThemeStore.getState().setTheme('candy'));

    expect(srcDoc()).toContain('.setView([43.6, 1.44], 13)');
    act(() => useThemeStore.getState().setTheme('night'));
  });
});
