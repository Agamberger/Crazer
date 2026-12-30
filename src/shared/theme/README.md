# Theme — `@/shared/theme`

Colors, fonts and shapes of the app, with live switching between themes. The look comes from
the "Crazer — Prototype" design canvas (four palettes: Nuit, Soleil, Menthe, Bonbon).

```ts
import { makeStyles, useTheme, spacing, radii, typography } from '@/shared/theme';
```

## Layers — what to edit for what

| Change                            | Edit                                                         |
| :-------------------------------- | :----------------------------------------------------------- |
| A color of one theme              | `palettes/<theme>.ts` (the only place raw theme colors live) |
| Success / warning / error colors  | `palettes/status.ts` (one set per dark / light scheme)       |
| Sky, wish and face colors         | `palettes/illustration.ts` (the same in every theme)         |
| Which role a component color uses | `createTheme.ts` (`createThemeColors`)                       |
| Spacing, radii, font sizes, fonts | `tokens.ts`                                                  |
| Add or remove a theme             | `palettes/<theme>.ts` + one line in `palettes/index.ts`      |

1. **Palette** (`types.ts` → `Palette`): the designer's 10 color roles of one theme
   (`background`, `surface`, `surfaceAlt`, `text`, `textMuted`, `accent`, `onAccent`,
   `accentText`, `accentAlt`, `onAccentAlt`, `line`) plus its `label` (shown to users) and
   `scheme` (`dark` / `light`).
2. **Semantic colors** (`ThemeColors`): what components use — `primary`, `onPrimary`,
   `primaryText`, `secondary`, `onSecondary`, `background`, `surface`, `surfaceLight`,
   `surfaceSunken`, `textPrimary`, `textSecondary`, `textMuted`, `border`, status colors and
   their `*Background` tints, `overlay`, `shadow`… `createThemeColors` derives them from a palette.
3. **Tokens** (`tokens.ts`): theme-independent `spacing`, `radii`, `iconSizes`, `opacity`,
   `typography`, `MIN_TOUCH_TARGET`, `FONT_FAMILIES`.
4. **Theme** (`Theme`): `{ name, label, scheme, palette, colors, ...tokens }`, built once per
   theme (`THEMES`).

### Color rules

- Text or icons **on** `primary` use `onPrimary`; on `secondary`, `onSecondary`.
- Accent-colored **text or icons** on the page or a card use `primaryText`, never `primary`
  (a bright accent like lime is unreadable as text on light themes).
- `ILLUSTRATION_COLORS` are fills: draw on them with `ILLUSTRATION_COLORS.ink`. To use one as an
  icon color on a themed background, go through `readableTint(color, background)`.
- Hardcoded colors are only allowed in `palettes/`. Anything else goes through the theme.

## Using it in a component

Styles that read colors go through `makeStyles`; the hook returns the active theme's styles
(created once per theme, then reused):

```tsx
const useStyles = makeStyles(({ colors }) => ({
  card: { backgroundColor: colors.surface, borderRadius: radii.xl, padding: spacing.md },
}));

export const MyCard: React.FC<MyCardProps> = ({ title }) => {
  const styles = useStyles();
  const { colors } = useTheme(); // for props that take a color (icons, spinners…)
  return (
    <View style={styles.card}>
      <Ionicons name="star" color={colors.primaryText} size={iconSizes.md} />
    </View>
  );
};
```

Styles without colors can stay in a plain `StyleSheet.create` using the tokens.
Outside React (e.g. building an HTML string), use `getActiveTheme()`.

## Fonts

DM Sans for text, Bricolage Grotesque for titles (`@expo-google-fonts/*`), loaded by
`useAppFonts()` in `app/_layout.tsx`; the splash screen stays up until they are ready.

Custom fonts ignore `fontWeight` on Android, so each weight is its own family. Spread a weight
instead of setting `fontWeight` (setting both makes web browsers fake an extra bold):

```ts
title: { fontSize: typography.fontSizes.lg, ...typography.heading },
label: { fontSize: typography.fontSizes.sm, ...typography.weight.semibold },
```

Every text style needs one of `typography.weight.*`, `typography.heading` or
`typography.headingHeavy`, otherwise it falls back to the system font. `AppText` does this
for you.

## Switching theme

`useThemeStore` holds `themeName` and `setTheme(name)`. The choice is saved on the device
with AsyncStorage (it does not belong to the account and survives sign-out); a saved theme
that no longer exists falls back to `DEFAULT_THEME_NAME` (`night`). Every component that uses
`useTheme` or a `makeStyles` hook re-renders on change. Users pick a theme in the Profile tab
(`AppearanceSection` / `ThemePicker` in `src/features/profil`).

The root layout keeps the splash screen until the saved theme is read (`useThemeHydrated`), so the app never flashes in the default theme. It follows the theme for the status bar style (`scheme`), the navigators'
background and the native root background (`expo-system-ui`). The map's default `Thème` style
redraws the basemap in the palette's colors (see `src/features/carte/README.md`, « Theme-colored
map »).

## Adding a theme

1. Copy `palettes/night.ts` to `palettes/<name>.ts` and set its colors, `label` and `scheme`.
2. Register it in `PALETTES` in `palettes/index.ts` (the order is the picker's order).
3. Run `npm test`: `__tests__/createTheme.test.ts` checks that every role is a valid color and
   that text, accents and status colors keep a WCAG AA contrast on the new backgrounds;
   `src/features/carte/__tests__/themedMapStyle.test.ts` checks that map place names stay readable.

## Tests

`src/shared/theme/__tests__/`: palettes and contrast (`createTheme.test.ts`), store and
persistence (`useThemeStore.test.ts`), style caching and re-render on switch
(`makeStyles.test.tsx`).
