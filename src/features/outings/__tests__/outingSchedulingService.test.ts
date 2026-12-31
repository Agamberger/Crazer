import { supabase } from '@/shared/lib/supabase';
import { OutingStatus } from '@/shared/types';
import { outingSchedulingService } from '../services/outingSchedulingService';

jest.mock('@/shared/lib/supabase', () => ({
  supabase: {
    from: jest.fn(),
    rpc: jest.fn(),
    channel: jest.fn(),
    removeChannel: jest.fn(),
  },
}));

const mockFrom = supabase.from as jest.Mock;
const mockRpc = supabase.rpc as jest.Mock;

describe('outingSchedulingService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('createOutingWithInvites appelle la RPC avec le payload', async () => {
    mockRpc.mockResolvedValue({ data: 'outing-1', error: null });

    const id = await outingSchedulingService.createOutingWithInvites({
      title: 'Glouglou',
      outingType: 'one_day',
      days: ['2026-11-10'],
      slots: [{ day: '2026-11-10', start: '18:00', end: '23:00' }],
      inviteeIds: ['bob'],
    });

    expect(id).toBe('outing-1');
    expect(mockRpc).toHaveBeenCalledWith('create_outing_with_invites', {
      p_title: 'Glouglou',
      p_days: ['2026-11-10'],
      p_slots: [{ day: '2026-11-10', start: '18:00', end: '23:00' }],
      p_invitee_ids: ['bob'],
      p_outing_type: 'one_day',
    });
  });

  it('createOutingWithInvites relaie les erreurs', async () => {
    mockRpc.mockResolvedValue({
      data: null,
      error: { message: 'invitee is not an accepted friend' },
    });
    await expect(
      outingSchedulingService.createOutingWithInvites({
        title: 'X',
        outingType: null,
        days: ['2026-11-10'],
        slots: [],
        inviteeIds: ['stranger'],
      }),
    ).rejects.toThrow('invitee is not an accepted friend');
  });

  it('respondToInvitation appelle la RPC', async () => {
    mockRpc.mockResolvedValue({ data: null, error: null });
    await outingSchedulingService.respondToInvitation('outing-1', 'accepted', [
      { day: '2026-11-10', start: '19:00', end: '22:00' },
    ]);
    expect(mockRpc).toHaveBeenCalledWith('respond_to_outing_invitation', {
      p_outing_id: 'outing-1',
      p_status: 'accepted',
      p_slots: [{ day: '2026-11-10', start: '19:00', end: '22:00' }],
    });
  });

  it('setOutingDays appelle la RPC avec les jours', async () => {
    mockRpc.mockResolvedValue({ data: null, error: null });
    await outingSchedulingService.setOutingDays('outing-1', ['2026-11-10', '2026-11-12']);
    expect(mockRpc).toHaveBeenCalledWith('set_outing_days', {
      p_outing_id: 'outing-1',
      p_days: ['2026-11-10', '2026-11-12'],
    });
  });

  it('setOutingDays relaie les erreurs', async () => {
    mockRpc.mockResolvedValue({
      data: null,
      error: { message: 'the chosen day cannot be removed' },
    });
    await expect(outingSchedulingService.setOutingDays('outing-1', [])).rejects.toThrow(
      'the chosen day cannot be removed',
    );
  });

  it('inviteToOuting renvoie le nombre de nouveaux invités', async () => {
    mockRpc.mockResolvedValue({ data: 2, error: null });
    await expect(
      outingSchedulingService.inviteToOuting('outing-1', ['bob', 'charlie']),
    ).resolves.toBe(2);
    expect(mockRpc).toHaveBeenCalledWith('invite_to_outing', {
      p_outing_id: 'outing-1',
      p_invitee_ids: ['bob', 'charlie'],
    });
  });

  it('inviteToOuting relaie les erreurs', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: 'only the organizer can invite' } });
    await expect(outingSchedulingService.inviteToOuting('outing-1', ['bob'])).rejects.toThrow(
      'only the organizer can invite',
    );
  });

  it('setMySlots envoie uniquement jour, début et fin', async () => {
    mockRpc.mockResolvedValue({ data: null, error: null });
    await outingSchedulingService.setMySlots('outing-1', [
      { day: '2026-11-10', start: '19:00', end: '22:00' },
    ]);
    expect(mockRpc).toHaveBeenCalledWith('set_my_outing_slots', {
      p_outing_id: 'outing-1',
      p_slots: [{ day: '2026-11-10', start: '19:00', end: '22:00' }],
    });
  });

  it('remindGuest names the outing and the guest, and reports a refusal', async () => {
    mockRpc.mockResolvedValueOnce({ data: null, error: null });
    await outingSchedulingService.remindGuest('outing-1', 'bob');
    expect(mockRpc).toHaveBeenCalledWith('remind_outing_guest', {
      p_outing_id: 'outing-1',
      p_user_id: 'bob',
    });
    mockRpc.mockResolvedValueOnce({ data: null, error: { message: 'already reminded' } });
    await expect(outingSchedulingService.remindGuest('outing-1', 'bob')).rejects.toThrow(
      'already reminded',
    );
  });

  it('voteSlots sends only the day and its hours, and reports a refusal', async () => {
    const slots = [{ day: '2026-11-10', start: '19:00', end: '22:00' }];
    mockRpc.mockResolvedValueOnce({ data: null, error: null });
    await outingSchedulingService.voteSlots('outing-1', slots);
    expect(mockRpc).toHaveBeenCalledWith('vote_outing_slots', {
      p_outing_id: 'outing-1',
      p_slots: slots,
    });
    mockRpc.mockResolvedValueOnce({ data: null, error: { message: 'already chosen' } });
    await expect(outingSchedulingService.voteSlots('outing-1', slots)).rejects.toThrow(
      'already chosen',
    );
  });

  it('setMySlots relaie les erreurs', async () => {
    mockRpc.mockResolvedValue({
      data: null,
      error: { message: 'only an attendee can change their availability' },
    });
    await expect(outingSchedulingService.setMySlots('outing-1', [])).rejects.toThrow(
      'only an attendee can change their availability',
    );
  });

  it('fetchOutingDays retourne les jours triés', async () => {
    const order = jest.fn().mockResolvedValue({ data: [{ day: '2026-11-10' }], error: null });
    const eq = jest.fn(() => ({ order }));
    mockFrom.mockReturnValue({ select: jest.fn(() => ({ eq })) });

    await expect(outingSchedulingService.fetchOutingDays('outing-1')).resolves.toEqual([
      '2026-11-10',
    ]);
    expect(mockFrom).toHaveBeenCalledWith('outing_days');
    expect(eq).toHaveBeenCalledWith('outing_id', 'outing-1');
  });

  it('fetchAvailabilities normalise les heures', async () => {
    const eq = jest.fn().mockResolvedValue({
      data: [{ user_id: 'bob', day: '2026-11-10', start_time: '19:00:00', end_time: '22:00:00' }],
      error: null,
    });
    mockFrom.mockReturnValue({ select: jest.fn(() => ({ eq })) });

    await expect(outingSchedulingService.fetchAvailabilities('outing-1')).resolves.toEqual([
      { userId: 'bob', day: '2026-11-10', start: '19:00', end: '22:00' },
    ]);
  });

  it('fetchMembers récupère les profils via get_profiles et place l’organisateur en premier', async () => {
    const order = jest.fn().mockResolvedValue({
      data: [
        { user_id: 'bob', status: 'invited', invited_at: '1', reminded_at: '3' },
        { user_id: 'alice', status: 'accepted', invited_at: '2' },
      ],
      error: null,
    });
    mockFrom.mockReturnValue({ select: jest.fn(() => ({ eq: jest.fn(() => ({ order })) })) });
    mockRpc.mockResolvedValue({
      data: [
        { id: 'alice', full_name: 'Alice', avatar_url: null, email: null },
        { id: 'bob', full_name: null, avatar_url: 'b.png', email: 'bob@crazer.app' },
      ],
      error: null,
    });

    const members = await outingSchedulingService.fetchMembers('outing-1', 'alice');

    expect(mockRpc).toHaveBeenCalledWith('get_profiles', { p_ids: ['bob', 'alice'] });
    expect(members).toEqual([
      {
        userId: 'alice',
        displayName: 'Alice',
        avatarUrl: null,
        status: 'accepted',
        isOrganizer: true,
      },
      {
        userId: 'bob',
        displayName: 'bob',
        avatarUrl: 'b.png',
        status: 'invited',
        isOrganizer: false,
        remindedAt: '3',
      },
    ]);
  });

  describe('fetchMyInvitations', () => {
    const invitedTo = (id: string, status: OutingStatus, days: string[] = []) => ({
      invited_at: '2026-11-01',
      outings: {
        id,
        title: 'Glouglou',
        created_by: 'alice',
        status,
        outing_days: days.map((day) => ({ day })),
      },
    });

    const mockInvitations = (data: unknown[]) => {
      const order = jest.fn().mockResolvedValue({ data, error: null });
      const eqStatus = jest.fn(() => ({ order }));
      const eqUser = jest.fn(() => ({ eq: eqStatus }));
      mockFrom.mockReturnValue({ select: jest.fn(() => ({ eq: eqUser })) });
      mockRpc.mockResolvedValue({
        data: [{ id: 'alice', full_name: 'Alice Dupont', avatar_url: 'alice.png', email: null }],
        error: null,
      });
      return { eqUser, eqStatus };
    };

    it('gives the outing, who invites and the proposed days in order', async () => {
      const { eqUser, eqStatus } = mockInvitations([
        invitedTo('outing-1', 'draft', ['2026-11-08', '2026-11-07']),
        { invited_at: '2026-11-02', outings: null },
      ]);

      const invitations = await outingSchedulingService.fetchMyInvitations('bob');

      expect(eqUser).toHaveBeenCalledWith('user_id', 'bob');
      expect(eqStatus).toHaveBeenCalledWith('status', 'invited');
      expect(invitations).toEqual([
        {
          outing: { id: 'outing-1', title: 'Glouglou', created_by: 'alice', status: 'draft' },
          invitedBy: { id: 'alice', name: 'Alice Dupont', avatarUrl: 'alice.png' },
          proposedDays: ['2026-11-07', '2026-11-08'],
          invitedAt: '2026-11-01',
        },
      ]);
    });

    it('leaves out the outings that are over: they can no longer be answered', async () => {
      mockInvitations([
        invitedTo('over', 'done'),
        invitedTo('off', 'cancelled'),
        invitedTo('going-on', 'ongoing'),
      ]);

      const invitations = await outingSchedulingService.fetchMyInvitations('bob');

      expect(invitations.map(({ outing }) => outing.id)).toEqual(['going-on']);
    });
  });

  it('fetchMyNonAttendingOutingIds retourne les sorties invitées ou refusées', async () => {
    const inFn = jest.fn().mockResolvedValue({
      data: [{ outing_id: 'o1' }, { outing_id: 'o2' }],
      error: null,
    });
    const eq = jest.fn(() => ({ in: inFn }));
    mockFrom.mockReturnValue({ select: jest.fn(() => ({ eq })) });

    await expect(outingSchedulingService.fetchMyNonAttendingOutingIds('bob')).resolves.toEqual([
      'o1',
      'o2',
    ]);
    expect(eq).toHaveBeenCalledWith('user_id', 'bob');
    expect(inFn).toHaveBeenCalledWith('status', ['invited', 'declined']);
  });

  it('subscribeToOutingScheduling : deux écrans de la même sortie n’utilisent pas le même canal', () => {
    const channel = { on: jest.fn(), subscribe: jest.fn() };
    channel.on.mockReturnValue(channel);
    channel.subscribe.mockReturnValue(channel);
    (supabase.channel as jest.Mock).mockReturnValue(channel);

    outingSchedulingService.subscribeToOutingScheduling('outing-1', jest.fn());
    outingSchedulingService.subscribeToOutingScheduling('outing-1', jest.fn());

    const [[first], [second]] = (supabase.channel as jest.Mock).mock.calls;
    expect(first).not.toBe(second);
  });

  it('subscribeToOutingScheduling écoute les trois tables et se désabonne', () => {
    const channel = { on: jest.fn(), subscribe: jest.fn() };
    channel.on.mockReturnValue(channel);
    channel.subscribe.mockReturnValue(channel);
    (supabase.channel as jest.Mock).mockReturnValue(channel);
    const onChange = jest.fn();

    const unsubscribe = outingSchedulingService.subscribeToOutingScheduling('outing-1', onChange);

    expect(supabase.channel).toHaveBeenCalledWith(
      expect.stringMatching(/^outing-scheduling-outing-1-/),
    );
    expect(channel.on).toHaveBeenCalledWith(
      'postgres_changes',
      expect.objectContaining({ table: 'outing_participants', filter: 'outing_id=eq.outing-1' }),
      onChange,
    );
    expect(channel.on).toHaveBeenCalledWith(
      'postgres_changes',
      expect.objectContaining({ table: 'outing_days', filter: 'outing_id=eq.outing-1' }),
      onChange,
    );
    expect(channel.on).toHaveBeenCalledWith(
      'postgres_changes',
      expect.objectContaining({ table: 'outing_availabilities', filter: 'outing_id=eq.outing-1' }),
      onChange,
    );
    unsubscribe();
    expect(supabase.removeChannel).toHaveBeenCalledWith(channel);
  });

  it('subscribeToMyInvitations n’écoute que les invitations de l’utilisateur et se désabonne', () => {
    const channel = { on: jest.fn(), subscribe: jest.fn() };
    channel.on.mockReturnValue(channel);
    channel.subscribe.mockReturnValue(channel);
    (supabase.channel as jest.Mock).mockReturnValue(channel);
    const onChange = jest.fn();

    const unsubscribe = outingSchedulingService.subscribeToMyInvitations('bob', onChange);

    expect(channel.on).toHaveBeenCalledWith(
      'postgres_changes',
      expect.objectContaining({ table: 'outing_participants', filter: 'user_id=eq.bob' }),
      onChange,
    );
    unsubscribe();
    expect(supabase.removeChannel).toHaveBeenCalledWith(channel);
  });

  it('les erreurs de lecture sont relayées', async () => {
    const eq = jest.fn().mockResolvedValue({ data: null, error: { message: 'boom' } });
    mockFrom.mockReturnValue({ select: jest.fn(() => ({ eq })) });
    await expect(outingSchedulingService.fetchAvailabilities('outing-1')).rejects.toThrow('boom');
  });
});
