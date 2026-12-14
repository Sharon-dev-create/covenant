# E2E-5 verification

## Scope and baseline

E2E-5 covers only the local autonomous risk-signal → Reactive observation → authenticated callback → emergency credit journey. Repayment, agreement closure, collateral release and liquidation are not included. Historical mode remains read-only; mocked mode is synthetic; local execution uses fresh loopback Anvil nodes and disposable unlocked accounts.

The branch is `main`. The E2E-4 baseline was `49998b3`; the working tree retained only the accepted E2E-4 verification changes before this increment. No production Solidity source, checked-in ABI, historical deployment address, public testnet or private key was used.

## Contract-derived risk specification

`RiskSignalRegistry` is deployed on Base Sepolia (84532) and points immutably to the deployed manager and `DemoMarket`. `signal(agreementId)` accepts only an Active agreement with the exact configured market, before `drawDeadline`, and `_eligible(terms)` true. Eligibility is the existing simulated-market predicate: `isDistressed(borrower)`, `health(borrower) <= maxHealth`, and `debt(borrower) >= autonomousRepayment`. The signal increments `latestGeneration`, sets `outstanding`, records `lastEmission`, and emits `RiskSignaled(agreementId,generation,manager)`. An outstanding signal returns its current generation without creating another signal; `resignal` is allowed only after 60 seconds and while the condition remains eligible. `retire` clears a recovered or terminal signal.

The signal has no oracle, signature, nonce or freshness proof beyond the draw deadline and registry generation. The contract method is permissionless by design; the local operator policy designates the fixture relay account (`0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc`) and the frontend/script bind preflight and calldata to that account. This is a trusted local reporter assumption, not production reporter authentication. The contract itself remains unchanged and the limitation is explicit.

## Reactive and callback specification

`FinancialReactive` runs on Lasna (5318007). Its one-time route subscribes through the local `MockOmniSystem` to Base `RiskSignaled(bytes32,uint64,address)` from the exact registry, with the manager in topic 3. `react(LogRecord)` accepts only the system sender, Lasna chain, Base origin, configured registry, exact topic and manager, empty event data, opcode 4, nonzero source block/transaction hashes, and a uint64 generation. It derives `FinancialTrigger.id(reactive,receiver,trigger)`, records the source identity, emits `FinancialSignalObserved`, and requests a Base callback with 2,000,000 gas. Requests permit at most three operator retries with a 60-second cooldown.

`FinancialCallbackReceiver` accepts only the fixed Base callback proxy as `msg.sender`, the exact configured Reactive address, Base destination, registry, manager, agreement and nonzero generation, with the exact ABI payload length and trigger ID. It records duplicate callbacks without executing finance. For a valid active and still-eligible signal it calls the existing manager path (`observeRisk` when no pending operation, then `executePending` with `autonomousRepayment`). It records `Disposition`; it does not provide a generic callback endpoint or browser callback button.

```mermaid
sequenceDiagram
  participant R as Designated local reporter
  participant B as Base RiskSignalRegistry
  participant L as Lasna FinancialReactive
  participant S as Local MockOmniSystem
  participant P as Base callback proxy
  participant C as FinancialCallbackReceiver
  participant M as CreditManagerCore
  participant X as DemoMarket / CreditLiquidityVault
  R->>B: signal(agreementId), explicit local consent
  B-->>L: actual RiskSignaled log (Base)
  L->>S: requestCallbackV_1_0(recipient, payload)
  S-->>P: captured callback request (local simulation)
  P->>C: authenticated onRiskSignal(reactive, trigger, trigger data)
  C->>M: observeRisk / executePending
  M->>X: consume reservation and repay DemoMarket
  M-->>C: DrawExecuted / Disposition(Executed)
```

The local transport observes a real Base receipt and feeds its exact event envelope into the deployed Reactive contract. The local `MockOmniSystem` stores the generated callback request and the installed Base proxy delivers it. This reproduces contract filtering, trigger derivation, callback authentication and replay behavior, but is not Reactive Network delivery, source finality, provider funding or real cross-chain timing.

