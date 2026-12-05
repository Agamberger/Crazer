jest.unmock('../services/mapStyleService');

import { act, renderHook, waitFor } from '@testing-library/react-native';
import { PALETTES, useThemeStore } from '@/shared/theme';
import { MAP_STYLE_RETRY_MS, MAP_STYLE_URLS } from '../constants';
import { useMapStyle } from '../hooks/useMapStyle';
import { clearMapStyleCache, loadMapStyle } from '../services/mapStyleService';
import { BasemapStyleName } from '../types/carte';
import { MapStyleSource } from '../utils/themedMapStyle';
import { BASE_MAP_STYLE } from '../__fixtures__/baseMapStyle';

const backgroundOf = (style: MapStyleSource): unknown => {
  if (typeof style === 'string') throw new Error(`Expected a style document, got ${style}`);
  return style.layers[0].paint?.['background-color'];
};

describe('useMapStyle', () => {
  const fetchMock = jest.fn<Promise<Response>, [string, RequestInit?]>();

  beforeEach(() => {
    clearMapStyleCache();
    fetchMock.mockReset();
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => BASE_MAP_STYLE,
    } as Response);
    global.fetch = fetchMock as unknown as typeof fetch;
    useThemeStore.setState({ themeName: 'night' });
  });

  it.each<BasemapStyleName>(['dark', 'liberty', 'positron'])(
    'uses the OpenFreeMap URL of the %s style, without download',
    (mode) => {
      const { result } = renderHook(() => useMapStyle(mode));

      expect(result.current).toBe(MAP_STYLE_URLS[mode]);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it('draws the theme style with the colors of the active theme', async () => {
    const { result } = renderHook(() => useMapStyle('theme'));

    expect(result.current).toBe(MAP_STYLE_URLS.dark);
    await waitFor(() => expect(backgroundOf(result.current)).toBe(PALETTES.night.background));
    expect(fetchMock).toHaveBeenCalledWith(MAP_STYLE_URLS.positron, expect.anything());
  });

  it('follows the theme picked by the user', async () => {
    const { result } = renderHook(() => useMapStyle('theme'));
    await waitFor(() => expect(typeof result.current).toBe('object'));

    act(() => useThemeStore.getState().setTheme('candy'));

    expect(backgroundOf(result.current)).toBe(PALETTES.candy.background);
  });

  it('is ready at once when the base style is already downloaded', async () => {
    await loadMapStyle(MAP_STYLE_URLS.positron);

    const { result } = renderHook(() => useMapStyle('theme'));

    expect(backgroundOf(result.current)).toBe(PALETTES.night.background);
  });

  it('keeps the plain style of the theme brightness when the download fails', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    fetchMock.mockRejectedValue(new Error('offline'));
    useThemeStore.setState({ themeName: 'sun' });

    const { result } = renderHook(() => useMapStyle('theme'));

    await waitFor(() => expect(warn).toHaveBeenCalled());
    expect(result.current).toBe(MAP_STYLE_URLS.positron);
    warn.mockRestore();
  });

  it('tries the download again later when it failed', async () => {
    jest.useFakeTimers();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    fetchMock.mockRejectedValueOnce(new Error('offline'));

    const { result } = renderHook(() => useMapStyle('theme'));
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current).toBe(MAP_STYLE_URLS.dark);

    await act(async () => {
      jest.advanceTimersByTime(MAP_STYLE_RETRY_MS);
    });
    jest.useRealTimers();

    await waitFor(() => expect(backgroundOf(result.current)).toBe(PALETTES.night.background));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});
