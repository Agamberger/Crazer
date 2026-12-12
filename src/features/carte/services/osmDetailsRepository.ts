import { supabase } from '@/shared/lib/supabase';
import { OsmElementRef, OsmTags } from '../types/osm';
import { pickUsefulTags } from '../utils/osmTags';

/** OSM details stored in Crazer's shared cache (`osm_place_details`). */
export interface StoredOsmDetails {
  tags: OsmTags;
  city?: string;
  /** When they were fetched from Overpass. */
  fetchedAt: Date;
}

const readTags = (value: unknown): Record<string, string> => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  const tags = Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  );
  return pickUsefulTags(tags);
};

/**
 * Reads the stored OSM details of an element.
 *
 * @param element - OSM element
 * @returns the stored details, or `null` when none are stored
 * @throws Error when the database cannot be read
 */
export async function readStoredOsmDetails(
  element: OsmElementRef,
): Promise<StoredOsmDetails | null> {
  const { data, error } = await supabase
    .from('osm_place_details')
    .select('tags, city, fetched_at')
    .eq('osm_type', element.type)
    .eq('osm_id', element.id)
    .maybeSingle();
  if (error) throw new Error(`[osm_place_details] ${error.message}`);
  if (!data) return null;
  const fetchedAt = new Date(data.fetched_at);
  if (Number.isNaN(fetchedAt.getTime())) return null;
  return { tags: readTags(data.tags), city: data.city ?? undefined, fetchedAt };
}

/**
 * Stores the useful OSM tags of an element for every user (`upsert_osm_place_details`).
 *
 * @param element - OSM element
 * @param tags - its tags (only the useful ones are sent)
 * @param city - municipality around it, when known
 * @throws Error when the database refuses them
 */
export async function saveOsmDetails(
  element: OsmElementRef,
  tags: OsmTags,
  city?: string,
): Promise<void> {
  const { error } = await supabase.rpc('upsert_osm_place_details', {
    p_osm_type: element.type,
    p_osm_id: element.id,
    p_tags: pickUsefulTags(tags),
    p_city: city?.slice(0, 120),
  });
  if (error) throw new Error(`[upsert_osm_place_details] ${error.message}`);
}
