import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/features/auth';
import { getUserDisplayName, UserSearchResult, useFriendsStore } from '@/features/profil';
import { toast } from '@/shared/store/useToastStore';
import { useActivityVotesStore } from '../store/useActivityVotesStore';
import { useOutingSchedulingStore } from '../store/useOutingSchedulingStore';
import { CreationStage, DayMoment, OutingWish } from '../types/creation';
import { DayKey } from '../types/scheduling';
import { momentsToRange, suggestOutingTitle, toggleMoment } from '../utils/momentUtils';
import { addWish, isSameWish, removeWish, resolveTypedWish } from '../utils/wishUtils';

/** A saved place the outing is created around (it becomes the first wish). */
export interface CreationPlace {
  id: string;
  name: string;
}

export type FriendsStatus = 'loading' | 'ready' | 'error';

export interface UseCreateOutingResult {
  stage: CreationStage;
  next: () => void;
  back: () => void;
  friends: UserSearchResult[];
  /** `error` only when there is no friend to show at all. */
  friendsStatus: FriendsStatus;
  retryFriends: () => void;
  inviteeIds: string[];
  inviteeNames: string[];
  toggleInvitee: (id: string) => void;
  /** First day that can be proposed. */
  today: Date;
  days: DayKey[];
  setDays: (days: DayKey[]) => void;
  momentsByDay: Record<DayKey, DayMoment[]>;
  toggleDayMoment: (day: DayKey, moment: DayMoment) => void;
  wishes: OutingWish[];
  /** Wishes offered on top of the general ideas, ticked or not. */
  offeredWishes: OutingWish[];
  /** Text of the wishes field: becomes a wish when leaving the step, unless it may be a search. */
  wishQuery: string;
  setWishQuery: (query: string) => void;
  addWishTitle: (title: string) => void;
  removeWishTitle: (title: string) => void;
  title: string;
  suggestedTitle: string;
  setTitle: (title: string) => void;
  isSubmitting: boolean;
  /**
   * Creates the outing with everything filled in. The invitations are only sent when asked, and
   * last, so that the guests open a complete outing.
   */
  submit: (options: { invite: boolean }) => Promise<void>;
}

/**
 * Draft of a new outing: who and when, the wishes, then the invitation. Nothing is saved nor
 * sent before `submit`, and nothing but the outing itself is required.
 * @param onCreated called with the id of the new outing.
 * @param place place the outing is created around (prefills the name, becomes the first wish).
 * @param initialTitle name the outing starts with.
 */
