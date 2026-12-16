import { LocationSuggestion, PlaceSearchHit, SearchBias } from '../../types/placeSearch';

/** A source of OpenStreetMap places and areas for the search bar (a geocoder). */
export interface PlaceSearchProvider {
  /** Short name of the provider, for logs and tests. */
  readonly id: string;
  /**
   * Looks places and areas up while the user types.
   *
   * @param query - text typed by the user
   * @param bias - map centre: results close to it come first
   * @param signal - aborts the request when the text changed
   * @returns the hits, best first, without duplicates
   * @throws PlaceSearchError when the provider cannot answer
   */
  search(query: string, bias: SearchBias, signal: AbortSignal): Promise<PlaceSearchHit[]>;
  /**
   * Looks places **and addresses** up (a house number, a street, a town…) for a form field that
   * asks where something happens.
   *
   * @param query - text typed by the user
   * @param bias - map centre: results close to it come first
   * @param signal - aborts the request when the text changed
   * @returns the suggestions, best first, without duplicates
   * @throws PlaceSearchError when the provider cannot answer
   */
  suggest(query: string, bias: SearchBias, signal: AbortSignal): Promise<LocationSuggestion[]>;
}

/** The search provider failed (network, refusal, unexpected answer). */
export class PlaceSearchError extends Error {
  constructor(detail: string) {
    super(`[place-search] ${detail}`);
    this.name = 'PlaceSearchError';
  }

  /** French message safe to show to the user. */
  get userMessage(): string {
    return 'Recherche indisponible. Réessaie dans un instant.';
  }
}
