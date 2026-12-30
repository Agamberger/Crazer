import { ILLUSTRATION_COLORS } from '@/shared/theme';
import { CreationStage, DayMoment, OutingWish } from '../types/creation';
import {
  faceColor,
  Illustration,
  MOMENT_ILLUSTRATIONS,
  wishIllustration,
} from './illustrationUtils';
import { DAY_MOMENTS } from './momentUtils';

export interface CreationDrawingInput {
  stage: CreationStage;
  /** Moments of the day being looked at, or of the last proposed one. */
  moments: ReadonlyArray<DayMoment>;
  lastInviteeId: string | null;
  lastWish: OutingWish | null;
}

/**
 * Drawing of the header: the last choice made on the step.
 * @returns `color: null` while nothing is chosen, `null` when the step has no drawing.
 */
export const creationDrawing = ({
  stage,
  moments,
  lastInviteeId,
  lastWish,
}: CreationDrawingInput): { icon: Illustration['icon']; color: string | null } | null => {
  if (stage === 'invitation') return null;
  if (stage === 'who') {
    return { icon: 'people', color: lastInviteeId ? faceColor(lastInviteeId) : null };
  }
  if (stage === 'wishes') {
    if (!lastWish) return { icon: 'sparkles', color: null };
    const { icon, color } = wishIllustration(lastWish.title, lastWish.placeId !== null);
    return {
      icon,
      color: color === ILLUSTRATION_COLORS.paper ? ILLUSTRATION_COLORS.sky.evening : color,
    };
  }
  const latest = [...DAY_MOMENTS].reverse().find(({ value }) => moments.includes(value));
  return latest
    ? MOMENT_ILLUSTRATIONS[latest.value]
    : { icon: MOMENT_ILLUSTRATIONS.evening.icon, color: null };
};
