# Stage 5 operational review — verified financial reactive route

Status: Stage 5 bounded operational configuration is complete and publicly verified. The route is configured and the subscription is active, but no callback request, callback delivery, source finality, agreement activation, principal draw, repayment or collateral release has occurred. Source-chain attestations remain developer-controlled trusted observations, not consensus proofs. Market, oracle, token and collateral fixtures are simulations.

Milestone verdict: **M4-E.2 STAGE 5 VERIFIED — FINANCIAL REACTIVE ROUTE OPERATIONAL**

Authoritative closeout: `deployments/m4e2.stage5.verified.json`. Operational authorization record: `deployments/m4e2.stage5.pending.json`. All three transactions were broadcast manually by the operator using the encrypted `covenant-testnet` account; no assistant-side broadcast, private key, password or sensitive cache was accessed.

## Verified sequence and expenditure

| Order | Chain | Transaction | Block | Purpose | Value/prepayment | Execution fee | All-in expenditure |
|---:|---|---|---:|---|---:|---:|---:|
| 1 | Lasna 5318007 | `0x10f01ebc16798fb7d536233ac1eddfd498969a12d0f22e5a6f9f2867b2fa1969` | 9513130 | `depositTo(reactive)` | `750000000000000000` | `517950000000051795` | `755179500000051795` |
| 2 | Base 84532 | `0x0a401a4c71dfb571e962f2e7efd447edc3c79d2a1c7d9e94b9b7e802ab9d12d3` | 65047544 | `depositTo(receiver)` | `120000000000000` | `651686701289` including `340352701289` L1 fee | `120651686701289` |
| 3 | Lasna 5318007 | `0x1154a793be472ffd0d89b5c6c851ce05f579d254f7c03b6a446264133fb81397` | 9515138 | `configure(...,1000000)` | `0` | `10507900000105079` | `10507900000105079` |

All receipts are `0x1` success. Lasna receipts reported `effectiveGasPrice=0x0`, so their fees were reconciled from signer balance deltas and, for transaction 3, independently from `gasUsed * transaction gas price`. Base execution and L1 fees reconcile exactly to the signer balance delta.

| Network | Verified expenditure | Approved ceiling | Remaining |
|---|---:|---:|---:|
| Lasna | `765687400000156874` | `810000000000000000` | `44312599999843126` |
| Base | `120651686701289` | `130000000000000` | `9348313298711` |
| Unichain | `0` | `0` | `0` |

Unused Stage 5 allowances are not carried forward. Per-transaction ceilings were also respected. Provider reserve deposits are prepaid provider balances, not fees already consumed.

## Provider and route state

| Check | Verified value |
|---|---|
| `FinancialReactive.active` | `true` |
| `operator` | `0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F` |
| `_SERVICE_PROVIDER()` | `0x8888888888888888888888888888888888888888` |
| `registry()` | `0xDdAc9a747Cbd7108709Ca23445d3aF175eeDF5e8` |
| `manager()` | `0xF3EB9c4bDD0cB5B538c8B9ccb6b81A7898798E81` |
| `receiver()` | `0x857B0Cc84742B24458FA7632FC70AF7C478e54AE` |
| `callbackGas()` | `1000000` |
| Min/max callback gas | `1000000 / 3000000` |
| Lasna implementation slot | `0xbbbb…bbbb` |
| Lasna reserve/debt | `750000000000000000 / 0` wei |
| Base proxy implementation slot | `0x49e4ac69…ce059` |
| Base receiver reserve/debt | `120000000000000 / 0` wei |

`rnk_getFilters` version `17556` returned exactly one intended active subscription: UID `0x457a59d917b5614ca94aa8c8f891e20d`, source chain `84532`, source registry `0xDdAc…5e8`, `RiskSignaled` topic `0x63981ac0…ef57994`, manager subscriber identity, configured reactive contract, and the receipt-log IGNORE fields. No unintended financial filter was observed. Detailed decoding is in `docs/M4E2_STAGE5_SUBSCRIPTION_EVIDENCE.md`.

## Post-configuration observation boundary

At the refreshed independent latest reads: Lasna block `9515200`, nonce `10/10`, balance `2858943234415605033`; Base block `65056277`, nonce `22/22`, balance `29578409046814170`; Unichain block `69080703`, nonce `5/5`, balance `9915062365238172`. These are independent chain reads, not an atomic cross-chain snapshot.

Bounded scans found exactly one expected `FinancialRouteConfigured` event and zero `FinancialSignalObserved`, `FinancialCallbackRequested`, `FinancialSignalDuplicate`, `FinancialRouteStopped`, `RiskSignaled`, agreement registration/activation, `DrawExecuted`, manager `RiskObserved`, DemoToken `Transfer` or Unichain `CollateralLocked` events after configuration through the stated tips. See `docs/M4E2_STAGE5_POSTCONFIG_EVENT_CHECKS.md`.

Financial state remained untouched: lifetime principal created `0`, lifetime/limit `300000000`, token total supply `0`, vault free/reserved `0/0`, collateral locked `0`, borrower market debt `0`. The full 300 cMOCK lifetime principal allowance remains available and the intended 200 cMOCK draw remains reserved for Stage 6.

## Evidence basis and limitations

Transaction-level evidence is in `docs/M4E2_STAGE5_TX1_VERIFICATION.md`, `docs/M4E2_STAGE5_TX2_VERIFICATION.md` and `docs/M4E2_STAGE5_TX3_VERIFICATION.md`; the pre-configuration gate is in `docs/M4E2_STAGE5_PRECONFIG_GATE.md`. Provider documentation established a 100000 callback minimum, a separate 900000 Reactive transaction cap, gas reservation/payment and failed-callback charging, but no documented destination maximum or delivery guarantee. The 1000000 gas value was supported by reviewed source and bounded fork evidence and was then explicitly approved and configured; live forwarding, provider charges and retry outcomes remain unmeasured until a real signal occurs.

Operational configuration does not prove a live callback will succeed. No successful financial callback, forwarded-entry gas, provider charge, source finality, attestation acceptance, agreement activation or draw has been observed. Provider implementation, parameters and prices can change; event absence is bounded by the recorded block ranges.

## Stage 6 boundary

Stage 6 remains **preparation only and not authorized**. The exact setup transaction order, parameters, account requirements, planning ceilings and excluded risk-trigger/draw steps are recorded in `docs/M4E2_STAGE6_PREPARATION_ONLY.md` and `deployments/m4e2.stage6.preparation-only.json`. No Stage 6 command, broadcast authorization, risk signal, manager execution, financial draw or repayment is provided or approved by this Stage 5 closeout.

## Validation gate

The completed Stage 5 record is accepted by `python3 script/check_m4_manifest.py deployments/m4e2.stage5.pending.json stage5-verify`; `stage5-broadcast` and `stage5-plan` reject that closed authorization, and `stage5-broadcast` also rejects reuse of `deployments/m4e2.stage5.verified.json`. The validator performs no broadcast. The full readiness manifest is correctly blocked by `unichainWei: positive integer ceiling required`, not by callback gas. Regression checks passed with `python3 test/test_m4_validator.py` and `python3 -m unittest discover -s test -p 'test_m4_validator.py'` (both `Ran 115 tests ... OK`): the original 107 tests are restored and eight new lifecycle/readiness controls were added. `~/.foundry/bin/forge test` preserves 14 suites and `203 tests passed, 0 failed`; `git diff --check` is clean. See `docs/M4E2_VALIDATOR_REGRESSION_RECONCILIATION.md` for the count investigation. Validation is offline structural evidence, not an approval to perform Stage 6 or any additional financial action.