## Emergency credit conditions and accounting

The manager requires Active state, accepted collateral evidence, fresh DemoOracle valuation (at most `MAX_PRICE_AGE`), collateral LTV capacity, an exact Reserved lender reservation, the existing distressed market condition, debt at least the authorized repayment and repayment amount equal to `terms.autonomousRepayment`. `executePending` consumes the reservation, transfers exactly the emergency amount through the existing adapter to the simulated market, reduces market debt, initializes principal and interest timestamps, marks the agreement Drawn, and increments the deployment lifetime draw counter. It does not transfer the amount to the borrower wallet.

## Actual local evidence

Fresh local fixtures were deployed with `node scripts/local-financial.mjs start agreement`. The E2E-3 agreement was registered, collateral was bound/locked, three-of-four collateral evidence was accepted, a 2,000,000 cMOCK commitment was set, the oracle was updated to `4,000,000,000`, and the agreement was activated before this milestone.

```text
agreementId  0xe076da31b45d07d25ec8899f2e0cb194ab8e3f7361af8e8c289ef9f45493484f
borrower     0x90F79bf6EB2c4f870365E785982E1f101E93b906
lender       0x15d34AAf54267DB7D7c367839AAf71A00a2c6a65
```

The healthy/nonqualifying boundary was exercised before the qualifying report:

```text
healthy market tx       0x230a2a0894fe6d1b97ec8731d57483b2171ffe69b65513408d070f1a5b514c4b
nonqualifying signal   rejected by RiskSignalRegistry
distressed market tx   0x2c9284a7ff3464af99b43c9cf4d708400c260c9a1344436c40c14e5e793aefa4
health                 1.05e18; distressed true; market debt 800000000
```

The designated relay submitted the qualifying report:

```text
signal tx       0x538fa3c5eeb30c5ce5c003674e74b02ba69665a48470fbe5f04ba22090a26d93
source block    22 (0x16)
source hash     0xebac946fa293c5e763ca57b39122f6b22f1ef53e9fa07540304d95ba5e4ee2e1
source log      0
generation     1; outstanding true
```

The browser was not needed for transport or execution. The independent operator script passed that actual log through the deployed `FinancialReactive` contract. The first successful observation/request was recorded on Lasna at block 3; the transaction below is the replay used to persist the captured request evidence after a local command interruption, and is covered by the duplicate-safe path:

```text
reactive tx       0x0da041f1b262220d3de5cccb34c463cbb7f2c2e4a750febb6a03fdcfe3d3b8a9
Lasna block       5
triggerId         0x8098d21cac06dc71b68d247c09e9933232c122ab664f36fa722cdeddc729afc6
callback target   0xa513E6E4b8f2a923D98304ec87F64353C4D5C853
callback gas      2000000
payload hash      0x2c1217148f58cd41a3a7eb080d2349bdf3812a47aae9a29bcb48392ce92891fc
```

The authenticated Base proxy delivered the captured payload:

```text
callback tx      0xea88ae811f2d59e95a43b9a9a8d750ac56ffa11b913114d7949a0fe6e932a7df
Base block       23
Disposition      Executed
operationId      0x5b28ff15b268163e149d249c152e6365ff56823642de5b023c66093e6feba698
DrawExecuted     principal 1000000
```

The dashboard API independently reconstructed the same evidence: `FinancialSignalObserved` and `FinancialCallbackRequested` on Lasna, `Disposition(Executed)` and `DrawExecuted` on Base, and agreement state `Drawn` with principal `1,000,000`.

## Financial reconciliation matrix

