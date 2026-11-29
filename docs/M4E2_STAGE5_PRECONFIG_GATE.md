# Stage 5 mandatory pre-configuration gate

Status: **passed for the irreversible configure transaction only**. No configure transaction has been broadcast by this workflow. No credentials, keystore, password, private key, or sensitive cache was accessed.

Refreshed from independent public RPC reads at `2026-11-29T05:55:49Z`. Cross-chain values are not an atomic snapshot.

## Network and nonce refresh

| Network | Chain ID | Block | Nonce latest/pending | Signer balance wei | Gas quote wei |
|---|---:|---:|---:|---:|---:|
| Reactive Lasna | 5318007 | 9513951 | 9/9 | 2869451134415710112 | 100000000000 |
| Base Sepolia | 84532 | 65049441 | 22/22 | 29578409046814170 | 6000000 |
| Unichain Sepolia | 1301 | 69079331 | 5/5 | 9915062365238172 | 1500000 |

Latest and pending nonces agree on every chain. Both funding receipts are verified; no unresolved earlier transaction is indicated by public nonce state.

## Provider reconciliation

| Provider | Reserve wei | Debt wei | Implementation slot | Parameters |
|---|---:|---:|---|---|
| Lasna system for `FinancialReactive` | `750000000000000000` | `0` | `0xbbbb…bbbb` | `1000 / 100000 / 50000` |
| Base proxy for `FinancialCallbackReceiver` | `120000000000000` | `0` | `0x49e4ac69…ce059` | `1100 / 80000 / 50000` |

Reserves exactly equal the separately approved prepayments. Both debts are zero. Provider parameters and implementation slots still match the reviewed provider evidence. Runtime code hashes:

| Contract | Runtime code hash |
|---|---|
| Lasna system `0x8888…8888` | `0xcd91126ed666997bcf1522fd3f502aea129c440b353b8a8f3aa73636938010ad` |
| Lasna system implementation `0xbbbb…bbbb` | `0x6732df14f3b0b592f99d2aea73414a1905bbb22f4506d814ceabcc374dff0722` |
| `FinancialReactive` | `0xb503d92558c75f5a5a0a23fcb4e620b4ae5bfa28e607296640a063a52d135f89` |
| Base callback proxy | `0xe9180319ff981b2d5933544a0ae074e451a6e82a7e1da45c1452539e15338f52` |
| Base proxy implementation | `0x58346a43df5dfbbb297192e5cebf1617cdef9eade8463ae8896d481819649858` |
| `RiskSignalRegistry` | `0xf7f8b9604e4bf16f3230a0fc229d28e53ff6d961fcd15c88baa47907401c20e0` |
| `TestnetCreditManager` | `0xb15816636f880a02935e8cf806b624778646d67346a77c233a86d9e39f2eedb0` |
| `FinancialCallbackReceiver` | `0xa8ea8204a8b162d634eb03097ebe341fa2b2d12759292561f44f834f73eb9ee2` |
| `DemoToken` | `0xc07a8af57b1ab30f5903e1348b2712f035d2cf3e18fbe808252d5cf0f1f09ba9` |
| `CreditLiquidityVault` | `0x6ff13cdb7d603060ccd21c0d75de1ea7e01636a1cbb6cb39dc96876bf64cffc4` |
| Unichain `CollateralVault` | `0x5403b0445d1270d125ae86c25f4a6ca4daefd9ff1169a559e1aeb20c10f943c0` |

## Reactive pre-configuration state

| Field | Observed |
|---|---|
| `active` | `false` |
| `operator` | `0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F` |
| `_SERVICE_PROVIDER()` | `0x8888888888888888888888888888888888888888` |
| `registry` | `0x0000000000000000000000000000000000000000` |
| `manager` | `0x0000000000000000000000000000000000000000` |
| `receiver` | `0x0000000000000000000000000000000000000000` |
| `callbackGas` | `0` |

