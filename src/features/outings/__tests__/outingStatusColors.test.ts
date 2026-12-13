import { contrastRatio, getActiveTheme } from '@/shared/theme';
import { OUTING_STATUS_CONFIG, OutingStatus } from '@/shared/types';
import { outingStatusColor, outingStatusTextColor } from '../utils/outingStatusColors';

const ALL_STATUSES = Object.keys(OUTING_STATUS_CONFIG) as OutingStatus[];
const MIN_READABLE_CONTRAST = 3;

const { colors } = getActiveTheme();

describe('outingStatusColor', () => {
  it('distingue terminée, brouillon et sortie à venir', () => {
    expect(outingStatusColor('planned', colors)).toBe(colors.primary);
    expect(outingStatusColor('ongoing', colors)).toBe(colors.primary);
    expect(outingStatusColor('done', colors)).toBe(colors.textMuted);
    expect(outingStatusColor('draft', colors)).toBe(colors.secondary);
  });

  it('estompe une sortie annulée', () => {
    expect(outingStatusColor('cancelled', colors)).toBe(colors.textMuted);
  });
});

describe('outingStatusTextColor', () => {
  it('utilise la couleur « sur » de l’accent pour une sortie à venir ou en brouillon', () => {
    expect(outingStatusTextColor('planned', colors)).toBe(colors.onPrimary);
    expect(outingStatusTextColor('ongoing', colors)).toBe(colors.onPrimary);
    expect(outingStatusTextColor('draft', colors)).toBe(colors.onSecondary);
  });

  it.each(ALL_STATUSES)('reste lisible sur le fond d’une sortie « %s »', (status) => {
    const ratio = contrastRatio(
      outingStatusTextColor(status, colors),
      outingStatusColor(status, colors),
    );
    expect(ratio).toBeGreaterThanOrEqual(MIN_READABLE_CONTRAST);
  });
});
