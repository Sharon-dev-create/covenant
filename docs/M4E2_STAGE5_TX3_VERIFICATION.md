# Stage 5 transaction 3 verification

Status: **verified from public RPC evidence**. This verifies route configuration only. It does not verify a callback request, callback delivery, source finality, manager execution, or a financial draw. No credentials, keystore, password, private key or sensitive cache was accessed.

Transaction hash: `0x1154a793be472ffd0d89b5c6c851ce05f579d254f7c03b6a446264133fb81397`

## Receipt and transaction identity

| Field | Verified value |
|---|---|
| Status | `0x1` success |
| Chain ID | `5318007` (Reactive Lasna) |
| Block | `9515138` |
| From | `0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F` |
| To | `0x50F06f109762F5100678F3Ee48b01bd08fCef167` |
| Script entrypoint | `configure(address,address,address,address,uint64,address)` |
| Inner function | `configure(address,address,address,uint64)`, selector `0x174ae2cf` |
| Inner calldata | `0x174ae2cf000000000000000000000000ddac9a747cbd7108709ca23445d3af175eedf5e8000000000000000000000000f3eb9c4bdd0cb5b538c8b9ccb6b81a7898798e81000000000000000000000000857b0cc84742b24458fa7632fc70af7c478e54ae00000000000000000000000000000000000000000000000000000000000f4240` |
| Registry argument | `0xDdAc9a747Cbd7108709Ca23445d3aF175eeDF5e8` |
| Manager argument | `0xF3EB9c4bDD0cB5B538c8B9ccb6b81A7898798E81` |
| Receiver argument | `0x857B0Cc84742B24458FA7632FC70AF7C478e54AE` |
| Callback gas argument | `1000000` (`0xf4240`) |
| Value | `0` |
| Nonce | `9` |
| Gas limit | `145139` |
| Gas used | `105079` |
| Transaction gas price | `100000000001` wei |
| Transaction maxFeePerGas | `200000000000` wei |
| Transaction maxPriorityFeePerGas | `1` wei |
| Receipt effectiveGasPrice | `0x0` |
| Receipt logs | `2` |

The receipt reports a zero `effectiveGasPrice`, so the actual fee was derived independently from the signer balance delta across blocks `9515137→9515138` and cross-checked against `gasUsed * transaction gasPrice`.

## Fee and expenditure reconciliation

| Check | Value |
|---|---:|
| Signer balance before | `2869451134415710112` wei |
| Signer balance after | `2858943234415605033` wei |
| Balance delta | `10507900000105079` wei |
| Value transferred | `0` wei |
| Actual configure fee | `10507900000105079` wei |
| `105079 * 100000000001` | `10507900000105079` wei |
| Configure per-transaction ceiling | `40000000000000000` wei |
| Configure result | pass |

Lasna transaction 1 spent `755179500000051795` wei including the `750000000000000000` wei prepayment. Adding this transaction gives verified Lasna expenditure of `765687400000156874` wei, below the `810000000000000000` wei aggregate ceiling; `44312599999843126` wei of that authorization remains unspent. Base expenditure remains `120651686701289` wei, below its `130000000000000` wei ceiling. Unichain expenditure remains zero. Unused allowances are not carried forward.

## Post-configuration state

| Field | Expected | Observed | Result |
|---|---|---|---|
| `active` | `true` | `true` | pass |
| `operator` | signer | `0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F` | pass |
| `_SERVICE_PROVIDER()` | Lasna system | `0x8888888888888888888888888888888888888888` | pass |
| `registry()` | configured registry | `0xDdAc9a747Cbd7108709Ca23445d3aF175eeDF5e8` | pass |
| `manager()` | configured manager | `0xF3EB9c4bDD0cB5B538c8B9ccb6b81A7898798E81` | pass |
| `receiver()` | configured receiver | `0x857B0Cc84742B24458FA7632FC70AF7C478e54AE` | pass |
| `callbackGas()` | `1000000` | `1000000` | pass |
| `MIN_CALLBACK_GAS()` | `1000000` | `1000000` | pass |
| `MAX_CALLBACK_GAS()` | `3000000` | `3000000` | pass |
| Lasna system implementation slot | `0xbbbb…bbbb` | `0x000000000000000000000000bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb` | pass |
| Reactive reserve | `750000000000000000` | `750000000000000000` wei | pass |
| Reactive debt | `0` | `0` wei | pass |
| Base proxy implementation slot | reviewed implementation | `0x00000000000000000000000049e4ac6954e39c006b0a31955a26a9655c7ce059` | pass |
| Receiver reserve | `120000000000000` | `120000000000000` wei | pass |
| Receiver debt | `0` | `0` wei | pass |
| Closing Lasna nonce | `10/10` | `10/10` | pass |
| Closing Base nonce | `22/22` | `22/22` | pass |
| Closing Unichain nonce | `5/5` | `5/5` | pass |

The financial ledger remained untouched: lifetime principal created `0`, lifetime limit `300000000`, DemoToken total supply `0`, vault free/reserved `0/0`, collateral locked `0`, and borrower market debt `0`. The intended 200 cMOCK demonstration draw remains entirely unspent, and the full 300 cMOCK lifetime allowance remains available.

## Receipt logs and subscription

Log `1` was emitted by the Lasna system contract with topic `0xe9b38458922e1af481b2244c7c2bb32e465e90c352946042d2a09472fad6c246`; its indexed fields identify the reactive contract, source chain `84532`, and registry. Its data words are the event topic `0x63981ac0…ef57994`, the two IGNORE topics `0xa65f96fc…31712313ad`, and the manager as `uint256(uint160)`.

Log `2` was emitted by `FinancialReactive` with topic `0x5fe7eb945a6a9fb3eb3a82bbe34e0f552f45430b6f81fa3816506c3dcc665cb5` (`FinancialRouteConfigured`); its indexed fields are registry, manager and receiver, and its data is `1000000`.

`rnk_getFilters` version `17556` returned exactly one intended active financial subscription and no unintended match. Detailed decoding is in `docs/M4E2_STAGE5_SUBSCRIPTION_EVIDENCE.md`.

## Post-configuration event absence

Bounded public event scans from the configure block through the refreshed tips found exactly one `FinancialRouteConfigured` event and zero `FinancialSignalObserved`, `FinancialCallbackRequested`, `FinancialSignalDuplicate`, `FinancialRouteStopped`, new `RiskSignaled`, agreement registration/activation, `DrawExecuted`, manager `RiskObserved`, DemoToken `Transfer`, or Unichain `CollateralLocked` events. See `docs/M4E2_STAGE5_POSTCONFIG_EVENT_CHECKS.md`.

## Verdict

Configuration is publicly verified and the financial reactive route is operational at the configuration layer. No callback has been requested or delivered and no financial execution has occurred. Stage 6 remains separately gated and unauthorized.
