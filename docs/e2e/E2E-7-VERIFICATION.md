# Covenant — E2E-7 verification

## Verdict

**E2E-7 VERIFIED — COMPLETE LOCAL FINANCIAL LIFECYCLE READY**

This is an integration verification milestone. No production Solidity, checked-in ABI, historical deployment address, risk authorization model, financial calculation, public testnet, or private key handling was changed. The lifecycle ran on one fresh three-chain fixture session and one agreement, without reset between browser-funded lender liquidity, registration, collateral setup, activation, autonomous execution, repayment and closure.

## Fresh environment

```text
branch             main
agreement          0x1cf5c658018e438fea536ce05f5145eb3b095e4353255a5ae1844ff46e225dd2
borrower           0x90f79bf6eb2c4f870365e785982e1f101E93b906
lender             0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65
Base               84532 · http://127.0.0.1:18545
Unichain           1301 · http://127.0.0.1:18546
Lasna              5318007 · http://127.0.0.1:18547
```

The fresh manifest was `/tmp/covenant-e2e-0-local.json`. It verified Anvil identity, chain IDs, deployment bytecode and the expected local topology. Relevant deployments were:

| Contract | Address |
| --- | --- |
| DemoToken | `0x5fbdb2315678afecb367f032d93f642f64180aa3` |
| CreditManagerCore | `0x61c36a8d610163660e21a8b7359e1cac0c9133e1` |
| CreditLiquidityVault | `0x23db4a08f2272df049a4932a4cc3a6dc1002b33e` |
| DemoMarket | `0xe7f1725e7734ce288f8367e1bb143e90bb3f0512` |
| RiskSignalRegistry | `0x0165878a594ca255338adfa4d48449f69242eb8f` |
| FinancialCallbackReceiver | `0xa513e6e4b8f2a923d98304ec87f64353c4d5c853` |
| CollateralVault | `0x8464135c8f25da09e49bc8782676a84730c318bc` |
| FinancialReactive | `0x663f3ad617193148711d28f5334ee4ed07016602` |

The `full` fixture mode intentionally began with lender token balance 10,000,000, borrower balance 5,000,000, empty vault liquidity, no agreement, no reservation, zero debt and no collateral position. Borrower funding is explicit isolated test setup and is not production funding.

## Continuous execution timeline

