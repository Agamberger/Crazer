import { supabase } from '@/shared/lib/supabase';
import { GoogleLink, PlaceLinkRef } from '../types/googleLink';

/**
 * Reads the stored Google link of a place.
 *
 * @param place - OSM or Crazer place
 * @returns the link, or `null` when the place was never looked up on Google
 * @throws Error when the database cannot be read
 */
export async function readGoogleLink(place: PlaceLinkRef): Promise<GoogleLink | null> {
  const { data, error } = await supabase
    .from('place_google_links')
    .select('status, google_place_id, checked_at')
    .eq('source', place.source)
    .eq('source_ref', place.ref)
    .maybeSingle();
  if (error) throw new Error(`[place_google_links] ${error.message}`);
  if (!data) return null;
  const checkedAt = new Date(data.checked_at);
  if (Number.isNaN(checkedAt.getTime())) return null;
  if (data.status === 'matched' && data.google_place_id) {
    return { status: 'matched', googlePlaceId: data.google_place_id, checkedAt };
  }
  return data.status === 'no_match' ? { status: 'no_match', checkedAt } : null;
}

/**
 * Stores the Google place ID of a place for every user (`link_google_place`). Nothing else
 * from Google is ever sent.
 *
 * @param place - OSM or Crazer place
 * @param googlePlaceId - the Google place ID, or `null` when Google does not know the place
 * @throws Error when the database refuses the link
 */
export async function saveGoogleLink(
  place: PlaceLinkRef,
  googlePlaceId: string | null,
): Promise<void> {
  const { error } = await supabase.rpc('link_google_place', {
    p_source: place.source,
    p_source_ref: place.ref,
    p_google_place_id: googlePlaceId ?? undefined,
  });
  if (error) throw new Error(`[link_google_place] ${error.message}`);
}
