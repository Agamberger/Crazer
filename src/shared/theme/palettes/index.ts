import type { Palette } from '../types';
import { candy } from './candy';
import { mint } from './mint';
import { night } from './night';
import { sun } from './sun';

/**
 * Every available theme, in the order the picker shows them.
 * To add a theme: create a palette file next to this one and add it here.
 */
export const PALETTES = {
  night,
  sun,
  mint,
  candy,
} satisfies Record<string, Palette>;

export type ThemeName = keyof typeof PALETTES;

export const THEME_NAMES = Object.keys(PALETTES) as ThemeName[];

export const DEFAULT_THEME_NAME: ThemeName = 'night';

/** Narrows any stored value to a known theme name. */
export function isThemeName(value: unknown): value is ThemeName {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(PALETTES, value);
}

export { FIXED_COLORS, STATUS_COLORS } from './status';
export { ILLUSTRATION_COLORS } from './illustration';
