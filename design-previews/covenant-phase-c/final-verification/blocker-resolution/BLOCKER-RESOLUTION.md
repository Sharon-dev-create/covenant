# Phase C functional blocker resolution

**Historical pre-remediation verdict: PHASE C NOT READY FOR FINAL APPROVAL.** Tests used synthetic values, an isolated mock wallet, intercepted financial API responses and separate deterministic mocked RPC responses. They do not verify live chain or a real extension. No signing or transaction submission was attempted. Working tree: `48cdcfaeab3052893aba2b5396ec3f975b16ef27`, frontend diff SHA-256 `176b4a2a09bb06eba900f38e330b08f0af24bf3b7ddbb4c6ddaa8771b1e548e6`.

| Outstanding requirement | Status | Evidence and limitation |
| --- | --- | --- |
| Collateral preparation | PASS | Mock UI showed Unichain, the bound 0.001 test ETH and prepared an unsigned lock draft. Separate execution of the real `financialQueries.prepareCollateral` against deterministic mocked contract RPC responses produced chain 1301, the deployed vault, `lock(agreementId)`, and the exact bound value. Invalid IDs and mismatched borrowers were rejected. The existing UI intentionally uses the binder-authorized amount and has no amount input; the draft exposes `nativeBalance` and gas estimate, not a separate balance control. [`collateral-draft.png`](collateral-draft.png), [`backend-results.json`](backend-results.json). |
| Repayment preparation | FAIL | The UI presented 200 cMOCK principal and its synthetic interest and generated a draft; the real preparation function on mocked RPC returned the correct manager, Base chain and `repay(id,1000000,1)`. Zero and above-debt amounts were rejected by the real query. However editing the amount after success leaves the earlier draft visible: the input showed 2,000,000 while the calldata retained 1,000,000, with no stale-state warning. [`edited-after-draft.png`](edited-after-draft.png), [`browser-results.json`](browser-results.json). Signing and submission controls remain disabled, but this can mislead someone inspecting the unsigned calldata. |
| Unsupported network | FAIL | Mock chain 1 produced “Unsupported wallet network,” disabled the liquidity preparation button and recovered successfully after selecting Base. The connected chain's actual name or chain ID was not displayed, so the requested identification is incomplete. [`unsupported-network.png`](unsupported-network.png). |
| Error recovery and stale state | FAIL | Simulated collateral read and preparation failures displayed error text; Retry recovered both. Invalid repayment nonce was rejected by native validation. Loading resolved and no draft remained after disconnecting or changing networks during a delayed repayment request. Editing an amount after a successful draft leaves stale calldata visible, so the full stale-draft requirement fails. [`read-error.png`](read-error.png), [`preparation-error.png`](preparation-error.png), [`error-recovered.png`](error-recovered.png), [`edited-after-draft.png`](edited-after-draft.png). |

## Expected versus actual unsigned drafts

The browser UI responses are deterministic fixtures; their fields were constructed from the expected ABI. Separately, `backend-test.mjs` invokes the existing production `financialQueries` directly with mocked chain RPC calls and decodes the actual returned calldata against the repository ABI. This independently verifies generation rather than treating an intercepted API response as proof.

| Case | Chain and destination | Expected and actual decoded call | Value |
| --- | --- | --- | --- |
| Collateral | 1301, `0x21AB80a429b48Cc4dFBE35308096930472f56954` | `lock(0xabab…abab)`; selector `0x01670ba9` | 1,000,000,000,000,000 wei |
| Repayment | 84532, `0xF3EB9c4bDD0cB5B538c8B9ccb6b81A7898798E81` | `repay(0xabab…abab, 1000000, 1)`; selector `0xe4858494` | zero |

The real preflight function also checks the native balance, simulated gas, repayment token balance, vault allowance and payment nonce against the mocked state. Estimates and balances are synthetic. The mock browser draft confirms presentation of these fields, not a live fee estimate.

## Fixture and test boundaries

Synthetic account `0x1111111111111111111111111111111111111111`; synthetic agreement is 32 bytes of `ab`; synthetic lot is 32 bytes of `cd`. The wallet blocks signing and sending methods. The API interceptor returns only test fixtures; the backend test overrides `fetch` for deterministic JSON-RPC and does not contact networks. Browser UI testing ran at 375px. The full outputs contain only synthetic public data. The real wallet extension, live RPC, actual balances, and real blockchain execution remain separate release checks.

Browser reproduced chain switch/disconnect while the repayment response was delayed by 2.2 seconds. This verifies cancellation in that scenario; it does not cover all races. Test scripts are included for reproduction. The browser script expects an existing production server at localhost:3265 and isolated Chromium DevTools at localhost:9290 and saves its output under `/tmp/covenant-blocker`; run only in a disposable browser profile. The backend script can run with `node` from the frontend directory; it replaces process-local `fetch` with mocked RPC responses. Neither script signs or broadcasts.

