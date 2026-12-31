import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/features/auth';
import { UserSearchResult } from '@/features/profil';
import { toast } from '@/shared/store/useToastStore';
import { useActivityVotesStore } from '../store/useActivityVotesStore';
import { useOutingsStore } from '../store/useOutingsStore';
import { useOutingSchedulingStore } from '../store/useOutingSchedulingStore';
import { CreationStage, FriendsStatus, OutingWish, RepeatedOuting } from '../types/creation';
import { Sending } from '../types/sending';
import { toggleAll, toTicketPerson } from '../utils/inviteeUtils';
import { momentsToSlots, startingNow, suggestOutingTitle } from '../utils/momentUtils';
import {
  addWish,
  isSameWish,
  putWish,
  removeWish,
  resolveTypedWish,
  savedAddressWishes,
} from '../utils/wishUtils';
import { useAcceptedFriends } from './useAcceptedFriends';
import { DayProposals, useDayProposals } from './useDayProposals';
import { GuestRightsDraft, useGuestRightsDraft } from './useGuestRightsDraft';
import { useSavedAddresses } from './useSavedAddresses';

/** A saved place the outing is created around (it becomes the first wish). */
export interface CreationPlace {
  id: string;
  name: string;
}

const STAGES: ReadonlyArray<CreationStage> = ['who', 'when', 'wishes', 'invitation'];

export interface UseCreateOutingResult {
  stage: CreationStage;
  /** The page on screen was reached from a later one. */
  isGoingBack: boolean;
  next: () => void;
  /** Opens any step; a wish typed but not added yet is kept, as with `next`. */
  goTo: (stage: CreationStage) => void;
  back: () => void;
  friends: UserSearchResult[];
  /** `error` only when there is no friend to show at all. */
  friendsStatus: FriendsStatus;
  retryFriends: () => void;
  /** Chosen friends, in the order of the list. */
  invitees: UserSearchResult[];
  /** Friend chosen last. */
  lastInviteeId: string | null;
  /** Chooses these friends, or takes them back when they all are already chosen. */
  toggleInvitees: (ids: ReadonlyArray<string>) => void;
  /** First day that can be proposed. */
  today: Date;
  proposals: DayProposals;
  wishes: OutingWish[];
  /** Wishes offered on top of the general ideas, ticked or not: typed, or saved addresses. */
  offeredWishes: OutingWish[];
  /** Text of the wishes field: becomes a wish when leaving the step, unless it may be a search. */
  wishQuery: string;
  setWishQuery: (query: string) => void;
  addWishTitle: (title: string) => void;
  /** Ticks a wish with its place, which replaces the one of the same name. */
  addPlaceWish: (wish: OutingWish) => void;
  removeWishTitle: (title: string) => void;
  title: string;
  suggestedTitle: string;
  setTitle: (title: string) => void;
  /** Word to the friends, saved as the description of the outing. */
  note: string;
  setNote: (note: string) => void;
  /** What the guests may change, set before they are invited. */
  rights: GuestRightsDraft;
  isSubmitting: boolean;
  /** What is being created and sent, until the outing opens; `null` again after a failure. */
  sending: Sending | null;
  /** Opens the outing, once the sending is confirmed. */
  openCreated: () => void;
  /**
   * Creates the outing with everything filled in. The invitations are only sent when asked, and
   * last, so that the guests open a complete outing. The outing then waits for `openCreated`, so
   * that its sending can be shown; it opens at once when the invitations could not be sent.
   */
  submit: (options: { invite: boolean }) => Promise<void>;
}

/**
 * Draft of a new outing: who, when, the wishes, then the invitation. Nothing is saved nor
 * sent before `submit`, and nothing but the outing itself is required.
 * @param onCreated called with the id of the new outing.
 * @param place place the outing is created around (prefills the name, becomes the first wish).
 * @param initialTitle name the outing starts with.
 * @param repeated former outing to do again: its friends and what they did are already
 * chosen; whoever is not a friend is left out.
 */
