import { Linking } from 'react-native';
import { toast } from '@/shared/store/useToastStore';

/** Opens the directions in the maps app; a failure is shown as a message. */
export const openDirections = (url: string): void => {
  Linking.openURL(url).catch(() =>
    toast.error('Impossible d’ouvrir l’itinéraire.', { title: 'Erreur' }),
  );
};
