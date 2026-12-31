import { UNDATED_OUTING_LABEL } from '@/shared/constants/outings';
import { OutingRow } from '@/shared/types';
import { isActiveOuting } from '@/shared/utils/outingUtils';

const toTime = (value: string | null): number | null => {
  if (!value) return null;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? null : time;
};

/** An outing that has just begun is still the one people are looking for. */
const JUST_BEGUN_MS = 3 * 60 * 60_000;

/** The date is to come, or has only just passed. */
export const isStillToCome = (value: string | null, now: Date): boolean => {
  const time = toTime(value);
  return time !== null && time >= now.getTime() - JUST_BEGUN_MS;
};

/**
 * Prochaine sortie à mettre en avant sur l'accueil :
 * la sortie active la plus proche à venir (ou qui vient de commencer), sinon une sortie en cours,
 * sinon la sortie active datée la plus récemment passée,
 * sinon (rien d'autre) une sortie sans date — pour ne jamais masquer un brouillon.
 */
export const getNextOuting = (outings: OutingRow[], now: Date = new Date()): OutingRow | null => {
  const active = outings.filter(isActiveOuting);
  if (active.length === 0) return null;

  const upcoming = active
    .filter((outing) => isStillToCome(outing.start_date, now))
    .sort((a, b) => (toTime(a.start_date) ?? 0) - (toTime(b.start_date) ?? 0));
  if (upcoming.length > 0) return upcoming[0];

  const ongoing = active.find((outing) => outing.status === 'ongoing');
  if (ongoing) return ongoing;

  const past = active
    .filter((outing) => toTime(outing.start_date) !== null)
    .sort((a, b) => (toTime(b.start_date) ?? 0) - (toTime(a.start_date) ?? 0));
  return past[0] ?? active[0];
};

/** Max outings listed in the « À venir » section. */
export const UPCOMING_OUTINGS_LIMIT = 5;

/**
 * Active outings still to come, soonest first, followed by the active outings without a date
 * (in the given order). `excludeId` skips the outing already highlighted as « Prochaine sortie ».
 */
export const getUpcomingOutings = (
  outings: OutingRow[],
  now: Date = new Date(),
  excludeId?: string | null,
  limit: number = UPCOMING_OUTINGS_LIMIT,
): OutingRow[] => {
  const candidates = outings.filter((outing) => isActiveOuting(outing) && outing.id !== excludeId);
  const dated = candidates
    .filter((outing) => isStillToCome(outing.start_date, now))
    .sort((a, b) => (toTime(a.start_date) ?? 0) - (toTime(b.start_date) ?? 0));
  const undated = candidates.filter((outing) => outing.start_date === null);
  return [...dated, ...undated].slice(0, limit);
};

/** « mer. 11 nov. · 18:00 », or « Date à définir » without date. */
export const formatUpcomingDate = (value: string | null): string => {
  if (value === null) return UNDATED_OUTING_LABEL;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const day = date.toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  const time = date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  return `${day} · ${time}`;
};
