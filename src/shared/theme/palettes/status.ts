import type { ColorScheme } from '../types';

export interface StatusColors {
  success: string;
  warning: string;
  error: string;
  /** Backdrop behind modals. */
  overlay: string;
}

/**
 * Feedback colors shared by every theme of the same scheme, tuned to stay readable as text
 * on the theme's background and surfaces.
 */
export const STATUS_COLORS: Record<ColorScheme, StatusColors> = {
  dark: {
    success: '#3DDC97',
    warning: '#FFC857',
    error: '#FF6B6B',
    overlay: 'rgba(8, 6, 16, 0.75)',
  },
  light: {
    success: '#0F7B4F',
    warning: '#8A5300',
    error: '#C62828',
    overlay: 'rgba(20, 18, 31, 0.45)',
  },
};

/** Colors that never change with the theme. */
export const FIXED_COLORS = {
  white: '#FFFFFF',
  black: '#000000',
  shadow: '#000000',
  transparent: 'transparent',
} as const;
