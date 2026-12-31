import { AddressHit, PlaceSearchHit, SearchBias } from '../../types/placeSearch';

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
   * Looks street addresses up while the user types.
   *
   * @param query - text typed by the user
   * @param bias - map centre: results close to it come first
   * @param signal - aborts the request when the text changed
   * @returns the addresses, best first, without duplicates
   * @throws PlaceSearchError when the provider cannot answer
   */
  searchAddresses(query: string, bias: SearchBias, signal: AbortSignal): Promise<AddressHit[]>;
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