## Regression and disposition

Lint, typecheck, all 13 frontend tests, production build and `git diff --check` passed. The existing multiple-lockfile workspace-root warning remains. The operator-approved C3 historical screenshot exception is unchanged. No financial or wallet implementation was modified during this verification. The stale-draft finding is financial-safety relevant; remediation needs separate direction before expanding scope. Also decide whether displaying the unsupported chain ID is required before acceptance. No Phase D work, commit, push or deployment occurred.


## Authorized remediation and current results

**Current verdict: PHASE C READY FOR FINAL APPROVAL.** The historical findings above and their before screenshots remain preserved. All current browser results below are synthetic and no signing or broadcasting was performed.

The stale-draft root cause was that submitted form parameters persisted independently of later edits; the request hook correctly used request identity and an abort signal, but the old submitted parameters remained current. Repayment and liquidity forms now clear submitted parameters on edits, and agreement typed-data preparation clears its parameters on edits. Agreement lookup edits clear the selected obligation; collateral lookup edits clear its selection and prepared request. Wallet-bound liquidity, collateral, activation and repayment preparation are remounted when the relevant account or chain changes; repayment and activation are also keyed to the selected agreement and debt state. Registration calldata validation invalidates displayed output on signature changes and guards its asynchronous result with a request version. Contract addresses are static deployment configuration; a rebuild or reload supplies changed configuration. No calculation, ABI, contract, transaction encoding or authorization rule was changed.

The unsupported-chain root cause was a generic fallback label for every chain outside the supported wallet set. `frontend/lib/wallet-status.ts` now identifies known Ethereum Mainnet, Ethereum Sepolia and Reactive Lasna by name and ID and uses the numeric chain ID for an otherwise unknown network. The supported network configuration and switching implementation remain unchanged.

| Targeted journey | Current result | Evidence and limits |
| --- | --- | --- |
| Collateral | PASS | Deterministic mock wallet and API tested selection, permitted lock draft, edit invalidation, read error and recovery. Prior `backend-results.json` independently exercises actual preparation against mocked RPC and decodes `lock(id)`. |
| Repayment | PASS | Existing draft disappears on amount edit; a replacement shows calldata for 2,000,000 base units. A delayed old response cannot overwrite a newer 4,000,000-unit request. Account change and restoration do not restore the prior draft. `remediation/backend-replacement.json` independently confirms the actual preparation function encodes `repay(id,2000000,1)` on mocked RPC. |
| Unsupported network | PASS | Mainnet chain 1 is identified by name and ID; unknown chain 99999 by ID. Preparation remains disabled, and switching to Base restores it. Unit tests additionally cover known Ethereum Sepolia and read-only Lasna. |
| Error recovery | PASS | Mock read and preparation errors present alerts and recover on Retry; invalid input is rejected; disconnect and network change during delayed preparation leave no stale draft. The edited-input race now passes. |

`frontend/tests/draft-lifecycle.browser.mjs` contains the executable mock-provider regression suite, run at widths 375 and 1440 with no assertion failures. Results and after screenshots are in `remediation/`: compare the original [`edited-after-draft.png`](edited-after-draft.png) with [`remediation/edited-after-draft-375.png`](remediation/edited-after-draft-375.png), and inspect [`remediation/replacement-draft-1440.png`](remediation/replacement-draft-1440.png) and [`remediation/unknown-network-375.png`](remediation/unknown-network-375.png). Screenshots use synthetic account, values and responses. `remediation/focus.json` records visible 2px violet keyboard focus, Manrope and no document overflow at both widths. Approved palette, financial value formatting and component styles were not changed.

Files modified for remediation: `frontend/components/live-financial.tsx`, `frontend/components/wallet.tsx`, `frontend/lib/wallet-status.ts`, `frontend/tests/wallet-status.test.ts`, and `frontend/tests/draft-lifecycle.browser.mjs`, plus these evidence documents. Lint, typecheck, **15 frontend tests**, production build and `git diff --check` passed; the separate mock browser suite passed at both widths. The existing multiple-lockfile warning remains. The approved historical C3 screenshot exception remains accepted. Real wallet extensions, live RPC and real transactions remain separate release checks. The missing signed cinematic `.riv` export is a Phase D dependency only; original artwork and integration were not changed.


Reproduce the current mock browser suite with the production build served on `localhost:3265` and an isolated Chromium-compatible DevTools session on `localhost:9290`; from `frontend`, run `node tests/draft-lifecycle.browser.mjs` and `COVENANT_TEST_WIDTH=1440 node tests/draft-lifecycle.browser.mjs`. The suite intercepts its financial API calls and prohibits wallet signing and submission methods.
