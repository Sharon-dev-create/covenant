# UX-G1 user guidance and onboarding

## Baseline

Branch `main`, revision `f5b32863b446e2fef950c2f86fe7fc75e5618670`. The initial working tree was clean. The homepage already had a four-stage protocol story, cinematic hero, architecture and historical receipts. The dashboard offered simulated snapshots, separately labeled historical evidence and live testnet reads with gated unsigned preparation. The injected wallet supported Base Sepolia and Unichain Sepolia. The historical guide required no wallet.

## Deliverables

| File | Change |
| --- | --- |
| `frontend/app/how-to-use/page.tsx` | New public guide with borrower, lender and observer paths, a contract transition table in list form, network guidance, glossary and FAQ. |
| `frontend/app/how-to-use/guide.module.css` | Scoped editorial layout, visible focus, scroll margins and responsive styling. |
| `frontend/components/marketing/HomepageStory.tsx`, `HomepageStory.module.css` | Six-step intended lifecycle and guide link within the existing story. |
| `frontend/components/marketing/MarketingNav.tsx`, `MarketingNav.module.css`, `MarketingShell.module.css` | Guide entry in desktop and mobile menus, shared navigation from the guide back to homepage sections, and an adjusted collapse breakpoint to fit the extra link. |
| `frontend/components/navigation.tsx`, `frontend/app/dashboard/[[...section]]/page.tsx` | Dashboard guide entry plus links from agreement, creation, detail, liquidity, collateral, activity and demonstration screens. |
| `docs/UX-G1-USER-GUIDANCE.md`, `docs/assets/ux-g1/` | Handoff and browser captures. |

The guide uses native disclosures, an in-page navigation landmark and existing marketing shell, buttons and footer. The homepage hero and recorded evidence keep their original source and assets.

## Source checks

- [CreditManagerCore](../src/CreditManagerCore.sol) supplies all six state names and transitions, consent, activation, draw checks and repayment accounting. A local form draft, risk observation, callback request and attestation are operational steps. [TestnetCreditManager](../src/TestnetCreditManager.sol) supplies the three deployment limits.
- [LiquidityVault](../src/LiquidityVault.sol) and [CreditLiquidityVault](../src/CreditLiquidityVault.sol) define deposits, available cash, standing commitments, reservations, returned excess and credited repayments.
- [CollateralVault](../src/CollateralVault.sol), [CollateralAttestationVerifier](../src/demo/CollateralAttestationVerifier.sol) and the [attestation documentation](COLLATERAL_ATTESTATION.md) establish the restricted binder, lock-only vault and trusted signature model.
- [Financial callback runbook](FINANCIAL_CALLBACK_RUNBOOK.md), [public deployment handoff](M4_PUBLIC_DEPLOYMENT_HANDOFF.md) and [recorded financial execution](M4E2_LIVE_FINANCIAL_EXECUTION.md) support the network roles, the recorded draw and the closure evidence.
- [Frontend capability documentation](../frontend/README.md), [frontend integration](FRONTEND_INTEGRATION.md), [live verification](../frontend/M7E_LIVE_VERIFICATION.md), [frontend verification](../frontend/verification/M7F_VERIFICATION.md), [deployment readiness](M4_DEPLOYMENT_READINESS.md) and the [draft regression harness](../frontend/tests/draft-lifecycle.browser.mjs) document available reads, unsigned preparation and execution gates. Wallet behavior was checked against [wallet controls](../frontend/components/wallet.tsx) and [chain definitions](../frontend/lib/chains.ts).
- [Design system](../design-previews/covenant-phase-c/DESIGN-SYSTEM.md) and [compliance history](../design-previews/covenant-phase-c/COMPLIANCE.md) establish typography, colors, interaction requirements and the approved cinematic direction.

## Capability disclosures and limitations

The guide distinguishes the wallet-free timeline, live reads and eligible unsigned drafts from target contract workflows. It explicitly covers testnet-only use, simulated cMOCK, market and valuation, trusted collateral attestations, disabled financial signing and submission, 300 cMOCK commitment, draw and lifetime principal limits, unavailable collateral release and default recovery, and the absence of a liquidation prevention guarantee. It warns against locking collateral in the historical deployment. The historical evidence records a completed execution. Current frontend execution remains unavailable.

The change set contains no contract, ABI, deployment address, authorization, API, wallet action, signing path, evidence data, or E2E configuration edits. No transactions, commits, pushes or deployments were performed.

## Screenshots

| View | Desktop 1440 px | Mobile 375 px |
| --- | --- | --- |
| Guide opening | [Desktop](assets/ux-g1/guide-1440.png) | [Mobile](assets/ux-g1/guide-375.png) |
| Contract lifecycle | [Desktop](assets/ux-g1/lifecycle-1440.png) | [Mobile](assets/ux-g1/lifecycle-375.png) |
| Homepage How It Works | [Desktop](assets/ux-g1/homepage-how-it-works-1440.png) | [Mobile](assets/ux-g1/homepage-how-it-works-375.png) |

## Accessibility checks

The browser checks cover the skip link, one main landmark and page heading, visible keyboard focus, keyboard activation of native disclosures, and mobile menu dismissal with focus restored. The new guide uses a clear heading hierarchy and no custom animation. Captures and interaction checks used reduced-motion emulation. Sampled design-token contrast ratios are 17.47:1 for primary text on the base, 8.60:1 for supporting text on the notice, and 5.01:1 for violet links and focus on the base. The browser run covers Chromium and synthetic wallet behavior. Live wallet extensions, assistive technology and additional browser engines were outside this check.

## Verification results

| Check | Result |
| --- | --- |
| `pnpm lint` | Passed. |
| `pnpm typecheck` | Passed. |
| `pnpm test` | 15 of 15 tests passed. |
| `pnpm build` | Passed outside the sandbox after Next.js could not parse the TypeScript child-process output in the restricted environment. The existing multiple-lockfile warning remains. |
| `git diff --check` | Passed. New text files were also checked for whitespace errors. |
| Chromium production browser checks | Guide, homepage, dashboard and historical demonstration passed at 320, 375, 390, 768, 1024, 1440 and 1920 px. Checks covered document overflow, guidance links and anchors, historical receipts, headings, focus, disclosure activation, menu keyboard behavior and gated signing controls. |
| Existing draft lifecycle browser regression | Passed at 375 and 1440 px with synthetic wallet and API responses. Checked unsigned draft creation and invalidation, input validation, unsupported network recovery, retries and stale-response handling. |

Historical receipt links were checked against the recorded evidence and rendered destinations. External explorer availability and repeatable live financial execution were outside this verification.
