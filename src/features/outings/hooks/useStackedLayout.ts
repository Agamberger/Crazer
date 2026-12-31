import { useState } from 'react';

export interface StackedLine {
  id: string;
  /** Height used until the line is measured. */
  estimate: number;
}

export interface StackedLayout {
  /** Distance of each line from the top. */
  topOf: Record<string, number>;
  height: number;
  /** Every line gave its height: from now on a change of place can be animated. */
  isMeasured: boolean;
  onHeight: (id: string, height: number) => void;
}

/**
 * Places lines one under the other from their own heights, so that they can slide to a new place.
 * @param lines from top to bottom.
 */
export const useStackedLayout = (lines: ReadonlyArray<StackedLine>, gap: number): StackedLayout => {
  const [heights, setHeights] = useState<Record<string, number>>({});
  const topOf: Record<string, number> = {};
  let top = 0;
  for (const { id, estimate } of lines) {
    topOf[id] = top;
    top += (heights[id] ?? estimate) + gap;
  }
  return {
    topOf,
    height: Math.max(0, top - gap),
    isMeasured: lines.every(({ id }) => heights[id] !== undefined),
    onHeight: (id, height) =>
      setHeights((known) => (known[id] === height ? known : { ...known, [id]: height })),
  };
};
