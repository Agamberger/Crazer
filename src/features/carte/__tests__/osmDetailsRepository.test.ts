import { supabase } from '@/shared/lib/supabase';
import { readStoredOsmDetails, saveOsmDetails } from '../services/osmDetailsRepository';

jest.mock('@/shared/lib/supabase', () => ({
  supabase: { from: jest.fn(), rpc: jest.fn() },
}));

const from = supabase.from as jest.Mock;
const rpc = supabase.rpc as jest.Mock;

interface QueryResult {
  data: unknown;
  error: { message: string } | null;
}

const selectQuery = (result: QueryResult) => {
  const query = {
    select: jest.fn(),
    eq: jest.fn(),
    maybeSingle: jest.fn().mockResolvedValue(result),
  };
  query.select.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  from.mockReturnValue(query);
  return query;
};

const ELEMENT = { type: 'node', id: 1856738753 } as const;

describe('osmDetailsRepository', () => {
  beforeEach(() => jest.clearAllMocks());

  it('reads the stored tags of an element, keeping only the useful ones', async () => {
    const query = selectQuery({
      data: {
        tags: { opening_hours: 'Sa 16:00-22:00', operator: 'EURL', bad: 4 },
        city: 'Toulouse',
        fetched_at: '2026-12-01T10:00:00Z',
      },
      error: null,
    });

    await expect(readStoredOsmDetails(ELEMENT)).resolves.toEqual({
      tags: { opening_hours: 'Sa 16:00-22:00' },
      city: 'Toulouse',
      fetchedAt: new Date('2026-12-01T10:00:00Z'),
    });
    expect(from).toHaveBeenCalledWith('osm_place_details');
    expect(query.eq).toHaveBeenCalledWith('osm_type', 'node');
    expect(query.eq).toHaveBeenCalledWith('osm_id', 1856738753);
  });

  it('answers null when nothing is stored, and throws when the read fails', async () => {
    selectQuery({ data: null, error: null });
    await expect(readStoredOsmDetails(ELEMENT)).resolves.toBeNull();

    selectQuery({ data: null, error: { message: 'permission denied' } });
    await expect(readStoredOsmDetails(ELEMENT)).rejects.toThrow('permission denied');
  });

  it('stores only the useful tags through the validated RPC', async () => {
    rpc.mockResolvedValue({ error: null });

    await saveOsmDetails(ELEMENT, { name: 'X', 'ref:FR:SIRET': '1', organic: 'only' }, 'Toulouse');

    expect(rpc).toHaveBeenCalledWith('upsert_osm_place_details', {
      p_osm_type: 'node',
      p_osm_id: 1856738753,
      p_tags: { name: 'X', organic: 'only' },
      p_city: 'Toulouse',
    });
  });

  it('throws when the RPC refuses the tags', async () => {
    rpc.mockResolvedValue({ error: { message: 'tag x is not stored' } });
    await expect(saveOsmDetails(ELEMENT, {})).rejects.toThrow('tag x is not stored');
  });
});
