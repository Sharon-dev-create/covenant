# Phase C1 typography audit

Working tree based on `cd6f7b7`; this is not a deployed build. The existing Phase C changes were retained.

## Source findings and changes

`source-violations.json` records 20 individually identified size and line-height declarations, including their file names, line numbers before this milestone, previous values and replacements. These are the individually logged findings, not a claim that every declaration affected by the migration was counted: associated line-height declarations were also normalized. The browser audit additionally identified two distinct unapproved typography declarations in the framework's production 404 page; both were addressed with `frontend/app/not-found.tsx`. Thus at least 22 distinct issues were identified and corrected; an exhaustive original total is unavailable.

The locally hosted Manrope 400 and 700 files and their OFL license remain in `frontend/public/fonts/`. Typography samples in the design foundation preview now describe Manrope. `small`, semantic bold text and native form controls receive explicit defaults in `frontend/app/design-system.css`. Financial values retain `font-variant-numeric: tabular-nums` in that stylesheet and the existing token component. The installed wallet extension controls its own UI and cannot be styled by this site; no third-party wallet widget is embedded in the application.

## Browser measurements

`computed-styles.json` contains the direct-text-element results for 11 route/state URLs at widths 320, 375, 425, 768, 1024, 1440 and 1920. The sample contained 2,914 visible direct-text elements. The script compared computed font family, size, weight and line height against the approved four scales, including viewport-dependent clamp values; it reported zero mismatches and zero document-level horizontal overflows. `document.fonts.check` returned true for both faces on the sampled pages. The `/design-foundation` route is deliberately disabled in production; the sampled result is the application-styled 404, not the preview itself.

`form-controls-computed-styles.json` separately covers 19 visible inputs and buttons on the live agreement preparation form at each of the seven widths. Their measured text styles were 14px/20.3px, weight 400 or 700. `live-form-computed-styles.json` contains the associated text measurements. The form was not submitted.

`fixture-computed-styles.json` covers isolated DOM fixtures based on the existing loading, empty, error and pending component markup at widths 375 and 1440. The fixtures did not modify production routes or data; their sampled visible text produced zero typography mismatches. They are not evidence of actual network or transaction execution.

Browser captures: `homepage-1440.png`, `homepage-375.png`, `dashboard-1440.png`, `dashboard-375.png`, `agreement-live-form-1440.png`, `agreement-live-form-375.png`, and the `fixture-*` screenshots. The form screenshots capture the full page. These captures are not a complete clipping or interaction audit.

## Remaining unverified states

A connected real wallet, extension-owned UI, wallet prompt, real transaction confirmation and actual transaction-pending state were not exercised. The extension's own UI is outside the site's CSS control. Form input values and placeholders were not individually tested at every possible value. Document-level overflow checks do not prove that all financial text is unclipped within individual components. The disabled production design-preview route was not separately measured with its development-only flag enabled. These limitations prevent a claim that every required state and typography-related clipping condition has been verified.

## Regression checks

Lint, TypeScript checking, all 13 existing frontend tests, production build and `git diff --check` passed after the code changes. The build continues to report the pre-existing multiple-lockfile workspace-root warning. No financial calculations, contracts, ABI, wallet logic, signing, API, network configuration or protocol state management were modified for C1.

**PHASE C1 NOT READY FOR APPROVAL** until the remaining state and clipping checks are verified.

## C1.1 targeted follow-up

See [final verification](final-verification/VERIFICATION.md) for the deterministic connected-wallet mock, seven-width financial-value and receipt fixtures, keyboard scrolling results, screenshots and remaining live-wallet limitation. The wallet address is now focusable and exposes its full value as an accessible name; the network selector uses the approved line height; and unsigned draft text inherits Manrope and is keyboard-focusable. These checks are UI evidence, not live transaction evidence.