export const useCreateOuting = (
  onCreated: (outingId: string) => void,
  place: CreationPlace | null = null,
  initialTitle?: string,
  repeated: RepeatedOuting | null = null,
): UseCreateOutingResult => {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const createOutingWithInvites = useOutingSchedulingStore((s) => s.createOutingWithInvites);
  const inviteFriends = useOutingSchedulingStore((state) => state.inviteFriends);
  const updateOuting = useOutingsStore((state) => state.updateOuting);
  const setOutingDate = useOutingsStore((state) => state.setOutingDate);
  const proposeWishes = useActivityVotesStore((state) => state.proposeWishes);

  const [stage, setStage] = useState<CreationStage>('who');
  const [isGoingBack, setIsGoingBack] = useState(false);
  const { friends, friendsStatus, retryFriends } = useAcceptedFriends();
  const [selectedIds, setSelectedIds] = useState<string[]>([...(repeated?.friendIds ?? [])]);
  const [today] = useState(() => new Date());
  const proposals = useDayProposals(today);
  const { days, momentsByDay, isNow } = proposals;
  const { addresses } = useSavedAddresses();
  const [ownWishes, setOwnWishes] = useState<OutingWish[]>(() =>
    place
      ? addWish([], { title: place.name, placeId: place.id })
      : (repeated?.wishes ?? []).reduce<OutingWish[]>(addWish, []),
  );
  const offeredWishes = savedAddressWishes(addresses).reduce(addWish, ownWishes);
  const [wishes, setWishes] = useState<OutingWish[]>(ownWishes);
  const [wishQuery, setWishQuery] = useState('');
  /** `null` until the user types a name: the suggestion then follows the chosen day. */
  const [typedTitle, setTypedTitle] = useState<string | null>(initialTitle ?? place?.name ?? null);
  const [note, setNote] = useState('');
  const rights = useGuestRightsDraft();
  const [sending, setSending] = useState<Sending | null>(null);
  const createdId = useRef<string | null>(null);
  const isBusy = useRef(false);
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  // Someone who is no longer a friend cannot be invited, and would make every invitation fail.
  const invitees = friends.filter((friend) => selectedIds.includes(friend.id));
  const inviteeIds = invitees.map((friend) => friend.id);
  const suggestedTitle = suggestOutingTitle(days, momentsByDay, wishes);
  const title = typedTitle ?? suggestedTitle;

  /** Ticks a wish; one already offered keeps its place. */
  const addWishTitle = (wishTitle: string) => {
    const wish = offeredWishes.find((offered) => isSameWish(offered.title, wishTitle)) ?? {
      title: wishTitle,
      placeId: null,
    };
    setOwnWishes((current) => addWish(current, wish));
    setWishes((current) => addWish(current, wish));
  };

  const addPlaceWish = (wish: OutingWish) => {
    setOwnWishes((current) => putWish(current, wish));
    setWishes((current) => putWish(current, wish));
  };

  /** Page before (-1) or after (1) the current one, which stays when there is none. */
  const stageAt = (offset: -1 | 1) => STAGES[STAGES.indexOf(stage) + offset] ?? stage;

  const openStage = (nextStage: CreationStage) => {
    setIsGoingBack(STAGES.indexOf(nextStage) < STAGES.indexOf(stage));
    setStage(nextStage);
  };

  const goTo = (nextStage: CreationStage) => {
    const typedWish = stage === 'wishes' ? resolveTypedWish(offeredWishes, wishQuery) : null;
    if (typedWish) {
      addWishTitle(typedWish);
      setWishQuery('');
    }
    openStage(nextStage);
  };

  /** The outing exists from here on: a failure is reported without hiding it. */
  const saveNote = async (outingId: string) => {
    const description = note.trim();
    if (!description) return;
    if (!(await updateOuting(outingId, { description }))) {
      toast.warning(
        'La sortie est créée, mais ton mot n’est pas enregistré. Ajoute-le dans « Quoi ? ».',
      );
    }
  };

  /** @returns whether the guests get the rights chosen for them, and can be invited. */
  const saveRights = async (outingId: string): Promise<boolean> => {
    if (!rights.changes || (await updateOuting(outingId, rights.changes))) return true;
    toast.warning(
      'La sortie est créée, mais pas les droits des invités. Règle-les dans « ··· », puis invite tes amis.',
    );
    return false;
  };

  const saveStart = async (outingId: string, startDate: Date) => {
    if (!(await setOutingDate(outingId, startDate.toISOString()))) {
      toast.warning(
        'La sortie est créée, mais l’heure n’est pas enregistrée. Choisis-la dans « Quand ? ».',
      );
    }
  };

  const saveWishes = async (outingId: string, organizerId: string) => {
    if (wishes.length === 0) return;
    const { failed } = await proposeWishes(outingId, organizerId, wishes);
    if (failed.length > 0) {
      toast.warning(`La sortie est créée, mais pas ces envies : ${failed.join(', ')}.`);
    }
  };

  /** @returns whether the invitations are sent. */
  const sendInvitations = async (outingId: string, organizerId: string): Promise<boolean> => {
    try {
      await inviteFriends({ id: outingId, created_by: organizerId }, inviteeIds);
      return true;
    } catch {
      toast.warning(
        'La sortie est créée, mais les invitations ne sont pas parties. Réessaie depuis « Qui ? ».',
      );
      return false;
    }
  };

  const openCreated = () => {
    if (createdId.current) onCreated(createdId.current);
  };

  const submit = async ({ invite }: { invite: boolean }) => {
    if (isBusy.current || !userId) return;
    isBusy.current = true;
    const people = invite ? invitees.map(toTicketPerson) : [];
    setSending({ people, isConfirmed: false });
    const start = isNow ? startingNow(new Date()) : null;
    try {
      const outingId = await createOutingWithInvites({
        title: title.trim() || suggestedTitle,
        outingType: null,
        days: start ? [start.day] : days,
        slots: start
          ? { [start.day]: [start.slot] }
          : Object.fromEntries(days.map((day) => [day, momentsToSlots(momentsByDay[day] ?? [])])),
        inviteeIds: [],
      });
      if (start) await saveStart(outingId, start.startDate);
      await saveNote(outingId);
      await saveWishes(outingId, userId);
      const hasRights = await saveRights(outingId);
      const isSent =
        people.length === 0 || (hasRights && (await sendInvitations(outingId, userId)));
      // Closed meanwhile (system gesture): the user is on another screen, leave them there.
      if (!isMounted.current) return;
      createdId.current = outingId;
      if (isSent) setSending({ people, isConfirmed: true });
      else openCreated();
    } catch {
      toast.error('Impossible de créer la sortie. Réessaie dans un instant.', { title: 'Erreur' });
      isBusy.current = false;
      setSending(null);
    }
  };

  return {
    stage,
    isGoingBack,
    next: () => goTo(stageAt(1)),
    goTo,
    back: () => openStage(stageAt(-1)),
    friends,
    friendsStatus: friends.length > 0 ? 'ready' : friendsStatus,
    retryFriends,
    invitees,
    lastInviteeId: [...selectedIds].reverse().find((id) => inviteeIds.includes(id)) ?? null,
    toggleInvitees: (ids) => setSelectedIds((current) => toggleAll(current, ids)),
    today,
    proposals,
    wishes,
    offeredWishes,
    wishQuery,
    setWishQuery,
    addWishTitle,
    addPlaceWish,
    removeWishTitle: (wishTitle) => setWishes((current) => removeWish(current, wishTitle)),
    title,
    suggestedTitle,
    setTitle: setTypedTitle,
    note,
    setNote,
    rights,
    isSubmitting: sending !== null,
    sending,
    openCreated,
    submit,
  };
};
