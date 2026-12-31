import { toast } from '@/shared/store/useToastStore';

/**
 * Runs an action, reporting its failure (thrown, or resolved as `false`) with a toast.
 * @param failure what to tell the user.
 * @returns whether the action succeeded.
 */
export const attempt = async (
  action: () => Promise<unknown>,
  failure: string,
): Promise<boolean> => {
  try {
    if ((await action()) !== false) return true;
  } catch {
    // Reported below.
  }
  toast.error(failure, { title: 'Erreur' });
  return false;
};
