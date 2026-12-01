# M4-E.2 Stage 6 replacement-agreement recovery

**Preparation only — operator approval required. No transactions or live signatures are authorized or included.**

The recovery manifest is [m4e2.stage6.recovery.pending.json](../deployments/m4e2.stage6.recovery.pending.json). Its `authorized` value is `false`; it contains no signed transaction, signature, absolute replacement deadline or broadcast command. The only configured path is scoped `recovery-plan`, `recovery-broadcast` and `recovery-verify` validation in `script/check_m4_manifest.py`.

## Corrected deadline interpretation

The report's statement that the consent deadline could be in the past was wrong. `CreditManagerCore.register` rejects `terms.consentDeadline < now_`; therefore a past consent deadline is invalid, and equality is accepted. Registration additionally requires:

- `drawDeadline > now_`;
- `maturity > drawDeadline`;
- `maturity - drawDeadline <= MAX_TERM`, where `MAX_TERM == 365 days`.

The replacement preserves the existing cap, repayment, collateral amount, health, grace, policy and LTV parameters. It uses currently unused borrower/lender manager nonces `1`, consent `fresh Base signing anchor + 6 hours`, draw `anchor + 7 days`, and maturity `drawDeadline + 365 days`. The full relationship is within the implementation maximum. The anchor, absolute times, agreement ID, lot ID and both signatures remain dynamic and must be refreshed/derived later. Signing uses `lotId = 0`; registration submits `keccak256(abi.encode("LOT_V1",1301,collateralVault,newAgreementId))`.

Before a future register release, the validator requires at least four hours of consent and six days of draw window remaining. Before the irreversible lock, it requires at least 72 hours before draw expiry; attestation and activation recheck the draw window and stop if it has expired.

## Fresh read-only state

The original agreement is still `Draft`, but its draw deadline has passed. Its `300000000` commitment remains set and unreserved; the lender has `1000000000` free and `0` reserved. Its original `0x22d297…a1b6c3` collateral lot remains locked, and Unichain reports `1000000000000000` total locked. Nonce `0` is consumed in both manager role mappings; nonce `1` was observed unused in both. The Unichain borrower has `49790025499885` wei before the proposed top-up.

The eleven historic transaction hashes were retried against the approved Base Sepolia and Unichain Sepolia RPCs; each returned a successful receipt. Current signer/participant balances, nonces, gas prices, chain IDs and block timestamps are recorded in the recovery manifest. The observed Base and Unichain block timestamps were about 34 minutes ahead of the session wall clock. Future checks must use chain timestamps and resolve any clock discrepancy before approval.

Runtime code was read from the live RPC endpoints and compared with authoritative deployment evidence for the Base manager, vault, factories, token, verifier, oracle, market, adapter, registry and receiver; Unichain collateral vault; and Lasna Reactive contract. Their hashes match the corresponding Stage 1–5 deployment and receipt artifacts. The Base provider proxy's live code hash is recorded separately: its address and implementation binding match the Stage 5/Stage 1 evidence, but those artifacts do not record an authoritative runtime hash for that external proxy. Read-only getters confirm the Stage 5 Reactive route is active at `1000000` callback gas and that its registry, manager, receiver, operator, and registry/receiver manager/market bindings match the Stage 4/5 artifacts. This does not claim a fresh provider reserve/debt reconciliation; no provider action is proposed.

## Recovery transaction order

The exact chain, sender, target, function, arguments/derivations, native value, gas limit, L1 quote, 4x L1 allowance, zero operator fee and individual ceiling are itemized per transaction in the manifest.

| # | Chain / signer | Action | Why and required gate |
|---:|---|---|---|
| 1 | Base / root | `expireUnused(originalAgreementId)` | Close the expired, unused original Draft. Require its deadline has passed and read back Closed. |
| 2 | Base / lender | `setCommitment(originalAgreementId,0)` | Revoke old consent only after #1; no liquidity is reserved by the old Draft. |
| 3 | Unichain / root | Native transfer `1000000000000000` wei to borrower | Supply exactly one new lock amount; current borrower balance provides the separately budgeted lock fees. |
| 4 | Base / lender | `register(terms,borrowerSignature,lenderSignature)` | Create new bilateral Draft with fresh nonce/deadline checks. Both signatures must be newly obtained after separate approval. |
| 5 | Base / lender | `setCommitment(newAgreementId,300000000)` | Reuse existing lender cash; this is consent only, not a reservation. |
| 6 | Unichain / root | `bind(newAgreementId,borrower,1000000000000000)` | Bind the independently derived replacement lot. |
| 7 | Unichain / borrower | `lock(newAgreementId)` with exactly `1000000000000000` wei | Irreversible new lock; require at least 72 hours before draw expiry. Preserve the old locked lot. |
| 8 | Base / root | `acceptLock(attestation,threeSignatures)` | Accept finalized evidence only after reconciling the exact source receipt/log and three distinct current attestations. |
| 9 | Base / root | `update(1000000000000)` | Establish fresh oracle valuation after evidence acceptance. |
| 10 | Base / root | `activate(newAgreementId)` | Recheck draw time; requires Draft, evidence and fresh oracle. Reserves `300000000` from existing lender liquidity. |
| 11 | Base / root | `setPosition(borrower,800000000,1000000000)` | Healthy fixture precheck; must be verified before #12. |
| 12 | Base / root | `setPosition(borrower,800000000,840000000)` | Distressed fixture: expected health `1050000000000000000`, distressed true. No risk signal/callback follows. |

