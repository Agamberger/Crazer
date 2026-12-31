import { OutingRow, PlannedOutingRow } from '@/shared/types';
import { OutingPresence, PresenceGroups } from '../types/live';
import { OutingMember } from '../types/scheduling';
import { OutingPlace, ThreadStep } from '../types/thread';
import { attendingMembers } from './availabilityUtils';
import { isSameDay } from './calendarUtils';

const MINUTE_MS = 60_000;
/** An outing planned in the evening can still be started after midnight. */
const LATE_START_MS = 12 * 60 * MINUTE_MS;
/** Around its time, a step is neither early nor late. */
const ON_TIME_MIN = 5;

/** Where a step stands on the day: over, in progress, or to come. */
export type StepPhase = 'done' | 'current' | 'upcoming';

export const stepPhase = (step: Pick<PlannedOutingRow, 'started_at' | 'finished_at'>): StepPhase =>
  step.finished_at ? 'done' : step.started_at ? 'current' : 'upcoming';

/** The outing is planned for today (or for last night) and has not started. */
export const canStartOuting = (
  outing: Pick<OutingRow, 'start_date' | 'status'>,
  now: Date,
): boolean => {
  if (!outing.start_date || (outing.status !== 'draft' && outing.status !== 'planned')) {
    return false;
  }
  const start = new Date(outing.start_date);
  const late = now.getTime() - start.getTime();
  return isSameDay(start, now) || (late > 0 && late < LATE_START_MS);
};

/** « 45 min », « 1h », « 1h05 ». */
export const formatMinutes = (minutes: number): string => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours}h` : `${hours}h${String(rest).padStart(2, '0')}`;
};

/** « 18:00 » */
export const clockTime = (date: Date): string =>
  date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

const clock = (value: string): string => clockTime(new Date(value));

const minutesBetween = (from: string, to: string): number =>
  Math.max(0, Math.round((new Date(to).getTime() - new Date(from).getTime()) / MINUTE_MS));

/** State of a step on the day: « Fait à 19:10 · 1h20 », « En cours depuis 20:30 », « À 21:00 · dans 45 min ». */
export const liveStatus = (
  step: Pick<PlannedOutingRow, 'started_at' | 'finished_at' | 'scheduled_for'>,
  now: Date,
): string => {
  if (step.started_at && step.finished_at) {
    const lasted = minutesBetween(step.started_at, step.finished_at);
    return `Fait à ${clock(step.started_at)}${lasted > 0 ? ` · ${formatMinutes(lasted)}` : ''}`;
  }
  if (step.started_at) return `En cours depuis ${clock(step.started_at)}`;

  const wait = Math.round((new Date(step.scheduled_for).getTime() - now.getTime()) / MINUTE_MS);
  if (Math.abs(wait) < ON_TIME_MIN) return 'C’est l’heure';
  return wait > 0
    ? `À ${clock(step.scheduled_for)} · dans ${formatMinutes(wait)}`
    : `Prévu à ${clock(step.scheduled_for)} · ${formatMinutes(-wait)} de retard`;
};

/** Attendees by where they are; without news of someone, they are on the way. */
export const groupPresences = (
  members: ReadonlyArray<OutingMember>,
  presences: ReadonlyArray<OutingPresence>,
): PresenceGroups => {
  const statusOf = new Map(presences.map(({ userId, status }) => [userId, status]));
  const attending = attendingMembers(members);
  const at = (status: OutingPresence['status']) =>
    attending.filter((member) => (statusOf.get(member.userId) ?? 'on_the_way') === status);
  return { here: at('here'), onTheWay: at('on_the_way'), left: at('left') };
};

/** Where the user goes for a step: its place, or the place of their group. */
export const destinationOf = (item: ThreadStep, userId: string | null): OutingPlace | null => {
  if (item.kind === 'fixed') return item.place;
  if (item.kind !== 'split') return null;
  return (
    item.groups.find(({ members }) => members.some((member) => member.userId === userId))?.place ??
    null
  );
};

/** Directions to a place in the maps app, `null` when nothing locates it. */
export const directionsUrl = (place: OutingPlace): string | null => {
  const base = 'https://www.google.com/maps/dir/?api=1&destination=';
  if (place.googlePlaceId) {
    const name = encodeURIComponent(place.name ?? 'Lieu');
    return `${base}${name}&destination_place_id=${encodeURIComponent(place.googlePlaceId)}`;
  }
  if (place.latitude !== null && place.longitude !== null) {
    return `${base}${place.latitude},${place.longitude}`;
  }
  const text = [place.name, place.address].filter(Boolean).join(', ');
  return text ? `${base}${encodeURIComponent(text)}` : null;
};

/** « 3 étapes, de 19:02 à 23:40 », once the outing is over. */
export const outingSummary = (steps: ReadonlyArray<PlannedOutingRow>): string => {
  const done = steps.filter((step) => step.started_at && step.finished_at);
  if (done.length === 0) return 'La sortie est terminée.';
  const starts = done.map((step) => step.started_at as string).sort();
  const ends = done.map((step) => step.finished_at as string).sort();
  const count = `${done.length} étape${done.length > 1 ? 's' : ''}`;
  return `${count}, de ${clock(starts[0])} à ${clock(ends[ends.length - 1])}.`;
};
