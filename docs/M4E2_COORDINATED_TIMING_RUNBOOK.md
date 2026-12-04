# Coordinated execution timing and operator runbook

**Status: preparation only; not ready to sign.** No transaction in this runbook is an instruction to broadcast without the stated preflight and applicable authorization. Do not use the expired prior attestation or its signatures. The approved single renewal ceiling remains 200000000000000 wei, 4x L1 and 20% contingency; all other individual caps remain unchanged.

## Dependency and authorization analysis

- `DemoOracle.update(1000000000000)` is restricted to its fixed operator; it does not inspect agreement state or emit a Reactive `RiskSignaled` event. Activation and draw require a price at most 3600 seconds old. An update affects every agreement that uses this oracle, so check its intended shared scope. One additional update is authorized at this price, but the prior approved execution order placed it after renewal. Moving it before attestation is a sequencing change requiring explicit operator approval.
- `DemoMarket.setPosition(borrower,800000000,1000000000)` is restricted to its fixed operator and has no agreement or attestation dependency and no risk-signal event. While the agreement is Draft, `RiskSignalRegistry.signal` requires Active and rejects it; the healthy state is not eligible for a draw. Market state is shared by borrower, so check that no other live agreement/consumer is affected. Its one healthy setup is authorized in the existing post-activation sequence; moving it before attestation requires explicit operator approval.
- `DemoMarket.setPosition(borrower,800000000,840000000)` is also operator-only and does not itself signal, so while Draft it does not directly request a callback. However, once activation makes the agreement Active, the position immediately satisfies the risk predicate; anyone can call the permissionless registry and the manager's eligible draw path. Setting it before activation can therefore permit premature execution outside the intended controlled signal. Keep the explicitly authorized distressed transaction after activation; do not reorder it based on this analysis.
- Automatic provider redelivery cannot be capped by a local timing plan. No manual retry, resignal, extra draw or provider funding is authorized.

## Current evidence and blockers

The operator-assisted Alchemy and official Unichain source qualification reported finalized canonical lock block 69446849, hash 0xcb4951baf648f58caee51f17eb9a4c1ee63a9cf42a7b10312f632449c8bcaf8e, receipt 0x339304681bc6b71dd36d4cc3d7ffb1b340ce85705930e6f27f9670f22fb5dcec, log index 0, agreement 0xeb989f85b80f2e0edf99d8535d8df2ad0a670711422c8182ef0b2d626bd6c4be and lot 0x200d9563d336eab4253d1ff05e11e08dfadb70d62760b7b106f1fba84a8b8c1d. The operator identified Alchemy and Unichain as distinct providers; underlying infrastructure independence and consensus proofs are not established. Re-run `python3 script/qualify_collateral_archive.py` with the archive URL exported locally and reconcile its public output immediately before the eventual signing window. Never print or persist the endpoint.

At Base block 66982493, the root signer had latest/pending nonce 29/29 and 29353924903844884 wei. Existing Lasna/Base provider reserves were 750000000000000000/120000000000000 wei with zero provider debts; route active and configured callback gas 1000000. Lender free/reserved 1000000000/0 cMOCK, principal 0, agreement Draft. Recheck current implementation bindings, exact registry subscription, pending signal, positions, signer balance and provider debts immediately before execution. Attestors 1–3 availability and ability to sign promptly have not been confirmed.

Two independently read fee oracles at that block projected healthy and distressed market setup at 27866451181023 wei each under the 4x L1 and 20% allowance, above their unchanged 25000000000000 wei individual ceilings. Stop those transactions until fresh estimates fall within the existing caps or an explicit separate amendment is approved. Do not silently raise caps. The estimate uses synthetic unsigned bytes and is not an actual transaction fee.

The operator previously explicitly authorized disclosing the exact unsigned renewal transaction, including its three public committee signatures, only to `https://base-sepolia-rpc.publicnode.com` and `https://base-sepolia.gateway.tenderly.co` for read-only fee estimation. The earlier automatic approval review rejected a command because the script was not shown to exclude signature disclosure. Do not bypass a denied review. Before a future exact-byte quote, request the permitted approval with an auditable, visible implementation; send no secrets, no signed transaction, no unrelated files and no signature-bearing data to any other endpoint. If review is denied, stop. Same-block `getL1Fee(bytes)` and `getL1FeeUpperBound(uint256)` on those two providers must agree; calculate `ceil(1.2*(gasLimit*maxFee + 4*upperBound + operatorFee))` and check 200000000000000 wei and remaining aggregate. The 1139-byte size-only query is a useful preliminary bound, not a substitute for the required exact quote.

