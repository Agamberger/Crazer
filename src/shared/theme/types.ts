import type { ThemeName } from './palettes';
import type { iconSizes, opacity, radii, spacing, typography } from './tokens';

/** Whether a palette is dark or light: drives the status bar and derived status colors. */
export type ColorScheme = 'dark' | 'light';

/**
 * Raw colors of one theme, as designed. Every role is a 6-digit hex color.
 * This is the only shape a new theme has to provide.
 */
export interface Palette {
  /** Name shown to users in the theme picker (French UI). */
  label: string;
  scheme: ColorScheme;
  /** Screen background. */
  background: string;
  /** Cards, inputs, tab bar. */
  surface: string;
  /** Second surface level: tracks, selected rows, skeletons. */
  surfaceAlt: string;
  /** Main text. */
  text: string;
  /** Secondary text. */
  textMuted: string;
  /** Brand accent: primary buttons, selected chips, highlights. */
  accent: string;
  /** Text and icons drawn on `accent`. */
  onAccent: string;
  /** Accent used as text or icon on `background` / `surface` (readable variant of `accent`). */
  accentText: string;
  /** Second accent: live dots, alerts, secondary highlights. */
  accentAlt: string;
  /** Text and icons drawn on `accentAlt`. */
  onAccentAlt: string;
  /** Borders and dividers. */
  line: string;
}

/** Semantic colors consumed by components. Built from a `Palette` by `createTheme`. */
export interface ThemeColors {
  primary: string;
  onPrimary: string;
  primaryText: string;
  secondary: string;
  onSecondary: string;
  background: string;
  surface: string;
  surfaceLight: string;
  surfaceSunken: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  success: string;
  successBackground: string;
  warning: string;
  warningBackground: string;
  error: string;
  errorBackground: string;
  infoBackground: string;
  overlay: string;
  shadow: string;
  transparent: string;
  white: string;
  black: string;
}

/** Everything a component needs to style itself. */
export interface Theme {
  name: ThemeName;
  label: string;
  scheme: ColorScheme;
  palette: Palette;
  colors: ThemeColors;
  spacing: typeof spacing;
  radii: typeof radii;
  typography: typeof typography;
  iconSizes: typeof iconSizes;
  opacity: typeof opacity;
}
