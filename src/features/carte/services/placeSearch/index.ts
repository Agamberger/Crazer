import { createPhotonProvider, DEFAULT_PHOTON_URL } from './photonProvider';
import { PlaceSearchProvider } from './placeSearchProvider';

export { PlaceSearchError } from './placeSearchProvider';
export type { PlaceSearchProvider } from './placeSearchProvider';

/** Settings the providers read. */
export interface PlaceSearchEnv {
  EXPO_PUBLIC_PLACE_SEARCH_PROVIDER?: string;
  EXPO_PUBLIC_PHOTON_URL?: string;
}

type ProviderFactory = (env: PlaceSearchEnv) => PlaceSearchProvider;

const PROVIDER_FACTORIES: Readonly<Record<string, ProviderFactory>> = {
  photon: (env) => createPhotonProvider(env.EXPO_PUBLIC_PHOTON_URL || DEFAULT_PHOTON_URL),
};

const DEFAULT_PROVIDER = 'photon';

/**
 * The search provider chosen by `EXPO_PUBLIC_PLACE_SEARCH_PROVIDER` (`photon` by default; an
 * unknown value falls back to Photon). Photon's address is `EXPO_PUBLIC_PHOTON_URL`
 * (a self-hosted instance, for example).
 *
 * @param env - environment variables (the process ones by default)
 * @returns the provider
 */
export function getPlaceSearchProvider(
  env: PlaceSearchEnv = {
    EXPO_PUBLIC_PLACE_SEARCH_PROVIDER: process.env.EXPO_PUBLIC_PLACE_SEARCH_PROVIDER,
    EXPO_PUBLIC_PHOTON_URL: process.env.EXPO_PUBLIC_PHOTON_URL,
  },
): PlaceSearchProvider {
  const factory =
    PROVIDER_FACTORIES[env.EXPO_PUBLIC_PLACE_SEARCH_PROVIDER ?? DEFAULT_PROVIDER] ??
    PROVIDER_FACTORIES[DEFAULT_PROVIDER];
  return factory(env);
}
