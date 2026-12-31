import { contrastRatio, mix, readableTint, withAlpha } from '../colorUtils';
import { createTheme, THEMES } from '../createTheme';
import {
  DEFAULT_THEME_NAME,
  ILLUSTRATION_COLORS,
  isThemeName,
  PALETTES,
  THEME_NAMES,
} from '../palettes';
import type { Palette } from '../types';

const HEX = /^#[0-9A-F]{6}$/i;

describe('palettes', () => {
  it('lists every theme, the default first', () => {
    expect(THEME_NAMES).toEqual(['night', 'sun', 'mint', 'candy']);
    expect(THEME_NAMES[0]).toBe(DEFAULT_THEME_NAME);
  });

  it.each(THEME_NAMES)('%s defines every role as a 6-digit hex color', (name) => {
    const palette: Palette = PALETTES[name];
    const { label, scheme, ...roles } = palette;
    expect(label.length).toBeGreaterThan(0);
    expect(['dark', 'light']).toContain(scheme);
    Object.values(roles).forEach((value) => expect(value).toMatch(HEX));
  });

  it('recognises only known theme names', () => {
    expect(isThemeName('mint')).toBe(true);
    expect(isThemeName('ocean')).toBe(false);
    expect(isThemeName('toString')).toBe(false);
    expect(isThemeName(undefined)).toBe(false);
  });
});

describe('readable contrast (WCAG AA)', () => {
  const pairs: [string, (p: Palette) => [string, string], number][] = [
    ['text on background', (p) => [p.text, p.background], 4.5],
    ['text on surface', (p) => [p.text, p.surface], 4.5],
    ['text on surfaceAlt', (p) => [p.text, p.surfaceAlt], 4.5],
    ['muted text on background', (p) => [p.textMuted, p.background], 4.5],
    ['muted text on surface', (p) => [p.textMuted, p.surface], 4.5],
    ['onAccent on accent', (p) => [p.onAccent, p.accent], 4.5],
    ['onAccentAlt on accentAlt', (p) => [p.onAccentAlt, p.accentAlt], 4.5],
    ['accentText on background', (p) => [p.accentText, p.background], 4.5],
    ['accentText on surface', (p) => [p.accentText, p.surface], 4.5],
  ];

  THEME_NAMES.forEach((name) => {
    it.each(pairs)(`${name}: %s`, (_label, pick, minimum) => {
      const [foreground, background] = pick(PALETTES[name]);
      expect(contrastRatio(foreground, background)).toBeGreaterThanOrEqual(minimum);
    });
  });

  it.each(THEME_NAMES)('%s: status colors and hints stay legible', (name) => {
    const { colors } = THEMES[name];
    [colors.success, colors.warning, colors.error].forEach((color) => {
      expect(contrastRatio(color, colors.surface)).toBeGreaterThanOrEqual(4.5);
    });
    expect(contrastRatio(colors.textMuted, colors.surface)).toBeGreaterThanOrEqual(3);
  });
});

describe('illustration colors', () => {
  const { ink, paper, sky, wishes, faces } = ILLUSTRATION_COLORS;
  const fills = [paper, ...Object.values(sky), ...Object.values(wishes), ...faces];

  it.each(fills)('ink is readable on %s', (fill) => {
    expect(contrastRatio(ink, fill)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(THEME_NAMES)('%s: drawings and ticket labels stand out', (name) => {
    const { colors } = THEMES[name];
    fills.forEach((fill) => {
      [colors.background, colors.surface].forEach((background) =>
        expect(contrastRatio(readableTint(fill, background), background)).toBeGreaterThanOrEqual(3),
      );
    });
    expect(contrastRatio(colors.textSecondary, colors.surfaceLight)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('createTheme', () => {
  it('maps palette roles to semantic colors', () => {
    const theme = createTheme('sun');
    const palette = PALETTES.sun;
    expect(theme.name).toBe('sun');
    expect(theme.label).toBe('Soleil');
    expect(theme.scheme).toBe('light');
    expect(theme.colors).toMatchObject({
      primary: palette.accent,
      onPrimary: palette.onAccent,
      primaryText: palette.accentText,
      secondary: palette.accentAlt,
      background: palette.background,
      surface: palette.surface,
      surfaceLight: palette.surfaceAlt,
      textPrimary: palette.text,
      textSecondary: palette.textMuted,
      border: palette.line,
    });
  });

  it('builds every theme once with shared tokens', () => {
    THEME_NAMES.forEach((name) => {
      expect(THEMES[name].name).toBe(name);
      expect(THEMES[name].spacing).toBe(THEMES.night.spacing);
    });
  });
});

describe('colorUtils', () => {
  it('mixes two colors', () => {
    expect(mix('#000000', '#FFFFFF', 0)).toBe('#000000');
    expect(mix('#000000', '#FFFFFF', 1)).toBe('#FFFFFF');
    expect(mix('#000000', '#FFFFFF', 0.5)).toBe('#808080');
  });

  it('adds transparency', () => {
    expect(withAlpha('#FF8000', 0.5)).toBe('rgba(255, 128, 0, 0.5)');
  });

  it('computes WCAG contrast', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 0);
    expect(contrastRatio('#777777', '#777777')).toBe(1);
  });

  it('keeps a color that already stands out', () => {
    expect(readableTint('#FFC857', '#14121F')).toBe('#FFC857');
  });

  it('rejects colors it cannot parse', () => {
    expect(() => mix('red', '#FFFFFF', 0.5)).toThrow('Expected a #RRGGBB color');
  });
});