| Value | Before callback | After callback | Explanation |
| --- | ---: | ---: | --- |
| Lender token balance | 7,000,000 | 7,000,000 | Deposit already moved 3,000,000 into the vault; lender wallet is unchanged by draw. |
| Vault token balance | 3,000,000 | 2,000,000 | Exactly 1,000,000 was consumed for market repayment. |
| Market token balance | 0 | 1,000,000 | Existing adapter transferred the emergency repayment to the simulated market. |
| Manager token balance | 0 | 0 | Manager accounting is atomic; no borrower-wallet payout remains. |
| Lender free liquidity | 1,000,000 | 2,000,000 | Unspent reservation remainder (1,000,000) returned to free liquidity. |
| Lender reserved liquidity | 2,000,000 | 0 | Reservation was consumed by the draw. |
| Standing commitment | 0 | 0 | It was consumed at activation. |
| Market debt | 800,000,000 | 799,000,000 | Exact autonomous repayment was applied. |
| Agreement state | Active (2) | Drawn (4) | Existing manager state transition. |
| Outstanding principal | 0 | 1,000,000 | Exact authorized emergency amount. |
| Lifetime principal created | 0 | 1,000,000 | Existing deployment lifetime policy. |
| Risk generation/outstanding | 0/false | 1/true | Registry signal remains recorded; callback replay is separately protected. |

## Duplicate, authentication and interruption evidence

Replaying the same source envelope produced `FinancialSignalDuplicate` and did not create another callback request. Replaying the same callback produced `Duplicate` on the receiver and did not change principal, debt, free liquidity or reservation state. The callback request counter stayed `1 → 1`.

```text
duplicate Reactive tx   0x7a89b65f156eb59c632eb8af8c344ebe205557f3baa411ad44c0152cd21b4875
duplicate callback tx    0xb946be7c405fb0eb8605458fb9a44dafed061b531ae0ba2b4dc3bbfc40b8dd30
wrong-reactive callback rejected by callback authentication
```

The Foundry suites additionally cover wrong source chain, emitter, topic, payload, callback proxy, Reactive identity, malformed logs, retry delay/attempt bounds, provider rejection, callback failure, stale oracle, recovered risk, terminal agreements and duplicate execution. The browser-independent local path was run after the reporter transaction with no open browser; reopening the dashboard API reconstructed the Drawn state and event evidence.

## Mode isolation and tests

- Mocked browser: `node tests/reactive.mock.browser.mjs` passed at 375 px and with `COVENANT_TEST_WIDTH=1440`; it covers wrong reporter, nonqualifying condition, authorized report, pending/confirmed synthetic receipt and no external broadcast. `node tests/collateral.mock.browser.mjs` remains passing.
- Historical: the existing historical browser regression reports zero signing/broadcast requests; the Reactive controls are unavailable because historical responses contain no local authorization context.
- Frontend: `pnpm typecheck`, `pnpm lint`, `pnpm test` (36 unit tests), `pnpm build`, and `git diff --check` passed.
- Contracts: the complete offline Foundry suite passed with 208 tests, including the Reactive transport suite, callback lifecycle suite, manager execution suite, vaults and invariant suites.

## Reset and remaining trust assumptions

After execution and duplicate tests, the fixture runner reset all three chains. Independent reads returned `state=0`, zero reservation, `free=3,000,000`, zero reserved liquidity, zero commitment, zero principal and zero locked collateral. No financial state remained.

The local reporter identity is a policy/fixture binding, not an on-chain registry authorization. DemoMarket and DemoOracle are operator-controlled simulated contracts and do not represent production oracle quality. The local MockOmniSystem and fixed proxy model authenticated delivery and replay protection but not Reactive Network consensus, provider funding or delivery timing. No production contracts or ABIs were altered.

## E2E-6 acceptance criteria

E2E-6 must separately authorize any repayment, agreement closure, collateral release, liquidation, real Reactive Network delivery, production reporter authentication, or public testnet execution. Each operation requires its own actor, method, chain, preflight, negative cases, receipt/state reconciliation, historical/mocked isolation and reset proof. E2E-5 evidence is not authorization for those operations.
