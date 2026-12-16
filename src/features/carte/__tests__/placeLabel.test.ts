import { placeLabel } from '../utils/placeLabel';

describe('placeLabel', () => {
  it('joins the name and the address', () => {
    expect(placeLabel('Strike', '1 rue X')).toBe('Strike · 1 rue X');
  });

  it('gives the name alone when the address is missing or blank', () => {
    expect(placeLabel('Strike', null)).toBe('Strike');
    expect(placeLabel('Strike', undefined)).toBe('Strike');
    expect(placeLabel('Strike', '  ')).toBe('Strike');
  });

  it('gives the address alone when it already starts with the name, whatever the case', () => {
    expect(placeLabel('12 Rue de la Paix', '12 Rue de la Paix, 75002 Paris')).toBe(
      '12 Rue de la Paix, 75002 Paris',
    );
    expect(placeLabel('12 rue de la paix', '12 Rue de la Paix, 75002 Paris')).toBe(
      '12 Rue de la Paix, 75002 Paris',
    );
  });

  it('keeps the name when the address only starts with the same letters', () => {
    expect(placeLabel('Bar', 'Barbès, 75018 Paris')).toBe('Bar · Barbès, 75018 Paris');
    expect(placeLabel('Café', 'Café de Paris, 12 rue X')).toBe('Café · Café de Paris, 12 rue X');
  });

  it('drops the name when the address is exactly the name', () => {
    expect(placeLabel('Strike', 'Strike')).toBe('Strike');
    expect(placeLabel('Strike', 'Strike , Paris')).toBe('Strike , Paris');
  });
});