No mint, lender deposit, token approval, deployment, provider funding, Stage 5 configuration, old collateral transaction, draw, repayment, settlement, risk signal or callback is repeated or included.

## Expenditure authorization planning

Current observed gas prices were 6,000,000 wei/gas on Base and 1,500,000 on Unichain. Planning caps are 15,000,000 and 3,000,000 respectively (2.5x and 2x observed), with gas limits at least 30% above fresh estimates where available. Base/Unichain `getL1FeeUpperBound` quotes use current calldata-size upper bounds; every ceiling reserves **4x L1** and an additional **20%** fee headroom. Operator fee is estimated at zero. Exact quotes, signer simulations and gas limits must be refreshed before approval; register and attestation remain planning estimates until their future dynamic data exists.

| # | Gas estimate / limit | L1 upper bound × 4 (wei) | Value (wei) | Individual ceiling (wei) |
|---:|---:|---:|---:|---:|
| 1 | 57,788 / 80,000 | 223,064,220,541 × 4 | 0 | 2,510,708,258,597 |
| 2 | 56,383 / 80,000 | 223,064,220,541 × 4 | 0 | 2,510,708,258,597 |
| 3 | 21,000 / 30,000 | 222,238,767,985 × 4 | 1,000,000,000,000,000 | 1,001,174,746,086,328 |
| 4 | 465,588 / 650,000 | 1,806,391,680,014 × 4 | 0 | 20,370,680,064,068 |
| 5 | 73,187 / 100,000 | 223,064,220,541 × 4 | 0 | 2,870,708,258,597 |
| 6 | 69,563 / 100,000 | 247,419,309,353 × 4 | 0 | 1,547,612,684,895 |
| 7 | 139,983 / 200,000 | 222,238,767,985 × 4 | 1,000,000,000,000,000 | 1,001,786,746,086,328 |
| 8 | 400,000 / 550,000 | 2,166,516,595,546 × 4 | 0 | 20,299,279,658,621 |
| 9 | 67,885 / 90,000 | 223,064,220,541 × 4 | 0 | 2,690,708,258,597 |
| 10 | 200,000 / 300,000 | 223,064,220,541 × 4 | 0 | 6,470,708,258,597 |
| 11 | 67,441 / 90,000 | 248,338,288,985 × 4 | 0 | 2,812,023,787,128 |
| 12 | 67,441 / 90,000 | 248,338,288,985 × 4 | 0 | 2,812,023,787,128 |

The additional root ceiling is `1040317810779891` wei: Base `37595452008668`, Unichain `1002722358771223`, Lasna zero. Participant sub-allocations are Base lender `25752096581262` and Unichain borrower `1001786746086328` (including the lock value and `1786746086328` fee allowance). The root-to-borrower transfer is already in the root ceiling and is **not added again** to it.

Historical actual root outlay is `1262582396125928` wei; lender-paid fees are `7387493433933`; borrower-paid fees were `209974500115`. The non-duplicated historical root-plus-participant-fee aggregate is `1270179864059976` wei. The original permanent collateral principal `1000000000000000` is disclosed separately; adding the borrower's lock transfer again as root expenditure would double-count the funded principal. Gross sender transaction cashflows including that collateral lock are `2270179864059976` wei.

At the proposed ceilings, projected balances are Base root `29328686915146826`, Unichain root `7861884289999697`, Base lender `126860409984805`, and Unichain borrower `48003279413557` wei. The lender's existing `1000000000` liquidity becomes free `700000000` and reserved `300000000` only on activation.

## Historical authorization and validation

All eleven completed reconciliations, the original bilateral terms record, the original collateral evidence, the old authorization, the expenditure amendment, and original unexecuted orders 12–16 remain preserved. The old manifest is now formally blocked (`authorized=false`, superseded status); its nested approval evidence remains historical. The recovery manifest is also `authorized=false`. The validator refuses the old `stage6-broadcast` mode and refuses `recovery-broadcast` without new explicit operator approval. Receipt gates are strictly sequential; only the first unreceipted transaction can advance.

Four local Foundry recovery regression tests cover original closure/revocation, fresh nonces and derived lot, evidence-before-activation, and the full healthy/distressed final state. The Stage 5 routes are not deployed or changed by those local tests; the package's live read-only bindings and no-action scope protect that infrastructure. No principal is created and no risk/callback path is invoked.

Run the read-only preparation validation with:

```sh
python3 script/check_m4_manifest.py deployments/m4e2.stage6.recovery.pending.json recovery-plan
```

`recovery-broadcast` is expected to fail until a separate operator approval updates an independently reviewed recovery authorization. `recovery-verify` is expected to fail until all twelve real receipts and final state evidence are supplied. Neither validator mode signs or broadcasts transactions.

Validation completed: all 207 validator tests passed (196 existing plus 11 recovery controls), and all 208 Foundry tests passed (204 existing plus four recovery simulations). The recovery-plan validator passed; recovery-broadcast and the legacy stage6-broadcast remain blocked.