export const useCreateOuting = (
  onCreated: (outingId: string) => void,
  place: CreationPlace | null = null,
  initialTitle?: string,
): UseCreateOutingResult => {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const allFriends = useFriendsStore((state) => state.friends);
  const fetchFriendsList = useFriendsStore((state) => state.fetchFriendsList);
  const createOutingWithInvites = useOutingSchedulingStore((s) => s.createOutingWithInvites);
  const inviteFriends = useOutingSchedulingStore((state) => state.inviteFriends);
  const proposeWishes = useActivityVotesStore((state) => state.proposeWishes);

  const [stage, setStage] = useState<CreationStage>('whoWhen');
  const [friendsStatus, setFriendsStatus] = useState<FriendsStatus>('loading');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [today] = useState(() => new Date());
  const [days, setSelectedDays] = useState<DayKey[]>([]);
  const [momentsByDay, setMomentsByDay] = useState<Record<DayKey, DayMoment[]>>({});
  const [offeredWishes, setOfferedWishes] = useState<OutingWish[]>(() =>
    place ? addWish([], { title: place.name, placeId: place.id }) : [],
  );
  const [wishes, setWishes] = useState<OutingWish[]>(offeredWishes);
  const [wishQuery, setWishQuery] = useState('');
  /** `null` until the user types a name: the suggestion then follows the chosen day. */
  const [typedTitle, setTypedTitle] = useState<string | null>(initialTitle ?? place?.name ?? null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isBusy = useRef(false);
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const loadFriends = useCallback(async () => {
    if (!userId) return;
    setFriendsStatus('loading');
    await fetchFriendsList(userId);
    if (isMounted.current) {
      setFriendsStatus(useFriendsStore.getState().error ? 'error' : 'ready');
    }
  }, [userId, fetchFriendsList]);

  useEffect(() => {
    void loadFriends();
  }, [loadFriends]);

  const friends = useMemo(
    () => allFriends.filter((friend) => friend.friendshipStatus === 'accepted'),
    [allFriends],
  );
  // Someone who is no longer a friend cannot be invited, and would make every invitation fail.
  const invitees = friends.filter((friend) => selectedIds.includes(friend.id));
  const inviteeIds = invitees.map((friend) => friend.id);
  const suggestedTitle = suggestOutingTitle(days, momentsByDay);
  const title = typedTitle ?? suggestedTitle;

  const setDays = (next: DayKey[]) => {
    setSelectedDays([...next].sort());
    setMomentsByDay((current) => Object.fromEntries(next.map((day) => [day, current[day] ?? []])));
  };

  /** Ticks a wish; one already offered keeps its place. */
  const addWishTitle = (wishTitle: string) => {
    const wish = offeredWishes.find((offered) => isSameWish(offered.title, wishTitle)) ?? {
      title: wishTitle,
      placeId: null,
    };
    setOfferedWishes((current) => addWish(current, wish));
    setWishes((current) => addWish(current, wish));
  };

  const next = () => {
    const typedWish = stage === 'wishes' ? resolveTypedWish(offeredWishes, wishQuery) : null;
    if (typedWish) {
      addWishTitle(typedWish);
      setWishQuery('');
    }
    setStage(stage === 'whoWhen' ? 'wishes' : 'invitation');
  };

  /** The outing exists from here on: a failure is reported without hiding it. */
  const saveWishes = async (outingId: string, organizerId: string) => {
    if (wishes.length === 0) return;
    const { failed } = await proposeWishes(outingId, organizerId, wishes);
    if (failed.length > 0) {
      toast.warning(`La sortie est créée, mais pas ces envies : ${failed.join(', ')}.`);
    }
  };

  const sendInvitations = async (outingId: string, organizerId: string) => {
    try {
      await inviteFriends({ id: outingId, created_by: organizerId }, inviteeIds);
    } catch {
      toast.warning(
        'La sortie est créée, mais les invitations ne sont pas parties. Réessaie depuis « Qui ? ».',
      );
    }
  };

  const submit = async ({ invite }: { invite: boolean }) => {
    if (isBusy.current || !userId) return;
    isBusy.current = true;
    setIsSubmitting(true);
    try {
      const outingId = await createOutingWithInvites({
        title: title.trim() || suggestedTitle,
        outingType: null,
        days,
        slots: Object.fromEntries(
          days.map((day) => [day, momentsToRange(momentsByDay[day] ?? [])]),
        ),
        inviteeIds: [],
      });
      await saveWishes(outingId, userId);
      if (invite && inviteeIds.length > 0) await sendInvitations(outingId, userId);
      // Closed meanwhile (system gesture): the user is on another screen, leave them there.
      if (isMounted.current) onCreated(outingId);
    } catch {
      toast.error('Impossible de créer la sortie. Réessaie dans un instant.', { title: 'Erreur' });
    } finally {
      isBusy.current = false;
      setIsSubmitting(false);
    }
  };

  return {
    stage,
    next,
    back: () => setStage(stage === 'invitation' ? 'wishes' : 'whoWhen'),
    friends,
    friendsStatus: friends.length > 0 ? 'ready' : friendsStatus,
    retryFriends: () => void loadFriends(),
    inviteeIds,
    inviteeNames: invitees.map((friend) => getUserDisplayName(friend)),
    toggleInvitee: (id) =>
      setSelectedIds((ids) => (ids.includes(id) ? ids.filter((v) => v !== id) : [...ids, id])),
    today,
    days,
    setDays,
    momentsByDay,
    toggleDayMoment: (day, moment) =>
      setMomentsByDay((current) => ({
        ...current,
        [day]: toggleMoment(current[day] ?? [], moment),
      })),
    wishes,
    offeredWishes,
    wishQuery,
    setWishQuery,
    addWishTitle,
    removeWishTitle: (wishTitle) => setWishes((current) => removeWish(current, wishTitle)),
    title,
    suggestedTitle,
    setTitle: setTypedTitle,
    isSubmitting,
    submit,
  };
};
