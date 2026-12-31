import { supabase } from '@/shared/lib/supabase';
import { notificationCenterService } from '../services/notificationCenterService';

jest.mock('@/shared/lib/supabase', () => ({
  supabase: { from: jest.fn(), rpc: jest.fn(), channel: jest.fn(), removeChannel: jest.fn() },
}));

const from = supabase.from as jest.Mock;
const rpc = supabase.rpc as jest.Mock;

const answer = (result: { data: unknown; error: { message: string } | null }) => {
  const query = {
    select: jest.fn(),
    eq: jest.fn(),
    order: jest.fn(),
    limit: jest.fn(),
    overrideTypes: jest.fn().mockResolvedValue(result),
  };
  [query.select, query.eq, query.order, query.limit].forEach((step) => step.mockReturnValue(query));
  from.mockReturnValue(query);
  return query;
};

const ROW = {
  id: 'n1',
  type: 'outing_change',
  body: 'Bob a changé l’heure de « Bar » dans « Samedi ».',
  data: { route: '/outing/o1', at: '2027-01-02T18:00:00+00:00' },
  created_at: '2026-12-31T10:00:00.123456+00:00',
  read_at: null,
  actor: { id: 'bob', full_name: 'Bob', avatar_url: 'https://img/bob.png' },
};

describe('notificationCenterService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('reads the latest notifications of the user, with who did it', async () => {
    const query = answer({ data: [ROW], error: null });
    await expect(notificationCenterService.fetchRecent('alice')).resolves.toEqual([
      {
        id: 'n1',
        type: 'outing_change',
        body: ROW.body,
        at: '2027-01-02T18:00:00+00:00',
        route: '/outing/o1',
        createdAt: ROW.created_at,
        isRead: false,
        actor: { id: 'bob', name: 'Bob', avatarUrl: 'https://img/bob.png' },
      },
    ]);
    expect(query.eq).toHaveBeenCalledWith('user_id', 'alice');
    expect(query.order).toHaveBeenCalledWith('created_at', { ascending: false });
  });

  it('refuses what it does not know: type, moment, external route', async () => {
    answer({
      data: [
        {
          ...ROW,
          type: 'from_the_future',
          data: { route: 'https://evil.example', at: 'soon' },
          read_at: '2026-12-31T11:00:00Z',
          actor: null,
        },
        { ...ROW, data: null },
      ],
      error: null,
    });
    const [unknown, empty] = await notificationCenterService.fetchRecent('alice');
    expect(unknown).toMatchObject({
      type: 'other',
      route: null,
      at: null,
      isRead: true,
      actor: null,
    });
    expect(empty).toMatchObject({ route: null, at: null });
  });

  it('throws a readable error', async () => {
    answer({ data: null, error: { message: 'offline' } });
    await expect(notificationCenterService.fetchRecent('alice')).rejects.toThrow(
      'Impossible de charger tes notifications : offline',
    );
  });

  it('marks as read up to a notification', async () => {
    rpc.mockResolvedValue({ error: null });
    await notificationCenterService.markRead(ROW.created_at);
    expect(rpc).toHaveBeenCalledWith('mark_notifications_read', { p_until: ROW.created_at });
    rpc.mockResolvedValue({ error: { message: 'offline' } });
    await expect(notificationCenterService.markRead(ROW.created_at)).rejects.toThrow('offline');
  });

  it('listens to the notifications of the user only, until told to stop', () => {
    const channel = { on: jest.fn(), subscribe: jest.fn() };
    channel.on.mockReturnValue(channel);
    channel.subscribe.mockReturnValue(channel);
    (supabase.channel as jest.Mock).mockReturnValue(channel);
    const onChange = jest.fn();
    const unsubscribe = notificationCenterService.subscribe('alice', onChange);
    expect(channel.on).toHaveBeenCalledWith(
      'postgres_changes',
      expect.objectContaining({ table: 'notifications', filter: 'user_id=eq.alice' }),
      onChange,
    );
    unsubscribe();
    expect(supabase.removeChannel).toHaveBeenCalledWith(channel);
  });
});
