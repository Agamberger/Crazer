import { useEffect, useMemo, useState } from 'react';
import {
  CountedChoice,
  Move,
  movesBetween,
  RankedChoice,
  rankChoices,
} from '../utils/rankingUtils';

/** Quiet time after the last vote before the lines move: nothing slides under the finger. */
export const RANKING_DELAY_MS = 900;

export interface SettledRanking {
  ranking: RankedChoice[];
  /** Way each choice went the last time the ranking changed. */
  moves: Record<string, Move>;
}

const signatureOf = (choices: ReadonlyArray<CountedChoice>): string =>
  choices.map(({ id, count }) => `${id}:${count}`).join('|');

const sameIds = (a: ReadonlyArray<CountedChoice>, b: ReadonlyArray<CountedChoice>): boolean =>
  a.length === b.length && a.every(({ id }) => b.some((other) => other.id === id));

/**
 * Ranking of the choices, which follows the votes once they are quiet for a moment. A choice added
 * or removed shows at once.
 */
export const useSettledRanking = (choices: ReadonlyArray<CountedChoice>): SettledRanking => {
  const signature = signatureOf(choices);
  // The array is new at each render: only its content counts.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const latest = useMemo(() => rankChoices(choices), [signature]);
  const [settled, setSettled] = useState<SettledRanking>({ ranking: latest, moves: {} });

  const settle = () =>
    setSettled(({ ranking }) => ({ ranking: latest, moves: movesBetween(ranking, latest) }));
  const isOutdated = settled.ranking !== latest;
  const hasOtherChoices = isOutdated && !sameIds(settled.ranking, latest);
  if (hasOtherChoices) settle();

  useEffect(() => {
    if (!isOutdated) return undefined;
    const timer = setTimeout(settle, RANKING_DELAY_MS);
    return () => clearTimeout(timer);
    // `settle` only depends on the latest ranking.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latest, isOutdated]);

  return settled;
};
