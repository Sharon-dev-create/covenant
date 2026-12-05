# Phase C remediation compliance

Working tree based on `cd6f7b7`. This report describes the current uncommitted work; it is not an approval recommendation.

| Requirement | Original finding and corrective implementation | Verification and evidence | Status |
| --- | --- | --- | --- |
| Licensed Manrope | Local 400 and 700 faces retained; marketing font loader no longer fetches other families. | `frontend/public/fonts/`; `frontend/app/design-system.css`. | PASS |
| Central foundation | Added approved tokens and migrated marketing aliases and selected shared components. Legacy component declarations remain. | `frontend/app/design-system.css`, `frontend/app/globals.css`. | FAIL |
| Typography | Active CSS size and numeric weight declarations were migrated to scale tokens; computed values, nested styles, preview routes and all states have not been comprehensively verified. | Source changes in globals and marketing modules; screenshots under `updated/`. | NOT VERIFIED |
| Dark palette and contrast | Marketing button uses dark foreground on violet and several legacy palette aliases were consolidated. A complete rendered palette and WCAG audit has not been performed. | `MarketingButton.module.css`; root and shell styles. | NOT VERIFIED |
| Light theme | Existing theme selector and theme-specific variables remain. Visual, contrast and functional regression coverage is incomplete. | Source inspection only. | NOT VERIFIED |
| Shared components | Marketing buttons and selected global controls were migrated; every shared component and state has not been verified. | `MarketingButton.module.css`, `design-system.css`. | FAIL |
| Decoration and motion | Active homepage no longer mounts the decorative hero artwork; legacy styling and dedicated animation/preview routes still need audit. | `HeroCinematic.tsx`; remaining `HeroCinematic.module.css` declarations. | FAIL |
| Borders and dividers | Existing navigation, panels and financial evidence still contain borders and dividers. | `frontend/app/globals.css`; `updated/dashboard-390.png`. | FAIL |
| Source-level design audit | Selected active styles migrated. Inline styles, every route and component state have not received complete review. | Working-tree diff. | NOT VERIFIED |
| Rendered typography and colors | No full computed-style or contrast matrix collected. | Screenshots show appearance only and are not contrast proof. | NOT VERIFIED |
| Responsive layouts | Four screenshots captured at requested nominal desktop and mobile sizes. Other viewports and routes remain untested. | `updated/home-1440.png`, `updated/home-390.png`, `updated/dashboard-1440.png`, `updated/dashboard-390.png`. | NOT VERIFIED |
| Keyboard and interactive states | No full keyboard, screen-reader, wallet, modal and transaction-state audit completed. | None. | NOT VERIFIED |
| Before and after | The older dashboard captures in this directory predate this remediation but are not an isolated pre-Phase-C baseline. Complete state and route captures are missing. | `dashboard-1440.png`, `dashboard-390.png`, `updated/`. | FAIL |
| Regression checks | Lint, typecheck, 13 frontend tests, production build and diff whitespace check passed after the edits. | Commands run in `frontend`; build reports existing multiple-lockfile root warning. | PASS |
| Protocol boundaries | No contracts, ABI, network configuration, wallet logic, signing, financial calculations, API or financial state files changed in this remediation. | `git status --short` and diff review. | PASS |

**Verdict: PHASE C NOT READY FOR APPROVAL.** The outstanding rendered audits, interaction verification, complete source migration and baseline screenshots must be completed before approval.


## Phase C2 color follow-up

See [C2 color audit](c2-color/COLOR-AUDIT.md), its source findings, computed-color and contrast evidence, and the browser captures. The sampled dark palette uses the approved colors; the existing light palette remains a separate approval decision. Phase C3 and the overall Phase C requirements are not closed by this color milestone.


## Phase C3 simplification follow-up

See [C3 simplification audit](c3-simplification/SIMPLIFICATION-AUDIT.md) and its before/after and computed evidence. C3 is not ready for approval: the immediate-C2 unsigned-draft baseline remains unavailable.
