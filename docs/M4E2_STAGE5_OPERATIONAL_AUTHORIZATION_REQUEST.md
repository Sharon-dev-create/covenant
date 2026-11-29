# M4-E.2 Stage 5A operational configuration authorization request

Status: **prepared, not authorized, not broadcast**. Verdict: `M4-E.2 STAGE 5A READY — OPERATIONAL CONFIGURATION AUTHORIZATION REQUIRED`.

This is a request for a new, Stage 5-specific human authorization. The closed Stage 4 authorization, the full financial-readiness manifest, and any deployment authorization do not authorize these transactions. The candidate in `deployments/m4e2.stage5.pending.json` is deliberately marked `candidate-not-approved`, and `script/check_m4_manifest.py ... stage5-plan` accepts it only as preparation. `stage5-broadcast` rejects this manifest until an explicit Stage 5 authorization and verified receipts are recorded.

## Decision and scope

Path A is selected: provider inspection plus faithful local proxy-fork verification support a defensible **candidate** configuration. No diagnostic deployment and no existing-infrastructure probe are justified or authorized.

The complete requested operation is exactly three transactions by signer `0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F`:

1. Lasna system `depositTo(FinancialReactive)` with a separate Reactive provider reserve.
2. Base callback proxy `depositTo(FinancialCallbackReceiver)` with a separate destination provider reserve.
3. `FinancialReactive.configure(registry, manager, receiver, 1_000_000)`.

No token issuance, collateral lock, agreement activation, manager execution, callback delivery, collateral release, Unichain spend, provider/participant funding, or change to financial implementations is included. The 300 cMOCK lifetime principal allowance remains untouched; the intended 200 cMOCK draw is reserved for the separate Stage 6 demonstration.

## Evidence supporting the candidate

- Repository continuity: HEAD `5c0eae9`; `src/` unchanged since the reviewed Stage 4 artifacts. Live runtime hashes match Stage 4 evidence: registry `0xf7f8b960…`, reactive `0xb503d925…`, receiver `0xa8ea8204…`, proxy `0xe9180319…`, implementation `0x58346a43…`.
- Official docs establish a 100,000 destination callback gas minimum, a separate 900,000 Reactive transaction cap, gas reservation for accounting/payment, and failed-callback charging. They do **not** publish a destination maximum or guarantee delivery. Covenant's internal `configure` bound of 1,000,000–3,000,000 is contract validation, not a provider range.
- Official `CallbackProxy.sol` and `AbstractProxiedPayableBridge.sol`, the official 84532 deployment values, and live getters agree: coefficient `1100`, `_extraGas=80000`, `_maxChargeGas=50000`, `calldataGasPerByte=16`. The live implementation is `0x49e4ac6954e39c006b0a31955a26a9655c7ce059` with hash `0x58346a43df5dfbbb297192e5cebf1617cdef9eade8463ae8896d481819649858`.
- Verbatim fork harness `test/Stage5AOriginalFork.t.sol`, from `docs/M4E2_STAGE5_PROXY_FORK_HARNESS.txt`, reproduced the original measurements at Base fork block `64975121`: unmodified proxy-call gas `276194`, successful repeated delivery `702575`, duplicate `98336`. The same scenario produced manager principal `200e6`, market debt `800e6→600e6`, lender free/reserved `800e6/0`.
- Instrumented harness reported an exact proxy CALL gas argument of `834479` and wrapper-entry `834406`. It also measured receiver execution gas `207213` failure, `635819` success, `31569` duplicate, and provider charges `1948940400000`, `4746502200000`, `758452200000` wei from a locally funded reserve. Instrumentation changes the execution path; these values are reported separately from the unmodified measurements.
- Debt path: with a 1-wei reserve, a failed delivery created `1948940399999` wei debt; a second delivery reverted as in-debt; after a local state override plus receiver balance funding, `pay()` settled the debt to zero.
- Existing M1-B transport cannot resolve this evidence: its routes are fixed to 250,000–500,000 gas, configured operation IDs and receiver, and a three-attempt limit; retargeting is not in scope. Its historical transaction replay shows authenticated callback transport, not financial-route gas or future delivery.

All fork results used synthetic borrower/lender signatures, local token minting, impersonated provider validator, synthetic tx gas price, and fork-only verifier signer-slot overrides. They establish local execution feasibility only. They do **not** prove live source finality, live Lasna-to-Base delivery, actual provider transaction gas, or receiver gas under changed warm/cold and fee state.

## Exact proposed transactions

Public snapshot refreshed `2026-11-29T03:15:59Z`: Base block `65000808`, nonce `21/21`, gas quote `6,000,000`; Lasna block `9504986`, nonce `8/8`, gas quote `100,000,000,000`; Unichain block `69069614`, nonce `5/5`, gas quote `1,500,000`. Balances are `29699060733515459` Base wei and `3624630634415761907` Lasna wei. These independent `latest` reads are not atomic; refresh and re-simulate immediately before any authorized submission.