| Step | Chain | Operation and evidence | Result |
| --- | ---: | --- | --- |
| 1 | Base | Browser lender exact approval, tx `0xc08c9b32faa7715f99603881feedfabc9e1b2bb96717983fecc6c2fc6ad244d5`, block 11; browser deposit, tx `0xe9f7122679f3b8da48cdd518e5596940b4f9d367cb9707ca6b9b3cc087bdd804`, block 12 | Lender wallet 10,000,000 → 7,000,000; vault/free liquidity 0 → 3,000,000; allowance consumed to 0 |
| 2 | Base | Browser bilateral EIP-712 registration, tx `0x7a81a1874df1f8c1ed43492b15e66cbb68808925dff9c9b1114e28eaaf3cc643`, block 13; `AgreementRegistered` | Draft state, exact borrower/lender terms and nonces verified |
| 3 | Unichain | Existing operator bind setup, tx `0x8c4ed52c761e6bcbe28aa5780a49ba8d47e3d71ef701e4e784f655bbdeeb7734`, block 2 | Agreement, borrower and exact collateral amount bound |
| 4 | Unichain | Browser borrower lock, tx `0xe4ab9e7fe4335691fa22fc01ebd0c2631dc227d06e56f00d02a77cb7e345b059`, block 3; `CollateralLocked` | Position locked with 1,000,000,000,000,000 wei |
| 5 | Base | Existing committee attestation, tx `0x654402a2e0babf8474f5918388f7205f8e99e6fec6f77b4f8fe59d047fdc4823`, block 14; `CollateralAttestationAccepted` | Three-of-four attestation accepted; source lock evidence independently matched |
| 6 | Base | Oracle update, tx `0xb57061f864d48bc40506ce6b38e4033e96b376fbac079e4f202e2671d93e4ae9`, block 15; agreement commitment, tx `0x8bb69e39cc6696c30e579ea8af3eb07dd81bda4a83da27f41572f0d81c0207ac`, block 16 | Fresh 4,000,000,000 valuation and 2,000,000 cap commitment |
| 7 | Base | Browser lender activation, tx `0x192f3201786001cf4aa856a8e5d386ca2508028981c85caa2b9dff2233b8ccc6`, block 17; `AgreementActivated` | Active state, exact reservation, principal still zero |
| 8 | Base | Healthy market tx `0x488af3dce04d001e76fd2f94766612efae03ca773fcb62d3c3bc4a435038ccc2`, block 18; distressed market tx `0x6ba4206fcf7fa15bf01553b466e8d139a47d61190fe31d7e44d84ae9476aebb7`, block 19 | Healthy signal rejected; qualifying distress established |
| 9 | Base | Authorized local reporter signal, tx `0x7c660ab3c94d3b54dcb05a158d82810a02e7ea7e77fa8f6aba38a659e81e2e23`, block 20; `RiskSignaled` generation 1 | Outstanding risk signal recorded |
| 10 | Lasna | Reactive observation, tx `0xd5d2319155b637764b14f7138f360381cde9d6acf8487ed1407095de2d85f4b6`, block 3 | Actual Base event envelope accepted by deployed `FinancialReactive`; callback request generated |
| 11 | Base | Authenticated callback delivery, tx `0xcbde798965b32b3074230b1541eee6a73c8702568b99087389c1cb11492ea5ec`, block 21 | Callback authentication passed; emergency external debt repayment executed; agreement became Drawn |
| 12 | Base | Controlled `evm_increaseTime(86400)` and mine | Contract quote: principal 1,000,000; preview interest 137 plus one-unit remainder; total payable 1,000,138 |
| 13 | Base | Browser borrower exact approval, tx `0xc4ae0811a0bd33983772cacd1f935867e5903e71bf1ff48c5090b6e8f7a49f81`, block 23; `Approval` | Exact allowance 1,000,138 to `CreditLiquidityVault`, zero native value |
| 14 | Base | Browser borrower repayment, tx `0x8f2a8b7e72ac577c0e98da46e7d36ac9f4eb878714d1542759714294b70d6e1f`, block 24; `DebtRepaid`, `RepaymentCredited`, `AgreementClosed` | Interest paid 138, principal paid 1,000,000, final state Closed |
| 15 | Base/Unichain | Independent reconciliation and duplicate `eth_call` | Closed state and accounting matched; duplicate rejected with no state change; collateral remained locked |

The Reactive transport is deliberately the existing isolated simulation. It reproduces event filtering, trigger derivation, callback authentication and manager execution, but not Reactive Network consensus, source finality, provider funding or production delivery timing.

## Financial reconciliation

| Value | Fresh baseline | After activation/draw | After borrower repayment |
| --- | ---: | ---: | ---: |
| Lender wallet cMOCK | 10,000,000 | 7,000,000 | 7,000,000 |
| Borrower wallet cMOCK | 5,000,000 | 5,000,000 | 3,999,862 |
| Vault cMOCK balance | 0 | 2,000,000 | 3,000,138 |
| Free lender liquidity | 0 | 2,000,000 | 3,000,138 |
| Reserved lender liquidity | 0 | 0 | 0 |
| Standing commitment | 0 | 0 after consumption | 0 |
| Executed emergency draw | 0 | 1,000,000 | 1,000,000 lifetime |
| Lifetime principal created | 0 | 1,000,000 | 1,000,000 |
| Outstanding principal | 0 | 1,000,000 | 0 |
| Accrued interest / total payable | 0 / 0 | 137 / 1,000,138 quote | 0 / 0 |
| Principal repaid | 0 | 0 | 1,000,000 |
| Interest paid | 0 | 0 | 138 |
| External market debt | 0 | 799,000,000 | 799,000,000 |
| Agreement state | Absent | Drawn (4) | Closed (3) |
| Collateral | Absent | Locked | Locked |

