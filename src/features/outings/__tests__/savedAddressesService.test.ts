import { supabase } from '@/shared/lib/supabase';
import { savedAddressesService } from '../services/savedAddressesService';

jest.mock('@/shared/lib/supabase', () => ({ supabase: { from: jest.fn() } }));

type Answer = { data: unknown; error: { message: string } | null };

/** Answers each query in turn, whatever its filters, and keeps the calls made on it. */
const mockQueries = (...answers: Answer[]) => {
  const calls: Array<[string, unknown[]]> = [];
  jest.mocked(supabase.from).mockImplementation(() => {
    const answer = answers.shift();
    const query: unknown = new Proxy(
      {},
      {
        get: (_target, method: string) => {
          if (method === 'then') return (resolve: (value: unknown) => void) => resolve(answer);
          return (...args: unknown[]) => {
            calls.push([method, args]);
            return query;
          };
        },
      },
    );
    return query as ReturnType<typeof supabase.from>;
  });
  return calls;
};

const HIT = { address: '1 rue du Test, 75001 Paris', latitude: 48.85, longitude: 2.35 };

describe('savedAddressesService', () => {
  it('only reads the private places of the user', async () => {
    const calls = mockQueries({
      data: [
        { id: 'a1', name: 'Chez Tom', address: HIT.address },
        { id: 'a2', name: 'Sans rue', address: null },
      ],
      error: null,
    });
    await expect(savedAddressesService.fetchMine('alice')).resolves.toEqual([
      { id: 'a1', name: 'Chez Tom', address: HIT.address },
    ]);
    expect(calls).toContainEqual(['eq', ['created_by', 'alice']]);
    expect(calls).toContainEqual(['eq', ['is_public', false]]);
  });

  it('saves an address as a private place', async () => {
    const calls = mockQueries({ data: [], error: null }, { data: { id: 'a1' }, error: null });
    await expect(savedAddressesService.save('alice', 'Chez Tom', HIT)).resolves.toBe('a1');
    const insert = calls.find(([method]) => method === 'insert');
    expect(insert?.[1][0]).toMatchObject({
      name: 'Chez Tom',
      address: HIT.address,
      location: 'POINT(2.35 48.85)',
      created_by: 'alice',
      is_public: false,
    });
  });

  it('does not save the same address twice', async () => {
    const calls = mockQueries({ data: [{ id: 'a1' }], error: null });
    await expect(savedAddressesService.save('alice', 'Chez Tom', HIT)).resolves.toBe('a1');
    expect(calls.some(([method]) => method === 'insert')).toBe(false);
  });

  it('fails when nothing was saved or deleted', async () => {
    mockQueries({ data: [], error: null }, { data: null, error: { message: 'RLS' } });
    await expect(savedAddressesService.save('alice', 'Chez Tom', HIT)).rejects.toThrow('RLS');
    mockQueries({ data: [], error: null });
    await expect(savedAddressesService.remove('a1')).rejects.toThrow('not deleted');
  });
});
