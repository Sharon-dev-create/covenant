# Covenant E2E-8C — Operator preflight

## Final verdict

E2E-8C PREFLIGHT NOT READY — SPECIFIC GATES UNRESOLVED

This is a read-only preflight record. No public transaction, signature, funding transfer, cMOCK mint, provider deposit, subscription change, retry, collateral operation, or credential-bearing RPC request was made. E2E-9 is not started.

## Scope and observation time

The investigation used the current repository, the existing public deployment records, and read-only JSON-RPC calls. The deployment/provider observations carried forward from the blocker investigation were captured on 2026-12-14 at approximately 15:44:32Z (latest block timestamps: Base and Unichain 15:44:33Z, Lasna 15:44:35Z). A fresh archive recheck was attempted at 2026-12-14T16:02:14Z; both public Unichain hostnames then failed DNS resolution from this execution environment. That transient transport failure is recorded rather than treated as a source comparison.

No private key, keystore password, archive credential, or credential-bearing URL is present in this document.

## Current public deployment snapshot

The following facts are the latest successful read-only observations carried forward from the blocker investigation; they are time-bound and must be re-read at the approval checkpoint:

| Network / route | Fact observed |
| --- | --- |
| Base Sepolia | Chain `84532`; latest official block `71,705,796`; manager runtime hash `0xb15816636f880a02935e8cf806b624778646d67346a77c233a86d9e39f2eedb0`; proxy implementation `0x49e4ac6954e39c006b0a31955a26a9655c7ce059`; official, publicnode, Tenderly and dRPC routes responded, with a small height skew. |
| Unichain Sepolia | Chain `1301`; latest official block `70,410,616`; collateral-vault runtime hash `0x5403b0445d1270d125ae86c25f4a6ca4daefd9ff1169a559e1aeb20c10f943c0`; proxy implementation `0xd00a7f9034337d900e68b20c0da45c3a4f1bf784`; official and publicnode matched at the observation. |
| Lasna | Chain `5318007`; latest RNK block `10,739,512`; FinancialReactive runtime hash `0xb503d92558c75f5a5a0a23fcb4e620b4ae5bfa28e607296640a063a52d135f89`; one matching active filter; no independently controlled second read source found. |
| Provider state | Base receiver reserve/debt `115253497800000/0` wei; Lasna system reserve/debt `727244000000000000/0` wei. |
| Route bindings | Reactive active; callback gas `1,000,000`; verifier paused `false`, signer epoch/policy `1/1`; current gas-price observations Base/Unichain/Lasna `6000000/1500000/100000000000` wei per gas. |

These observations establish a coherent planning baseline, not a fresh-run authorization or a guarantee that the endpoints remain available.

## Gate summary

| Gate | Result | Required disposition |
| --- | --- | --- |
| Deployment identity, bindings and route | **Pass for planning** | Re-pin at the operator checkpoint immediately before signing. |
| Unichain archive qualification | **Not qualified** | Operator must run the private archive comparison and return public results only. |
| Lasna read-source independence | **Unresolved** | Provide an independently controlled read source or explicitly accept single-source risk. |
| Fresh actors and funding | **Plan prepared; not approved** | Operator generates encrypted keystores privately and approves faucet funding. |
| Exact fresh calldata, simulation and fee quotes | **Unavailable** | Requires fresh public actor addresses, exact terms/signatures and responsive RPCs. |
| Exact per-transaction ceilings and total budget | **Not established** | Do not promote stale planning caps to authorization. |
| Negative checks | **Non-mutating by design** | Use only `eth_call`/`eth_estimateGas`; do not submit a negative transaction. |
| SEC-RISK-01 | **Unresolved** | Permissionless reporter remains an explicit security risk. |

Because the archive, Lasna-source decision, fresh calldata/fees and exact ceilings are outstanding, the live lifecycle is not safe to authorize.

## 1. Private fresh-actor checklist

The operator, in a private workstation directory outside this repository, should:

