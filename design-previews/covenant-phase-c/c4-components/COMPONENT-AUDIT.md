# Phase C4 shared component audit

C3 was approved by the operator with the documented exception for the missing immediate-C2 open-draft screenshot. The historical C1.1 and updated C3 captures remain identified in the C3 evidence; no C2 baseline was fabricated.

## Inventory and consolidation

The machine-readable [component inventory](component-inventory.json) identifies the original implementations and canonical contract for actions, text/navigation links, wallet/network controls, form inputs, financial metrics, tables, statuses, receipts, drafts and data states. The duplicated marketing button CSS, dashboard action styles and historical call-to-action styles were consolidated into `.button`, `.button.primary` and `.button-ghost` in `frontend/app/design-system.css`. `MarketingButton` remains a semantic adapter for internal links, external links and native buttons; its existing `size` argument remains accepted, with the approved minimum dimensions shared across sizes. The unused marketing button CSS module was removed after its sole import was removed.

Agreement and transaction labels now share `StatusIndicator`; the existing read-only receipt status uses the same renderer within its existing `role="status"` live region. DataNotice and live-read errors use `.error-notice` for their shared surface while preserving the different alert placement and retry behavior. Form and wallet network controls retain native select behavior and use the same typography and dimensions; Chromium's native-select line-height issue was corrected with an authored dropdown cue and a native fallback for browsers without `:has()` support.

Text links and navigation links remain separate from button-like actions because they have different semantics. Wallet provider behavior, live-read retry logic, unsigned-draft generation and historical evidence remain in their domain-specific components. No signing or transaction-submission dialog exists to consolidate. No new UI library was installed.

## Verification

- `computed-components.json` records 35 page/viewport combinations across 320, 375, 425, 768, 1024, 1440 and 1920px. The targeted test compared actual component tags, internal/external link destinations, disabled states, shared action padding, radius, typography, minimum height, keyboard focus, and mock-wallet switch/disconnect. It found no contract, typography, minimum-height or document-overflow failures. The primary action used dark text on violet; sampled actions used 8px/16px padding, 2px radius and a 48px minimum.
- `receipt-test.json` records 21 actual receipt-component checks using intercepted, synthetic Pending, Confirmed and Reverted responses. The status remained in the live region and the actual live-read error retained its alert and shared error surface. No transaction or live blockchain response was used.
- `long-values.json` records seven isolated mock-wallet and financial-value checks, with no sampled immediate-container escape. `keyboard-focus.json` records actual Tab navigation and the visible 2px focus outline. `select-keyboard.json` records native keyboard selection from Base to Unichain. `unsupported-network.json` records seven mock unsupported-network cases. `invalid-input.json` records seven native-validation cases where an invalid hash did not invoke the receipt request.
- `state-colors.json` contains mock-wallet, hover, focus and synthetic status color checks; `light-theme.json` records seven successful light/dark toggle checks. These are local UI tests, not live-wallet or financial execution evidence.
- Lint, typecheck, all 13 existing frontend tests, production build and `git diff --check` passed. The additional component and receipt browser tests are saved as `component-test.mjs` and `receipt-test.mjs`; they are not part of the existing npm test count. The existing multiple-lockfile workspace-root warning remains.

## Isolated showcase

`showcase.page.tsx` imports the actual shared components and uses explicitly synthetic fixture values. It is stored outside production routes. Run `./run-showcase.sh` from this directory to create a temporary copy without environment files and start it at `http://localhost:3255/component-showcase`; installed local frontend dependencies are required. `showcase-375.png` and `showcase-1440.png` show the hydrated mock-wallet showcase. `financial-form-*`, `wallet-*` and `receipt-*` captures show the requested component views; receipt captures are intercepted local responses.

To reproduce the targeted browser tests, start the showcase above, run the production build on port 3265, and start a Chromium-compatible browser with remote debugging on port 9290; then run `node component-test.mjs`. For the receipt test, start the production build on port 3266 and a separate debugging browser on port 9291, then run `node receipt-test.mjs`. Both tests use synthetic mock providers; neither requests a wallet signature or sends a transaction.

The external wallet extension and native operating-system popup UI are outside the application's styling control and were not visually verified. The light-theme mechanism was tested in Chromium, but its separately unapproved palette remains the documented C2 decision. Component verification is sampled rather than a comprehensive accessibility or cross-browser audit.

**PHASE C4 READY FOR APPROVAL**
