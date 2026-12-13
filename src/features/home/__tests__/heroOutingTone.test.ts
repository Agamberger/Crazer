import { THEMES, THEME_NAMES, contrastRatio } from '@/shared/theme';
import {
  getHeroOutingTone,
  getHeroOutingToneColors,
  HeroOutingTone,
} from '../utils/heroOutingTone';

const TONES: HeroOutingTone[] = ['live', 'upcoming', 'past'];

describe('getHeroOutingTone', () => {
  it('live wins over past', () => {
    expect(getHeroOutingTone(true, true)).toBe('live');
    expect(getHeroOutingTone(true, false)).toBe('live');
  });

  it('past when over and not live', () => {
    expect(getHeroOutingTone(false, true)).toBe('past');
  });

  it('upcoming otherwise', () => {
    expect(getHeroOutingTone(false, false)).toBe('upcoming');
  });
});

describe.each(THEME_NAMES)('getHeroOutingToneColors — theme %s', (themeName) => {
  const { colors } = THEMES[themeName];

  it('gives a different background to live, upcoming and past', () => {
    const backgrounds = TONES.map((tone) => getHeroOutingToneColors(colors, tone).background);
    expect(new Set(backgrounds).size).toBe(TONES.length);
  });

  it.each(TONES)('keeps the %s text readable (WCAG AA)', (tone) => {
    const { foreground, background } = getHeroOutingToneColors(colors, tone);
    expect(contrastRatio(foreground, background)).toBeGreaterThanOrEqual(4.5);
  });
});
