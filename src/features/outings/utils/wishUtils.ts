import { ChipOption } from '@/shared/components';
import { OutingWish } from '../types/creation';
import { SavedAddress } from '../types/savedAddress';

export interface WishOption {
  title: string;
  /** A place of the map, rather than an idea. */
  isPlace: boolean;
}

/** Longest title accepted by `outing_activities`. */
export const MAX_WISH_LENGTH = 120;

/** General ideas offered at the creation; anything else can be typed. */
export const WISH_SUGGESTIONS: ReadonlyArray<ChipOption<string>> = [
  { value: 'Resto', label: 'Resto', emoji: '🍽️' },
  { value: 'Bar', label: 'Bar', emoji: '🍻' },
  { value: 'Ciné', label: 'Ciné', emoji: '🎬' },
  { value: 'Balade', label: 'Balade', emoji: '🚶' },
  { value: 'Sport', label: 'Sport', emoji: '⚽' },
  { value: 'Jeux', label: 'Jeux', emoji: '🎲' },
  { value: 'Concert', label: 'Concert', emoji: '🎵' },
  { value: 'Expo', label: 'Expo', emoji: '🖼️' },
  { value: 'Café', label: 'Café', emoji: '☕' },
  { value: 'Pique-nique', label: 'Pique-nique', emoji: '🧺' },
];

/** Comparison key: case, accents and outer spaces are ignored (« cine » finds « Ciné »). */
export const normalizeText = (text: string): string =>
  text
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

export const isSameWish = (a: string, b: string): boolean => normalizeText(a) === normalizeText(b);

/** Adds a wish; an empty one or one already in the list changes nothing. */
export const addWish = (wishes: OutingWish[], wish: OutingWish): OutingWish[] => {
  const title = wish.title.trim().slice(0, MAX_WISH_LENGTH);
  if (!title || wishes.some((other) => isSameWish(other.title, title))) return wishes;
  return [...wishes, { ...wish, title }];
};

/** Adds a wish, or gives its place to the one of the same name. */
export const putWish = (wishes: OutingWish[], wish: OutingWish): OutingWish[] =>
  wishes.some(({ title }) => isSameWish(title, wish.title))
    ? wishes.map((other) =>
        isSameWish(other.title, wish.title) ? { ...other, placeId: wish.placeId } : other,
      )
    : addWish(wishes, wish);

/** The saved addresses as wishes; one named like a general idea would hide it. */
export const savedAddressWishes = (addresses: ReadonlyArray<SavedAddress>): OutingWish[] =>
  addresses
    .filter(({ name }) => !WISH_SUGGESTIONS.some(({ value }) => isSameWish(value, name)))
    .map(({ id, name }) => ({ title: name, placeId: id }));

/**
 * Every wish that can be ticked, limited to those containing `query`.
 * @param offered wishes added to the general ideas (typed, or the place of the map), ticked or not.
 */
export const searchWishes = (offered: ReadonlyArray<OutingWish>, query: string): WishOption[] => {
  const added = offered.filter(
    (wish) => !WISH_SUGGESTIONS.some(({ value }) => isSameWish(value, wish.title)),
  );
  return [
    ...added.map(({ title, placeId }) => ({ title, isPlace: placeId !== null })),
    ...WISH_SUGGESTIONS.map(({ value }) => ({ title: value, isPlace: false })),
  ].filter(({ title }) => normalizeText(title).includes(normalizeText(query)));
};

/**
 * What a typed text stands for: the wish it names (« cine » → « Ciné »), else a new wish.
 * @returns `null` when it is empty, or only part of known wishes (« Port » in « Sport »): it may
 * be a search as well as a new wish, so the user has to say.
 */
export const resolveTypedWish = (
  offered: ReadonlyArray<OutingWish>,
  query: string,
): string | null => {
  const typed = query.trim();
  if (!typed) return null;
  const matches = searchWishes(offered, typed);
  if (matches.length === 0) return typed;
  return matches.find(({ title }) => isSameWish(title, typed))?.title ?? null;
};

export const removeWish = (wishes: OutingWish[], title: string): OutingWish[] =>
  wishes.filter((wish) => !isSameWish(wish.title, title));
