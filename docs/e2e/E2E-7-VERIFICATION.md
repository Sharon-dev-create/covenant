# Covenant — E2E-7 verification

## Verdict

**E2E-7 VERIFIED — COMPLETE LOCAL FINANCIAL LIFECYCLE READY**

This is an integration verification milestone. No production Solidity, checked-in ABI, historical deployment address, risk authorization model, financial calculation, public testnet, or private key handling was changed.

The lifecycle below ran on one fresh three-chain fixture session and one agreement, without resetting between registration, collateral setup, activation, autonomous execution, repayment and closure. Browser wallet operations used the approved local wallet boundary. The local operator scripts supplied only the already-authorized committee, collateral-binding, oracle and simulated Reactive transport operations. The browser was not used as the event-processing engine.

## Environment and baseline

```text
branch             main
agreement          0xac6eb791f4c40ebe379198c6a6a4a89147fae771769902837d373beedb50d380
borrower           0x90f79bf6eb2c4f870365e785982e1f101E93b906
lender             0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65
Base               84532 · http://127.0.0.1:18545
Unichain           1301 · http://127.0.0.1:18546
Lasna              5318007 · http://127.0.0.1:18547
```

The fresh manifest was `/tmp/covenant-e2e-0-local.json`. It verified Anvil identity, chain IDs, deployment bytecode and the expected local topology before the run:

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

The fixture started with 3,000,000 cMOCK in the vault, 7,000,000 cMOCK in the lender wallet, 5,000,000 cMOCK in the borrower fixture, no agreement, no reservation, zero principal/interest and no collateral position. Borrower funding is explicit isolated test setup and is not production funding.

## Continuous execution timeline

| Step | Chain | Operation and evidence | Result |
| --- | ---: | --- | --- |
| 1 | Base | Browser bilateral EIP-712 registration, tx `0x371e348e2563d97c0edcf8d5be3c88aa2c7d3e6f6f76dca3d19682dd4c6cbd7f`, block 13; `AgreementRegistered` | Draft state, exact borrower/lender terms and nonces verified |
| 2 | Unichain | Existing operator bind setup, tx `0x1dc0f4952c3493dafe9b43024b07913a4dd695d9163796aa4f68a19497d02a84`, block 2 | Agreement, borrower and exact collateral amount bound |
| 3 | Unichain | Browser borrower lock, tx `0x508c7a525ef5b834751c2ea5dc30b7db79543eb53c838fffcf7ddfd0f2702a18`, block 3; `CollateralLocked` | Position locked with 1,000,000,000,000,000 wei |
| 4 | Base | Existing committee attestation, tx `0x4ff00b83a802f2251c6256837bf5a82bd185bd28abb5cbd859b34c697d277b75`, block 15 | Three-of-four attestation accepted; source lock evidence independently matched |
| 5 | Base | Oracle update, tx `0x9ab6ce4b45c0bd3435553e1069f8b507915510b7f7603d980d1f66dd452efdf0`, block 16; agreement commitment, tx `0x99ceb69d1077bfae805ee04778349bac7599d0796e3ede246da55a82ac059086`, block 17 | Fresh 4,000,000,000 valuation and 2,000,000 cap commitment |
| 6 | Base | Browser lender activation, tx `0xda1bcf442ccee26fed19f0a6cdcb55d428cd7c0cfc52f7541b846fbc142a880c`, block 18; `AgreementActivated` | Active state, exact reservation, principal still zero |
| 7 | Base | Healthy market tx `0xf06699d8e9df5dee76fefe7b9d4a41b0f32c203e9f0401bc44236bc545567aa4`, block 19; distressed market tx `0x4371c002fd7aa328bdb16209e01ff00885c80bccf11b2e3dda043c80a63db110`, block 20 | Healthy signal rejected; qualifying distress established |
| 8 | Base | Authorized local reporter signal, tx `0x76125ecb6eb027c0e1f4ddadbbc1b1a836487c72a830c1d07dfcaedbd48e2d99`, block 21; `RiskSignaled` generation 1 | Outstanding risk signal recorded |
| 9 | Lasna | Reactive observation, tx `0x9d132a8c0023224248da69131585a9e59fb115ac504a88df0e35bbf45c0d8c4c`, block 3 | Actual Base event envelope accepted by deployed `FinancialReactive`; callback request generated for the configured receiver |
| 10 | Base | Authenticated callback delivery, tx `0x23a234c65ca3ff400bcb871ed4564a58b387c41b9c619f2aa3cf6e8595dd4c3e`, block 22 | Callback authentication passed; emergency external debt repayment executed; agreement became Drawn |
| 11 | Base | Controlled `evm_increaseTime(86400)` and mine | Contract quote became measurable: principal 1,000,000; preview interest 137 plus one-unit remainder; total payable 1,000,138 |
| 12 | Base | Browser borrower exact approval, tx `0x8cffeedb5a11421e2e721c72c9f75bb8aa33aeacc8e63f0601d7a2016ff568b8`, block 24; `Approval` | Exact allowance 1,000,138 to `CreditLiquidityVault`, zero native value |
| 13 | Base | Browser borrower repayment, tx `0xc4dcda05de46d6f660ed67bbcae8a8a178323186aad6445f0e20a7bf613b1775`, block 25; `DebtRepaid`, `RepaymentCredited`, `AgreementClosed` | Interest paid 138, principal paid 1,000,000, final state Closed |
| 14 | Base/Unichain | Independent reconciliation and duplicate `eth_call` | Closed state and accounting matched; duplicate rejected with no state change; collateral remained locked |

