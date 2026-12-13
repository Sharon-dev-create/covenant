# E2E-1 verification

## Baseline and authorization

Branch `main`, revision `6007a61e858622bcaf9a757099a855469b769943`. The working tree was clean. E2E-0's report previously noted trailing whitespace in an inventory edit. That line was absent from the current diff at entry.

The earlier roadmap proposed a complete local financial lifecycle for E2E-1. The approved brief narrows the milestone to one bounded fixture token approval. The roadmap now records that scope and the acceptance criteria for a separately authorized E2E-2. At baseline, all 22 unit tests passed. The E2E-0 three-node startup, deployed bytecode checks and snapshot reset also passed. The existing wallet provider, unsigned preparation and stale responses, historical receipt lookup and deployment validation were retained as the starting point.

## Wallet and execution policy

- **Historical** retains existing reads and unsigned preparation. It exposes no executable approval controls or API capability. The historical deployment addresses, contracts, ABIs, UI design, guidance and receipt evidence match the baseline.
- **Mocked** uses the browser harness and a fixture-only method for consent and synthetic submission. The Next.js approval API is unavailable. Mocked approval never calls the real RPC submission method or an injected historical wallet.
- **Local** uses the disposable Base Anvil wallet directly from `http://127.0.0.1:3266` to `http://127.0.0.1:18545`, without redirects. It verifies the Base chain ID, Anvil identity, authorized development account, anchored deployment block, exact DemoToken runtime, and pinned vault code and bindings. Historical and arbitrary destinations are rejected. The app never reads keys, uses a browser extension to send, or asks its server to sign or submit.

The existing EIP-1193 context provides account and chain events. The isolated wallet client makes explicit RPC requests to the fixed endpoint with a native consent dialog. Viem handles encodings, simulation, receipt observation, event decoding, and state reads. This keeps the execution surface smaller than exposing a general-purpose wallet client. The fixed test origin and fixture-node CORS setting are intended for an isolated developer browser profile. Anvil's unlocked accounts and RPC are local test infrastructure.

## Draft, simulation and lifecycle

The existing unsigned preflight and the executable draft must agree on sender, chain, destination, calldata and zero value. The executable draft binds environment, deployment fingerprint, deployment anchor, token, spender, account, selected amount and unique preparation request. The client decodes the token call, checks its selector and compares every calldata byte with the canonical encoding. The only allowed operation is `DemoToken.approve(CreditLiquidityVault, amount)`, from 1 to 10,000,000 base units inclusive (up to 10 cMOCK). This operation replaces the allowance and can succeed with zero token balance. The existing Solidity allowance semantics are unchanged.

The server rechecks the manifest binding and executes `eth_call` against the exact candidate, verifies the boolean return, estimates gas and checks the disposable account's native gas balance. A changed allowance invalidates the preview. The browser verifies its wallet context before asking for consent and again before sending. Changing input or wallet context invalidates pre-submission state and late preparation results. A successful simulation does not guarantee successful mined execution.

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Preparing
    Preparing --> Ready
    Preparing --> Invalidated
    Ready --> Invalidated
    Ready --> Simulating
    Simulating --> Invalidated
    Simulating --> Failed
    Simulating --> AwaitingApproval
    AwaitingApproval --> Rejected
    AwaitingApproval --> Invalidated
    AwaitingApproval --> Unknown
    AwaitingApproval --> Submitted
    Submitted --> Pending
    Pending --> Pending
    Pending --> Confirmed
    Pending --> Reverted
    Pending --> Unknown