1. Create two new encrypted keystores using the operator-approved wallet tool, with passwords entered interactively. Never use a command-line password, shell history, CI secret, notebook, repository file, or chat transcript.
2. Name the keystores with opaque local labels (for example, `e2e8c-lender` and `e2e8c-borrower`) and set restrictive filesystem permissions. Do not copy keystores into `/home/topg/covenant`, `cache/`, `deployments/`, or an evidence bundle.
3. Unlock each keystore only in the private operator process, verify its derived public address, then close the process. Record addresses—not keys, seed phrases, passwords, or encrypted blobs—in a private operator manifest.
4. Confirm the lender and borrower addresses differ from the historical lender, historical borrower, root operator, all attestors and every residual agreement participant. Confirm Base and Unichain chain routing before any funding request.
5. Back up the encrypted keystores using the operator's existing secret-management procedure. The report must contain only the public addresses and a keystore identifier.
6. Before any broadcast, run the actor nonce/balance/code preflight from two approved Base sources and the approved Unichain sources. Any pending nonce, code at an actor address, chain mismatch or address collision is a stop.

No keystore was generated, unlocked or inspected for this document.

## 2. Testnet-only funding and cMOCK plan

The current root operator identity remains the deployment authority and is not disposable. Fresh participant actors are required for isolation. Faucet funding is preferred; a root transfer is a separate operator decision and is not implied here.

### Exact requested quantities

| Actor | Chain | Native testnet funding target | cMOCK mint | Expected use |
| --- | --- | ---: | ---: | --- |
| Fresh lender | Base Sepolia (84532) | `0.020000000000000000` ETH | `1,000,000,000` base units | Approve and deposit all lender liquidity; set commitment. |
| Fresh borrower | Base Sepolia (84532) | `0.020000000000000000` ETH | `200,100,000` base units | Registration, approval and exact repayment. |
| Fresh borrower | Unichain Sepolia (1301) | `0.020000000000000000` ETH | none | Bind and lock exactly `1,000,000,000,000,000` wei collateral plus gas. |

These are maximum faucet requests, not permission to fund now. The borrower cMOCK quantity is deliberately bounded: the repayment transaction must use the live `debtPreview` quote, and the run stops if the quote exceeds `200,100,000` base units. No cMOCK is minted in this preflight.

### Balance reconciliation

The private evidence bundle must capture pre-funding and post-funding balances and receipts. Expected arithmetic is:

- lender cMOCK: `0 + 1,000,000,000` after mint; `0` in the lender wallet and the baseline vault free balance plus `1,000,000,000` after the exact deposit;
- borrower cMOCK: `0 + 200,100,000` after mint; after repayment, `200,100,000 - D`, where `D` is the exact same-block `debtPreview` amount used in the approval and repayment;
- borrower Unichain native balance: pre-lock balance minus exactly `1e15` collateral and the measured lock fee;
- every native balance: pre-action balance minus the receipt-reconciled execution/data/provider fee; no unexplained delta is accepted.

The current residual baseline is cMOCK total supply `1,200,027,398`, vault free/reserved `1,000,001,141/0`, historical borrower balance/allowance `26,257/26,257`, and Unichain locked/released `2e15/0` wei. These values are not a reset and must be snapshotted again before a run.

## 3. Archive-source qualification

The required comparison target is the historical public lock evidence:

| Item | Expected public value |
| --- | --- |
| Chain | 1301 |
| Lock block | `69446849` |
| Block hash | `0xcb4951baf648f58caee51f17eb9a4c1ee63a9cf42a7b10312f632449c8bcaf8e` |
| Lock transaction | `0x339304681bc6b71dd36d4cc3d7ffb1b340ce85705930e6f27f9670f22fb5dcec` |
| Vault log index | `0` |
| Agreement | `0xeb989f85b80e2f0edf99d8535d8df2ad0a670711422c8182ef0b2d626bd6c4be` |
| Lot | `0x200d9563d336eab4253d1ff05e11e08dfadb70d62760b7b106f1fba84a8b8c1d` |
| Borrower | `0x18cd37c55cdc0f4e948aaaefc68b23f4a327a295` |
| Locked amount | `1,000,000,000,000,000` wei |