| Order | Chain | Target | Call | Value | Raw signer-specific gas estimate | Cap |
|---:|---|---|---|---:|---:|---:|
| 1 | 5318007 | `0x8888888888888888888888888888888888888888` | `depositTo(0x50F06f109762F5100678F3Ee48b01bd08fCef167)` | `750000000000000000` | `75749` | `770000000000000000` wei |
| 2 | 84532 | `0x476F44b11F5C942c58f4c8E3d0300E5710743585` | `depositTo(0x857B0Cc84742B24458FA7632FC70AF7C478e54AE)` | `120000000000000` | `75887` | `130000000000000` wei |
| 3 | 5318007 | `0x50F06f109762F5100678F3Ee48b01bd08fCef167` | `configure(0xDdAc9a747Cbd7108709Ca23445d3aF175eeDF5e8,0xF3EB9c4bDD0cB5B538c8B9ccb6b81A7898798E81,0x857B0Cc84742B24458FA7632FC70AF7C478e54AE,1000000)` | `0` | `145139` | `40000000000000000` wei |

Aggregate caps: Lasna `810000000000000000` wei (`0.81` lREACT), Base `130000000000000` wei (`0.00013` ETH), Unichain `0`. The Lasna cap is the sum of the two transaction caps; the Base cap equals its one transaction cap. Reserve deposits are prepaid provider balances, not fees spent at deposit time. The Base cap allows for variable L1/operator fees that the gas estimate alone does not include.

Reserve arithmetic is a stress model, not a sufficiency proof: three Reactive reactions at the 900,000 transaction cap plus 100,000 extra gas and 200 gwei give `0.75` lREACT with 25% contingency; three Base callback attempts at 1,000,000 gas plus 80,000 extra gas, coefficient 1.1 and 0.015 gwei give `0.00005346` ETH, rounded to `0.00012` ETH with contingency. Independent provider prices and overlapping attempts remain unproven.

## Non-broadcast simulations already run

These commands were run without `--broadcast`; they changed no chain state:

```bash
M4_SIGNER=0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F \
  ~/.foundry/bin/forge script script/DeployM4.s.sol:DeployM4 \
  --rpc-url https://lasna-rpc.rnk.dev/ \
  --sender 0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F \
  --sig 'fund(address,uint256)' \
  0x50F06f109762F5100678F3Ee48b01bd08fCef167 750000000000000000 \
  --with-gas-price 200000000000
```

```bash
M4_SIGNER=0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F \
  ~/.foundry/bin/forge script script/DeployM4.s.sol:DeployM4 \
  --rpc-url https://sepolia.base.org \
  --sender 0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F \
  --sig 'fund(address,uint256)' \
  0x857B0Cc84742B24458FA7632FC70AF7C478e54AE 120000000000000 \
  --with-gas-price 15000000
```

```bash
M4_SIGNER=0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F \
  ~/.foundry/bin/forge script script/DeployM4.s.sol:DeployM4 \
  --rpc-url https://lasna-rpc.rnk.dev/ \
  --sender 0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F \
  --sig 'configure(address,address,address,address,uint64,address)' \
  0x50F06f109762F5100678F3Ee48b01bd08fCef167 \
  0xDdAc9a747Cbd7108709Ca23445d3aF175eeDF5e8 \
  0xF3EB9c4bDD0cB5B538c8B9ccb6b81A7898798E81 \
  0x857B0Cc84742B24458FA7632FC70AF7C478e54AE \
  1000000 \
  0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F \
  --with-gas-price 200000000000
```

Observed calldata selectors: `depositTo(address)` = `0xb760faf9`; `configure(address,address,address,uint64)` in the contract = `0x174ae2cf` (the script function additionally takes the operator address). Observed nonces were `8`, `21`, and `8`, respectively. Any nonce, binding, balance, fee, or estimate change requires stopping and re-simulating.

## Future-only broadcast commands if separately authorized

Do not run these under the present authorization state. They are included only to make the approval request executable after explicit human authorization and refreshed simulations.

```bash
# 1. Lasna reserve
M4_SIGNER=0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F \
  ~/.foundry/bin/forge script script/DeployM4.s.sol:DeployM4 \
  --rpc-url https://lasna-rpc.rnk.dev/ \
  --sender 0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F \
  --account covenant-testnet --broadcast \
  --sig 'fund(address,uint256)' \
  0x50F06f109762F5100678F3Ee48b01bd08fCef167 750000000000000000 \
  --with-gas-price 200000000000
```

