import { RepeatedOuting, OutingWish } from '../types/creation';
import { OutingMember } from '../types/scheduling';
import { OutingPlace, ThreadStep } from '../types/thread';
import { addWish, MAX_WISH_LENGTH } from './wishUtils';

/** Route parameters of a repeated outing. */
export type RepeatParams = { friendIds: string; wishes: string };

/** The private address of somebody else stays with the group they gave it to. */
const repeatablePlaceId = (place: OutingPlace | null): string | null =>
  place && (place.isPublic || place.isMine) ? place.id : null;

/** The places everybody went to, or what the step was about. */
const wishesOf = (item: ThreadStep): OutingWish[] =>
  item.kind === 'split'
    ? item.groups.map(({ option, place }) => ({
        title: option.title,
        placeId: repeatablePlaceId(place),
      }))
    : [
        {
          title: item.step.title,
          placeId: item.kind === 'fixed' ? repeatablePlaceId(item.place) : null,
        },
      ];

/** What to take from an outing to do it again: the others who came, and what the group did. */
export const repeatedOuting = (
  people: ReadonlyArray<OutingMember>,
  steps: ReadonlyArray<ThreadStep>,
  userId: string,
): RepeatedOuting => ({
  friendIds: people.map((member) => member.userId).filter((id) => id !== userId),
  wishes: steps.flatMap(wishesOf).reduce<OutingWish[]>(addWish, []),
});

export const toRepeatParams = ({ friendIds, wishes }: RepeatedOuting): RepeatParams => ({
  friendIds: friendIds.join(','),
  wishes: JSON.stringify(wishes.map(({ title, placeId }) => ({ title, placeId }))),
});

const toWish = (value: unknown): OutingWish[] => {
  if (typeof value !== 'object' || value === null || !('title' in value)) return [];
  const { title } = value;
  if (typeof title !== 'string' || !title.trim()) return [];
  const placeId = 'placeId' in value && typeof value.placeId === 'string' ? value.placeId : null;
  return [{ title: title.trim().slice(0, MAX_WISH_LENGTH), placeId }];
};

const parseWishes = (text: string | undefined): OutingWish[] => {
  if (!text) return [];
  try {
    const parsed: unknown = JSON.parse(text);
    return Array.isArray(parsed) ? parsed.flatMap(toWish) : [];
  } catch {
    return [];
  }
};

/**
 * Reads the parameters of the creation route; anything malformed is left out.
 * @returns `null` when the outing does not repeat another one.
 */
export const parseRepeatParams = ({
  friendIds,
  wishes,
}: Partial<RepeatParams>): RepeatedOuting | null => {
  const repeated = {
    friendIds: friendIds?.split(',').filter(Boolean) ?? [],
    wishes: parseWishes(wishes),
  };
  return repeated.friendIds.length > 0 || repeated.wishes.length > 0 ? repeated : null;
};
