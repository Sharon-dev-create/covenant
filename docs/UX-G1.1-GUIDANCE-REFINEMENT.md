# UX-G1.1 guidance refinement

The work started from `ee86bd8723224154231611e432dc4bf4c975563c` with a clean working tree. It builds on the [accepted UX-G1 guidance](UX-G1-USER-GUIDANCE.md).

## Changes

- [Guide page](../frontend/app/how-to-use/page.tsx) adds a testnet designation, architecture link, role cards and numbered journeys with contextual dashboard links. The capabilities section keeps the signing and submission restriction and collateral warning visible. Additional limitations remain available in an expandable section.
- [Guide contents](../frontend/app/how-to-use/GuideContents.tsx) provides a sticky desktop section index, a wrapping mobile index and an active section based on scroll position. Native anchor links remain usable without JavaScript.
- [Guide styles](../frontend/app/how-to-use/guide.module.css) use existing Covenant typography, colors, buttons and spacing. The wide-screen layout gives space to the index while limiting the reading column to `78ch`.
- The lifecycle shows the six intended workflow steps above the original contract transitions. The transition descriptions come from [CreditManagerCore](../src/CreditManagerCore.sol). The collateral and financial restrictions remain grounded in [CollateralVault](../src/CollateralVault.sol), [TestnetCreditManager](../src/TestnetCreditManager.sol), and the [frontend capability notes](../frontend/README.md).

The information architecture draws on separate borrowing and supplying entry points, task-based guides and section indexes. [Aave Help](https://aave.com/help), [Uniswap Docs](https://developers.uniswap.org/docs), [Stripe Documentation](https://docs.stripe.com/), [Linear Docs](https://linear.app/docs).

The source diff is limited to the guide route and this verification handoff. Verification ran locally against the existing financial gates and synthetic wallet fixtures.

## Complete-page screenshots

Both versions use the same 940 px browser viewport height and capture the full document. Native disclosures are in their initial collapsed state.

| Width | Before | After |
| --- | --- | --- |
| Desktop, 1440 px | [Before](assets/ux-g1.1/before-1440.png) | [After](assets/ux-g1.1/after-1440.png) |
| Mobile, 375 px | [Before](assets/ux-g1.1/before-375.png) | [After](assets/ux-g1.1/after-375.png) |

## Accessibility and regression scope

The role cards expose the role as the link name and its summary as the accessible description. Icons and visual workflow numbers are hidden from assistive technology where the link or ordered list already conveys their meaning. Native details and summary elements expose expanded state and allow keyboard activation. The section index uses `aria-current="location"`. It accounts for the sticky header offset and highlights the FAQ when the viewport reaches the bottom of the document.

Sampled dark-theme token contrast ratios are 17.47:1 for main text on the base, 8.60:1 for supporting text on the notice and 5.01:1 for violet links on the base. The guide introduces no animations. Accessibility verification used reduced-motion emulation, keyboard input and Chromium's accessibility tree. Wallet regression used synthetic wallet and API fixtures.

## Verification results

| Check | Result |
| --- | --- |
| `pnpm lint` | Passed. |
| `pnpm typecheck` | Passed. |
| `pnpm test` | 15 of 15 passed. |
| `pnpm build` | Passed locally outside the sandbox. Next.js reported the existing multiple-lockfile warning. |
| `git diff --check` | Passed. New text files also passed the whitespace check. |
| Chromium guide verification | Passed at 320, 375, 390, 768, 1024, 1440 and 1920 px. Checked horizontal overflow, headings, role link names and descriptions, skip link, focus, keyboard disclosures, sticky and compact navigation, in-page anchors, active section tracking and local guide destinations. |
| Existing unsigned-draft browser regression | Passed at 375 and 1440 px with synthetic wallet and API fixtures. Covered draft creation and invalidation, unsupported networks, retries and stale-response handling. |

The contract transition, glossary and FAQ entries match the approved baseline. The rendered lifecycle contains six workflow steps and six contract transition rows. The existing collateral deep link still lands below the shared header.
