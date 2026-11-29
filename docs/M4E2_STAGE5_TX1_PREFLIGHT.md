# Stage 5 transaction 1 refreshed preflight

Verdict: **M4-E.2 STAGE 5 AUTHORIZED — LASNA PROVIDER FUNDING READY**.

Refreshed from public RPC reads at `2026-11-29T05:35:25Z`. These are independent `latest` reads, not an atomic cross-chain snapshot. No credential, keystore, password, or sensitive cache was accessed. No transaction was broadcast by this preflight.

## Authorization semantics inspected

- `deployments/m4e2.stage5.pending.json` now records the explicit Stage 5 authorization: approved gas `1000000`, exact separate prepayments, exact per-transaction ceilings, aggregate ceilings, ordered sequence, signer, and mock-only scope.
- `python3 script/check_m4_manifest.py deployments/m4e2.stage5.pending.json stage5-plan` passes and reports: `scoped funding authorization accepted; configure remains gated on verified reserve receipts`.
- `python3 script/check_m4_manifest.py deployments/m4e2.stage5.pending.json stage5-broadcast` still rejects: it requires the authorized-state record plus actual verified reserve receipts before `configure`. No validation rule was weakened.
- Validator regression suite: 107 tests passed. `git diff --check`: clean. (Historical Stage5A discovery run; the direct-file count discrepancy and restoration are reconciled in `docs/M4E2_VALIDATOR_REGRESSION_RECONCILIATION.md`.)

## Network refresh

| Network | Chain ID | Block | Nonce latest/pending | Signer balance wei | Gas quote wei |
|---|---:|---:|---:|---:|---:|
| Reactive Lasna | 5318007 | 9512816 | 8/8 | 3624630634415761907 | 100000000000 |
| Base Sepolia | 84532 | 65043315 | 21/21 | 29699060733515459 | 6000000 |
| Unichain Sepolia | 1301 | 69078111 | 5/5 | 9915062365238172 | 1500000 |

Expected starting nonces match the authorization. Latest and pending nonces agree on all three chains, so no unresolved earlier transaction is indicated by public nonce state. Any change before execution requires stopping and re-running the preflight.

## Runtime and provider identity

| Artifact | Runtime code hash |
|---|---|
| Lasna system `0x8888…8888` | `0xcd91126ed666997bcf1522fd3f502aea129c440b353b8a8f3aa73636938010ad` |
| Lasna system EIP-1967 implementation `0xbbbb…bbbb` | `0x6732df14f3b0b592f99d2aea73414a1905bbb22f4506d814ceabcc374dff0722` |
| Lasna `FinancialReactive` | `0xb503d92558c75f5a5a0a23fcb4e620b4ae5bfa28e607296640a063a52d135f89` |
| Base callback proxy | `0xe9180319ff981b2d5933544a0ae074e451a6e82a7e1da45c1452539e15338f52` |
| Base proxy implementation `0x49e4…ce059` | `0x58346a43df5dfbbb297192e5cebf1617cdef9eade8463ae8896d481819649858` |
| Base registry | `0xf7f8b9604e4bf16f3230a0fc229d28e53ff6d961fcd15c88baa47907401c20e0` |
| Base receiver | `0xa8ea8204a8b162d634eb03097ebe341fa2b2d12759292561f44f834f73eb9ee2` |
| Base manager | `0xb15816636f880a02935e8cf806b624778646d67346a77c233a86d9e39f2eedb0` |

Provider parameters match the reviewed configuration:

| Provider | Coefficient | Extra gas | Max charge gas |
|---|---:|---:|---:|
| Lasna system | 1000 | 100000 | 50000 |
| Base proxy | 1100 | 80000 | 50000 |

Lasna system EIP-1967 slot reads `0x000000000000000000000000bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb`; Base proxy slot reads `0x00000000000000000000000049e4ac6954e39c006b0a31955a26a9655c7ce059`.

## Function and state verification

- `depositTo(address)` selector: `0xb760faf9`, matching the simulated calldata prefix.
- Deployed-ABI `configure(address,address,address,uint64)` selector: `0x174ae2cf`; inputs in order `registry_`, `manager_`, `receiver_`, `gasLimit`. No discrepancy.
- `FinancialReactive`: `active=false`, `operator=0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F`, `_SERVICE_PROVIDER=0x8888…8888`, registry/manager/receiver zero, `callbackGas=0`, provider reserve `0`, debt `0`.
- `rnk_getFilters` version `17550`; 8495 topic filters returned, but zero financial matches for chain `84532`, registry `0xDdAc…5e8`, topic `0x63981ac04bbe88760011899ec4dc494562c83d96b77e2f6600b789802ef57994`, and reactive/manager route. No matching active financial subscription is present.

## Signer-specific exact-value simulation

Non-broadcast `forge script` simulation at Lasna:

- Target: `0x8888888888888888888888888888888888888888`
- Calldata: `0xb760faf900000000000000000000000050f06f109762f5100678f3ee48b01bd08fcef167`
- Value: `750000000000000000` wei
- Gas limit: `75749`
- Nonce: `8`
- Independent `cast estimate --from <signer>` with exact value: `52188` gas
- Command used `--with-gas-price 200000000000`.

Expenditure at the authorized 200 gwei cap:

- Execution fee ceiling: `75749 * 200000000000 = 15149800000000` wei (`0.0000151498` lREACT).
- Maximum total: `750000000000000000 + 15149800000000 = 765149800000000000` wei (`0.7651498` lREACT).
- Per-transaction cap `770000000000000000` wei and Lasna aggregate cap `810000000000000000` wei are not exceeded. No L1 fee applies on Lasna; no separate operator fee is part of this bounded envelope.
- Worst-case closing signer balance: `2859480834415761907` wei.

## Next authorized command only

```bash
M4_SIGNER=0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F \
  ~/.foundry/bin/forge script script/DeployM4.s.sol:DeployM4 \
  --rpc-url https://lasna-rpc.rnk.dev/ \
  --sender 0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F \
  --account covenant-testnet --broadcast \
  --sig 'fund(address,uint256)' \
  0x50F06f109762F5100678F3Ee48b01bd08fCef167 750000000000000000 \
  --with-gas-price 200000000000
```

After execution, verify successful receipt, exact beneficiary/value, reactive provider reserve `750000000000000000`, debt `0`, actual fees, total spend and closing nonce `9/9`, and that `active` remains `false`. Do not proceed to Base funding or configuration until those gates are recorded.
