# Covenant E2E architecture

`COVENANT_FINANCIAL_ENV` selects the server-side financial mode. Existing deployments with the variable omitted keep historical mode. Use explicit `mocked` or `local` for tests. Browser query parameters select dashboard views and cannot change this environment.

```mermaid
flowchart LR
    UI[Dashboard and unsigned preparation] --> API[GET financial API]
    UI --> Wallet[Wallet boundary]
    API --> Historical[Historical read-only RPCs]
    API --> Local[Validated loopback manifest]
    Local --> Base[Base Anvil]
    Local --> Uni[Unichain Anvil]
    Local --> Lasna[Lasna Anvil]
    Mock[Browser fixture harness] --> UI
    Mock --> Wallet
    Wallet --> Account[Disposable account or fixture wallet in test modes]
    Uni -. lock evidence .-> Base
    Base -. RiskSignaled event .-> Lasna
    Lasna -. authenticated simulated callback .-> Base
```

| Mode | Financial data | Wallet |
| --- | --- | --- |
| Historical | Pinned public contracts and existing RPC defaults or server-side overrides. Guided evidence and demonstration remain available. | Existing injected wallet and public Base/Unichain network switching. |
| Mocked | The browser harness intercepts financial API calls with deterministic fixture responses. The server refuses financial queries and never creates an RPC client in this mode. Receipt fixtures model pending, confirmed and unknown observations. | Fixture-only injected provider rejects methods outside its explicit test responses. |
| Local | A complete explicit manifest points to deployed fixtures on loopback. The read and unsigned-preparation API reuses the normal contract adapters. | Connect selects the public address of a disposable account. Network changes select the local view and never contact an injected wallet or add a public network. |

Historical mode keeps signing and submission disabled. E2E-1 supports one bounded cMOCK approval through the local fixture wallet. Mocked mode uses a synthetic wallet method, and the server continues to refuse mocked approval calls. RPC credentials remain server-side and key material stays with the disposable Anvil node. Existing historical RPC errors are surfaced without returning fixtures.

## Local topology and trust

| Node | Chain ID | Endpoint | Components |
| --- | --- | --- | --- |
| Base | 84532 | `http://127.0.0.1:18545` | Demo token, oracle, market, verifier, adapter, factory, manager, credit vault, risk registry, callback receiver and test proxy. |
| Unichain | 1301 | `http://127.0.0.1:18546` | Native collateral custody. |
| Lasna | 5318007 | `http://127.0.0.1:18547` | Financial Reactive contract and existing mock system. |

Production contracts require these chain IDs. Each node is a fresh Anvil child process, with no forks, upstream RPCs or inherited environment settings other than executable search path. The setup checks that ports are free and verifies chain ID, Anvil identity, genesis timestamp and a fresh head before deployment. The frontend permits only the three exact loopback URLs in local manifests, blocks redirects, checks the RPC chain ID and Anvil identity, and rejects missing, duplicate, malformed, zero or historical contract addresses. Historical overrides reject the three reserved ports. Contract deployment block numbers and all addresses are validated before reads, with deployed bytecode checked by the fixture runner.

Deployment order is Unichain custody, Base token/market/oracle, verifier and adapter using the predicted manager address, Base factory (manager and vault), registry, test system/proxy, Lasna Reactive, Base receiver, and Lasna route configuration. The runner reads only Foundry artifact ABI and bytecode. Production contract source and checked-in frontend ABIs are unchanged.

Anvil account positions are deterministic. Account 0 deploys Base contracts and acts as demo operator and verifier governance/emergency authority. Account 1 owns the custody binder role, account 2 operates the simulated Reactive route, accounts 3 and 4 are borrower and lender, and accounts 5 through 8 are verifier attestors. These disposable accounts are shared fixtures across nodes. No production credential is needed. The public fixture account and role addresses may appear in the generated manifest.

The existing Foundry M3-D harness exercises three-of-four attestation signatures, risk observation, receiver authentication, draw and repayment using simulated transport. E2E-0 installs those existing system/proxy fixtures but creates no loans, locks no collateral and originates no financial execution. Future browser tests must bind attestation facts to the actual local custody event and use three fixture attestors. A relay must map the real local risk event to the simulated system and authenticated proxy and check the receiver and manager separately. This setup does not model Reactive Network operation, source finality, provider funding or real delivery timing.

## Commands

From the repository root, build Foundry artifacts with `forge build --offline` when needed. From `frontend`:

```sh
node scripts/local-financial.mjs start
```

Keep the process open. It deploys and checks all nodes, then writes `/tmp/covenant-e2e-0-local.json`. Enter `reset` to revert all nodes to their post-deployment snapshots and renew snapshot IDs. Pause reads while resetting. If any chain fails to restore, the runner shuts down the nodes. Enter `quit` or press Ctrl-C to stop. Restart for fresh deterministic deployments.