Qualification must query, from the official Unichain RPC and an independently controlled archive RPC, all of the following at the pinned block: chain ID and block hash; successful receipt, transaction/from/to and log index; lock event topics/data; `positions(lotId)`; `borrowers(agreementId)`; `lockAmounts(agreementId)`; and `positionId(agreementId)`. The results must match exactly and the block must be finalized or otherwise meet the operator's documented finality rule.

The repository's qualification script enforces these checks and rejects using the official source as its own archive. Existing records report that the official source contains the lock while the publicnode source historically returned a null receipt or pruned position at this old block. That is evidence of an archive limitation, not a qualified archive result. The private archive provider was not accessed here, and its credential-bearing endpoint is intentionally not named. The 16:02Z retry could not resolve either public hostname, so no fresh comparison is claimed.

**Archive result: NOT QUALIFIED.** The operator must return a redacted result containing provider label, chain/block/hash, receipt status, event match, position match, observation time and limitation statement—never the endpoint, API key or authorization header.

## 4. Lasna source limitation and decision

Lasna chain `5318007` currently has one observed RNK read source in this workspace. Its read-only configuration observations were coherent: FinancialReactive active, callback gas `1,000,000`, one matching active filter (UID `0x457a59d917b5614ca94aa8c8f891e20d`), provider debt zero, and reserve `727244000000000000` wei. These facts do not establish independent finality or delivery confirmation.

No independently controlled Lasna read source was identified. The operator must choose one of two explicit dispositions before approval:

- provide and qualify a second independently controlled Lasna read source for blocks, receipts, request/observation events and provider accounting; or
- sign an operator decision accepting single-source risk, acknowledging that a Lasna outage, reorg, provider omission or billing discrepancy cannot be independently disproved during the run. Acceptance does not waive the one-signal/no-manual-retry stop rule and does not resolve SEC-RISK-01.

Until that decision is recorded, the Lasna gate is unresolved.

## 5. Fresh transaction/calldata and fee regeneration

The existing `prepare_fresh_renewal.py` is intentionally fail-closed on the historical actor, private archive qualification, current nonces and current state. It cannot produce a fresh E2E-8C lifecycle because fresh actor addresses, agreement terms, signatures, source block, lot and deadlines do not exist yet. Running it with the historical manifest would create misleading evidence and was not attempted.

The last read-only gas-price observations were Base `6,000,000` wei/gas, Unichain `1,500,000` wei/gas and Lasna `100,000,000,000` wei/gas. They are observations, not current approvals. No exact fresh `eth_estimateGas`, calldata-size `getL1Fee`/`getL1FeeUpperBound`, operator-fee quote or provider charge can be certified until the operator supplies public fresh addresses/terms and the sources are responsive. Synthetic or historical signatures are not substitutes.

Consequently, exact current per-transaction ceilings and a total expenditure budget have **not** been established. The old Stage 6 setup envelope (`1,313,851,129,115,352` wei), signal reference (`25,000,000,000,000` wei), approval reference and repayment reference are retained only as superseded planning material. They must not be used for a broadcast. The operator must regenerate each ceiling as:

`gasLimit × approved max fee + exact L1 fee + exact operator/provider fee + explicitly approved contingency`,

with the resulting integer ceiling recorded per transaction and summed once (participant fees and the `1e15` collateral principal must not be double-counted). Any quote disagreement, unavailable fee oracle, or budget breach is a stop.

## 6. Chronological execution checklist (after approval only)

