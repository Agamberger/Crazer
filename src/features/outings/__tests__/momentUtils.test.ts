import {
  formatMoments,
  freeMomentRange,
  momentsOfSlots,
  momentsToSlots,
  suggestOutingTitle,
  toggleMoment,
  upcomingDays,
  upcomingMoments,
} from '../utils/momentUtils';

describe('momentUtils', () => {
  it('toggleMoment adds and removes a moment, and leaves the others alone', () => {
    expect(toggleMoment([], 'evening')).toEqual(['evening']);
    expect(toggleMoment(['evening'], 'evening')).toEqual([]);
    expect(toggleMoment(['evening'], 'morning')).toEqual(['morning', 'evening']);
    expect(toggleMoment(['morning', 'afternoon', 'evening'], 'afternoon')).toEqual([
      'morning',
      'evening',
    ]);
  });

  it('momentsToSlots joins the moments that follow each other, or gives the evening', () => {
    expect(momentsToSlots([])).toEqual([{ start: '18:00', end: '23:00' }]);
    expect(momentsToSlots(['morning', 'afternoon'])).toEqual([{ start: '09:00', end: '18:00' }]);
    expect(momentsToSlots(['morning', 'evening'])).toEqual([
      { start: '09:00', end: '12:00' },
      { start: '18:00', end: '23:00' },
    ]);
  });

  it('momentsOfSlots reads them back', () => {
    expect(momentsOfSlots(momentsToSlots(['morning', 'evening']))).toEqual(['morning', 'evening']);
    expect(momentsOfSlots([{ start: '09:00', end: '18:00' }])).toEqual(['morning', 'afternoon']);
  });

  it('freeMomentRange gives the first moment left', () => {
    expect(freeMomentRange([{ start: '18:00', end: '23:00' }])).toEqual({
      start: '09:00',
      end: '12:00',
    });
    expect(freeMomentRange([{ start: '10:00', end: '13:00' }])).toEqual({
      start: '18:00',
      end: '23:00',
    });
    expect(freeMomentRange([{ start: '09:00', end: '23:00' }])).toBeNull();
  });

  const at = (hour: number) => new Date(2027, 0, 9, hour);

  it('upcomingDays leaves out the days that are over, today too after its evening', () => {
    const days = ['2027-01-08', '2027-01-09', '2027-01-10'];
    expect(upcomingDays(days, at(22))).toEqual(['2027-01-09', '2027-01-10']);
    expect(upcomingDays(days, at(23))).toEqual(['2027-01-10']);
  });

  it('upcomingMoments leaves out what is over today, down to the evening', () => {
    const all = ['morning', 'afternoon', 'evening'] as const;
    expect(upcomingMoments('2027-01-09', all, at(11))).toEqual(all);
    expect(upcomingMoments('2027-01-09', all, at(12))).toEqual(['afternoon', 'evening']);
    expect(upcomingMoments('2027-01-09', ['afternoon'], at(20))).toEqual(['evening']);
    expect(upcomingMoments('2027-01-10', all, at(20))).toEqual(all);
    expect(upcomingMoments('2027-01-09', all, at(23))).toEqual([]);
  });

  it('formatMoments', () => {
    expect(formatMoments([])).toBe('Soir, à confirmer');
    expect(formatMoments(['evening'])).toBe('Soir');
    expect(formatMoments(['morning', 'afternoon'])).toBe('Matin et aprem');
    expect(formatMoments(['morning', 'evening'])).toBe('Matin et soir');
    expect(formatMoments(['morning', 'afternoon', 'evening'])).toBe('Toute la journée');
  });

  it('suggestOutingTitle names a single day, with its single moment', () => {
    expect(suggestOutingTitle(['2027-01-09'], { '2027-01-09': ['evening'] })).toBe('Samedi soir');
    expect(suggestOutingTitle(['2027-01-09'], {})).toBe('Samedi');
    expect(suggestOutingTitle([], {})).toBe('Sortie entre amis');
    expect(suggestOutingTitle(['2027-01-09', '2027-01-11'], {})).toBe('Sortie entre amis');
  });

  it('suggestOutingTitle names a Saturday and its Sunday, whatever their order', () => {
    expect(suggestOutingTitle(['2027-01-10', '2027-01-09'], {})).toBe('Week-end entre amis');
    expect(suggestOutingTitle(['2027-01-09', '2027-01-17'], {})).toBe('Sortie entre amis');
  });

  it('suggestOutingTitle starts with the wish when there is a single one', () => {
    const wish = (title: string) => ({ title, placeId: null });
    const evening = { '2027-01-09': ['evening' as const] };
    expect(suggestOutingTitle(['2027-01-09'], evening, [wish('Ciné')])).toBe('Ciné samedi soir');
    expect(suggestOutingTitle(['2027-01-09'], evening, [wish('Ciné'), wish('Bar')])).toBe(
      'Samedi soir',
    );
    // The field of the name could not hold it.
    expect(suggestOutingTitle(['2027-01-09'], evening, [wish('a'.repeat(100))])).toBe(
      'Samedi soir',
    );
  });
});
