import { MAP_STYLE_TIMEOUT_MS } from '../constants';
import { isMapStyleDocument, MapStyleDocument } from '../utils/themedMapStyle';

/** Why a basemap style could not be loaded. */
export type MapStyleErrorCode = 'network' | 'timeout' | 'http' | 'invalid';

/** A basemap style could not be downloaded or is not a MapLibre style. */
export class MapStyleError extends Error {
  constructor(
    readonly code: MapStyleErrorCode,
    detail?: string,
  ) {
    super(
      detail ? `Map style unavailable (${code}): ${detail}` : `Map style unavailable (${code})`,
    );
    this.name = 'MapStyleError';
  }
}

const stylesByUrl = new Map<string, Promise<MapStyleDocument>>();
const loadedStylesByUrl = new Map<string, MapStyleDocument>();

const downloadMapStyle = async (url: string): Promise<MapStyleDocument> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), MAP_STYLE_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(url, { signal: controller.signal });
  } catch (error: unknown) {
    if (controller.signal.aborted) throw new MapStyleError('timeout');
    throw new MapStyleError('network', error instanceof Error ? error.message : undefined);
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) throw new MapStyleError('http', String(response.status));
  const body: unknown = await response.json().catch(() => null);
  if (!isMapStyleDocument(body)) throw new MapStyleError('invalid');
  loadedStylesByUrl.set(url, body);
  return body;
};

/**
 * Downloads a MapLibre style document once per app session.
 * @param url the style URL (an OpenFreeMap style).
 * @returns the style document; the same promise is shared by every caller.
 * @throws MapStyleError when the style cannot be downloaded or is not a style (the failure is
 * not cached, so the next call tries again).
 */
export const loadMapStyle = (url: string): Promise<MapStyleDocument> => {
  const cached = stylesByUrl.get(url);
  if (cached) return cached;
  const request = downloadMapStyle(url).catch((error: unknown) => {
    stylesByUrl.delete(url);
    throw error;
  });
  stylesByUrl.set(url, request);
  return request;
};

/**
 * The style document already downloaded for a URL, without waiting.
 * @param url the style URL.
 * @returns the document, or null when it has not been downloaded yet.
 */
export const getLoadedMapStyle = (url: string): MapStyleDocument | null =>
  loadedStylesByUrl.get(url) ?? null;

/** Forgets the downloaded styles (tests). */
export const clearMapStyleCache = (): void => {
  stylesByUrl.clear();
  loadedStylesByUrl.clear();
};
