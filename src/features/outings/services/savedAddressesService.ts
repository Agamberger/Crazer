import { AddressHit } from '@/features/carte/types/placeSearch';
import { supabase } from '@/shared/lib/supabase';
import { SavedAddress } from '../types/savedAddress';

const MAX_ADDRESSES = 50;

/** The private places of the user. Every method throws on failure. */
export const savedAddressesService = {
  /** The latest saved first. */
  fetchMine: async (userId: string): Promise<SavedAddress[]> => {
    const { data, error } = await supabase
      .from('places')
      .select('id, name, address')
      .eq('created_by', userId)
      .eq('is_public', false)
      .order('created_at', { ascending: false })
      .limit(MAX_ADDRESSES);
    if (error) throw new Error(error.message);
    return (data ?? []).flatMap(({ id, name, address }) =>
      name && address ? [{ id, name, address }] : [],
    );
  },

  /**
   * Saves an address under a name, unless it already is.
   * @returns id of the place.
   */
  save: async (userId: string, name: string, hit: AddressHit): Promise<string> => {
    const { data: known, error: readError } = await supabase
      .from('places')
      .select('id')
      .eq('created_by', userId)
      .eq('is_public', false)
      .eq('name', name)
      .eq('address', hit.address)
      .limit(1);
    if (readError) throw new Error(readError.message);
    if (known && known.length > 0) return known[0].id;

    const { data, error } = await supabase
      .from('places')
      .insert({
        name,
        address: hit.address,
        category: 'autre',
        location: `POINT(${hit.longitude} ${hit.latitude})`,
        source: 'custom',
        created_by: userId,
        is_public: false,
      })
      .select('id')
      .single();
    if (error) throw new Error(error.message);
    return data.id;
  },

  /** Deletes an address; where it was proposed, the proposal stays without it. */
  remove: async (id: string): Promise<void> => {
    const { data, error } = await supabase.from('places').delete().eq('id', id).select('id');
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) throw new Error('This address was not deleted.');
  },
};
