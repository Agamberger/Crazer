import { ThemeColors, contrastRatio } from '@/shared/theme';
import { OutingStatus } from '@/shared/types';

type ColorPicker = (colors: ThemeColors) => string;

const mostReadableOn = (background: string, candidates: ReadonlyArray<string>): string =>
  candidates.reduce((best, candidate) =>
    contrastRatio(candidate, background) > contrastRatio(best, background) ? candidate : best,
  );

const STATUS_BACKGROUND: Record<OutingStatus, ColorPicker> = {
  draft: (colors) => colors.secondary,
  planned: (colors) => colors.primary,
  ongoing: (colors) => colors.primary,
  done: (colors) => colors.textMuted,
  cancelled: (colors) => colors.textMuted,
};

const STATUS_TEXT: Record<OutingStatus, ColorPicker> = {
  draft: (colors) => colors.onSecondary,
  planned: (colors) => colors.onPrimary,
  ongoing: (colors) => colors.onPrimary,
  done: (colors) => mostReadableOn(colors.textMuted, [colors.onPrimary, colors.textPrimary]),
  cancelled: (colors) => mostReadableOn(colors.textMuted, [colors.onPrimary, colors.textPrimary]),
};

/** Color of an outing on the agenda, by status: done = muted, draft = secondary accent. */
export const outingStatusColor = (status: OutingStatus, colors: ThemeColors): string =>
  STATUS_BACKGROUND[status](colors);

/** Readable text color on top of `outingStatusColor` for the same status. */
export const outingStatusTextColor = (status: OutingStatus, colors: ThemeColors): string =>
  STATUS_TEXT[status](colors);
