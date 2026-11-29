# Stage 5 transaction 1 verification

Status: **verified from public RPC evidence**. No credentials or sensitive caches were accessed.

Transaction hash: `0x10f01ebc16798fb7d536233ac1eddfd498969a12d0f22e5a6f9f2867b2fa1969`

## Receipt and transaction identity

| Field | Verified value |
|---|---|
| Status | `0x1` success |
| Block | `9513130` |
| Chain ID | `5318007` |
| From | `0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F` |
| To | `0x8888888888888888888888888888888888888888` |
| Function | `depositTo(address)` |
| Beneficiary calldata | `0x50F06f109762F5100678F3Ee48b01bd08fCef167` |
| Calldata | `0xb760faf900000000000000000000000050f06f109762f5100678f3ee48b01bd08fcef167` |
| Value | `750000000000000000` wei (`0.75` lREACT prepayment) |
| Nonce | `8` |
| Gas limit | `75749` |
| Gas used | `51795` |
| Transaction maxFeePerGas | `200000000000` wei |
| Transaction maxPriorityFeePerGas | `1` wei |

The receipt reports `effectiveGasPrice=0x0`, so the actual fee was derived from the signer balance delta across blocks `9513129→9513130`.

## State and expenditure

| Check | Expected | Observed | Result |
|---|---:|---:|---|
| Signer balance before | — | `3624630634415761907` wei | recorded |
| Signer balance after | — | `2869451134415710112` wei | recorded |
| Balance delta | value + fee | `755179500000051795` wei | recorded |
| Actual fee | — | `517950000000051795` wei (`51795 * 100000000001`) | within cap |
| Total spend | ≤ `770000000000000000` | `755179500000051795` wei | pass |
| Reactive reserve | `750000000000000000` | `750000000000000000` wei | pass |
| Reactive debt | `0` | `0` wei | pass |
| Closing nonce | `9/9` | `9/9` | pass |
| `FinancialReactive.active` | `false` | `false` | pass |
| `callbackGas` | `0` | `0` | pass |
| Registry/manager/receiver | zero | zero | pass |
| Provider | Lasna system | Lasna system | pass |

Provider prepayment and transaction fee are recorded separately: prepayment `750000000000000000` wei; execution fee `517950000000051795` wei.

## Post-state refresh for next preflight

At `2026-11-29T05:45:03Z`: Lasna block `9513358`, nonce `9/9`, balance `2869451134415710112` wei, gas quote `100000000000` wei. Base block `65046180`, nonce `21/21`, balance `29699060733515459` wei, gas quote `6000000` wei. Unichain block `69078679`, nonce `5/5`, balance `9915062365238172` wei, gas quote `1500000` wei.

The receipt and reserve evidence were recorded in `deployments/m4e2.stage5.pending.json` as the first verified reserve receipt. The second receipt remains null and `reservesVerifiedBeforeConfigure` remains false; the configure gate is still blocked.
