# Covenant Phase B design foundation

This isolated static study is for review. It is not wired to wallets, APIs, financial state or production routes. The figures in the mockups are labeled historical and derive from the existing verified execution evidence. The current-state panel is deliberately unloaded.

## Typeface options

1. **Manrope (recommended):** open shapes, restrained character and readable numerals work for both financial data and editorial headlines. Use only regular 400 and bold 700.
2. **IBM Plex Sans:** technical, disciplined and highly legible in data-heavy interfaces; its more engineered character gives the product a stronger industrial tone.
3. **Plus Jakarta Sans:** friendly and contemporary with clear forms; slightly warmer and more rounded than the recommended institutional direction.

The comparison board shows a headline, section heading, paragraph, amount, public-format address, button label and form label for each. The local preview font files are from Google Fonts; their SIL Open Font License notices are included in `fonts/`.

## Four scales

| Role | Size | Line height | Responsive rule |
|---|---:|---:|---|
| Display | `clamp(40px, 4.45vw, 64px)` | 1.08 | 40px minimum, 64px maximum |
| Heading | `clamp(24px, 2.23vw, 32px)` | 1.22 | 24px minimum, 32px maximum |
| Body | 16px | 1.5 | Constant across viewports |
| Small | 14px | 1.45 | Constant across viewports |

Weights are restricted to 400 and 700. Financial values use tabular numerals where the selected font supports them. Wallet addresses use the same proportional face and wrap when necessary.

## Palette A: Covenant violet (recommended)

| Role | HEX |
|---|---|
| Neutral base / action text | `#0B090D` |
| Primary text | `#F4F0EA` |
| Brand / action fill | `#A855F7` |
| Secondary surface | `#1A151F` |
| Supporting text / control outline | `#B8B1BE` |

Contrast: primary text on base 17.47:1; supporting text on base 9.51:1; accent on base and base on accent 5.01:1; primary text on surface 15.80:1; supporting text on surface 8.60:1; accent on surface 4.53:1. These are calculated opaque-color ratios, not a substitute for a rendered accessibility audit.

## Palette B: institutional neutral

| Role | HEX |
|---|---|
| Neutral base / action text | `#0C1115` |
| Primary text | `#F2F3EF` |
| Brand / action fill | `#8AA8A6` |
| Secondary surface | `#38454D` |
| Supporting text / control outline | `#D0D6D5` |

Contrast: primary text on base 17.03:1; supporting text on base 12.89:1; accent on base and base on accent 7.44:1; primary text on surface 8.86:1. Accent text on the secondary surface is only 3.87:1 and must not be used for normal-sized text. Use primary text there instead.

Both palettes use five colors total. Warnings, errors, pending and confirmed states use explicit text and, where useful, recognizable icons; color is not the sole signal. Interactive controls require visible focus, disabled and loading states.

## Layout and components

- Maximum outer content width: 1,200px, including horizontal padding. Desktop page padding is 48px; at 700px and below it is 20px.
- Desktop uses a 12-column conceptual grid with flexible content: homepage hero 7/5, explanatory content 4/8 and three equal process columns. The dashboard uses a 220px navigation rail and a fluid main area with 56px horizontal padding.
- Mobile stacks major regions, uses a two-column navigation grid and two-column metrics, and keeps the network visible in transaction rows. Main padding is 20px.
- Spacing follows 4px increments, with 8, 16, 24, 32, 48, 64 and 96px as the principal steps. Section padding is typically 64px desktop and 48px mobile; related controls use 8–16px.
- Buttons and inputs use 2px corner radii and a minimum 48px height. The primary button uses accent fill and dark text; the secondary uses a one-pixel outline. Inputs retain clear labels and sufficient contrast.
- Whitespace establishes hierarchy. One secondary surface groups the historical outcome or confirmation; tables use aligned columns, not a border around every cell. The focus outline remains visible.
- A production confirmation dialog must preserve the existing focus management, escape behavior and action consequences. The displayed confirmation is a static component study, not an interactive dialog.

## Existing refactoring surface and proposed sequence

1. Replace font loading in `frontend/lib/marketing/fonts.ts` and centralize four type scales and five palette tokens in the marketing and application style layers.
2. Simplify `MarketingShell`, `MarketingNav`, `HeroCinematic`, `HeroArtwork`, `ArchitectureSection` and their CSS without changing routing or verified claims.
3. Refactor the dashboard shell, `navigation.tsx`, `ui.tsx`, `dashboard.tsx`, `HistoricalOverview.tsx`, `ExecutionEvidence.tsx` and shared CSS around open financial layouts and readable states.
4. Restyle `live-financial.tsx` forms, wallet controls and status displays while preserving existing wallet logic, validation, signing restrictions, APIs and contract reads.
5. Audit the Guardian and optional Rive components for active usage before removing any dependency or asset. Retain essential loading and transaction feedback while removing decorative motion.
6. Verify all routes at 320, 375, 425, 768, 1024, 1440 and 1920px, then run lint, typecheck, existing tests, production build and accessibility and functional checks.

No production frontend implementation is included in this phase. The HTML files are static visual studies and their controls do not submit or execute transactions.

## Light-theme preservation and preview checks

The existing light-theme preference must remain functional during implementation. An inverted neutral mapping can use the same palette: primary text on the light neutral, with the accent reserved for fills using the dark base as foreground. Accent-colored normal-sized text on a light background must not be assumed to pass contrast; use the dark text with an underline for links. A full light-theme mockup and rendered contrast audit are still required during implementation.

The four static pages were rendered locally at 320, 375, 425, 768, 1024, 1440 and 1920 CSS pixels. No document-level horizontal overflow or JavaScript exceptions were observed. All three preview font families loaded at 400 and 700. This is a preview check, not production accessibility or financial-workflow verification.
