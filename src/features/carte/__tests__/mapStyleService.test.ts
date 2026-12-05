jest.unmock('../services/mapStyleService');

import {
  clearMapStyleCache,
  getLoadedMapStyle,
  loadMapStyle,
  MapStyleError,
} from '../services/mapStyleService';
import { BASE_MAP_STYLE } from '../__fixtures__/baseMapStyle';
import { MAP_STYLE_TIMEOUT_MS } from '../constants';

const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';

const jsonResponse = (body: unknown, status = 200): Response =>
  ({ ok: status >= 200 && status < 300, status, json: async () => body }) as Response;

describe('loadMapStyle', () => {
  const fetchMock = jest.fn<Promise<Response>, [string, RequestInit?]>();

  beforeEach(() => {
    clearMapStyleCache();
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  it('downloads the style once and shares it', async () => {
    fetchMock.mockResolvedValue(jsonResponse(BASE_MAP_STYLE));

    const [first, second] = await Promise.all([loadMapStyle(STYLE_URL), loadMapStyle(STYLE_URL)]);
    const third = await loadMapStyle(STYLE_URL);

    expect(first).toEqual(BASE_MAP_STYLE);
    expect(second).toBe(first);
    expect(third).toBe(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(STYLE_URL, expect.anything());
  });

  it('gives the downloaded style without waiting once loaded', async () => {
    fetchMock.mockResolvedValue(jsonResponse(BASE_MAP_STYLE));
    expect(getLoadedMapStyle(STYLE_URL)).toBeNull();

    await loadMapStyle(STYLE_URL);

    expect(getLoadedMapStyle(STYLE_URL)).toEqual(BASE_MAP_STYLE);
  });

  it.each([
    ['network', () => fetchMock.mockRejectedValue(new Error('offline'))],
    ['http', () => fetchMock.mockResolvedValue(jsonResponse({}, 503))],
    ['invalid', () => fetchMock.mockResolvedValue(jsonResponse({ version: 8 }))],
  ])('fails with a %s error', async (code, arrange) => {
    arrange();

    const error = await loadMapStyle(STYLE_URL).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(MapStyleError);
    expect((error as MapStyleError).code).toBe(code);
    expect(getLoadedMapStyle(STYLE_URL)).toBeNull();
  });

  it('gives up on a request that never answers, then tries again', async () => {
    jest.useFakeTimers();
    fetchMock.mockImplementationOnce(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    fetchMock.mockResolvedValueOnce(jsonResponse(BASE_MAP_STYLE));

    const hung = loadMapStyle(STYLE_URL).catch((caught: unknown) => caught);
    jest.advanceTimersByTime(MAP_STYLE_TIMEOUT_MS);
    const error = await hung;
    jest.useRealTimers();

    expect(error).toBeInstanceOf(MapStyleError);
    expect((error as MapStyleError).code).toBe('timeout');
    await expect(loadMapStyle(STYLE_URL)).resolves.toEqual(BASE_MAP_STYLE);
  });

  it('tries again after a failure', async () => {
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    fetchMock.mockResolvedValueOnce(jsonResponse(BASE_MAP_STYLE));

    await expect(loadMapStyle(STYLE_URL)).rejects.toBeInstanceOf(MapStyleError);
    await expect(loadMapStyle(STYLE_URL)).resolves.toEqual(BASE_MAP_STYLE);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
