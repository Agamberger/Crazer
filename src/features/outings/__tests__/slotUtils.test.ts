import {
  commonSlotsLabel,
  formatSlots,
  intersectSlots,
  longestSlot,
  mergeSlots,
} from '../utils/slotUtils';

const MORNING = { start: '09:00', end: '12:00' };
const AFTERNOON = { start: '12:00', end: '18:00' };
const EVENING = { start: '18:00', end: '23:00' };

describe('slotUtils', () => {
  it('mergeSlots sorts, and joins the slots that touch or overlap', () => {
    expect(mergeSlots([EVENING, MORNING])).toEqual([MORNING, EVENING]);
    expect(mergeSlots([AFTERNOON, MORNING])).toEqual([{ start: '09:00', end: '18:00' }]);
    expect(mergeSlots([{ start: '09:00', end: '20:00' }, AFTERNOON])).toEqual([
      { start: '09:00', end: '20:00' },
    ]);
  });

  it('intersectSlots keeps the times everybody shares', () => {
    expect(intersectSlots([])).toEqual([]);
    expect(intersectSlots([[EVENING, MORNING]])).toEqual([MORNING, EVENING]);
    expect(
      intersectSlots([[MORNING, EVENING], [{ start: '10:00', end: '20:00' }], [EVENING, MORNING]]),
    ).toEqual([
      { start: '10:00', end: '12:00' },
      { start: '18:00', end: '20:00' },
    ]);
  });

  it('intersectSlots finds nothing when the slots only touch', () => {
    expect(intersectSlots([[MORNING], [AFTERNOON]])).toEqual([]);
  });

  it('longestSlot takes the latest one when level', () => {
    expect(longestSlot([])).toBeNull();
    expect(longestSlot([EVENING, MORNING])).toEqual(EVENING);
    expect(longestSlot([MORNING, { start: '20:00', end: '23:00' }])).toEqual({
      start: '20:00',
      end: '23:00',
    });
  });

  it('tells the hours of a day, or why there is none', () => {
    expect(formatSlots([MORNING, EVENING])).toBe('9h – 12h et 18h – 23h');
    const recap = { day: 'd1', availableMembers: [], commonSlots: [], commonSlot: null };
    expect(commonSlotsLabel(recap)).toBeUndefined();
    const alice = {
      userId: 'alice',
      displayName: 'Alice',
      avatarUrl: null,
      status: 'accepted' as const,
      isOrganizer: true,
    };
    expect(commonSlotsLabel({ ...recap, availableMembers: [alice] })).toBe('Pas de créneau commun');
  });
});
