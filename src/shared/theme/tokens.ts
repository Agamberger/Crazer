import type { TextStyle } from 'react-native';

/** Theme-independent design tokens: sizes, shapes and fonts. Colors live in `palettes/`. */

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const radii = {
  /** Small badges, thumbnails. */
  sm: 8,
  /** Icon buttons. */
  md: 14,
  /** Buttons, inputs, list rows. */
  lg: 18,
  /** Cards. */
  xl: 22,
  /** Hero blocks, sheets. */
  xxl: 26,
  /** Pills: chips, badges, avatars. */
  full: 9999,
};

export const iconSizes = {
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
};

export const opacity = {
  pressed: 0.8,
  disabled: 0.45,
};

/** Minimum size of anything a finger has to hit. */
export const MIN_TOUCH_TARGET = 44;

/**
 * Font files loaded at startup (see `useAppFonts`). Custom fonts ignore `fontWeight` on
 * Android, so every weight is its own family.
 */
export const FONT_FAMILIES = {
  regular: 'DMSans_400Regular',
  medium: 'DMSans_500Medium',
  semibold: 'DMSans_600SemiBold',
  bold: 'DMSans_700Bold',
  heading: 'BricolageGrotesque_700Bold',
  headingHeavy: 'BricolageGrotesque_800ExtraBold',
} as const;

export type FontWeightName = 'regular' | 'medium' | 'semibold' | 'bold';

const bodyWeight = (fontFamily: string): Pick<TextStyle, 'fontFamily'> => ({ fontFamily });

export const typography = {
  fontSizes: {
    xs: 12,
    sm: 14,
    md: 15,
    lg: 18,
    xl: 22,
    xxl: 28,
    display: 34,
  },
  /**
   * Body font at a given weight. Spread it in a text style:
   * `{ ...typography.weight.bold, fontSize: typography.fontSizes.md }`.
   * Never combine it with `fontWeight`: the family already is the weight.
   */
  weight: {
    regular: bodyWeight(FONT_FAMILIES.regular),
    medium: bodyWeight(FONT_FAMILIES.medium),
    semibold: bodyWeight(FONT_FAMILIES.semibold),
    bold: bodyWeight(FONT_FAMILIES.bold),
  } satisfies Record<FontWeightName, Pick<TextStyle, 'fontFamily'>>,
  /** Display font for titles. */
  heading: {
    fontFamily: FONT_FAMILIES.heading,
    letterSpacing: -0.4,
  } satisfies TextStyle,
  headingHeavy: {
    fontFamily: FONT_FAMILIES.headingHeavy,
    letterSpacing: -0.6,
  } satisfies TextStyle,
};
