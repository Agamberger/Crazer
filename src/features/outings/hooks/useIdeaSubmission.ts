import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/features/auth';
import { ensurePlaceExists } from '@/features/carte/services/placeService';
import { PlaceItem } from '@/features/carte/types/carte';
import { MAX_WISH_LENGTH } from '../utils/wishUtils';

/** Saves an idea, with its place when it has one; resolves `true` once done. */
export type SubmitIdea = (title: string, placeId: string | null) => Promise<boolean>;

export interface UseIdeaSubmissionResult {
  isSaving: boolean;
  hasFailed: boolean;
  submit: (idea: string, place: PlaceItem | null) => Promise<void>;
}

/**
 * Sends an idea to the group, its place being saved first.
 *
 * @param onSubmit - saves the idea
 * @param onDone - called once it is saved, unless the screen was closed meanwhile
 */
export const useIdeaSubmission = (
  onSubmit: SubmitIdea,
  onDone: () => void,
): UseIdeaSubmissionResult => {
  const { user } = useAuth();
  const [isSaving, setIsSaving] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const submit = async (idea: string, place: PlaceItem | null) => {
    if (isSaving) return;
    setIsSaving(true);
    setHasFailed(false);
    let saved = false;
    try {
      const placeId = place ? await ensurePlaceExists(place, user?.id) : null;
      saved = await onSubmit(idea.slice(0, MAX_WISH_LENGTH), placeId);
    } catch {
      saved = false;
    }
    // Dismissed during the save: another sheet may be open by now.
    if (!isMounted.current) return;
    if (saved) {
      onDone();
      return;
    }
    setIsSaving(false);
    setHasFailed(true);
  };

  return { isSaving, hasFailed, submit };
};