1. **Approval checkpoint:** operator signs the private actor/funding plan, archive result, Lasna-source decision, exact per-transaction ceilings, total budget, one-signal policy and stop procedure. Without this checkpoint, do not proceed.
2. Re-read chain IDs, finalized/pinned blocks, runtime and EIP-1967 implementation hashes, immutable bindings, route/filter, reserves/debts and actor latest/pending nonces from the approved sources.
3. Fund only the three exact faucet targets above and mint only the two exact cMOCK quantities. Reconcile every receipt and balance delta.
4. Lender approves the vault for exactly `1,000,000,000`, deposits exactly that amount, and sets the fresh agreement commitment. Reconcile allowance, wallet, free liquidity and commitment.
5. Produce fresh bilateral EIP-712 signatures with bounded deadlines and unused lender/borrower nonces. Simulate and register the new agreement; reconcile Draft terms and zero principal/reservation.
6. Bind the fresh agreement on Unichain and lock exactly `1e15` wei. Capture receipt, event, position, lot and balance evidence.
7. Wait for the agreed finality rule, complete the two-source archive comparison, collect the approved 3-of-4 attestation, simulate `acceptLock`, and submit once. Reconcile accepted evidence.
8. Refresh the oracle, simulate and activate once. Reconcile Active state, exact reservation and zero principal.
9. Simulate healthy/nonqualifying risk and require rejection. Set the approved distressed market state only after that negative check.
10. Submit exactly one `signal(agreementId)`. Do not resignal. Observe Lasna and Base callback evidence using the approved source policy; reconcile authenticated sender, disposition, draw, debt, principal and vault accounting.
11. Read the exact live `debtPreview`, approve exactly `D`, repay exactly `D`, and reconcile repayment events, closure, zero principal/interest, balances, allowance and lender free/reserved values.
12. Run only read-only negative checks: duplicate repayment, stale/expired draft, wrong deployment/chain, unauthorized callback sender, missing attestation, insufficient reservation and healthy-risk rejection.
13. Reconcile all sources and preserve the residual locked-collateral record. Do not claim reset, release or recovery.

## 7. One-signal and stop procedure

The policy is one source signal, one Reactive observation path and no manual retry. A pending request is not a failed request. If Lasna observation, callback request, callback delivery or destination state is pending beyond the operator timeout, preserve hashes, block numbers, provider lookups and current state; stop all further lifecycle actions. If any evidence is ambiguous, duplicated, attributed to the wrong agreement, missing authenticated sender data, or disagrees across sources, stop and request a new operator decision. No resignal, callback replay, provider top-up, subscription change, replacement transaction or collateral action is allowed under this preflight.

## 8. Negative checks and evidence

All negative checks are non-mutating: construct exact calldata, call `eth_call` at a pinned/latest block as appropriate, and use `eth_estimateGas` only to prove expected rejection/success boundaries. Do not use a wallet send, raw transaction, faucet, mint, `signal`, callback delivery or forced retry to demonstrate a negative. Existing local and contract tests cover duplicate repayment, invalid callback sender, missing attestation, stale state and nonqualifying risk; those tests are not fresh public evidence.

For each eventual approved broadcast, capture signer/address, nonce, target, value, decoded calldata, gas limit and all fee components, tx hash, receipt, block/hash/timestamp, logs, independent before/after state and source-provider labels. Archive evidence must be redacted to public results. Reconcile balances, allowances, vault free/reserved, manager principal/state, collateral position, Reactive observation/request, callback disposition, provider reserves/debts and final residual state.

## 9. Remaining risks

- `SEC-RISK-01` remains unresolved: `RiskSignalRegistry.signal` is permissionless and reporter identity is an operational policy, not on-chain authorization.
- cMOCK, DemoMarket and DemoOracle are simulated testnet components and do not establish production financial safety.
- Three-of-four attestors share one developer trust domain.
- Archive/finality independence and the Lasna single-source limitation remain open.
- Provider automatic redelivery and billing are not fully enforceable by the application.
- Collateral is lock-only; no release, recovery, liquidation or public reset exists.
- Public testnet state is residual and irreversible; isolation comes from fresh IDs and actors, not reset.

## Go/no-go recommendation

**No-go.** Do not authorize or begin the live lifecycle until the archive comparison is returned, the Lasna-source decision is signed, fresh public actor addresses are recorded privately, exact calldata/simulation/L1/operator/provider fee quotes are regenerated, exact per-transaction ceilings and a total budget are approved, and the one-signal stop procedure is acknowledged.
