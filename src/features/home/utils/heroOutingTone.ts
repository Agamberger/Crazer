import { ThemeColors } from '@/shared/theme';

export type HeroOutingTone = 'live' | 'upcoming' | 'past';

export interface HeroOutingToneColors {
  background: string;
  foreground: string;
  border: string;
}

/**
 * Picks the tone of the home hero card.
 *
 * @param isLive - Whether the outing is happening right now.
 * @param isPast - Whether the outing date is before today.
 * @returns `live` when happening now, `past` when over, `upcoming` otherwise.
 */
export const getHeroOutingTone = (isLive: boolean, isPast: boolean): HeroOutingTone => {
  if (isLive) return 'live';
  return isPast ? 'past' : 'upcoming';
};

/**
 * Colors of the home hero card for a tone, taken from the active theme so they follow theme
 * switches. Each foreground is the theme's readable color for its background.
 *
 * @param colors - Semantic colors of the active theme.
 * @param tone - Tone of the card.
 * @returns Background, foreground (text and dot) and border colors.
 */
export const getHeroOutingToneColors = (
  colors: ThemeColors,
  tone: HeroOutingTone,
): HeroOutingToneColors => {
  switch (tone) {
    case 'live':
      return {
        background: colors.secondary,
        foreground: colors.onSecondary,
        border: colors.secondary,
      };
    case 'upcoming':
      return {
        background: colors.primary,
        foreground: colors.onPrimary,
        border: colors.primary,
      };
    case 'past':
      return {
        background: colors.surfaceLight,
        foreground: colors.textPrimary,
        border: colors.border,
      };
  }
};
