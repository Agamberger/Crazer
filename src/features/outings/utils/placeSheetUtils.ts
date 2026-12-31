import { OutingPlace } from '../types/thread';

/** The sheet a line of choices opens. */
export interface ChoiceSheet {
  place: OutingPlace;
  /** Button that does the same as a tap on the line; `null` when there is nothing left to do. */
  actionTitle: string | null;
}

/** Only a public place has a sheet: a private address is never looked up outside Crazer. */
export const choiceSheetOf = (
  place: OutingPlace | null | undefined,
  actionTitle: string | null,
): ChoiceSheet | undefined => (place?.isPublic ? { place, actionTitle } : undefined);

/** « Voter », or what a tap on the line of the place does. */
export const choiceActionTitle = (isPicking: boolean, isChecked: boolean): string | null => {
  if (isPicking) return isChecked ? null : 'Choisir ce lieu';
  return isChecked ? 'Retirer mon vote' : 'Voter';
};