```bash
# 2. Base reserve
M4_SIGNER=0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F \
  ~/.foundry/bin/forge script script/DeployM4.s.sol:DeployM4 \
  --rpc-url https://sepolia.base.org \
  --sender 0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F \
  --account covenant-testnet --broadcast \
  --sig 'fund(address,uint256)' \
  0x857B0Cc84742B24458FA7632FC70AF7C478e54AE 120000000000000 \
  --with-gas-price 15000000 --priority-gas-price 1000000
```

```bash
# 3. Irreversible route initialization
M4_SIGNER=0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F \
  ~/.foundry/bin/forge script script/DeployM4.s.sol:DeployM4 \
  --rpc-url https://lasna-rpc.rnk.dev/ \
  --sender 0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F \
  --account covenant-testnet --broadcast \
  --sig 'configure(address,address,address,address,uint64,address)' \
  0x50F06f109762F5100678F3Ee48b01bd08fCef167 \
  0xDdAc9a747Cbd7108709Ca23445d3aF175eeDF5e8 \
  0xF3EB9c4bDD0cB5B538c8B9ccb6b81A7898798E81 \
  0x857B0Cc84742B24458FA7632FC70AF7C478e54AE \
  1000000 \
  0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F \
  --with-gas-price 200000000000
```

Before any broadcast, update `deployments/m4e2.stage5.pending.json` with a fresh snapshot, record Stage 5-specific `authorization.approved=true` with exact matching callback gas, reserves, ceilings and sequence, and run:

```bash
python3 script/check_m4_manifest.py deployments/m4e2.stage5.pending.json stage5-plan
```

Only after both reserve receipts are verified, set `verification.reservesVerifiedBeforeConfigure=true`, fill receipt hashes, leave `configurationReceipt=null` and both post-configuration flags `false`, and run this pre-configure authorization gate:

```bash
python3 script/check_m4_manifest.py deployments/m4e2.stage5.pending.json stage5-broadcast
```

After transaction 3, fill `configurationReceipt`, set both post-configuration flags to `true`, and run the same command again to validate the completed record before closing authorization. The validator accepts only a coherent pre-broadcast state or a fully verified completed state; it rejects an unverified outcome claim.

The validator reads no keys and performs no RPC calls or broadcasts. It rejects any missing/Stage 4 authorization, unapproved gas or reserves, missing ceilings, changed bindings/sequence, consumed authorization, or configuration before verified reserves. There are no bypass flags.

## Post-transaction gates and stopping conditions

- After transaction 1: receipt success; Lasna system `reserves(FinancialReactive)==750000000000000000`; `debt==0`; signer spend plus value within `770000000000000000`; nonce `8→9`.
- After transaction 2: receipt success; Base proxy `reserves(FinancialCallbackReceiver)==120000000000000`; `debt==0`; full signer spend including L1/operator fees within `130000000000000`; nonce `21→22`.
- Before transaction 3: both receipts, reserve readings, debt readings, balances and nonces must be re-checked. If either reserve is short, debt is nonzero, a receipt is missing, or a cap was exceeded, stop; do not configure.
- After transaction 3: receipt success; `active==true`; `operator`, `_SERVICE_PROVIDER`, `registry`, `manager`, `receiver`, and `callbackGas` exactly equal the approved values; reserve/debt unchanged; nonce `9→10`; exactly one subscription `(84532, registry, 0x63981ac04bbe88760011899ec4dc494562c83d96b77e2f6600b789802ef57994, 0xa65f96fc951c35ead38878e0f0b7a3c744a6f5ccc1476b313353ce31712313ad, same IGNORE, uint160(manager))` and no unexpected filters. Record `configurationReceipt` and verification flags.
- `FinancialReactive.configure` is irreversible for this deployment: `registry` cannot be reset and reuse requires `stop()`, which unsubscribes. Stop on any uncertain state, changed code/binding, existing filter, failed transaction, or nonce mismatch. Do not retry automatically.
- Failed callbacks are charged. If provider debt appears, stop; settlement through `pay()` requires receiver balance and separate authorization. Do not fund participants or providers under this request.
- FinancialReactive allows at most three attempts with a 60-second retry delay, but provider attempt behavior is not proven. Caps assume three reactive reactions and three destination attempts; exceeding them stops the operation and requires new analysis/authorization.
- A successful configuration request is not a callback, not a financial success, and not evidence of source finality. Stage 6 remains separately gated by finalized source policy, 3-of-4 attestation, collateral lock, and exact accounting verification.

## Remaining limitations

No live callback delivery, live forwarded-entry gas, live provider charge, live source finality, or live financial execution has been observed. Provider parameters and implementation can change. Gas and fee estimates are signer- and state-specific; Base L1/operator fees are variable. The unmodified fork covers one scenario only. These limitations are why the candidate remains unapproved and why this request asks for explicit ceilings and post-transaction gates rather than asserting readiness to broadcast.
