import {
  formatMoments,
  momentsToRange,
  suggestOutingTitle,
  toggleMoment,
  upcomingMoments,
} from '../utils/momentUtils';

describe('momentUtils', () => {
  describe('toggleMoment', () => {
    it('adds and removes a moment', () => {
      expect(toggleMoment([], 'evening')).toEqual(['evening']);
      expect(toggleMoment(['evening'], 'evening')).toEqual([]);
      expect(toggleMoment(['evening'], 'afternoon')).toEqual(['afternoon', 'evening']);
      expect(toggleMoment(['morning', 'afternoon'], 'morning')).toEqual(['afternoon']);
    });

    it('never leaves a gap: there is one slot per day', () => {
      expect(toggleMoment(['morning'], 'evening')).toEqual(['morning', 'afternoon', 'evening']);
      expect(toggleMoment(['morning', 'afternoon', 'evening'], 'afternoon')).toEqual(['evening']);
    });
  });

  it('momentsToRange covers the moments, or the evening without any', () => {
    expect(momentsToRange(['evening'])).toEqual({ start: '18:00', end: '23:00' });
    expect(momentsToRange(['morning', 'afternoon'])).toEqual({ start: '09:00', end: '18:00' });
    expect(momentsToRange([])).toEqual({ start: '18:00', end: '23:00' });
    expect(momentsToRange(['morning', 'afternoon', 'evening'])).toEqual({
      start: '09:00',
      end: '23:00',
    });
  });

  it('upcomingMoments leaves out what is over today, down to the evening', () => {
    const at = (hour: number) => new Date(2027, 0, 9, hour);
    const all = ['morning', 'afternoon', 'evening'] as const;
    expect(upcomingMoments('2027-01-09', all, at(11))).toEqual(all);
    expect(upcomingMoments('2027-01-09', all, at(12))).toEqual(['afternoon', 'evening']);
    expect(upcomingMoments('2027-01-09', ['afternoon'], at(20))).toEqual(['evening']);
    expect(upcomingMoments('2027-01-10', all, at(20))).toEqual(all);
  });

  it('formatMoments', () => {
    expect(formatMoments([])).toBe('Soir, à confirmer');
    expect(formatMoments(['evening'])).toBe('Soir');
    expect(formatMoments(['morning', 'afternoon'])).toBe('Matin et aprem');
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
