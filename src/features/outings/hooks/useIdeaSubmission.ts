import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/features/auth';
import { ensurePlaceExists } from '@/features/carte/services/placeService';
import { PlaceItem } from '@/features/carte/types/carte';
import { AddressHit } from '@/features/carte/types/placeSearch';
import { savedAddressesService } from '../services/savedAddressesService';
import { MAX_WISH_LENGTH } from '../utils/wishUtils';

/** Saves an idea, with its place when it has one; resolves `true` once done. */
export type SubmitIdea = (title: string, placeId: string | null) => Promise<boolean>;

/** Where an idea takes place: found on the map, an address to save, or one already saved. */
export type IdeaPlace =
  | { kind: 'map'; place: PlaceItem }
  | { kind: 'address'; hit: AddressHit }
  | { kind: 'saved'; placeId: string };

export interface UseIdeaSubmissionResult {
  isSaving: boolean;
  hasFailed: boolean;
  submit: (idea: string, place: IdeaPlace | null) => Promise<void>;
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

  const placeIdOf = async (title: string, place: IdeaPlace | null): Promise<string | null> => {
    if (!place) return null;
    if (place.kind === 'saved') return place.placeId;
    if (place.kind === 'map') return ensurePlaceExists(place.place, user?.id);
    if (!user) throw new Error('An address is saved by someone signed in.');
    return savedAddressesService.save(user.id, title, place.hit);
  };

  const submit = async (idea: string, place: IdeaPlace | null) => {
    if (isSaving) return;
    setIsSaving(true);
    setHasFailed(false);
    let saved = false;
    try {
      const title = idea.trim().slice(0, MAX_WISH_LENGTH);
      saved = await onSubmit(title, await placeIdOf(title, place));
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
