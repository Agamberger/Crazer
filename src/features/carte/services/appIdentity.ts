import { Platform } from 'react-native';

const APP_NAME = 'Crazer';

/**
 * Headers that name the app to a public OpenStreetMap service. Without them Android sends the
 * default name of its network library, which these services refuse. Browsers send their own name,
 * and would ask the service for a permission first if the app changed it.
 *
 * @returns the headers to send, none on the web
 */
export const appIdentityHeaders = (): Record<string, string> =>
  Platform.OS === 'web' ? {} : { 'User-Agent': APP_NAME };