`rnk_getFilters` version `17554` returned `8497` topic filters and **zero** financial matches for source chain `84532`, registry `0xDdAc9a747Cbd7108709Ca23445d3aF175eeDF5e8`, topic `0x63981ac04bbe88760011899ec4dc494562c83d96b77e2f6600b789802ef57994`, and manager/reactive route. No intended or unintended financial subscription is currently active.

## Binding and authentication reconciliation

| Contract | Field | Verified value |
|---|---|---|
| `RiskSignalRegistry` | `manager()` | `0xF3EB9c4bDD0cB5B538c8B9ccb6b81A7898798E81` |
| `RiskSignalRegistry` | `market()` | `0x2e1DF1C633972B4C8e2d9148484f592A5b48e244` |
| `TestnetCreditManager` | `asset()` | `0xC8013185D548990956B9b0CF4bee55C3BE3DF3e9` |
| `TestnetCreditManager` | `vault()` | `0x87B3E5Ca30C3CCdD6182539Ffff004dbA47F3865` |
| `TestnetCreditManager` | `localAdapter()` | `0x4505Adc907a4706B46502f2a2120320eeA45D214` |
| `TestnetCreditManager` | `localCollateralVerifier()` | `0x62932522aD51c7674EfdC6eEEd9ff34d2cC9c8bb` |
| `TestnetCreditManager` | `localOracle()` | `0xeBC6B76b9cA1dA2934D89e43bd72Ef0ba9258680` |
| `FinancialCallbackReceiver` | `reactive()` | `0x50F06f109762F5100678F3Ee48b01bd08fCef167` |
| `FinancialCallbackReceiver` | `manager()` | `0xF3EB9c4bDD0cB5B538c8B9ccb6b81A7898798E81` |
| `FinancialCallbackReceiver` | `registry()` | `0xDdAc9a747Cbd7108709Ca23445d3aF175eeDF5e8` |
| `FinancialCallbackReceiver` | `_SERVICE_PROVIDER()` | `0x476F44b11F5C942c58f4c8E3d0300E5710743585` |
| `CollateralAttestationVerifier` | `sourceVault()` / `manager()` | Unichain vault / manager above |

Receiver authentication remains pinned to the Lasna reactive contract, the Base manager, the Base registry, and the Base provider proxy. The verifier remains pinned to the Unichain vault and Base manager.

## Financial state unchanged

| Check | Observed | Baseline expectation |
|---|---:|---:|
| `DemoToken.totalSupply()` | `0` | `0` |
| Lender / borrower / market token balances | `0 / 0 / 0` | `0` |
| `DEMO_LIFETIME_LIMIT()` | `300000000` | `300000000` |
| `DEMO_COMMITMENT_LIMIT()` | `300000000` | `300000000` |
| `lifetimePrincipalCreated()` | `0` | `0` |
| Vault `totalFree()` / `totalReserved()` / `surplus()` / token balance | `0 / 0 / 0 / 0` | `0` |
| Demo borrower market debt / simulated collateral | `0 / 0` | `0` |
| Oracle `valuePerEther()` / `updatedAt()` | `0 / 0` | `0` |
| Verifier `paused` / `policyVersion` / `signerEpoch` | `false / 1 / 1` | unchanged |
| Unichain vault `totalLocked()` / `totalReleased()` / `surplus()` / balance | `0 / 0 / 0 / 0` | `0` |

The full 300 cMOCK lifetime principal allowance remains available; the intended 200 cMOCK draw is still reserved for Stage 6.

## Event absence checks

Bounded `eth_getLogs` scans were run from the relevant deployment blocks to the refreshed chain tips. The Base publicnode RPC was used for the wider Base ranges because `https://sepolia.base.org` limits `eth_getLogs` to 200 blocks per request; all other state reads used the public RPCs listed in the network table.

