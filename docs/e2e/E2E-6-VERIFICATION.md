# Covenant — E2E-6 verification

## Scope and verdict

E2E-6 verifies one bounded borrower operation: repayment of an outstanding local agreement through `CreditManagerCore.repay`, followed by the existing automatic `AgreementClosed` transition. It does not add or authorize collateral release, recovery, liquidation, public testnet execution, production Reactive delivery, or reporter authentication. Collateral remains locked.

The branch is `main`. No production Solidity source, checked-in ABI, or deployed public-testnet configuration was changed for this increment. E2E-0 through E2E-5 behavior remains available, including the documented permissionless `RiskSignalRegistry.signal` trust limitation (SEC-RISK-01).

**E2E-6 VERIFIED — borrower repayment and agreement closure ready for the bounded local fixture path.**

## Contract-derived repayment specification

`CreditManagerCore.repay(bytes32 agreementId, uint256 amount, uint256 paymentNonce)` is valid only for `Drawn` or `Defaulted` agreements and rejects zero, overpayment, duplicate payment IDs, and invalid state. The payer is `msg.sender`; the vault pulls the exact amount from that payer with `DemoToken.transferFrom`. The browser therefore binds the local execution context to the borrower fixture and requires an exact allowance to `CreditLiquidityVault`.

The payment ID is `keccak256(abi.encode("REPAYMENT_V1", block.chainid, address(manager), agreementId, payer, paymentNonce))`. A repayment first accrues interest using the deployed 5% APR arithmetic (`APR_BPS = 500`, `INTEREST_DENOMINATOR = 630720000`), then applies payment interest-first and principal-second. Partial repayment is supported. A full payoff includes a one-unit remainder when necessary; closure occurs only when both principal and accrued interest are zero. The manager emits `InterestAccrued` when inclusion-time accrual changes, `DebtRepaid`, and `AgreementClosed` on the closed transition.

`CreditLiquidityVault.creditRepayment` is manager-only and requires a consumed reservation. It independently transfers the repayment from the payer, checks exact balance deltas, marks the payment ID used, increments the lender's free liquidity and `totalFree`, and emits `RepaymentCredited`. Repayment does not release or recover the collateral position.

## Workflow and isolation

- **Historical:** repayment remains an unsigned, read-only draft. No wallet request, signing, broadcast, or state mutation is available.
- **Mocked:** deterministic browser fixtures model quote, exact approval, simulation, pending/confirmed receipts, closure and reconciliation. The fixture provider rejects `eth_sendTransaction`; the test asserts zero external broadcasts.
- **Local:** the browser uses the disposable Base Anvil fixture only after checking chain 84532, Anvil identity, borrower/account binding, deployment anchor, manager/token/vault code fingerprints, exact calldata, simulation and a fresh quote immediately before submission. Wallet confirmation is explicit for approval and repayment. The fixture runner mints the borrower an explicit 5,000,000 cMOCK test balance; this is test setup, not production funding.

The UI displays principal, accrued interest, total payable, borrower balance, allowance, lender free/reserved liquidity and the lock-only collateral warning. A full-payoff quote that changes before simulation is rejected as stale. Receipt reconciliation independently checks transaction destination/input/value, success, `DebtRepaid`, `RepaymentCredited`, interest/principal totals, borrower/vault balances, lender free/reserved balances, allowance, and final agreement state.

## Actual local evidence

The disposable agreement was registered, collateral-attested and activated using the existing E2E-3/E2E-4 path. The existing E2E-5 path then produced the drawn principal. Controlled time advanced by 86,400 seconds before the repayment quote.

```text
agreement       0xac6eb791f4c40ebe379198c6a6a4a89147fae771769902837d373beedb50d380
borrower        0x90F79bf6EB2c4f870365E785982E1f101E93b906
lender          0x15d34AAf54267DB7D7c367839AAf71A00a2c6a65
quoted payoff   1,000,138 cMOCK base units
```

The exact approval was mined before repayment:

