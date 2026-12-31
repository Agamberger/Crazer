import { OutingRow, PlannedOutingRow } from '@/shared/types';
import {
  LiveAction,
  LiveProgress,
  LiveRole,
  LiveSituation,
  LiveStage,
  ProposalTask,
} from '../types/liveTicket';
import { OptionView, ThreadStep, StepOption } from '../types/thread';
import { toDayKey } from './availabilityUtils';
import { isAtTicketStage } from './guestAnswerUtils';
import { formatOutingDate } from './hubSummaryUtils';
import { canStartOuting, liveStatus, stepPhase } from './liveUtils';
import { formatShortDay } from './proposalCalendarUtils';
import { stepTime } from './threadUtils';
import { normalizeText } from './wishUtils';

const DEPARTURES: Record<string, string> = {
  resto: 'On va au resto',
  restaurant: 'On va au resto',
  bar: 'On va au bar',
  cine: 'On va au ciné',
  balade: 'On va se balader',
  sport: 'On va faire du sport',
  jeux: 'On va jouer',
  concert: 'On va au concert',
  expo: 'On va à l’expo',
  cafe: 'On va au café',
  'pique-nique': 'On va pique-niquer',
};

/** The outing has a programme, can start today, or is in progress. */
export const isAtLiveStage = (
  outing: Pick<OutingRow, 'id' | 'status' | 'start_date'>,
  steps: ReadonlyArray<PlannedOutingRow>,
  now: Date,
): boolean =>
  outing.status === 'ongoing' ||
  canStartOuting(outing, now) ||
  ((outing.status === 'draft' || outing.status === 'planned') && !isAtTicketStage(outing, steps));

export const liveStage = (
  outing: Pick<OutingRow, 'status' | 'start_date'>,
  now: Date,
): LiveStage => {
  if (outing.status === 'ongoing') return 'live';
  if (!outing.start_date) return 'undated';
  return canStartOuting(outing, now) ? 'today' : 'later';
};

/** Once it is over, the outing is what the group did, or what was planned if nothing began. */
export const keptSteps = (steps: ReadonlyArray<ThreadStep>): ThreadStep[] => {
  const done = steps.filter(({ step }) => stepPhase(step) === 'done');
  return done.length > 0 ? done : [...steps];
};

/** A question with answers to choose from, that the user has not answered. */
const awaitsMyVote = (item: ThreadStep): boolean =>
  item.kind === 'poll' && item.options.length > 0 && !item.options.some(({ isMine }) => isMine);

/**
 * What the user is expected to do with the places proposed for a step.
 * @returns `choose` for the organizer until a place is kept, `vote` for the guests until they did,
 * `null` when nothing is expected (or proposed).
 */
export const proposalTask = (item: ThreadStep, role: LiveRole): ProposalTask | null => {
  if (item.kind !== 'poll' || item.options.length === 0 || role === 'invitee') return null;
  if (role === 'organizer') return 'choose';
  return awaitsMyVote(item) ? 'vote' : null;
};

/** What a step is about (« Resto »), even once it has the name of the chosen place. */
export const stepTheme = ({ step }: ThreadStep): string => step.question_title ?? step.title;

export const liveProgress = (steps: ReadonlyArray<ThreadStep>): LiveProgress => ({
  current: steps.find(({ step }) => stepPhase(step) === 'current'),
  next: steps.find(({ step }) => stepPhase(step) === 'upcoming'),
});

/** The option with the most votes, `null` without a vote or when several are level. */
export const winningOption = (options: ReadonlyArray<OptionView>): OptionView | null => {
  const most = Math.max(0, ...options.map(({ voters }) => voters.length));
  const best = options.filter(({ voters }) => most > 0 && voters.length === most);
  return best.length === 1 ? best[0] : null;
};

/** The place offered to be kept for everybody: the winner of the votes, or the only one proposed. */
export const placeToKeep = (options: ReadonlyArray<OptionView>): StepOption | null =>
  (options.length === 1 ? options[0] : winningOption(options))?.option ?? null;

