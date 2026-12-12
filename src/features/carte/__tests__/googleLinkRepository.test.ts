import { supabase } from '@/shared/lib/supabase';
import { readGoogleLink, saveGoogleLink } from '../services/googleLinkRepository';

jest.mock('@/shared/lib/supabase', () => ({ supabase: { from: jest.fn(), rpc: jest.fn() } }));

const from = supabase.from as jest.Mock;
const rpc = supabase.rpc as jest.Mock;
const REF = { source: 'osm', ref: 'node/1856738753' } as const;

const selectQuery = (result: { data: unknown; error: { message: string } | null }) => {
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

describe('googleLinkRepository', () => {
  beforeEach(() => jest.clearAllMocks());

  it('reads a matched link', async () => {
    const query = selectQuery({
      data: {
        status: 'matched',
        google_place_id: 'ChIJabcdefghijk',
        checked_at: '2026-12-01T10:00:00Z',
      },
      error: null,
    });
    await expect(readGoogleLink(REF)).resolves.toEqual({
      status: 'matched',
      googlePlaceId: 'ChIJabcdefghijk',
      checkedAt: new Date('2026-12-01T10:00:00Z'),
    });
    expect(from).toHaveBeenCalledWith('place_google_links');
    expect(query.eq).toHaveBeenCalledWith('source', 'osm');
    expect(query.eq).toHaveBeenCalledWith('source_ref', 'node/1856738753');
  });

  it('reads a no_match link, nothing when absent, and throws on a database error', async () => {
    selectQuery({
      data: { status: 'no_match', google_place_id: null, checked_at: '2026-12-01T10:00:00Z' },
      error: null,
    });
    await expect(readGoogleLink(REF)).resolves.toMatchObject({ status: 'no_match' });

    selectQuery({ data: null, error: null });
    await expect(readGoogleLink(REF)).resolves.toBeNull();

    selectQuery({ data: null, error: { message: 'denied' } });
    await expect(readGoogleLink(REF)).rejects.toThrow('denied');
  });

  it('ignores a malformed row', async () => {
    selectQuery({
      data: { status: 'matched', google_place_id: null, checked_at: '2026-12-01T10:00:00Z' },
      error: null,
    });
    await expect(readGoogleLink(REF)).resolves.toBeNull();
  });

  it('stores only the place ID through the RPC (no_match when null)', async () => {
    rpc.mockResolvedValue({ error: null });
    await saveGoogleLink(REF, 'ChIJabcdefghijk');
    expect(rpc).toHaveBeenLastCalledWith('link_google_place', {
      p_source: 'osm',
      p_source_ref: 'node/1856738753',
      p_google_place_id: 'ChIJabcdefghijk',
    });
    await saveGoogleLink(REF, null);
    expect(rpc).toHaveBeenLastCalledWith('link_google_place', {
      p_source: 'osm',
      p_source_ref: 'node/1856738753',
      p_google_place_id: undefined,
    });
  });

  it('throws when the RPC refuses the link', async () => {
    rpc.mockResolvedValue({ error: { message: 'invalid Google place id' } });
    await expect(saveGoogleLink(REF, 'x')).rejects.toThrow('invalid Google place id');
  });
});
