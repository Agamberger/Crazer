import { useEffect, useState } from 'react';
import { useAuth } from '@/features/auth';
import { toast } from '@/shared/store/useToastStore';
import { savedAddressesService } from '../services/savedAddressesService';
import { SavedAddress } from '../types/savedAddress';

export interface UseSavedAddressesResult {
  addresses: SavedAddress[];
  /** A failure is reported by a toast. */
  remove: (id: string) => Promise<void>;
}

/** Addresses the user saved, to propose them again. None is offered when they cannot be read. */
export const useSavedAddresses = (): UseSavedAddressesResult => {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);

  useEffect(() => {
    if (!userId) return undefined;
    let isCurrent = true;
    savedAddressesService.fetchMine(userId).then(
      (mine) => {
        if (isCurrent) setAddresses(mine);
      },
      () => undefined,
    );
    return () => {
      isCurrent = false;
    };
  }, [userId]);

  const remove = async (id: string) => {
    try {
      await savedAddressesService.remove(id);
      setAddresses((current) => current.filter((saved) => saved.id !== id));
    } catch {
      toast.error('Impossible de supprimer cette adresse.', { title: 'Erreur' });
    }
  };

  return { addresses, remove };
};
