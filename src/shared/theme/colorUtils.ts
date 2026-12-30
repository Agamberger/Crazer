/** Small color helpers used to derive theme colors. Inputs are 6-digit hex colors. */

interface Rgb {
  r: number;
  g: number;
  b: number;
}

const HEX_COLOR = /^#([0-9a-f]{6})$/i;

export function hexToRgb(hex: string): Rgb {
  const match = HEX_COLOR.exec(hex);
  if (!match) {
    throw new Error(`Expected a #RRGGBB color, got "${hex}"`);
  }
  const value = parseInt(match[1], 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

function toHex({ r, g, b }: Rgb): string {
  const channel = (n: number) => Math.round(n).toString(16).padStart(2, '0');
  return `#${channel(r)}${channel(g)}${channel(b)}`.toUpperCase();
}

/** Blends `from` toward `to`; `amount` 0 returns `from`, 1 returns `to`. */
export function mix(from: string, to: string, amount: number): string {
  const a = hexToRgb(from);
  const b = hexToRgb(to);
  return toHex({
    r: a.r + (b.r - a.r) * amount,
    g: a.g + (b.g - a.g) * amount,
    b: a.b + (b.b - a.b) * amount,
  });
}

/** The color as `rgba()` with the given opacity (0–1). */
export function withAlpha(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const linear = (channel: number) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** WCAG 2 contrast ratio between two colors (1 to 21). */
export function contrastRatio(foreground: string, background: string): number {
  const l1 = relativeLuminance(foreground);
  const l2 = relativeLuminance(background);
  const [light, dark] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (light + 0.05) / (dark + 0.05);
}

const TINT_STEP = 0.05;

/**
 * Darkens (or lightens) a color just enough to stand out from a background.
 * @param color fill color to use as an icon color.
 * @param background what the icon is drawn on.
 * @param minimum contrast to reach; 3 is the WCAG minimum for a graphic.
 * @returns `color` itself when it already stands out.
 */
export function readableTint(color: string, background: string, minimum = 3): string {
  const target =
    contrastRatio('#000000', background) > contrastRatio('#FFFFFF', background)
      ? '#000000'
      : '#FFFFFF';
  let tint = color;
  for (let amount = TINT_STEP; contrastRatio(tint, background) < minimum && amount < 1;) {
    tint = mix(color, target, amount);
    amount += TINT_STEP;
  }
  return tint;
}