## Operator sequence — commands are gated

Set local public variables after all source, role, authorization, balance, fee and no-pending checks:

```bash
export PATH="$HOME/.foundry/bin:$PATH"
export BASE_RPC=https://base-sepolia-rpc.publicnode.com
export ROOT=0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F
export AGREEMENT=0xeb989f85b80f2e0edf99d8535d8df2ad0a670711422c8182ef0b2d626bd6c4be
export BORROWER=0x18cd37C55cDc0F4e948AAaEFC68B23F4a327a295
```

1. Before any pre-attestation rearrangement, obtain explicit authorization for the revised order and current per-transaction simulation/fee gates. If authorized and if the oracle is stale, exactly one previously authorized fresh-price update may be submitted; obtain `NONCE` from verified latest=pending before each command:

```bash
cast send 0xeBC6B76b9cA1dA2934D89e43bd72Ef0ba9258680 'update(uint256)' 1000000000000 --account covenant-testnet --from "$ROOT" --rpc-url "$BASE_RPC" --chain 84532 --nonce "$NONCE" --gas-limit 90000 --gas-price 15000000 --priority-gas-price 1000000
```

2. Only if reordered execution is explicitly approved, preflight and set the healthy position once while Draft. Check no unrelated use of the borrower/market, nonce, actual fees and the 25000000000000 wei individual ceiling. Verify receipt, 800e6 debt, 1000e6 collateral and not distressed. If the fee remains above the ceiling, stop; do not broadcast.

```bash
cast send 0x2e1DF1C633972B4C8e2d9148484f592A5b48e244 'setPosition(address,uint256,uint256)' "$BORROWER" 800000000 1000000000 --account covenant-testnet --from "$ROOT" --rpc-url "$BASE_RPC" --chain 84532 --nonce "$NONCE" --gas-limit 90000 --gas-price 15000000 --priority-gas-price 1000000
```

3. Reconcile finalized source from both approved independent sources, current verifier and committee, and all 1,200-second gates. Confirm all three signers and operator are present. Generate a fresh attestation only after all gates clear, using an audited fresh-source typed-data generation process; the previous `/tmp` helper embeds old snapshot assumptions and must not be blindly reused. New signature files must use Git-ignored `cache/` with `umask 077`. Existing previous attestation and signatures are superseded. The exact fresh typed-data path and calldata/hash are dynamic and must be produced and verified in the next live preflight; this document does not claim that generator/preflight is complete.
4. Verify three distinct signatures locally against the exact fresh digest, inspect current verifier state, construct exact unsigned transaction locally, get auto-approved exact two-provider fee quotes, run signer-specific local fork simulation, and reconcile latest/pending nonce. Only then, with a fresh verified `RENEWAL_SHA256`, submit the single approved renewal manually:

```bash
printf '%s  %s\n' "$RENEWAL_SHA256" cache/covenant-renewal-calldata | sha256sum --check --status && cast send 0x62932522aD51c7674EfdC6eEEd9ff34d2cC9c8bb --data "$(cat cache/covenant-renewal-calldata)" --account covenant-testnet --from "$ROOT" --rpc-url "$BASE_RPC" --chain 84532 --nonce "$NONCE" --gas-limit 550000 --gas-price 15000000 --priority-gas-price 1000000
```

5. Independently reconcile the renewal receipt and accepted digest/expiry. Verify oracle freshness and value; if it became stale after the one authorized update, a further update requires a separate authorization. Simulate activation and only then execute the already-authorized order 10:

```bash
cast send 0xF3EB9c4bDD0cB5B538c8B9ccb6b81A7898798E81 'activate(bytes32)' "$AGREEMENT" --account covenant-testnet --from "$ROOT" --rpc-url "$BASE_RPC" --chain 84532 --nonce "$NONCE" --gas-limit 300000 --gas-price 15000000 --priority-gas-price 1000000
```

6. Verify `AgreementActivated`, 700000000 free and 300000000 reserved. If healthy setup was not moved, run it now after separate preflight. Preflight the distressed setup under its unchanged individual cap; after confirmation of consent to financial signal and draw, execute once:

```bash
cast send 0x2e1DF1C633972B4C8e2d9148484f592A5b48e244 'setPosition(address,uint256,uint256)' "$BORROWER" 800000000 840000000 --account covenant-testnet --from "$ROOT" --rpc-url "$BASE_RPC" --chain 84532 --nonce "$NONCE" --gas-limit 90000 --gas-price 15000000 --priority-gas-price 1000000
```

7. Verify health 1.05, debt 800e6, evidence/price still valid, zero provider debt, sufficient reserve and callback scope. After live signal simulation and fee gates, submit one authorized signal:

```bash
cast send 0xDdAc9a747Cbd7108709Ca23445d3aF175eeDF5e8 'signal(bytes32)' "$AGREEMENT" --account covenant-testnet --from "$ROOT" --rpc-url "$BASE_RPC" --chain 84532 --nonce "$NONCE" --gas-limit 250000 --gas-price 15000000 --priority-gas-price 1000000
```

8. Capture source receipt and RiskSignaled; observe the Lasna event/request; require actual authenticated Base callback receipt and disposition. Verify manager principal 200e6, market debt 600e6, lender free/reserved 800e6/0, and zero provider debt. Callback request alone is not delivery. No manual retry or new signal is authorized. Reconcile nonce/receipt/state before ever considering a repeated command.

```bash
cast call 0xF3EB9c4bDD0cB5B538c8B9ccb6b81A7898798E81 'principal(bytes32)(uint256)' "$AGREEMENT" --rpc-url "$BASE_RPC"
cast call 0x2e1DF1C633972B4C8e2d9148484f592A5b48e244 'debt(address)(uint256)' "$BORROWER" --rpc-url "$BASE_RPC"
cast call 0x87B3E5Ca30C3CCdD6182539Ffff004dbA47F3865 'free(address)(uint256)' 0x7345d4b839b6567525268dc89d12301eb86ef6f6 --rpc-url "$BASE_RPC"
cast call 0x87B3E5Ca30C3CCdD6182539Ffff004dbA47F3865 'reserved(address)(uint256)' 0x7345d4b839b6567525268dc89d12301eb86ef6f6 --rpc-url "$BASE_RPC"
```

## Timing targets, not measured guarantees

Measured local-only pinned fork 66950570: synthetic committee, local signer substitutions and impersonated callback, full sequence passed, 3.79 seconds process wall time; Foundry suite reported 17.16 ms. This excludes public RPC variability, human signature entry, transaction inclusion, independent receipt reconciliation, Reactive observation, provider forwarding and actual callback. It cannot establish a live 1,200-second service level.

Proposed cumulative targets from attestation anchor: signatures by 180 s; exact preflight by 360 s; renewal receipt by 540 s; activation receipt by 690 s; distressed setup receipt by 810 s; actual Reactive callback and draw by 1110 s; final reconciliation by 1200 s. This allocates 600 seconds of contingency to the 1800-second validity limit. For each stage, do not start if remaining validity is less than that stage's remaining allocated targets plus the 600-second buffer. There is no hard Reactive-delivery latency guarantee, and attestor/operator availability is not confirmed. Thus 1,200-second live completion is an operational target, not yet defensible as a measured guarantee. A safe alternative is to pre-stage only explicitly approved oracle/healthy setup, gather operator/attestor availability and real non-financial latency observations within existing authorizations, then use a fresh short window with stop gates; any new measurement or alternate financial action requires its own authorization. If evidence expires before draw, stop and obtain a separately authorized renewal; repayment after an already successful draw does not require collateral verifier validity.

## Latest read-only fee refresh

At Base block 67022252, two-provider synthetic fee projections with 4x L1 and 20% contingency were renewal 102381878921453/200000000000000 wei; oracle 11020476552341/25000000000000; activation 14800476552341/30000000000000; healthy and distressed each 15624162533842/25000000000000; signal 13900476552341/25000000000000. These estimates all fit at this snapshot but are neither exact signed transaction quotations nor guarantees of future prices. Root nonce latest/pending 29/29 and balance 29353924903844884 wei; existing Lasna/Base reserves 750000000000000000/120000000000000 wei and debts zero. No transaction was broadcast.

The original isolated transport trials observed successful callbacks, but did not capture independent wall-clock delivery times or a meaningful latency distribution (`docs/TRANSPORT_VERIFICATION.md`, lines 86–98 and 123). They cannot validate a 1200-second bound for the first live financial callback. The earlier above-ceiling market estimates were transient at the latest snapshot, while all fee checks remain mandatory immediately before execution. The original gated-order and signer-availability questions remain pending; a generic continuation message does not establish that all three attestors are simultaneously available.

