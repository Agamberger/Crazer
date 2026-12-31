import { PlannedOutingRow } from '@/shared/types';
import { isKeptStep } from '@/shared/utils/outingUtils';
import { OutingMember } from '../types/scheduling';
import { OptionView, OutingPlace, StepChoicesData, StepGroup, ThreadStep } from '../types/thread';
import { attendingMembers } from './availabilityUtils';
import { isSameDay } from './calendarUtils';
import { clockTime, stepPhase } from './liveUtils';
import { sortProgrammeSteps } from './programmeUtils';
import { isSameWish, normalizeText } from './wishUtils';

export const NO_STEP_CHOICES: StepChoicesData = { options: [], choices: [], places: [] };

const QUESTIONS: Record<string, string> = {
  resto: 'On mange où ?',
  restaurant: 'On mange où ?',
  bar: 'Quel bar ?',
  cine: 'Quel ciné ?',
  balade: 'On se balade où ?',
  sport: 'Où faire du sport ?',
  jeux: 'On joue où ?',
  concert: 'Quel concert ?',
  expo: 'Quelle expo ?',
  cafe: 'Quel café ?',
  'pique-nique': 'Où pique-niquer ?',
};

/** Question asked for a step whose place is not chosen: « Resto » → « On mange où ? ». */
export const stepQuestion = (title: string): string =>
  QUESTIONS[normalizeText(title)] ?? `${title.trim()} : où ?`;

/** Names as a sentence: « Bob », « Bob et Inès », « Bob, Inès et Tom ». */
export const joinNames = (names: ReadonlyArray<string>): string =>
  names.length < 2
    ? names.join('')
    : `${names.slice(0, -1).join(', ')} et ${names[names.length - 1]}`;

/**
 * Options of a step with their voters (attendees only), in the order they were proposed. Once the
 * group is split, a person is only counted where they go.
 */
const optionViews = (
  { id: stepId, choice_status }: PlannedOutingRow,
  data: StepChoicesData,
  attending: ReadonlyArray<OutingMember>,
  userId: string | null,
): OptionView[] =>
  data.options
    .filter((option) => option.stepId === stepId)
    .map((option) => {
      const voterIds = new Set(
        data.choices
          .filter((c) => c.optionId === option.id && (choice_status !== 'split' || c.isGroup))
          .map((c) => c.userId),
      );
      return {
        option,
        place: data.places.find((place) => place.id === option.placeId) ?? null,
        voters: attending.filter((member) => voterIds.has(member.userId)),
        isMine: userId !== null && voterIds.has(userId),
      };
    });

/** Most chosen options first (ties keep the proposal order). */
export const rankOptions = (options: ReadonlyArray<OptionView>): OptionView[] =>
  [...options].sort((a, b) => b.voters.length - a.voters.length);

/**
 * Whether the group would really split up: each person goes to the most wanted of their choices
 * (`decide_outing_step`), so an option that suits everybody makes a single group.
 */
export const canSplitUp = (options: ReadonlyArray<OptionView>): boolean => {
  const ranked = rankOptions(options);
  const voterIds = options.flatMap(({ voters }) => voters.map(({ userId }) => userId));
  const favourites = voterIds.map((id) =>
    ranked.find(({ voters }) => voters.some(({ userId }) => userId === id)),
  );
  return new Set(favourites).size > 1;
};

/**
 * Groups of a split: one per chosen option, the largest first. Those who did not choose follow
 * the largest group.
 */
export const buildGroups = (
  options: ReadonlyArray<OptionView>,
  attending: ReadonlyArray<OutingMember>,
): StepGroup[] => {
  const chosen = rankOptions(options).filter((view) => view.voters.length > 0);
  const voterIds = new Set(chosen.flatMap((view) => view.voters.map((m) => m.userId)));
  const undecided = attending.filter((member) => !voterIds.has(member.userId));
  return chosen.map((view, index) => ({
    ...view,
    members: index === 0 ? [...view.voters, ...undecided] : view.voters,
  }));
};

