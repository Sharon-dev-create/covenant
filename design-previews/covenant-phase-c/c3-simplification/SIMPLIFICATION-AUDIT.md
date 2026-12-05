# Phase C3 simplification audit

Working tree based on `cd6f7b7`; baseline screenshots were captured from the approved C2 working tree immediately before these changes. No transaction was signed or broadcast.

## Findings and implementation

`source-findings.json` records grouped source findings, pre-change file/line references, treatment, functional purpose and classification. `spacing-findings.json` records 184 spacing declarations normalized to four-pixel values, including 21 former fluid values. The retained input/button boundaries, focus outlines, selected navigation underline and focusable table scrolling are functional, not decorative.

Removed repeated borders from dashboard panels, historical metrics, ledgers, evidence facts and steps, transaction tables, timeline and marketing sections. Related metrics now share a simple grid; at narrow widths the verified lender amount stays on one line. Removed redundant dashboard navigation icons, network dots and hero metadata marks without removing labels. The existing desktop links are arranged in a 220px rail at 1024px and above; mobile retains a compact navigation layout. The active homepage no longer mounts hero artwork, as established before C3. Guardian and Rive assets remain untouched and are not mounted on the active homepage; the development preview and asset routes are not production application screens.

## Verification

- `verification/typography.json`: 77 route/width checks, 2,914 visible text elements, zero sampled typography mismatches, both Manrope faces loaded and no document overflow.
- `verification/colors.json` and `contrast-failures.json`: 72 route/width checks and zero sampled text contrast failures; no visible background image or box shadow in the route sweep.
- `verification/controls.json`: 56 route/width checks, no sampled button, form-control, navigation-link or primary-action height below 48px; no document-level overflow. The rail measured 220px at 1024, 1440 and 1920px.
- `verification/wallet-and-values.json`: deterministic mock wallet switched network and disconnected at all seven widths; synthetic long-value fixtures reported no immediate-container escape. The table remains horizontally scrollable and focusable; `verification/keyboard-scroll.json` records keyboard scrolling of the table and draft, and access to the end of the 78-digit amount input.
- `verification/focus.json`: the sampled wallet selector retained a visible 2px violet focus outline at all seven widths.
- `verification/states.json`: 42 isolated loading, empty, error and receipt fixtures with zero sampled text contrast failures. Fixtures are not live blockchain evidence.
- `verification/motion.json`: 56 route/width checks found no visible CSS animation, transition, gradient or shadow.
- `verification/navigation.json`: all six dashboard links opened their expected pages and preserved active-page semantics at 375 and 1440px.
- Lint, typecheck, 13 frontend tests, production build and `git diff --check` passed. The existing multiple-lockfile warning remains.

The evidence is sampled Chromium verification, not a full accessibility or cross-browser audit. Live-wallet extension rendering and live transaction behavior were not exercised.

## Before/after evidence and outstanding items

`baseline/` contains the immediate C2 production screenshots for eight routes at 375 and 1440px, plus previously captured C2 mock-wallet, receipt, empty and error fixtures. `updated/` contains matching final route screenshots, mock-wallet/long-value and state fixtures. The C2 baseline did not include an **open unsigned transaction draft**. An earlier C1.1 draft fixture is retained under `historical/`, clearly labeled as pre-C2; it is not represented as an immediate C2 baseline. The updated draft fixture is visible in `updated/wallet-fixture-stress-375.png` and `updated/wallet-fixture-stress-1440.png`. This required before-state remains unavailable without reconstructing an unpreserved C2 build.

The former viewport-interpolated spacing clamps in the active audited styles were replaced with discrete 4px values; section spacing uses 4px values at the responsive breakpoint. Accessibility-only offscreen positioning remains exempt from the spacing scale. The spacing log records the changes.


**PHASE C3 NOT READY FOR APPROVAL** because the immediate-C2 open unsigned-draft baseline is unavailable.