In a second terminal from `frontend`, explicitly select local mode using the generated manifest:

```sh
node scripts/local-financial.mjs verify
COVENANT_FINANCIAL_ENV=local COVENANT_LOCAL_MANIFEST="$(cat /tmp/covenant-e2e-0-local.json)" pnpm start --hostname 127.0.0.1 --port 3266
```

After building Next.js, check `http://127.0.0.1:3266/api/financial?query=cash`, then `collateral` and `readiness`. The response header is `X-Covenant-Environment: local`. The dashboard marks local fixtures and can prepare unsigned drafts using the disposable account. Open the local app at exactly `http://127.0.0.1:3266` when exercising the wallet. The fixture runner sets that browser origin and anchors approval execution to the Base receiver deployment block and vault code hash in the generated manifest.

Run `pnpm test` for the frontend unit suite. To verify mocked mode, start the built frontend with `COVENANT_FINANCIAL_ENV=mocked pnpm start --hostname 127.0.0.1 --port 3265`. Use a disposable Chromium profile with its loopback debugging endpoint on port 9290 and run `node tests/draft-lifecycle.browser.mjs`. Set `COVENANT_TEST_WIDTH=1440` for desktop. The harness probes the server mode before injecting a wallet or operating the browser. Chromium CDP covers the existing draft, stale input and wallet events directly. Playwright is deferred until fixture orchestration and test isolation justify migrating that coverage.

The existing complete **contract-level simulated** path runs from the repository root with `forge test --offline --match-test testEndToEndAuthenticatedFinancialExecutionAndRepayment`. A complete browser-driven lifecycle requires separate authorization beyond the E2E-1 approval milestone. See [roadmap](E2E-ROADMAP.md).

## E2E-1 wallet transaction boundary

The existing wallet context continues handling account and chain events. A separate approval client has two routes. The mocked provider accepts only a synthetic approval method. The local browser wallet uses the fixed Base Anvil endpoint directly after native browser confirmation and never uses an injected public wallet. The Next.js approval API provides exclusively read, simulation and reconciliation operations. No application server signs or broadcasts.

A draft is valid for one preparation request, wallet account, chain selection, deployment fingerprint and bounded amount. The original unsigned preflight, canonical ERC-20 encoding and simulated draft must agree. The simulation checks the anchored deployment, exact DemoToken runtime, code hashes, vault bindings, disposable account, gas balance and successful return value for a zero-value call. An approval replaces the previous allowance and does not require a positive token balance. A change to the displayed allowance invalidates the draft.

After user consent, the local wallet rechecks its endpoint, chain, account, deployment block and token/vault code. Only the canonical approval is sent. The receipt observer continues using the original context after wallet changes. Confirmation requires a matching transaction, successful receipt, one matching Approval event and an independent latest allowance read. An interrupted submission is never retried automatically.

Run `node tests/approval.browser.mjs mocked`, `node tests/approval.browser.mjs historical`, and `node tests/approval.browser.mjs local` against separate builds served in the appropriate modes on ports 3265, 3267 and 3266. The local test requires zero initial allowance and leaves a mined 1 cMOCK approval for inspection. Enter `reset` in the fixture runner and independently re-read the allowance to restore and verify the baseline. See [E2E-1 verification](E2E-1-VERIFICATION.md).

## E2E-2 lender wallet

Run `node scripts/local-financial.mjs start lender` to opt into the funded lender fixture. Serve the local frontend on the existing exact loopback origin and set its generated manifest as described above. The original `start` command still creates the approval-only E2E-1 fixture. In lender mode, the expiry-free standing consent test uses a fixed unregistered fixture ID. The deposit, commitment and withdrawal selectors share the existing submission lock, consent and original-hash watcher. Only the verified lender fixture can execute the additional calls.

With a disposable Chromium profile listening at port 9290, run `node tests/approval.browser.mjs lender`. Reset from the fixture console and run `COVENANT_VERIFY_RESET=1 node tests/approval.browser.mjs lender` to confirm the original balances and removed receipts. Run `node tests/approval.browser.mjs lender-mocked` on the mocked server at the default 375 px and with `COVENANT_TEST_WIDTH=1440`. These fixtures exercise the mock-only wallet method. See [E2E-2 verification](E2E-2-VERIFICATION.md).

## E2E-3 bilateral authorization

Run `node scripts/local-financial.mjs start agreement` for the funded bilateral fixture. It pins the manager runtime hash in addition to the E2E-2 deployment anchor. Serve the production build in local mode on `http://127.0.0.1:3266` as above. The agreement creation screen can switch between the two disposable accounts without remounting the agreement. The fixture starts with 3 cMOCK free lender cash and an unused agreement and nonce state.

