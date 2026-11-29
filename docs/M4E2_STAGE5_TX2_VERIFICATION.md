# Stage 5 transaction 2 verification

Status: **verified from public RPC evidence**. No credentials, keystore, password, private key, or sensitive cache was accessed.

Transaction hash: `0x0a401a4c71dfb571e962f2e7efd447edc3c79d2a1c7d9e94b9b7e802ab9d12d3`

## Receipt and transaction identity

| Field | Verified value |
|---|---|
| Status | `0x1` success |
| Chain ID | `84532` |
| Block | `65047544` |
| From | `0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F` |
| To | `0x476F44b11F5C942c58f4c8E3d0300E5710743585` |
| Function | `depositTo(address)` |
| Beneficiary calldata | `0x857B0Cc84742B24458FA7632FC70AF7C478e54AE` |
| Calldata | `0xb760faf9000000000000000000000000857b0cc84742b24458fa7632fc70af7c478e54ae` |
| Value | `120000000000000` wei (`0.00012` ETH prepayment) |
| Nonce | `21` |
| Gas limit | `75887` |
| Gas used | `51889` |
| Effective execution gas price | `6000000` wei (`0.006` gwei) |
| Transaction maxFeePerGas | `15000000` wei |
| Transaction maxPriorityFeePerGas | `1000000` wei |
| Receipt logs | none |

## Fee reconciliation

| Component | Value wei | Value ETH |
|---|---:|---:|
| Provider prepayment | `120000000000000` | `0.00012` |
| Execution fee (`51889 * 6000000`) | `311334000000` | `0.000000311334` |
| L1 data fee (receipt `l1Fee`) | `340352701289` | `0.000000340352701289` |
| Operator fee | `0` | `0` |
| All-in fee | `651686701289` | `0.000000651686701289` |
| Total signer expenditure | `120651686701289` | `0.000120651686701289` |

The receipt exposes `l1Fee=0x4f3e9a1369`, `l1GasUsed=0x640`, and `l1GasPrice=0xd`. It does not expose a separate operator fee; the reviewed `depositTo(address)` path calls `_deposit` and charges no operator fee.

Signer balance moved from `29699060733515459` wei at block `65047543` to `29578409046814170` wei at block `65047544`, a delta of `120651686701289` wei. This independently reconciles value plus execution and L1 fees.

| Check | Expected | Observed | Result |
|---|---:|---:|---|
| Receiver reserve | `120000000000000` | `120000000000000` wei | pass |
| Receiver debt | `0` | `0` wei | pass |
| Closing nonce | `22/22` | `22/22` | pass |
| Per-transaction ceiling | ≤ `130000000000000` | `120651686701289` wei | pass |
| Base aggregate ceiling | ≤ `130000000000000` | `120651686701289` wei | pass |

Remaining Base expenditure authorization: `9348313298711` wei (`0.000009348313298711` ETH). It is not carried forward beyond Stage 5.

## Post-transaction refresh for pre-configuration

At `2026-11-29T05:55:49Z`: Base block `65049441`, nonce `22/22`, balance `29578409046814170` wei, gas quote `6000000` wei. Lasna block `9513951`, nonce `9/9`, balance `2869451134415710112` wei, gas quote `100000000000` wei. Unichain block `69079331`, nonce `5/5`, balance `9915062365238172` wei, gas quote `1500000` wei.

The second verified receipt is recorded in `deployments/m4e2.stage5.pending.json`. Both reserve receipts are now present, `reservesVerifiedBeforeConfigure=true`, and `configurationReceipt` remains `null`. The configure gate is ready only after the separate pre-configuration checks recorded in `docs/M4E2_STAGE5_PRECONFIG_GATE.md`.