| Scan | Range | Topics | Logs |
|---|---|---|---:|
| Registry + manager | Base `64809957`–`65049441` | `RiskSignaled`, `AgreementRegistered`, `AgreementActivated`, `DrawExecuted`, `RiskObserved` | `0` |
| DemoToken | Base `64593406`–`65049441` | `Transfer(address,address,uint256)` | `0` |
| Unichain CollateralVault | Unichain `68989688`–`69079331` | `CollateralLocked(bytes32,bytes32,address,uint256)` | `0` |

These observations establish absence through the stated blocks, not a perpetual guarantee. No risk signal, agreement activation, principal draw, token issuance, or collateral lock is present.

## Expected subscription after configure

From the reviewed `FinancialReactive.configure` implementation, the configure call will subscribe with:

- Source chain: `84532`.
- Source contract: `0xDdAc9a747Cbd7108709Ca23445d3aF175eeDF5e8`.
- Event topic: `keccak256("RiskSignaled(bytes32,uint64,address)")` = `0x63981ac04bbe88760011899ec4dc494562c83d96b77e2f6600b789802ef57994`.
- Ignored topic filters: `0xa65f96fc951c35ead38878e0f0b7a3c744a6f5ccc1476b313353ce31712313ad` for both filter slots.
- Subscriber / RVM identity: `uint256(uint160(manager))` = `0xf3eb9c4bdd0cb5b538c8b9ccb6b81a7898798e81` (`1392539047763455954600554814185894829378204438145`).
- Destination route: registry `0xDdAc…5e8`, manager `0xF3EB…8E81`, receiver `0x857B…54AE`, callback gas `1000000`.

After the user broadcasts configure, verify exactly one matching active financial subscription, the same source chain/registry/topic/route, and no unintended subscription.

## Signer-specific configure simulation

Non-broadcast `forge script` simulation on Lasna:

| Field | Value |
|---|---|
| Script selector | `configure(address,address,address,address,uint64,address)` |
| Inner target | `0x50F06f109762F5100678F3Ee48b01bd08fCef167` |
| Inner signature | `configure(address,address,address,uint64)`, selector `0x174ae2cf` |
| Inner calldata | `0x174ae2cf000000000000000000000000ddac9a747cbd7108709ca23445d3af175eedf5e8000000000000000000000000f3eb9c4bdd0cb5b538c8b9ccb6b81a7898798e81000000000000000000000000857b0cc84742b24458fa7632fc70af7c478e54ae00000000000000000000000000000000000000000000000000000000000f4240` |
| Value | `0` |
| Nonce | `9` |
| Script gas limit | `145139` |
| Independent `cast estimate --from signer` | `106079` gas |
| Simulation result | success, no broadcast |

Expenditure envelope:

- Configure fee ceiling at 200 gwei: `145139 * 200000000000 = 29027800000000000` wei (`0.0290278` lREACT), below the `40000000000000000` per-transaction cap.
- Existing verified Lasna spend: `755179500000051795` wei (`0.7551795` lREACT).
- Worst-case Lasna aggregate after configure: `784207300000051795` wei (`0.7842073` lREACT), below the `810000000000000000` cap.
- Remaining worst-case Lasna authorization: `25792699999948205` wei (`0.025792699999948205` lREACT).
- Base spend remains `120651686701289` wei, below the `130000000000000` cap; Unichain spend remains `0`.
- Worst-case closing Lasna signer balance: `2840423334415710112` wei.

## Validator and regression results

- `python3 script/check_m4_manifest.py deployments/m4e2.stage5.pending.json stage5-broadcast`: accepted.
- The earlier scoped funding gate accepted the explicit authorization before the status transition; no validation rule was weakened.
- Validator regression suite: `Ran 107 tests ... OK`. (Historical Stage5A discovery run; the direct-file count discrepancy and restoration are reconciled in `docs/M4E2_VALIDATOR_REGRESSION_RECONCILIATION.md`.)
- `git diff --check`: clean.
