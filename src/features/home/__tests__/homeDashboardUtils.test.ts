import { OutingInvitation } from '@/features/outings/types/scheduling';
import { OutingRow, PlannedOutingRow } from '@/shared/types';
import {
  formatClock,
  formatLongDate,
  formatRelativeDay,
  getDateTile,
  getFeaturedOuting,
  getHomeAgenda,
  getMonthStat,
  getOutingProgress,
  getUnplannedStat,
} from '../utils/homeDashboardUtils';

const outing = (overrides: Partial<OutingRow>): OutingRow => ({
  id: 'o',
  title: 'Sortie',
  description: null,
  start_date: new Date(2026, 9, 25, 18).toISOString(),
  created_by: 'me',
  status: 'planned',
  cover_image: null,
  guests_can_edit: true,
  guests_can_choose_day: false,
  guests_can_invite: false,
  outing_type: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  ...overrides,
});

const step = (id: string, hour: number, durationMin: number | null, status = 'pending') =>
  ({
    id,
    outing_id: 'o',
    title: id,
    scheduled_for: new Date(2026, 9, 22, hour).toISOString(),
    duration_min: durationMin,
    status,
  }) as PlannedOutingRow;

const NOW = new Date(2026, 9, 22, 20, 30); // jeudi 22 octobre, 20h30

describe('formats', () => {
  it('formate la date longue, l’heure et le jour relatif', () => {
    expect(formatLongDate(NOW)).toBe('Jeudi 22 octobre');
    expect(formatClock(new Date(2026, 9, 22, 21, 30))).toBe('21h30');
    expect(formatClock(new Date(2026, 9, 22, 21, 0))).toBe('21h');
    const at = (day: number) => new Date(2026, 9, day, 9).toISOString();
    expect(formatRelativeDay(at(22), NOW)).toBe("Aujourd'hui");
    expect(formatRelativeDay(at(23), NOW)).toBe('Demain');
    expect(formatRelativeDay(at(25), NOW)).toBe('Dans 3 jours');
  });

  it('ne présente pas une date passée comme « Aujourd’hui »', () => {
    const at = (day: number) => new Date(2026, 9, day, 9).toISOString();
    expect(formatRelativeDay(at(21), NOW)).toBe('Hier');
    expect(formatRelativeDay(at(19), NOW)).toBe('Il y a 3 jours');
  });

  it('donne le jour et le numéro de la tuile de date', () => {
    expect(getDateTile(new Date(2026, 9, 25, 18).toISOString())).toEqual({
      weekday: 'DIM',
      day: '25',
    });
    expect(getDateTile(null)).toBeNull();
    expect(getDateTile('nope')).toBeNull();
  });
});

describe('getFeaturedOuting', () => {
  it('met en avant la sortie en cours avant la prochaine', () => {
    const live = outing({ id: 'live', status: 'ongoing', start_date: NOW.toISOString() });
    const soon = outing({ id: 'soon', start_date: new Date(2026, 9, 23).toISOString() });
    expect(getFeaturedOuting([soon, live], NOW)?.id).toBe('live');
    expect(getFeaturedOuting([soon], NOW)?.id).toBe('soon');
    expect(getFeaturedOuting([], NOW)).toBeNull();
  });
});

describe('getFeaturedOuting: forgotten outings', () => {
  const next = outing({ id: 'next', start_date: new Date(2026, 9, 24, 18).toISOString() });
  const live = (day: number, lastDay = day) =>
    outing({
      id: 'live',
      status: 'ongoing',
      start_date: new Date(2026, 9, day, 18).toISOString(),
      lasts_until: new Date(2026, 9, lastDay, 18).toISOString(),
    });

  it('an outing nobody finished no longer hides the next one', () => {
    expect(getFeaturedOuting([live(22), next], NOW)?.id).toBe('live');
    expect(getFeaturedOuting([live(20), next], NOW)?.id).toBe('next');
    expect(getFeaturedOuting([live(20)], NOW)).toBeNull();
  });

  it('a week-end is still going on the day after it started', () => {
    expect(getFeaturedOuting([live(20, 22), next], NOW)?.id).toBe('live');
  });
});

