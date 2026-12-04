# Covenant streamlined renewal-to-draw operator runbook

**The operator has approved one additional oracle refresh and a 900-second work / 900-second contingency timing policy.** This document itself does not authorize automatic signing or broadcasting. Fresh source qualification and the individual transaction preflight remain mandatory. No manual retry, resignal, additional draw, provider funding or automatic signing/broadcast is permitted. All transactions are performed manually, one at a time, only after receipt reconciliation and current nonce, state, simulation and expenditure gates.

## Current blockers and evidence

- The separately authorized pre-attestation oracle refresh and healthy market setup have both executed; never repeat either under their spent authorizations. At Base block 67170990, price was 1000000000000 but `updatedAt=1796330821`, more than 3600 seconds old. A **new** oracle refresh is required before activation/draw. Operator-authorized additional transaction: one `DemoOracle.update(1000000000000)`, Base root `0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F`, nonce 31 conditional on fresh latest/pending check, zero value, gas limit 90000, max fee 15000000 wei/gas, priority 1000000. Proposed ceiling **25000000000000 wei**, additional Base aggregate authorization from 505000000000000 to 530000000000000 wei and total aggregate from 1553000000000000 to 1578000000000000 wei. The operator explicitly authorized this transaction and the stated limits. At Base block 67171320 the exact synthetic unsigned update simulated at 30515 gas; two providers agreed on 185316213 wei L1 upper bound and operator fee zero; 4x L1 and 20% headroom gave 1620889517823 wei, below the proposed ceiling. Recheck all values before any later action.
- Agreement `0xeb989f85b80f2e0edf99d8535d8df2ad0a670711422c8182ef0b2d626bd6c4be` remains Draft; mock market debt 800e6 and health 1.25, not distressed; lender free/reserved 1000e6/0, manager principal zero, risk generation zero. Root latest/pending nonce 31/31 and balance 29351782976022723 wei. Verifier is unpaused/conflict-free, epoch/policy 1/1, but accepted evidence expired and `verify` is false.
- Latest public reads show active financial Reactive route, Lasna reserve 0.75 lREACT, Base callback reserve 0.00012 ETH, both provider debts zero. Exact current registry filter UID `0x457a59d917b5614ca94aa8c8f891e20d` is active and unique, version 25184. Provider thresholds are monitoring thresholds, not enforceable on-chain caps.
- Official Unichain currently returns the successful canonical finalized lock receipt and block hash. The last separate Alchemy archive qualification was operator-reported, not directly accessed by the assistant; rerun `python3 script/qualify_collateral_archive.py` in the operator terminal with `UNICHAIN_ARCHIVE_RPC_URL` already exported. Never print or send the credential. Confirm canonical hash, receipt/log, historical position and provider policy on both sources before new signatures.
- At the prior attempt, typed-data file mtime was 2026-12-03 21:16:21 UTC, first signature file 21:25:43, third 21:26:23. Same-host file mtimes imply about 562 seconds until the first file appeared and about 40 seconds between first and third file writes; they do not identify whether the wait was operator availability, agent processing, communication, or file timestamp differences. Base block timestamps showed 743 seconds elapsed from the attestation anchor to timing check. Cross-chain/host clocks cannot be equated precisely. Per-step generation, verification, RPC, validator and communication timing within that attempt was not logged; do not invent a breakdown. A separate synthetic pinned fork process took 3.79 seconds wall time and the suite approximately 17 ms; that is not live timing. Existing live transport trials do not capture independent wall-clock callback delivery latency.

## Required fresh session gates before starting the expiry clock