/** The main action on the day: it follows what the user says, and what is on screen. */
export const liveAction = ({
  stage,
  steps,
  view,
  viewed,
  current,
  next,
  myStatus,
  canEnd,
}: LiveSituation): LiveAction => {
  if (stage === 'today') return { kind: 'start' };
  if (view === 'add') return { kind: 'backToNow' };
  if (stage !== 'live') {
    if (viewed) return { kind: 'backToNow' };
    if (stage === 'undated') return { kind: 'chooseDay' };
    const question = steps.find(awaitsMyVote);
    return question ? { kind: 'vote', item: question } : { kind: 'wait' };
  }
  if (viewed && viewed.step.id !== current?.step.id) {
    return stepPhase(viewed.step) === 'upcoming'
      ? { kind: 'goTo', item: viewed, isNext: false }
      : { kind: 'backToNow' };
  }
  if (myStatus === 'left') return { kind: 'comeBack' };
  if (myStatus === 'on_the_way') return { kind: 'arrive', stepId: current?.step.id };
  if (next) return { kind: 'goTo', item: next, isNext: true };
  return { kind: canEnd ? 'finish' : 'leave' };
};

/** « Rendez-vous sam. 2 à 18:00 » */
const meetingLabel = (startDate: string | null, now: Date): string => {
  if (!startDate) return 'Tout est prêt';
  const start = new Date(startDate);
  const day = formatShortDay(toDayKey(start)).toLowerCase();
  if (start < now) return `C’était prévu ${day}`;
  return `Rendez-vous ${day} à ${stepTime({ scheduled_for: startDate })}`;
};

/** Longest name of a place written on a button. */
const MAX_PLACE_LABEL = 24;

/** « Garder Ramen Ya », on the button that chooses a place for everybody. */
export const keepPlaceLabel = (option: StepOption | null): string => {
  if (!option) return 'Coche un lieu';
  return option.title.length > MAX_PLACE_LABEL ? 'Garder ce lieu' : `Garder ${option.title}`;
};

export interface LiveLabelContext {
  stage: LiveStage;
  startDate: string | null;
  canChooseDay: boolean;
  now: Date;
}

export const liveActionLabel = (
  action: LiveAction,
  { stage, startDate, canChooseDay, now }: LiveLabelContext,
): string => {
  switch (action.kind) {
    case 'chooseDay':
      return canChooseDay ? 'Choisir le jour' : 'Dire quand je peux';
    case 'vote':
      return action.item.kind === 'poll' ? action.item.question : 'Choisir où on va';
    case 'wait':
      return meetingLabel(startDate, now);
    case 'choosing':
      return 'Choix du lieu en cours';
    case 'start':
      return 'C’est parti !';
    case 'backToNow':
      return stage === 'live' ? 'Revenir à maintenant' : 'Revenir au programme';
    case 'goTo':
      return action.isNext
        ? (DEPARTURES[normalizeText(stepTheme(action.item))] ?? 'On passe à la suite')
        : 'On y va maintenant';
    case 'arrive':
      return 'J’y suis';
    case 'comeBack':
      return 'Je reviens';
    case 'leave':
      return 'Je rentre';
    case 'finish':
      return 'Finir la sortie';
  }
};

/** Line under the title: when the step on screen is, or the outing itself. */
export const ticketStatus = (
  outing: Pick<OutingRow, 'start_date'>,
  stage: LiveStage,
  shown: ThreadStep | undefined,
  now: Date,
): string | null => {
  if (stage === 'live') return shown ? liveStatus(shown.step, now) : null;
  const date = shown?.step.scheduled_for ?? outing.start_date;
  if (stage === 'undated' || !date) return null;
  return stage === 'today'
    ? liveStatus({ scheduled_for: date, started_at: null, finished_at: null }, now)
    : formatOutingDate(date);
};
