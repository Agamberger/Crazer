import { PlaceCategory, PlannedOutingRow } from '@/shared/types';
import { OutingMember } from './scheduling';

/** One of the possible answers to a step's question (« On mange où ? »). */
export interface StepOption {
  id: string;
  stepId: string;
  title: string;
  placeId: string | null;
  createdAt: string;
}

/** An option a member wants for a step; they can want several. */
export interface StepChoice {
  stepId: string;
  optionId: string;
  userId: string;
  /** Once the group is split: the one they go to (one per member and per step). */
  isGroup: boolean;
}

/** A place of the outing, with its position when it is known (never for a Google place). */
export interface OutingPlace {
  id: string;
  name: string | null;
  address: string | null;
  category: PlaceCategory | null;
  googlePlaceId: string | null;
  latitude: number | null;
  longitude: number | null;
  /** Off for an address somebody shared with the group (« Chez Tom »). */
  isPublic: boolean;
  /** Created by the user, who may take it to another group even when it is private. */
  isMine: boolean;
}

/** Everything loaded for the questions of an outing's steps. */
export interface StepChoicesData {
  options: StepOption[];
  choices: StepChoice[];
  places: OutingPlace[];
}

/** An option with the members who chose it. */
export interface OptionView {
  option: StepOption;
  place: OutingPlace | null;
  voters: OutingMember[];
  isMine: boolean;
}

/** One group of a split step: where it goes and who follows. */
export interface StepGroup extends OptionView {
  /** The voters, and in the largest group those who did not choose. */
  members: OutingMember[];
}

interface ThreadStepBase {
  step: PlannedOutingRow;
  /** Position in the outing, from 1. */
  number: number;
}

/**
 * A step as the thread shows it:
 * - `fixed`: everybody goes to the same place (or the step needs none);
 * - `poll`: the group is choosing;
 * - `split`: each group goes to the option it chose;
 * - `unavailable`: a question whose options are not loaded (yet, or after a failure).
 */
export type ThreadStep = ThreadStepBase &
  (
    | { kind: 'fixed'; title: string; place: OutingPlace | null; isDecided: boolean }
    | { kind: 'poll'; question: string; options: OptionView[] }
    | { kind: 'split'; question: string; groups: StepGroup[] }
    | { kind: 'unavailable'; question: string }
  );
