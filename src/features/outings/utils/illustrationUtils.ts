import { IconName } from '@/shared/components';
import { ILLUSTRATION_COLORS } from '@/shared/theme';
import { DayMoment } from '../types/creation';
import { isSameWish } from './wishUtils';

/** How something is drawn: an icon and the color it is recognised by. */
export interface Illustration {
  icon: IconName;
  color: string;
}

const { faces, paper, sky, wishes } = ILLUSTRATION_COLORS;

export const MOMENT_ILLUSTRATIONS: Record<DayMoment, Illustration> = {
  morning: { icon: 'partly-sunny', color: sky.morning },
  afternoon: { icon: 'sunny', color: sky.afternoon },
  evening: { icon: 'moon', color: sky.evening },
};

/** An outing for right away. */
export const NOW_ILLUSTRATION: Illustration = { icon: 'flash', color: wishes.bar };

const WISH_ILLUSTRATIONS: ReadonlyArray<Illustration & { title: string }> = [
  { title: 'Resto', icon: 'restaurant', color: wishes.restaurant },
  { title: 'Bar', icon: 'beer', color: wishes.bar },
  { title: 'Ciné', icon: 'film', color: wishes.cinema },
  { title: 'Balade', icon: 'footsteps', color: wishes.walk },
  { title: 'Sport', icon: 'football', color: wishes.sport },
  { title: 'Jeux', icon: 'dice', color: wishes.games },
  { title: 'Concert', icon: 'musical-notes', color: wishes.concert },
  { title: 'Expo', icon: 'image', color: wishes.exhibition },
  { title: 'Café', icon: 'cafe', color: wishes.coffee },
  { title: 'Pique-nique', icon: 'basket', color: wishes.picnic },
];

const knownIllustration = (title: string): Illustration | undefined =>
  WISH_ILLUSTRATIONS.find((wish) => isSameWish(wish.title, title));

/** Drawing of a wish: its own for a general idea, a pin for a place, sparkles for the rest. */
export const wishIllustration = (title: string, isPlace = false): Illustration => {
  const { icon, color } = knownIllustration(title) ?? {
    icon: isPlace ? 'location' : 'sparkles',
    color: paper,
  };
  return { icon, color };
};

/** Drawing an outing is recognised by: the first of its themes that has its own. */
export const leadingIllustration = (themes: ReadonlyArray<string>): Illustration | undefined =>
  themes.map(knownIllustration).find((illustration) => illustration !== undefined);

/** Color of a person: always the same one, derived from their id. */
export const faceColor = (userId: string): string => {
  const hash = [...userId].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 100_003, 7);
  return faces[hash % faces.length];
};