```

A synchronous in-flight guard prevents duplicate requests. The receipt watcher reuses the historical receipt observation helper, and tracks the original hash and deployment independently of wallet changes. It validates sender, token, calldata and value, decodes the expected Approval log and independently reads the resulting allowance. Wallet rejection and on-chain reversion have separate states. Ambiguous submission locks further attempts in that view and is never automatically retried. The watcher is scoped to the mounted dashboard view. Refreshing or navigating away clears its in-memory state. Recovery after reload, replacement transactions and fee management remain outside E2E-1.

See [architecture and commands](E2E-ARCHITECTURE.md) and [E2E-2 criteria](E2E-ROADMAP.md).

## Real local wallet evidence

Chromium connected to the disposable Base wallet with the fresh E2E-0 fixture deployment. The test declined the first consent dialog and observed zero allowance. It accepted a second consent dialog. The browser sent the canonical transaction directly to the unlocked Anvil account and the local chain mined it. An independent Viem client read the mined transaction, decoded the log and checked the resulting allowance. This verification used the built-in local wallet, with CDP operating the native consent dialog. It did not use a third-party wallet extension.

| Evidence | Observed value |
| --- | --- |
| Chain | Isolated Base Anvil, 84532 |
| Transaction hash | `0xa2827064bb7e1c95bbf97fe26d09acd37816b339c7f5e6f4443809083d717b7e` |
| Receipt | `success`, block 9, block hash `0x582118ef186ec1c8ecba711b536b5dad1a13b9051daa45fa2da49ce3bd677b01` |
| Sender | `0x90f79bf6eb2c4f870365e785982e1f101e93b906` |
| Token destination | `0x5fbdb2315678afecb367f032d93f642f64180aa3` |
| Decoded event | `Approval(0x90F79bf6EB2c4f870365E785982E1f101E93b906, 0x23dB4a08f2272df049a4932a4Cc3A6Dc1002B33E, 1000000)` |
| Transaction value | 0 native units |
| Allowance before and after | 0 → 1000000 base units (1 cMOCK) |

The fixture runner restored all three snapshots. An independent Base RPC read returned 0 allowance, head block 8 and no receipt for the original hash. The recorded transaction and addresses belong to the disposable chain and have no public explorer entry.

## Files and automated verification

| Files | Change |
| --- | --- |
| `frontend/lib/approval-policy.ts`, `approval-wallet.ts`, `local-approval.ts` | Canonical approval checks, wallet restrictions, read-only simulation and reconciliation. |
| `frontend/app/api/financial/approval/route.ts`, `frontend/lib/receipt-observation.ts`, `financial-reads.ts` | Loopback-only approval reads and shared receipt observation. |
| `frontend/components/approval-lifecycle.tsx`, `live-financial.tsx`, `wallet.tsx` | Consent, draft validation and lifecycle state in the existing liquidity form. |
| `frontend/scripts/local-financial.mjs`, `frontend/lib/financial-environment.ts` | Dedicated browser origin and Base deployment and vault code anchors in the local manifest. |
| `frontend/tests/approval-policy.test.ts`, `approval.browser.mjs` | Security regressions, mocked journeys, historical no-write check and real local browser flow. |
| `docs/e2e/` | Architecture, evidence and scope reconciliation. |

| Check | Result |
| --- | --- |
| Lint, standalone typecheck and production build | Passed. Next.js retained the multiple-lockfile root warning. |
| Unit and isolation tests | 27 passed, zero failed. 22 baseline tests plus 5 approval tests. The new cases reject modified destinations, deployment and chain IDs, selectors, amounts, spenders, bytes, native value, stale drafts and invalid environment configurations. |
| Approval browser regressions | 13 mocked journeys passed. They covered approvals, rejection, failed simulation, invalid environment and network, account and chain changes during simulation and tracking, stale preparation, duplicate clicks, pending and reverted receipts, allowance mismatch, successful reconciliation, invalid hashes and ambiguous provider failure. |
| Local API negative checks | Passed. A mismatched deployment fingerprint returned 409, a disallowed browser host returned 403, and POST returned 405. |
| Historical browser check | Passed with a browser read fixture and an injected wallet that records submission attempts. Unsigned preparation remained available and transaction requests were zero. |
| Real local wallet test | Passed with an actual Anvil transaction after native confirmation. Declining consent left allowance at zero. The approved test, independent reconciliation and reset are recorded above. |
| Existing contract lifecycle simulations | 2 passed, zero failed. Both used the existing offline Foundry harness. |
| Existing unsigned-draft browser regression | Passed at 375 and 1440 px on the final production build. The existing wallet change, stale draft, error recovery and disabled registration signing checks passed. |
| Milestone whitespace check | Passed for tracked and new milestone text files. |
| Repository-wide `git diff --check` | Passed. The pre-existing inventory whitespace noted in E2E-0 was absent from this working-tree diff. |

The checked-in historical deployment, evidence, ABI and Solidity files were untouched. Execution was confined to the single bounded approval on the disposable local account. The test used Anvil's built-in wallet and verified a real mined transaction. Public wallet extensions, public testnets, actual Reactive callbacks, other financial operations, and receipt recovery across page reloads remain outside this verification.