The server compares unsigned terms with the pinned manager and returns the local execution context. The browser checks that context again against Anvil, signs reconstructed Covenant v3 typed data through `eth_signTypedData_v4`, recovers each signer, and keeps both signatures in memory. Registration reconstructs and simulates the exact existing call. After separate wallet confirmation it submits directly to the verified Anvil endpoint. The original-chain receipt watcher verifies the event, terms, nonces and lender accounting before reporting Draft state.

Run `node tests/agreement.browser.mjs local` with the dedicated Chromium profile. Enter `reset` and run `COVENANT_VERIFY_RESET=1 node tests/agreement.browser.mjs local` to check restoration. Run `node tests/agreement.browser.mjs mocked` against the mocked server at 3265 (also with `COVENANT_TEST_WIDTH=1440`), and `node tests/agreement.browser.mjs historical` on port 3267. See [E2E-3 verification](E2E-3-VERIFICATION.md).

## E2E-4 collateral, attestation and activation

The collateral vault is native-value, lock-only custody on chain 1301. The binder associates the registered agreement, borrower and exact amount; only that borrower can call `lock(bytes32)` with the exact value. The browser independently verifies the source receipt, emitter, event fields, position owner, amount and agreement. No release or recovery path exists.

The Base verifier accepts `CollateralLockAttestationV1` evidence bound to source chain/vault/block/transaction/log, destination verifier/manager, agreement, lot, borrower, amount and manager terms hash. It requires three unique signatures from four configured attestors, current epoch/policy and an expiry within 30 minutes. The local operator script derives evidence only after checking the actual Unichain event and position, obtains signatures from unlocked Anvil accounts through `eth_signTypedData_v4`, and submits `acceptLock`; committee keys never enter the browser. This is trusted committee evidence, not source-chain consensus or production finality.

Existing `activate(bytes32)` then requires Draft state, accepted evidence, fresh valuation within LTV, standing commitment and free lender liquidity. It reserves exactly the cap, consumes the standing commitment, changes state to Active and leaves principal zero. Lock and activation use local-only explicit wallet consent and original-chain receipt reconciliation. Run `node scripts/local-collateral.mjs bind <id>`, `attest <id>`, `node tests/collateral.browser.mjs <id> lock`, then `node tests/collateral.browser.mjs <id> activate`; `node tests/collateral.mock.browser.mjs` covers deterministic mocked behavior. Reset and independently verify absent agreement, zero lock, zero reservation and zero principal.

## E2E-5 autonomous Reactive execution

The local E2E-5 path keeps risk reporting, Reactive observation, callback delivery and manager execution as separate evidence. The designated relay account is the only reporter exposed by the local UI and CLI, but `RiskSignalRegistry.signal` is intentionally permissionless in the existing contract; this is recorded as a trusted-reporter assumption rather than changed in production code. The browser can submit only the exact local `signal(agreementId)` transaction after Active state, market distress, debt threshold, draw window and no-outstanding-signal checks. It cannot invoke the callback or manager execution directly.

The actual Base `RiskSignaled` receipt is converted to the exact `IOmniReactive.LogRecord` envelope and passed to the deployed Lasna `FinancialReactive` contract from the disposable MockOmniSystem identity. The resulting callback configuration is read from that system, then delivered through the fixed Base proxy to `FinancialCallbackReceiver`. The receiver validates proxy sender, Reactive identity, registry, manager, destination, generation and trigger ID before calling the existing `observeRisk`/`executePending` path. Duplicate source observations and callback deliveries are recorded without a second callback or draw. This local transport models the deployed contracts and authentication, but not Reactive Network finality, provider funding or real delivery timing.

The dashboard separates the reporter control from borrower and lender controls, labels the transport as a local simulation, and reconstructs callback and `DrawExecuted` evidence from read-only activity/trigger queries. Historical mode has no reporter authorization context and therefore no risk-reporting control; mocked mode uses only deterministic fixture wallet methods.

## E2E-6 borrower repayment and closure

Repayment is a separate borrower workflow after the E2E-5 draw. The UI reads `debtPreview`, borrower token balance, exact vault allowance, reservation/lender accounting and the lock-only collateral position. It prepares the canonical `repay(agreementId, amount, paymentNonce)` call and, when necessary, a separate exact `DemoToken.approve(vault, amount)` call. A full-payoff quote is refreshed immediately before simulation so inclusion-time interest cannot be silently underpaid.