1. The additional oracle refresh and exact ceiling/aggregate adjustment are approved. The operator confirmed all three attestors are ready for an uninterrupted session. Securely rotate any archive API credential previously exposed in conversation.
2. Requalify both source providers, verify canonical finalized event and exact historical lock; validate the provider policy without sharing URLs. Confirm chain IDs, immutable verifier/manager/source bindings, unique current committee epoch/policy, no pause/conflict, Draft, unchanged healthy position, no signal/observation/principal, signer latest=pending, sufficient balance, zero provider debts, sufficient provider reserves, unique active subscription and callback gas. Verify all individual and aggregate caps on fresh two-provider same-block fee estimates.
3. After the fresh-source qualification and strict oracle-only preflight pass, manually execute the extra oracle update before fresh attestation. Verify exact successful receipt, actual gas/L1/operator costs and price/update timestamp. No further refresh is authorized. Renewed oracle must remain fresh through live draw; if stale again, stop.
After fresh source qualification and fresh oracle-only preflight, this is the **new** refresh command, not a retry of either completed oracle transaction. Set `NONCE` only from fresh matching latest/pending reads; the last observed value was 31:

```bash
"$HOME/.foundry/bin/cast" send 0xeBC6B76b9cA1dA2934D89e43bd72Ef0ba9258680 'update(uint256)' 1000000000000 --account covenant-testnet --from 0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F --rpc-url https://base-sepolia-rpc.publicnode.com --chain 84532 --nonce "$NONCE" --gas-limit 90000 --gas-price 15000000 --priority-gas-price 1000000
```

4. Complete validator tests, exact calldata construction procedure, fee oracle approval workflow and all provider monitoring preparation before generating fresh typed data. The exact renewal signature-bearing unsigned payload may be disclosed only to the explicitly approved Base publicnode and Tenderly RPCs for read-only fee estimation. It contains no private keys. Respect the automatic approval system; do not bypass a denied action. If review denies the quote, stop. The earlier denial concerned a script that could not be proven to avoid transmission; the user subsequently explicitly authorized this restricted disclosure, but any new approval decision still controls.
5. Confirm fresh signing generation uses the same finalized event/facts, current epoch/policy/domain and maximum `expiresAt <= current Base timestamp + 1800`; do not rely on an old helper's snapshots. Verify local digest against deployed verifier and independently encoded EIP-712, no conflict, same agreement/lot. Generate the data only when the operator confirms a continuous session and the agreed timing policy is in force.

## Grouped manual signing workflow

Set the fresh, preflight-verified typed-data path in `ATTESTATION_FILE`, and verify it is the newly generated file. The following are **manual** keystore operations and must not be executed by the assistant. They use separate Git-ignored files and stop on failure:

```bash
cd ~/covenant
umask 077
"$HOME/.foundry/bin/cast" wallet sign --data --from-file "$ATTESTATION_FILE" --account covenant-testnet > cache/covenant-live-attestor-1.sig &&
"$HOME/.foundry/bin/cast" wallet sign --data --from-file "$ATTESTATION_FILE" --account covenant-attestor-2 > cache/covenant-live-attestor-2.sig &&
"$HOME/.foundry/bin/cast" wallet sign --data --from-file "$ATTESTATION_FILE" --account covenant-attestor-3 > cache/covenant-live-attestor-3.sig
```

Immediately verify locally without printing signature bytes. The following checks exact typed data, 600 mode and three expected signers; report only pass/fail. These files are never uploaded as files, committed or posted:

```bash
python3 - <<'PY'
import os, subprocess
p=os.environ['ATTESTATION_FILE']; c=os.path.expanduser('~/.foundry/bin/cast')
a=['0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F','0x6F4AE62FeE718db67652500807886052e98eA422','0xAc1a3B8c98883e8F1D5e014e547cc0E109Ead4c9']
for i,addr in enumerate(a,1):
 f=f'cache/covenant-live-attestor-{i}.sig'; assert os.stat(f).st_mode & 0o777 == 0o600
 sig=open(f).read().strip(); q=subprocess.run([c,'wallet','verify','--data','--from-file','--address',addr,p,sig],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 assert q.returncode==0, f'attestor {i} verification failed'
print('Three distinct expected attestors verified locally.')
PY
```