describe('getOutingProgress', () => {
  const steps = [
    step('a', 18, 60),
    step('b', 20, 90),
    step('c', 23, 60),
    step('x', 21, 60, 'cancelled'),
  ];

  it('repère l’étape en cours, son rang et sa fin', () => {
    const progress = getOutingProgress(outing({ status: 'ongoing' }), steps, NOW);
    expect(progress).toMatchObject({
      isLive: true,
      stepCount: 3,
      stepNumber: 2,
      stepIsCurrent: true,
    });
    expect(progress.step?.id).toBe('b');
    expect(progress.endsAt).toEqual(new Date(2026, 9, 22, 21, 30));
  });

  it('une étape sans durée compte une heure', () => {
    const progress = getOutingProgress(outing({}), [step('a', 20, null)], NOW);
    expect(progress.isLive).toBe(true);
    expect(progress.endsAt).toEqual(new Date(2026, 9, 22, 21, 0));
  });

  it('entre deux étapes : prochaine étape, en cours seulement si le statut le dit', () => {
    const between = new Date(2026, 9, 22, 22, 0);
    const ongoing = getOutingProgress(outing({ status: 'ongoing' }), steps, between);
    expect(ongoing).toMatchObject({ isLive: true, stepNumber: 3, stepIsCurrent: false });
    const planned = getOutingProgress(outing({ status: 'planned' }), steps, between);
    expect(planned.isLive).toBe(false);
    expect(planned.step?.id).toBe('c');
  });

  it('follows the group once started from its page, whatever the planned hours', () => {
    const [a, b, c] = steps;
    const started = new Date(2026, 9, 22, 18).toISOString();
    const live = [
      { ...a, started_at: started, finished_at: started },
      { ...b, scheduled_for: started, started_at: started, finished_at: null },
      { ...c, started_at: null, finished_at: null },
    ];
    const progress = getOutingProgress(outing({ status: 'ongoing' }), live, NOW);
    expect(progress).toMatchObject({ stepNumber: 2, stepIsCurrent: true });
    expect(progress.step?.id).toBe('b');
    // Longer than planned: its planned end means nothing any more.
    expect(progress.endsAt).toBeNull();
  });

  it('ignores a step the group skips', () => {
    const skipped = [step('a', 20, 90, 'skipped'), step('b', 23, 60)];
    const progress = getOutingProgress(outing({ status: 'ongoing' }), skipped, NOW);
    expect(progress).toMatchObject({ stepCount: 1, stepNumber: 1, stepIsCurrent: false });
  });

  it('sans étape à venir ni en cours', () => {
    const progress = getOutingProgress(outing({}), [step('a', 8, 60)], NOW);
    expect(progress).toMatchObject({ isLive: false, stepNumber: 0, step: null, endsAt: null });
    expect(getOutingProgress(outing({}), [], NOW).stepCount).toBe(0);
  });
});

describe('stats', () => {
  it('compte les sorties du mois déjà passées', () => {
    const outings = [
      outing({ id: 'past', start_date: new Date(2026, 9, 3).toISOString() }),
      outing({ id: 'done', status: 'done', start_date: new Date(2026, 9, 30).toISOString() }),
      outing({ id: 'later', start_date: new Date(2026, 9, 28).toISOString() }),
      outing({
        id: 'cancelled',
        status: 'cancelled',
        start_date: new Date(2026, 9, 5).toISOString(),
      }),
      outing({ id: 'other-month', start_date: new Date(2026, 10, 5).toISOString() }),
      outing({ id: 'undated', start_date: null }),
    ];
    expect(getMonthStat(outings, NOW)).toEqual({ value: 2, total: 3 });
  });

  it('compte les sorties actives sans date', () => {
    const outings = [
      outing({ id: 'a' }),
      outing({ id: 'b', start_date: null }),
      outing({ id: 'c', start_date: null, status: 'cancelled' }),
      outing({ id: 'd', status: 'done' }),
    ];
    expect(getUnplannedStat(outings)).toEqual({ value: 1, total: 2 });
  });
});

describe('getHomeAgenda', () => {
  const invitation: OutingInvitation = {
    outing: outing({
      id: 'inv',
      title: 'Halloween',
      start_date: new Date(2026, 9, 31, 20).toISOString(),
    }),
    invitedBy: { id: 'ines', name: 'Inès', avatarUrl: null },
    proposedDays: [],
    invitedAt: '2026-10-01T00:00:00Z',
  };

  it('mêle invitations et sorties à venir, la plus proche d’abord, sans la sortie mise en avant', () => {
    const outings = [
      outing({ id: 'featured' }),
      outing({
        id: 'brunch',
        title: 'Brunch',
        description: 'Les Coloc',
        start_date: new Date(2026, 9, 24, 11).toISOString(),
      }),
      outing({ id: 'past', start_date: new Date(2026, 9, 1).toISOString() }),
      outing({ id: 'done', status: 'done', start_date: new Date(2026, 9, 28).toISOString() }),
      outing({ id: 'undated', start_date: null }),
    ];
    const agenda = getHomeAgenda(outings, [invitation], NOW, 'featured');
    expect(agenda.map((entry) => entry.outing.id)).toEqual(['brunch', 'inv', 'undated']);
    expect(agenda[0].subtitle).toBe('11h · Les Coloc');
    expect(agenda[1].subtitle).toBe('Invité par Inès');
    expect(agenda[1].invitation).toBe(invitation);
    expect(agenda[2].subtitle).toBe('Date à définir');
  });

  it('limite la liste', () => {
    const outings = Array.from({ length: 8 }, (_, i) =>
      outing({ id: `o${i}`, start_date: new Date(2026, 9, 23 + i).toISOString() }),
    );
    expect(getHomeAgenda(outings, [], NOW)).toHaveLength(5);
  });

  it('garde toujours les invitations à répondre, même au-delà de la limite', () => {
    const outings = Array.from({ length: 8 }, (_, i) =>
      outing({ id: `o${i}`, start_date: new Date(2026, 9, 23 + i).toISOString() }),
    );
    const undatedInvitation: OutingInvitation = {
      ...invitation,
      outing: outing({ id: 'inv-undated', start_date: null }),
    };
    const ids = getHomeAgenda(outings, [invitation, undatedInvitation], NOW).map(
      (entry) => entry.outing.id,
    );
    expect(ids).toHaveLength(5);
    expect(ids).toContain('inv');
    expect(ids).toContain('inv-undated');
  });

  it('ne liste pas deux fois une sortie qui est aussi une invitation', () => {
    const outings = [outing({ id: 'inv', start_date: invitation.outing.start_date })];
    const agenda = getHomeAgenda(outings, [invitation], NOW);
    expect(agenda.map((entry) => entry.outing.id)).toEqual(['inv']);
    expect(agenda[0].invitation).toBe(invitation);
  });
});
