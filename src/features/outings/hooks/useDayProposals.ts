import { useState } from 'react';
import { DayMoment, DayShortcut, ProposedTime } from '../types/creation';
import { DayKey } from '../types/scheduling';
import { toDayKey } from '../utils/availabilityUtils';
import { mergeMoments, momentAt, toggleMoment, upcomingMoments } from '../utils/momentUtils';
import { isShortcutSelected } from '../utils/proposalCalendarUtils';

type MomentsByDay = ProposedTime['momentsByDay'];

const DEFAULT_MOMENTS: DayMoment[] = ['evening'];

export interface DayProposals extends ProposedTime {
  /** Day whose moments are open, proposed or not. */
  activeDay: DayKey | null;
  /** Opens a day, and proposes it when it is not yet; the open day is closed, and kept. */
  tapDay: (day: DayKey) => void;
  removeDay: (day: DayKey) => void;
  /** A day left without any moment is no longer proposed; it stays open to choose another one. */
  tapMoment: (day: DayKey, moment: DayMoment) => void;
  /** Adds the moments of a shortcut to those already chosen, or takes them back. */
  tapShortcut: (shortcut: DayShortcut) => void;
  /** « Maintenant » takes the place of the proposed days, until another one is tapped. */
  tapNow: () => void;
}

const withoutDay = (moments: MomentsByDay, removed: DayKey): MomentsByDay =>
  Object.fromEntries(Object.entries(moments).filter(([day]) => day !== removed));

const withShortcut = (current: MomentsByDay, { moments }: DayShortcut): MomentsByDay => ({
  ...current,
  ...Object.fromEntries(
    Object.entries(moments).map(([day, added]) => [day, mergeMoments(current[day] ?? [], added)]),
  ),
});

const withoutShortcut = (current: MomentsByDay, { moments }: DayShortcut): MomentsByDay =>
  Object.fromEntries(
    Object.entries(current)
      .map(([day, chosen]): [DayKey, DayMoment[]] => [
        day,
        chosen.filter((moment) => !moments[day]?.includes(moment)),
      ])
      .filter(([, chosen]) => chosen.length > 0),
  );

/**
 * Days and moments proposed for a new outing.
 * @param now moments already over at that time are never proposed.
 */
export const useDayProposals = (now: Date): DayProposals => {
  const [proposedMoments, setProposedMoments] = useState<MomentsByDay>({});
  const [isNow, setIsNow] = useState(false);
  const [activeDay, setActiveDay] = useState<DayKey | null>(null);
  /** A new day starts with the moments chosen last: proposing several evenings takes one tap each. */
  const [lastMoments, setLastMoments] = useState<DayMoment[]>(DEFAULT_MOMENTS);

  const momentsByDay: MomentsByDay = isNow ? { [toDayKey(now)]: [momentAt(now)] } : proposedMoments;

  const removeDay = (day: DayKey) => setProposedMoments((current) => withoutDay(current, day));

  return {
    days: Object.keys(momentsByDay).sort(),
    momentsByDay,
    isNow,
    activeDay,
    tapDay: (day) => {
      if (activeDay === day) {
        setActiveDay(null);
        return;
      }
      if (!proposedMoments[day]) {
        const moments = upcomingMoments(day, lastMoments, now);
        if (moments.length === 0) return;
        setProposedMoments((current) => ({ ...current, [day]: moments }));
      }
      setIsNow(false);
      setActiveDay(day);
    },
    removeDay: (day) => {
      removeDay(day);
      setActiveDay(null);
    },
    tapMoment: (day, moment) => {
      const moments = toggleMoment(proposedMoments[day] ?? [], moment);
      if (moments.length === 0) {
        removeDay(day);
        return;
      }
      setProposedMoments((current) => ({ ...current, [day]: moments }));
      setLastMoments(moments);
    },
    tapShortcut: (shortcut) => {
      setIsNow(false);
      setProposedMoments((current) =>
        isShortcutSelected(shortcut, current)
          ? withoutShortcut(current, shortcut)
          : withShortcut(current, shortcut),
      );
      setActiveDay(null);
    },
    tapNow: () => {
      setIsNow(!isNow);
      setProposedMoments({});
      setActiveDay(null);
    },
  };
};
