import { useState } from 'react';
import { DayMoment, DayShortcut } from '../types/creation';
import { DayKey } from '../types/scheduling';
import { toggleMoment } from '../utils/momentUtils';
import { isShortcutSelected } from '../utils/proposalCalendarUtils';

type MomentsByDay = Record<DayKey, DayMoment[]>;

const DEFAULT_MOMENTS: DayMoment[] = ['evening'];

export interface DayProposals {
  /** Proposed days, in order. */
  days: DayKey[];
  momentsByDay: MomentsByDay;
  /** Proposed day whose moments are open. */
  activeDay: DayKey | null;
  /** Proposes a day and opens it; a proposed day is opened, then removed. */
  tapDay: (day: DayKey) => void;
  removeDay: (day: DayKey) => void;
  /** A day left without any moment is no longer proposed. */
  tapMoment: (day: DayKey, moment: DayMoment) => void;
  tapShortcut: (shortcut: DayShortcut) => void;
}

const withoutDays = (moments: MomentsByDay, removed: ReadonlyArray<DayKey>): MomentsByDay =>
  Object.fromEntries(Object.entries(moments).filter(([day]) => !removed.includes(day)));

/** Days and moments proposed for a new outing. */
export const useDayProposals = (): DayProposals => {
  const [momentsByDay, setMomentsByDay] = useState<MomentsByDay>({});
  const [activeDay, setActiveDay] = useState<DayKey | null>(null);
  /** A new day starts with the moments chosen last: proposing several evenings takes one tap each. */
  const [lastMoments, setLastMoments] = useState<DayMoment[]>(DEFAULT_MOMENTS);

  const removeDay = (day: DayKey) => {
    setMomentsByDay((current) => withoutDays(current, [day]));
    setActiveDay(null);
  };

  return {
    days: Object.keys(momentsByDay).sort(),
    momentsByDay,
    activeDay,
    tapDay: (day) => {
      if (momentsByDay[day] && activeDay === day) {
        removeDay(day);
        return;
      }
      if (!momentsByDay[day]) {
        setMomentsByDay((current) => ({ ...current, [day]: lastMoments }));
      }
      setActiveDay(day);
    },
    removeDay,
    tapMoment: (day, moment) => {
      const moments = toggleMoment(momentsByDay[day] ?? [], moment);
      if (moments.length === 0) {
        removeDay(day);
        return;
      }
      setMomentsByDay((current) => ({ ...current, [day]: moments }));
      setLastMoments(moments);
    },
    tapShortcut: (shortcut) => {
      setMomentsByDay((current) =>
        isShortcutSelected(shortcut, current)
          ? withoutDays(current, Object.keys(shortcut.moments))
          : { ...current, ...shortcut.moments },
      );
      setActiveDay(null);
    },
  };
};