```mermaid
sequenceDiagram
  participant B as Borrower fixture wallet
  participant T as DemoToken
  participant M as CreditManagerCore
  participant V as CreditLiquidityVault
  B->>T: approve(vault, exact repayment amount), explicit consent
  T-->>B: Approval receipt and independent allowance read
  B->>M: repay(agreementId, amount, paymentNonce), explicit consent
  M->>M: accrue interest; apply interest first, then principal
  M->>V: creditRepayment(reservationId, paymentId, payer, amount)
  V->>T: transferFrom(payer, vault, amount)
  V-->>M: RepaymentCredited; lender free liquidity increases
  M-->>B: DebtRepaid; AgreementClosed when principal and interest are zero
```

The payment ID binds chain, manager, agreement, payer and nonce. The manager accepts Drawn or Defaulted debt, supports partial payment, rejects zero/overpayment and duplicate IDs, and closes only after both principal and accrued interest reach zero. Receipt verification checks calldata, payer, payment ID, events, exact token balance deltas, allowance consumption, lender free/reserved balances and final state. The vault reservation remains consumed; repayment credits the lender's free balance and does not release collateral.

Historical mode keeps this workflow as an unsigned read-only draft. Mocked mode supplies deterministic approval, repayment and receipt fixtures and rejects external transaction methods. Local mode requires the exact Base Anvil manifest, borrower fixture identity, deployment/code fingerprints, simulation and explicit wallet consent. The fixture runner's borrower mint is isolated test setup. Reset must restore Absent agreement state, zero debt/reservation and the original borrower/vault/lender balances.

E2E-6 does not broaden the existing E2E-5 reporter policy: `RiskSignalRegistry.signal` remains permissionless and SEC-RISK-01 remains a documented local trust assumption. Collateral release/recovery/liquidation and public Reactive execution remain future, separately authorized work.

## E2E-7 complete local lifecycle

E2E-7 composes the existing bounded workflows on one fresh fixture session rather than adding a new protocol operation. Browser-controlled transactions register the agreement, lock collateral, activate the agreement, approve repayment and repay the debt. The existing operator scripts provide the previously authorized committee attestation, agreement-specific commitment/oracle setup and isolated Reactive transport. Risk observation and callback delivery remain browser-independent.

```mermaid
flowchart LR
    F[Fresh three-chain fixture] --> L[Lender deposit and commitment]
    L --> A[Browser bilateral authorization and registration]
    A --> C[Bind, browser lock, committee attestation]
    C --> V[Oracle and browser activation]
    V --> R[Local risk signal]
    R --> O[Reactive event observation]
    O --> K[Authenticated callback]
    K --> D[Drawn agreement and external debt repayment]
    D --> Q[Contract-derived borrower quote]
    Q --> P[Browser exact approval and repayment]
    P --> X[Independent closure/accounting/custody reconciliation]
    X --> Z[Reset all chains and transport state]
```

The continuous evidence timeline ties each transition to its chain, contract, transaction hash, block and independent state read. The draw is never borrower-initiated; the Reactive transport consumes the actual `RiskSignaled` event and delivers the authenticated callback through the existing proxy. The final borrower repayment transfers cMOCK to the vault, credits lender free liquidity and closes the agreement only after principal and interest are zero. Collateral remains locked after closure.

For a complete fresh run, `node scripts/local-financial.mjs start full` starts the agreement-capable topology without predepositing lender liquidity; `tests/lender-deposit.local.browser.mjs` then performs the exact approval and deposit through the browser before the existing registration, collateral, Reactive and repayment journeys. The prior `start agreement` mode remains the pre-funded E2E-3 through E2E-6 fixture.

Environment boundaries remain centralized: historical mode has no signing, broadcasting, risk submission, callback or repayment; mocked mode uses deterministic synthetic journeys and no external broadcast; local mode requires the exact Anvil topology, manifest/code identity, fixture account and explicit consent. E2E-7 does not model Reactive Network finality or provider delivery, and it does not authorize collateral exit operations. E2E-8 must be separately authorized.

## E2E-8 isolated live testnet verification

E2E-8 is a production-facing verification boundary, not an extension of the local fixture. It may use only a separately authorized isolated testnet deployment/agreement, disposable funded actors and explicit per-transaction/provider ceilings. The required evidence is one honest chain of current deployment/code/subscription preflight, lender funding and bilateral registration, finalized collateral lock evidence, attestation and activation, an eligible risk signal, actual Reactive observation and authenticated callback, draw, borrower repayment/closure, duplicate/replay and negative receipts, independent RPC state reads and an honest residual-state report. No collateral exit operation is part of this scope.

Existing public records in [E2E-8 verification](E2E-8-VERIFICATION.md), [M4-E.2 live evidence](../M4E2_LIVE_FINANCIAL_EXECUTION.md) and [transport verification](../TRANSPORT_VERIFICATION.md) remain historical evidence. They must not be silently combined into a claim that a fresh public lifecycle ran, and public testnet state must never be described as reset when locked collateral or residual allowance remains.