```text
approval tx     0x3f74296c73352934d35e9e07e8e6f03943762abbe60bebc5d8e767a8b84855a8
block           23
selector        0x095ea7b3 (DemoToken.approve(vault, 1000138))
```

The borrower then consented to the exact manager call:

```text
repayment tx    0x137534fea0eaee3c9cd1523ab36cff6f8639868c5dc808734c353a27c97ddfce
block           24
selector        0xe4858494 (CreditManagerCore.repay)
amount          1,000,138
payment nonce   1
DebtRepaid      interestPaid 138; principalPaid 1,000,000
AgreementClosed emitted
RepaymentCredited amount 1,000,138
```

The preflight preview showed 137 accrued interest plus a nonzero remainder, so the full-payoff amount was 1,000,138. Inclusion-time accrual crystallized the remainder and the receipt therefore reports 138 interest paid.

## Accounting reconciliation

| Value | Before repayment (approval block 23) | After repayment (block 24) |
| --- | ---: | ---: |
| Borrower cMOCK balance | 5,000,000 | 3,999,862 |
| Lender wallet cMOCK balance | 7,000,000 | 7,000,000 |
| Exact allowance to vault | 1,000,138 | 0 |
| Vault cMOCK balance | 3,000,000 | 3,000,138 |
| Lender free liquidity | 2,000,000 | 3,000,138 |
| Lender reserved liquidity | 0 | 0 |
| Outstanding principal | 1,000,000 | 0 |
| Debt preview interest | 137 (+ remainder) | 0 |
| Total payable | 1,000,138 | 0 |
| Agreement state | Drawn (4) | Closed (3) |
| Standing commitment | 0 | 0 |
| Lifetime principal created | 1,000,000 | 1,000,000 |
| External market debt | 799,000,000 | 799,000,000 |
| Collateral position | Locked | Locked |

The approval changed only allowance. The repayment transferred the exact amount from borrower to vault and credited the lender's free balance. It settled the Covenant debt only; the earlier E2E-5 emergency market repayment had already reduced external market debt to 799,000,000, and borrower repayment does not change that market balance. No collateral release or recovery call occurred.

`node scripts/local-repayment.mjs reconcile` independently reproduced the after-state above. Replaying `repay(agreement, 1000138, 1)` with `eth_call` was rejected as a duplicate and left state unchanged. The fixture runner was then reset; independent reads returned Absent state, zero reservation/principal/interest, 5,000,000 borrower fixture balance, 3,000,000 vault balance, 3,000,000 lender free liquidity, zero reserved liquidity and no collateral lock.

## Browser and automated verification

```text
node tests/repayment.local.browser.mjs        actual local borrower approval + repayment + closure
node tests/repayment.mock.browser.mjs         mocked approval + repayment + closure + zero broadcast
COVENANT_TEST_WIDTH=1440 node tests/repayment.mock.browser.mjs
node tests/draft-lifecycle.browser.mjs        historical/mocked unsigned-draft regression
node tests/reactive.mock.browser.mjs          E2E-5 mocked regression
pnpm typecheck
pnpm lint
pnpm test
pnpm build
forge test --offline
git diff --check
```

The mocked borrower journey passed at 375 px and 1440 px. The local journey used the real browser UI, exact approval and repayment selectors, explicit consent prompts, mined receipts and post-receipt API reconciliation. Historical behavior remains zero-write. The complete Foundry suite remains the contract-level reference and no Solidity changes were necessary.

## Remaining boundary and E2E-7

This milestone does not release collateral, recover collateral, liquidate, authenticate production reporters, deliver through Reactive Network, or execute on a public testnet. SEC-RISK-01 remains explicit: the existing `RiskSignalRegistry.signal` method is permissionless; the local reporter binding is a fixture/operator policy, not on-chain authorization.

E2E-7, if authorized, must name one additional operation and actor, pin its exact chain and contract method, preserve the historical/mocked boundaries, add negative and duplicate cases, reconcile independent receipts and state, and prove reset without broadening this repayment path.
