/** A choice of the group and the number of people who want it. */
export interface CountedChoice {
  id: string;
  count: number;
}

export interface RankedChoice extends CountedChoice {
  /** From 1, shared when level (1, 2, 2, 4); `null` while nobody wants it. */
  rank: number | null;
  /** The only one ahead of all the others, with at least two people. */
  isLeading: boolean;
}

export type Move = 'up' | 'down';

/** Id of the only choice ahead of all the others, with at least two people. */
export const leadingId = (choices: ReadonlyArray<CountedChoice>): string | null => {
  const most = Math.max(0, ...choices.map(({ count }) => count));
  const leaders = choices.filter(({ count }) => count === most);
  return most >= 2 && leaders.length === 1 ? leaders[0].id : null;
};

/**
 * Choices from the most wanted to the least.
 * @param choices the ones level stay in this order.
 */
export const rankChoices = (choices: ReadonlyArray<CountedChoice>): RankedChoice[] => {
  const leader = leadingId(choices);
  return [...choices]
    .sort((a, b) => b.count - a.count)
    .map(({ id, count }) => ({
      id,
      count,
      rank: count > 0 ? 1 + choices.filter((other) => other.count > count).length : null,
      isLeading: id === leader,
    }));
};

/** Way each choice went between two rankings; the ones that stayed or just came are left out. */
export const movesBetween = (
  before: ReadonlyArray<RankedChoice>,
  after: ReadonlyArray<RankedChoice>,
): Record<string, Move> =>
  Object.fromEntries(
    after.flatMap(({ id }, position): [string, Move][] => {
      const previous = before.findIndex((choice) => choice.id === id);
      if (previous < 0 || previous === position) return [];
      return [[id, position < previous ? 'up' : 'down']];
    }),
  );