The approval changed allowance only. The deposit moved exactly 3,000,000 cMOCK into the vault. The borrower repayment transferred exactly 1,000,138 cMOCK from borrower to vault and increased lender free liquidity by the same amount. External market debt was reduced by the earlier emergency repayment and is not repaid a second time. No unbacked balance was created and closure did not release collateral.

The independent post-repayment read returned `principal=0`, `interest=0`, `totalPayable=0`, borrower `3,999,862`, vault `3,000,138`, allowance `0`, lender free `3,000,138`, reserved `0`, lifetime `1,000,000`, collateral state `Locked`. Replaying the same payment nonce and amount was rejected and the before/after snapshots were unchanged.

## Negative and environment checks

The existing unit, contract and browser suites cover insufficient balances/allowances, malformed calldata, wrong account/chain/deployment, unsupported states, failed simulation, wallet rejection, stale draft invalidation, duplicate repayment, duplicate callback, invalid callback sender, nonqualifying risk, missing attestation, premature activation, and reset interruption/recovery paths. During this lifecycle, the healthy risk signal was rejected before the distressed signal, and duplicate repayment was rejected after closure.

Historical agreement verification reported zero signing/broadcasting. Mocked browser regressions passed at 375px and 1440px for unsigned drafts, bilateral authorization, collateral/activation, Reactive execution and borrower approval/repayment/closure; mocked wallets never invoked external transaction broadcast. Local browser operations required explicit consent and exact deployment/account/chain checks.

## Reset verification

The fixture runner reset all three Anvil chains after the successful lifecycle. Independent reads then returned:

```text
agreementState       0 (Absent)
reservationId        0x0000…0000
principal/interest   0 / 0
borrower balance     5,000,000
vault balance        0
lender free/reserved 0 / 0
lifetime principal   0
risk outstanding     false; generation 0
external market debt 0
collateral           zero position; state 0
```

The browser was refreshed at the clean live agreement page; it held no local/session storage and no stale agreement query. The deployment manifest remained unchanged.

## Verification commands and results

```text
node tests/lender-deposit.local.browser.mjs                  passed
node tests/agreement.browser.mjs local                       passed
node tests/collateral.browser.mjs <id> lock                  passed
node tests/collateral.browser.mjs <id> activate              passed
node tests/repayment.local.browser.mjs <id>                  passed
node tests/draft-lifecycle.browser.mjs mocked                passed
node tests/agreement.browser.mjs mocked                      passed
node tests/collateral.mock.browser.mjs                       passed
node tests/reactive.mock.browser.mjs                         passed at 375px and 1440px
node tests/repayment.mock.browser.mjs                        passed at 375px and 1440px
node tests/agreement.browser.mjs historical                  passed; zero write
pnpm typecheck                                                passed
pnpm lint                                                     passed
pnpm test                                                     39 passed
pnpm build                                                    passed
forge test --offline                                          208 passed
git diff --check                                              passed
```

Files changed for this milestone are the isolated `full` fixture mode in `frontend/scripts/local-financial.mjs`, the browser lender funding journey in `frontend/tests/lender-deposit.local.browser.mjs`, detached-document stability in `frontend/tests/collateral.mock.browser.mjs`, and the E2E-7 documentation/architecture updates. No production contract source or ABI changed.

## Remaining limitations and E2E-8

SEC-RISK-01 remains unchanged: `RiskSignalRegistry.signal` is permissionless, the local reporter identity is a fixture policy assumption, and callback authentication does not establish the accuracy of the original risk signal. The Reactive transport remains simulated. Historical deployment addresses, production oracle integrations, collateral release/recovery/liquidation, public testnet execution and real Reactive Network delivery were not enabled.

E2E-8 acceptance criteria must authorize one separately named capability, preserve all historical/mocked/local boundaries, retain the lock-only collateral restriction, use independent receipt and state reconciliation, include negative/replay cases and reset verification, and document how its behavior differs from production infrastructure. E2E-7 is not authorization for production Reactive delivery or any collateral exit operation.
