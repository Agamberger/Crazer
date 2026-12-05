import { FIXED_COLORS, PALETTES, STATUS_COLORS, ThemeName } from './palettes';
import { mix, withAlpha } from './colorUtils';
import { iconSizes, opacity, radii, spacing, typography } from './tokens';
import type { Palette, Theme, ThemeColors } from './types';

/** Maps a palette's design roles to the semantic colors components use. */
export function createThemeColors(palette: Palette): ThemeColors {
  const status = STATUS_COLORS[palette.scheme];
  return {
    primary: palette.accent,
    onPrimary: palette.onAccent,
    primaryText: palette.accentText,
    secondary: palette.accentAlt,
    onSecondary: palette.onAccentAlt,
    background: palette.background,
    surface: palette.surface,
    surfaceLight: palette.surfaceAlt,
    surfaceSunken: mix(palette.surface, palette.background, 0.5),
    textPrimary: palette.text,
    textSecondary: palette.textMuted,
    // Hints and placeholders: a step quieter than secondary text, still ≥ 3:1 on surfaces.
    textMuted: mix(palette.textMuted, palette.surface, 0.2),
    border: palette.line,
    success: status.success,
    successBackground: withAlpha(status.success, 0.14),
    warning: status.warning,
    warningBackground: withAlpha(status.warning, 0.14),
    error: status.error,
    errorBackground: withAlpha(status.error, 0.14),
    infoBackground: withAlpha(palette.accentText, 0.12),
    overlay: status.overlay,
    shadow: FIXED_COLORS.shadow,
    transparent: FIXED_COLORS.transparent,
    white: FIXED_COLORS.white,
    black: FIXED_COLORS.black,
  };
}

export function createTheme(name: ThemeName): Theme {
  const palette = PALETTES[name];
  return {
    name,
    label: palette.label,
    scheme: palette.scheme,
    palette,
    colors: createThemeColors(palette),
    spacing,
    radii,
    typography,
    iconSizes,
    opacity,
  };
}

/** Every theme, built once at startup. */
export const THEMES = Object.fromEntries(
  (Object.keys(PALETTES) as ThemeName[]).map((name) => [name, createTheme(name)]),
) as Record<ThemeName, Theme>;
