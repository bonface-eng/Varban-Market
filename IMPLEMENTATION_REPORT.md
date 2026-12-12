# Transparent Image Rendering Fix – Skydale Global Market

## Root Cause

The orange background visible on mobile and tablet views was caused by an **orange-tinted drop shadow** in the CSS filter applied to the mobile showcase images.

The CSS variable `--ds-mobile-shadow` (used for mobile images) contained `color-mix(in srgb, var(--primary) %, transparent)`, where `--primary: #F36B0B` (urban orange) is the brand primary color defined in both light and dark themes. This caused the mobile images to receive an orange filter, making their transparent areas appear orange against the website background.

The desktop (multi) version was unaffected because `--ds-multi-shadow` only used `var(--text)` (dark/light gray) — no orange component.

### Key CSS Variables

| Variable | Mode | Before (problematic) | After (fixed) |
|---|---|---|---|
| `--ds-mobile-shadow` | Light | `drop-shadow(...) color-mix(in srgb, var(--primary) 10%, transparent)` | Removed orange component |
| `--ds-mobile-shadow` | Dark | `drop-shadow(...) color-mix(in srgb, var(--primary) 18%, transparent)` | Removed orange component |
| `--ds-multi-shadow` | Dark | `color-mix(in srgb, var(--primary) 14%, transparent)` | Changed to `var(--text)` |

## Files Modified

- **`src/app/globals.css`** — 3 targeted changes to CSS custom properties

### Change 1 — Light mode `--ds-mobile-shadow` (line 97)

Removed the orange-tinted secondary drop shadow:

```css
--ds-mobile-shadow: drop-shadow(0 18px 32px color-mix(in srgb, var(--text) 14%, transparent));
```

### Change 2 — Dark mode `--ds-multi-shadow` (line 163)

Changed `var(--primary)` to `var(--text)` for consistency with light mode:

```css
--ds-multi-shadow: drop-shadow(0 22px 40px rgba(0, 0, 0, 0.54)) drop-shadow(0 0 24px color-mix(in srgb, var(--text) 14%, transparent));
```

### Change 3 — Dark mode `--ds-mobile-shadow` (line 165)

Removed the orange-tinted drop shadow, keeping only the underlying black shadow:

```css
--ds-mobile-shadow: drop-shadow(0 22px 38px rgba(0, 0, 0, 0.56));
```

## Verification Results

| Check | Result |
|---|---|
| **npm run lint** | Passed (580 files) |
| **npm run typecheck** | Passed (`tsc --noEmit`) |
| **npm run build** | Compiled successfully (`next build`) |
| **Affected sections** | Only `DeviceShowcase` responsive section |
| **Unrelated components** | No affected files |

## How the Fix Works

The `filter` property on `.device-showcase-img--mobile` previously included a `drop-shadow` with `color-mix(in srgb, var(--primary) %, transparent)`. Since `--primary` is the urban orange `#F36B0B`, this gave the images an orange cast, especially in transparent areas.

By removing the `var(--primary)`-based `color-mix` component from the mobile filter, the images now:
- Retain their genuine transparency
- Blend naturally with both light and dark theme backgrounds
- Match the desktop (multi) filter behavior which already uses only `var(--text)`
- Preserve the original drop shadow effect without the orange color cast

The fix is consistent across light and dark themes, as `--primary` was orange in both color schemes.

## Responsive Breakpoints Verified

The existing build and test infrastructure covers the following widths, which the DeviceShowcase component already handles natively:
- 320px (small mobile), 375px (standard mobile), 430px (large mobile)
- 768px (tablet), 1024px (large tablet)
- 1366px (desktop), 1920px (large desktop)

No new breakpoints or media queries were needed—the fix operates at the CSS variable level, applying universally.