/**
 * Steps of an outing as shown in the thread, in chronological order (cancelled and skipped ones excluded).
 * @param steps steps of the outing.
 * @param data options, choices and places of the outing.
 * @param members participants of the outing (only attendees count).
 * @param userId current user, whose own choices are flagged.
 */
export const buildThreadSteps = (
  steps: ReadonlyArray<PlannedOutingRow>,
  data: StepChoicesData,
  members: ReadonlyArray<OutingMember>,
  userId: string | null,
): ThreadStep[] => {
  const attending = attendingMembers(members);
  const planned = sortProgrammeSteps(steps.filter(isKeptStep));
  // On the day: what is done, the step in progress, then the ones to come, even if late.
  const active = [
    ...planned.filter((step) => stepPhase(step) === 'done'),
    ...planned.filter((step) => stepPhase(step) === 'current'),
    ...planned.filter((step) => stepPhase(step) === 'upcoming'),
  ];

  return active.map((step, index): ThreadStep => {
    const base = { step, number: index + 1 };
    const options = optionViews(step, data, attending, userId);
    // A step named after one of its options (« Chez Lulu ») asks a neutral question.
    const isNamedAfterOption = options.some(({ option }) => isSameWish(option.title, step.title));
    const question = isNamedAfterOption ? 'On va où ?' : stepQuestion(step.title);
    const isQuestion = step.choice_status === 'open' || step.choice_status === 'split';

    // A question always has an option: none means that they are not loaded.
    if (isQuestion && options.length === 0) return { ...base, kind: 'unavailable', question };
    if (step.choice_status === 'split') {
      const groups = buildGroups(options, attending);
      // Everybody ended up at the same place: no longer a split to show.
      if (groups.length > 1) return { ...base, kind: 'split', question, groups };
    }
    const isDecided = step.choice_status === 'decided';
    if (isQuestion || (!isDecided && !step.place_id)) {
      return { ...base, kind: 'poll', question, options };
    }
    // The step has the name and the place of the option the group decided.
    return {
      ...base,
      kind: 'fixed',
      title: step.title,
      place: data.places.find((place) => place.id === step.place_id) ?? null,
      isDecided,
    };
  });
};

/** `HH:mm` local time of a step. */
export const stepTime = (step: Pick<PlannedOutingRow, 'scheduled_for'>): string =>
  clockTime(new Date(step.scheduled_for));

/** « dim. 15 nov. » for a step on another day than `previous`, `undefined` on the same day. */
export const stepDayLabel = (
  step: Pick<PlannedOutingRow, 'scheduled_for'>,
  previous: string,
): string | undefined => {
  const date = new Date(step.scheduled_for);
  if (isSameDay(date, new Date(previous))) return undefined;
  return date.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
};

/** A place that can be drawn on a map. */
export type LocatedPlace = OutingPlace & { latitude: number; longitude: number };

const isLocated = (place: OutingPlace): place is LocatedPlace =>
  place.latitude !== null && place.longitude !== null;

/** Places of the outing drawn on its map: those whose position is known. */
export const locatedPlaces = (places: ReadonlyArray<OutingPlace>): LocatedPlace[] =>
  places.filter(isLocated);

const MIN_ZOOM = 3;
const MAX_ZOOM = 15;
/** Part of the world (in degrees) seen on a small map at zoom 0. */
const DEGREES_AT_ZOOM_0 = 200;

/** Centre and zoom showing every place. */
export const regionOf = (
  places: ReadonlyArray<LocatedPlace>,
): { latitude: number; longitude: number; zoomLevel: number } => {
  const latitudes = places.map((place) => place.latitude);
  const longitudes = places.map((place) => place.longitude);
  const [south, north] = [Math.min(...latitudes), Math.max(...latitudes)];
  const [west, east] = [Math.min(...longitudes), Math.max(...longitudes)];
  // The map is wider than high: a latitude span needs about twice the room.
  const span = Math.max(east - west, (north - south) * 2.5);
  const zoom = span > 0 ? Math.floor(Math.log2(DEGREES_AT_ZOOM_0 / span)) : MAX_ZOOM;
  return {
    latitude: (south + north) / 2,
    longitude: (west + east) / 2,
    zoomLevel: Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom)),
  };
};
