/**
 * Colors of the drawings (sky, wishes, faces), the same in every theme. They are used as fills
 * under `ink`; alone on a themed background, go through `readableTint`.
 */
export const ILLUSTRATION_COLORS = {
  /** Text and icons drawn on any of the fills below. */
  ink: '#14121F',
  /** Text drawn on `ink`, and fill of what has no color of its own. */
  paper: '#F4F1FF',
  sky: {
    morning: '#FFC06B',
    afternoon: '#7CC4FF',
    evening: '#8B78F5',
  },
  wishes: {
    restaurant: '#FF8A5C',
    bar: '#FFC857',
    cinema: '#A996FF',
    walk: '#7FE0C3',
    sport: '#8FB8FF',
    games: '#F39AC7',
    concert: '#FF9DA8',
    exhibition: '#9ADCF0',
    coffee: '#E8BC8E',
    picnic: '#BFE38A',
  },
  faces: ['#FF8A5C', '#8FB8FF', '#F39AC7', '#FFC857', '#7FE0C3', '#C9B6FF', '#FFB199', '#9ADCF0'],
} as const;