The Reactive transport is deliberately the existing isolated simulation. It reproduces event filtering, trigger derivation, callback authentication and manager execution, but not Reactive Network consensus, source finality, provider funding or production delivery timing.

## Financial reconciliation

| Value | Fresh baseline | After activation/draw | After borrower repayment |
| --- | ---: | ---: | ---: |
| Lender wallet cMOCK | 7,000,000 | 7,000,000 | 7,000,000 |
| Borrower wallet cMOCK | 5,000,000 | 5,000,000 | 3,999,862 |
| Vault cMOCK balance | 3,000,000 | 2,000,000 | 3,000,138 |
| Free lender liquidity | 3,000,000 | 2,000,000 | 3,000,138 |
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

The external market debt was reduced by the E2E-5 emergency repayment; borrower repayment settles the Covenant obligation into the vault and does not repay the market again. The approval changed allowance only. The repayment transferred exactly 1,000,138 cMOCK from borrower to vault and increased lender free liquidity by the same amount. No unbacked balance was created and no collateral release/recovery/liquidation path exists.

The independent post-repayment read returned: `principal=0`, `interest=0`, `totalPayable=0`, borrower `3,999,862`, vault `3,000,138`, allowance `0`, lender free `3,000,138`, reserved `0`, lifetime `1,000,000`, collateral state `Locked`. Replaying the same payment nonce and amount was rejected and the before/after snapshots were byte-for-byte unchanged.

## Negative and isolation checks

The existing unit, contract and browser suites cover insufficient balances/allowances, malformed calldata, wrong account/chain/deployment, unsupported states, failed simulation, wallet rejection, stale draft invalidation, duplicate repayment, duplicate callback, invalid callback sender, nonqualifying risk, missing attestation, premature activation, and reset interruption/recovery paths. During this lifecycle, a healthy risk signal was rejected before the distressed signal, and the duplicate repayment was independently rejected after closure.

Historical browser verification reported zero signing/broadcasting for agreement authorization. Mocked browser regressions passed at 375px and 1440px for unsigned drafts, bilateral authorization, collateral/activation, Reactive execution and borrower approval/repayment/closure; mocked wallets never invoked external transaction broadcast. Local browser operations required explicit consent and exact deployment/account/chain checks.

## Reset verification

The fixture runner reset all three Anvil chains after the successful lifecycle. Independent reads then returned:

```text
agreementState       0 (Absent)
reservationId        0x0000…0000
principal/interest   0 / 0
borrower balance     5,000,000
vault balance        3,000,000
lender free/reserved 3,000,000 / 0
lifetime principal   0
risk outstanding     false; generation 0
external market debt 0
collateral           zero position; state 0
```

The browser was refreshed at the clean live agreement page; it held no local/session storage and no stale agreement query. The deployment manifest remained unchanged. No reset interruption occurred in the successful run.

## Verification commands and results

```text
node tests/agreement.browser.mjs local                         passed
node tests/collateral.browser.mjs <id> commitment               passed
node tests/collateral.browser.mjs <id> lock                     passed
node tests/collateral.browser.mjs <id> activate                 passed
node tests/repayment.local.browser.mjs <id>                     passed
node tests/draft-lifecycle.browser.mjs mocked                   passed
node tests/agreement.browser.mjs mocked                         passed
node tests/collateral.mock.browser.mjs                          passed
node tests/reactive.mock.browser.mjs                            passed at 375px and 1440px
node tests/repayment.mock.browser.mjs                           passed at 375px and 1440px
node tests/agreement.browser.mjs historical                     passed; zero write
pnpm typecheck                                                   passed
pnpm lint                                                        passed
pnpm test                                                        39 passed
pnpm build                                                       passed
forge test --offline                                             208 passed
git diff --check                                                 passed
```

## Remaining limitations and E2E-8

SEC-RISK-01 remains unchanged: `RiskSignalRegistry.signal` is permissionless, the local reporter identity is a fixture policy assumption, and callback authentication does not establish the accuracy of the original risk signal. The Reactive transport remains simulated. Historical deployment addresses, production oracle integrations, collateral release/recovery/liquidation, public testnet execution and real Reactive Network delivery were not enabled.

E2E-8 acceptance criteria must authorize one separately named capability, preserve all historical/mocked/local boundaries, retain the lock-only collateral restriction, use independent receipt and state reconciliation, include negative/replay cases and reset verification, and document how its behavior differs from production infrastructure. E2E-7 is not authorization for production Reactive delivery or any collateral exit operation.
