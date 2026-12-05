import {
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
} from '@expo-google-fonts/bricolage-grotesque';
import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
} from '@expo-google-fonts/dm-sans';
import { useFonts } from 'expo-font';
import { FONT_FAMILIES } from './tokens';

const FONT_FILES = {
  [FONT_FAMILIES.regular]: DMSans_400Regular,
  [FONT_FAMILIES.medium]: DMSans_500Medium,
  [FONT_FAMILIES.semibold]: DMSans_600SemiBold,
  [FONT_FAMILIES.bold]: DMSans_700Bold,
  [FONT_FAMILIES.heading]: BricolageGrotesque_700Bold,
  [FONT_FAMILIES.headingHeavy]: BricolageGrotesque_800ExtraBold,
};

/**
 * Loads the app fonts. `ready` turns true once they are loaded, or once loading failed
 * (the app then falls back to the system font rather than staying on the splash screen).
 */
export function useAppFonts(): { ready: boolean; error: Error | null } {
  const [loaded, error] = useFonts(FONT_FILES);
  return { ready: loaded || error !== null, error };
}