The prepared `python3 script/prepare_fresh_renewal.py` requalifies both source providers, verifies the reconciled additional oracle receipt and live state, checks an independent same-block preliminary fee bound, and computes the typed-data digest independently against the deployed verifier. It requires `UNICHAIN_ARCHIVE_RPC_URL` in the operator process and refuses to overwrite existing output. Run it only after the oracle receipt is recorded as verified and all readiness gates pass; its output path is `cache/covenant-live-renewal.attestation.json`. After the three signatures, `python3 script/build_unsigned_renewal.py` verifies them locally and creates the exact calldata and unsigned transaction in Git-ignored cache, without any RPC or broadcast. The exact byte fee quote remains subject to automatic approval and must go only to the two approved providers.

## Manual transactions after each gate

Use public variables after setting them from independently verified fresh preflight output; do not assume a historical nonce or hash:

```bash
export BASE_RPC=https://base-sepolia-rpc.publicnode.com
export ROOT=0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F
export BORROWER=0x18cd37C55cDc0F4e948AAaEFC68B23F4a327a295
export AGREEMENT=0xeb989f85b80f2e0edf99d8535d8df2ad0a670711422c8182ef0b2d626bd6c4be
```

For each transaction, set `NONCE` only after verifying latest and pending match; verify no action already occurred. Build `cache/covenant-live-renewal.calldata` locally from the fresh attestation and signatures, then set `RENEWAL_SHA256` from independently verified preflight. After exact signer-specific local simulation, approval-gated exact fee estimates, and the relevant expiry/time budget:

```bash
printf '%s  %s\n' "$RENEWAL_SHA256" cache/covenant-live-renewal.calldata | sha256sum --check --status && "$HOME/.foundry/bin/cast" send 0x62932522aD51c7674EfdC6eEEd9ff34d2cC9c8bb --data "$(cat cache/covenant-live-renewal.calldata)" --account covenant-testnet --from "$ROOT" --rpc-url "$BASE_RPC" --chain 84532 --nonce "$NONCE" --gas-limit 550000 --gas-price 15000000 --priority-gas-price 1000000
```

Reconcile the renewal receipt and current verifier `verify` before fresh activation simulation and fee checks; then only if authorized and within the renewed window:

```bash
"$HOME/.foundry/bin/cast" send 0xF3EB9c4bDD0cB5B538c8B9ccb6b81A7898798E81 'activate(bytes32)' "$AGREEMENT" --account covenant-testnet --from "$ROOT" --rpc-url "$BASE_RPC" --chain 84532 --nonce "$NONCE" --gas-limit 300000 --gas-price 15000000 --priority-gas-price 1000000
```

Verify activation receipt and lender free/reserved 700e6/300e6. The healthy setup has already executed; **do not repeat it**. After fresh market, risk, fee and nonce checks, set the previously authorized distressed fixture once:

```bash
"$HOME/.foundry/bin/cast" send 0x2e1DF1C633972B4C8e2d9148484f592A5b48e244 'setPosition(address,uint256,uint256)' "$BORROWER" 800000000 840000000 --account covenant-testnet --from "$ROOT" --rpc-url "$BASE_RPC" --chain 84532 --nonce "$NONCE" --gas-limit 90000 --gas-price 15000000 --priority-gas-price 1000000
```

Verify receipt, debt 800e6 and health 1.05; ensure evidence and oracle will be valid through callback and no premature draw/signal exists. Then, after exact signal preflight and fee/provider checks, submit the single authorized signal:

```bash
"$HOME/.foundry/bin/cast" send 0xDdAc9a747Cbd7108709Ca23445d3aF175eeDF5e8 'signal(bytes32)' "$AGREEMENT" --account covenant-testnet --from "$ROOT" --rpc-url "$BASE_RPC" --chain 84532 --nonce "$NONCE" --gas-limit 250000 --gas-price 15000000 --priority-gas-price 1000000
```

For each completed manual transaction set its actual `TX` and run `cast receipt "$TX" --json --rpc-url "$BASE_RPC"`; independently reconcile chain, sender, nonce, calldata, status, events, actual execution/L1/operator fees, and exact state before the next command. If output is lost, reconcile nonce, receipts and state; never blindly repeat.

After a signal, continue read-only observation even if attestation subsequently expires. Do not resignal or manually retry. Correlate the source `RiskSignaled` receipt/log, Lasna financial observation/request, actual Base callback receipt and receiver disposition. Use block-bounded logs and known source block variables, then query financial accounting:

```bash
"$HOME/.foundry/bin/cast" logs --from-block "$LASNA_FROM" --address 0x50F06f109762F5100678F3Ee48b01bd08fCef167 --rpc-url https://lasna-rpc.rnk.dev/
"$HOME/.foundry/bin/cast" logs --from-block "$BASE_FROM" --address 0x857B0Cc84742B24458FA7632FC70AF7C478e54AE --rpc-url "$BASE_RPC"
"$HOME/.foundry/bin/cast" call 0xF3EB9c4bDD0cB5B538c8B9ccb6b81A7898798E81 'principal(bytes32)(uint256)' "$AGREEMENT" --rpc-url "$BASE_RPC"
"$HOME/.foundry/bin/cast" call 0x2e1DF1C633972B4C8e2d9148484f592A5b48e244 'debt(address)(uint256)' "$BORROWER" --rpc-url "$BASE_RPC"
"$HOME/.foundry/bin/cast" call 0x87B3E5Ca30C3CCdD6182539Ffff004dbA47F3865 'free(address)(uint256)' 0x7345d4b839b6567525268dc89d12301eb86ef6f6 --rpc-url "$BASE_RPC"
"$HOME/.foundry/bin/cast" call 0x87B3E5Ca30C3CCdD6182539Ffff004dbA47F3865 'reserved(address)(uint256)' 0x7345d4b839b6567525268dc89d12301eb86ef6f6 --rpc-url "$BASE_RPC"
```

Require actual callback and financial execution evidence; a successful source signal or callback request is not a draw. Expected post-draw principal 200e6, mock debt 600e6, free liquidity 800e6, reserved zero; confirm debt/reserve charges and expiry. Stop on inconsistent state, nonzero provider debt, exhausted monitoring thresholds, nonce drift, missing receipt, insufficient expiry, stale oracle or a fee cap breach.

## Approved timing targets — not proven

Contract requires `block.timestamp < expiresAt` during activation and draw. The operator explicitly approved a 900-second work target and 900-second contingency without treating them as live delivery guarantees. There is no measured live callback latency distribution. The planned allocations are: grouped signing 120; local verification/exact quote/fork preflight 120; renewal inclusion/receipt 120; activation inclusion/receipt 120; distressed setup/receipt 120; signal plus callback 240; final accounting 60. Timeboxes are operator-approved targets, not measured guarantees. Abort before the next broadcast if its remaining stages and the approved contingency do not fit; after signal, only read-only monitoring continues even after expiry. This proposal does not authorize extra retries or spending.

## Truthful submission fallback

The deployment manifests and receipts establish testnet financial contracts and a finalized lock; Stage 4 and 5 transport records establish isolated live authenticated transport and controlled recovery/replay. The financial subscription is configured, and the mock position is currently healthy on Base. The pinned local fork shows the modeled renewal-to-draw path with synthetic committee and impersonated callback, not actual live financial callback delivery. The frontend README describes a demonstration mode, separate live testnet reads, wallet connection, activity and unsigned drafts; no current interactive frontend test was performed for this report. cMOCK, oracle valuation and external lending market are simulations. Do not claim an Active agreement, actual live financial callback or draw until receipts and ledger state prove them.

## Final oracle-only preflight

The operator confirmed the current uninterrupted session, renewed the explicit two-provider signature-bearing fee-disclosure scope subject to automatic approval, and supplied passing fresh Alchemy/official source qualification at finalized block 69504211. At Base block 67182476, the additional oracle update at nonce 31 simulated successfully; two providers agreed on an unsigned-transaction L1 upper bound of 59180278 wei and zero operator fee. The four-times-L1, 20%-contingency projection was 1620284065335 wei against the authorized 25000000000000 wei ceiling. Provider reserves/debts, healthy Draft state and unique financial subscription version 25208 were verified. `recovery-additional-oracle` validates this action only. After receipt, reconcile actual calldata, cost and state before recording it verified; only then may the fresh-source generator run. No new live attestation has been generated.