## Operator-approved revised ordering

The operator explicitly confirmed the three attestors and operator are available together, acknowledged the single operator trust domain, accepted residual timing uncertainty for one bounded attempt, and authorized the already-approved single oracle refresh followed by the already-approved healthy market setup before generating new attestation data. Existing individual and aggregate limits remain unchanged. This authorization does not allow distress before activation, extra updates, retries, funding or draws. The operator-provided Alchemy and official Unichain qualification output agreed on finalized block 69475601 and the exact lock receipt, event and historical locked position. The assistant did not access the archive endpoint; provider identity/independence relies on the operator confirmation and is not an independent consensus proof.

First setup transaction only: Base oracle update at 1000000000000, root nonce 29, no value, gas limit 90000 and price cap 15000000 wei. At block 67041922 its exact unsigned same-block two-provider L1 quote was 1092903603436 wei; 4x L1 plus 20% contingency projected 6865937296493 wei within the 25000000000000 wei individual ceiling. Read-only simulation passed, oracle runtime/operator matched, agreement Draft, current risk generation/observation and lifetime principal zero, provider debts zero. The `recovery-preattest-oracle` mode validates this limited action without marking activation ready. Do not use the prior `recovery-broadcast` gate to authorize activation while collateral evidence remains expired. The provider subscription registry refresh timed out; no financial signal may be released until its unique active route is rechecked. After the operator executes the oracle command, independently reconcile its receipt, actual L1/operator fees and oracle state before preparing healthy setup.

## Pre-attestation oracle receipt and healthy setup gate

The separately authorized oracle refresh was independently reconciled on Base: transaction 0x1772fbf0d072b6167d46d83422901056fb4c47bc6ebfa27762a89930fabe6273, nonce 29, block 67044761, status success, exact price 1000000000000, updatedAt 1796330821, actual execution plus L1 expenditure 797758986723 wei. The previous order-9 oracle receipt remains historical; this is the one separately authorized later update and no further refresh is authorized. The receipt is preserved separately from the original ordered 12-action history.

The authorized healthy setup is still unexecuted. Its exact root-sender call simulated at Base block 67047135 with gas estimate 67441; latest/pending root nonce 30/30. Both RPCs agree on 145-byte unsigned-size L1 upper bound 1176009247508 wei; with 4x L1, 90000 gas at 15000000 wei and 20% contingency, projected cost is 7264844388039 wei, below 25000000000000. The mock market runtime matches the verified deployment and its operator is root. Agreement remains Draft; no signal, Reactive observation or financial principal exists. Current oracle is fresh. `recovery-preattest-healthy` validates this action only; ordinary recovery activation remains held. Financial subscription-registry refresh timed out and is still required before any later risk signal.

## Verified post-setup signing window

The pre-attestation oracle refresh and healthy setup both executed once and were independently reconciled. Healthy setup transaction 0x5aec020ee0774717acfea7b49ca080d85e16ab7fa8a93772a85e2c19d8296b23, Base nonce 30, block 67047934, cost 1344168835438 wei including L1 fees. The market now has debt 800e6 and collateral 1000e6, health 1.25, not distressed; no risk signal, reactive observation or draw occurred. This is the same previously authorized healthy setup, executed early; do not repeat it after activation. Both provider debts remain zero. Financial subscription registry version 24940 verified one exact active route. At Base block 67049397, remaining 4x L1 plus 20% synthetic planning estimates fit all ceilings; root latest/pending nonce 31/31. The post-setup local fork rehearsal passed renewal, activation, distressed transition and simulated proxy callback draw; committee keys and callback were synthetic/impersonated, not live Reactive delivery.

The operator accepted residual timing risk for one bounded attempt and confirmed all three committee accounts and the operator are available together. Fresh attestation anchor 1796332505, expiry 1796334305 (2026-12-03 21:45:05 UTC). The precommitted 1200-second targets with 600-second contingency give latest target completions: signatures 21:18:05 UTC, exact preflight 21:21:05, renewal receipt 21:24:05, activation receipt 21:26:35, distressed receipt 21:28:35, actual callback/draw 21:33:35, final accounting 21:35:05. These are conservative operational stop points, not measured delivery guarantees. Stop before any next action if its remaining allocation plus the 600-second contingency no longer fits. Once the signal has been submitted, continue read-only monitoring even if evidence expires; no resignal or manual retry is authorized. Ordinary activation remains held until the renewal receipt and fresh verification.
