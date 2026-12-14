# Covenant — E2E-8 blocker-resolution investigation

## Final verdict

**E2E-8 BLOCKERS UNRESOLVED — SPECIFIC REMEDIATION REQUIRED**

This is a read-only preflight and planning record. No public transaction, wallet signature, funding transfer, collateral operation, subscription change, retry, provider deposit, or credential-bearing RPC request was performed. The live run remains gated on explicit operator approval.

## Observation window and RPC timeout diagnosis

Current public observations below were collected on 2026-12-14. The latest block timestamps returned by the official endpoints were Base `1797263073`, Unichain `1797263073`, and Lasna `1797263075`, corresponding to approximately `2026-12-14T15:44:33Z`, `15:44:33Z`, and `15:44:35Z` UTC. The client-side observation time was `2026-12-14T15:44:32Z`.

The timeout in the previous E2E-8 report was not an on-chain rejection. It had two transport causes:

1. Node/undici attempted direct dual-stack connections to the publicnode hostname; the IPv6 path returned `ENETUNREACH`/connect timeout while the IPv4 path was reachable.
2. The first probes to the official Base, Unichain and Lasna hostnames experienced transient DNS resolution timeouts. Repeating the same JSON-RPC `eth_chainId` request over IPv4 succeeded with HTTP 200 responses.

The responsive sources and mitigation are therefore:

| Network | Responsive sources in this investigation | Current mitigation |
| --- | --- | --- |
| Base Sepolia | `sepolia.base.org`, `base-sepolia-rpc.publicnode.com`, `base-sepolia.gateway.tenderly.co`, `base-sepolia.drpc.org` | Use an IPv4-capable Foundry/HTTP transport with bounded timeout and endpoint failover; compare chain/code before any run. |
| Unichain Sepolia | `sepolia.unichain.org`, `unichain-sepolia-rpc.publicnode.com` | Use both sources for source receipt/finality comparison; fail closed on disagreement. |
| Lasna | `lasna-rpc.rnk.dev/` | The configured RNK endpoint responded, but no second independent Lasna RPC source was identified in the repository. Treat Lasna provider reads as single-source until separately accepted. |

The application’s historical configuration remains unchanged. This was an operational network-path diagnosis, not a reason to weaken RPC validation or add a new signing route.

## Current deployment and provider facts

### Chain freshness

| Source | Chain ID | Latest block at observation | Latest block hash |
| --- | ---: | ---: | --- |
| Base official | 84532 | 71,705,796 | `0xac4c2879c0efbf29a880736268f6afbf68c8a88aea84ca55d485c46278ed1084` |
| Base publicnode | 84532 | 71,705,779 | independently responsive; height was 17 blocks behind the official response |
| Base Tenderly | 84532 | 71,705,844 | independently responsive |
| Base dRPC | 84532 | 71,705,860 | independently responsive |
| Unichain official | 1301 | 70,410,616 | `0x8f765c825462c110a2751ae286fa602f6d65e731378595e1366d12ce021efd52` |
| Unichain publicnode | 1301 | 70,410,616 | matched official height in the observation |
| Lasna RNK | 5318007 | 10,739,512 | `0x3de18690d9de59c6d6927969088724f900cee54ee7cf8b93195081f4dc8b2b04` |

The small Base height skew is a freshness issue to handle with a pinned block, not evidence of a deployment mismatch. A run must use one agreed observation block per chain and recheck the numbered block/hash before signing any collateral attestation.

### Runtime code and proxy implementation

Runtime code was read from the documented addresses. The selected hashes match the checked-in artifacts and the earlier handoff; Base manager/proxy hashes also matched across official, publicnode and Tenderly, and the Unichain vault hash matched official and publicnode.

| Address | Runtime bytes | Runtime hash |
| --- | ---: | --- |
| Base DemoToken `0xC801…DF3e9` | 1,643 | `0xc07a8af57b1ab30f5903e1348b2712f035d2cf3e18fbe808252d5cf0f1f09ba9` |
| Base DemoOracle `0xeBC6…8680` | 676 | `0x6c06c05b4b117a146140b74ef9678100653172d7b8546606ee9a5a31d429e52e` |
| Base DemoMarket `0x2e1D…e244` | 1,357 | `0x8eedb99eb7ed89d9b77469ab149c4a8ca8dd671df541801aa9c13454b50eb836` |
| Base manager `0xF3EB…8E81` | 18,185 | `0xb15816636f880a02935e8cf806b624778646d67346a77c233a86d9e39f2eedb0` |
| Base liquidity vault `0x87B3…3865` | 7,127 | `0x6ff13cdb7d603060ccd21c0d75de1ea7e01636a1cbb6cb39dc96876bf64cffc4` |
| Base registry `0xDdAc…F5e8` | 3,624 | `0xf7f8b9604e4bf16f3230a0fc229d28e53ff6d961fcd15c88baa47907401c20e0` |
| Base callback receiver `0x857B…54AE` | 4,962 | `0xa8ea8204a8b162d634eb03097ebe341fa2b2d12759292561f44f834f73eb9ee2` |
| Base callback proxy `0x476F…3585` | 218 | `0xe9180319ff981b2d5933544a0ae074e451a6e82a7e1da45c1452539e15338f52` |
| Unichain collateral vault `0x21AB…6954` | 1,783 | `0x5403b0445d1270d125ae86c25f4a6ca4daefd9ff1169a559e1aeb20c10f943c0` |
| Unichain callback proxy `0x775c…66C1` | 218 | `0xe9180319ff981b2d5933544a0ae074e451a6e82a7e1da45c1452539e15338f52` |
| Lasna FinancialReactive `0x50F0…f167` | 5,460 | `0xb503d92558c75f5a5a0a23fcb4e620b4ae5bfa28e607296640a063a52d135f89` |
| Lasna system `0x8888…8888` | 239 | `0xcd91126ed666997bcf1522fd3f502aea129c440b353b8a8f3aa73636938010ad` |

The EIP-1967 implementation slots currently resolve to:

- Base proxy implementation `0x49e4ac6954e39c006b0a31955a26a9655c7ce059`, 8,953 bytes, hash `0x58346a43df5dfbbb297192e5cebf1617cdef9eade8463ae8896d481819649858`.
- Unichain proxy implementation `0xd00a7f9034337d900e68b20c0da45c3a4f1bf784`, 8,953 bytes, with the same implementation hash.

### Binding and Reactive route

Read-only getters currently agree:

| Binding | Current value |
| --- | --- |
| FinancialReactive active | `true` |
| Callback gas | `1,000,000` |
| Reactive operator | `0xb108…7B0F` |
| Reactive service provider | `0x8888…8888` |
| Registry / manager / receiver | `0xDdAc…F5e8` / `0xF3EB…8E81` / `0x857B…54AE` |
| Receiver reactive / manager / registry | same FinancialReactive / manager / registry |
| Verifier source vault / manager | Unichain collateral vault / Base manager |
| Verifier epoch / policy / paused | `1` / `1` / `false` |
| Reactive max attempts / retry delay | `3` / `60` seconds |

The current Lasna `rnk_getFilters` response was version `32560`. It contains exactly one matching active financial filter: UID `0x457a59d917b5614ca94aa8c8f891e20d`, source chain `84532`, source registry `0xDdAc…F5e8`, `RiskSignaled` topic `0x63981ac0…f57994`, manager topic, and active subscriber `0x50F0…f167`. This confirms configuration, not delivery or finality.

Provider reads at the observation were:

| Provider | Reserve | Debt | Coefficient / extra gas / max charge gas |
| --- | ---: | ---: | --- |
| Base proxy for FinancialCallbackReceiver | `115253497800000` wei | `0` | `1100 / 80000 / 50000` |
| Lasna system for FinancialReactive | `727244000000000000` wei | `0` | `1000 / 100000 / 50000` from the current RNK configuration |

## Safe actor and funding plan

The historical root operator is not a disposable actor: deployment bindings make it the token, oracle, market, collateral-binder, Reactive operator and attestation-governance identity. It must remain in an encrypted Foundry keystore under operator control and must never be copied, unlocked or logged by this investigation.

For an approved run, generate fresh lender and borrower keypairs in encrypted Foundry keystores outside the repository. Record only their public addresses in a private operator manifest. Do not reuse the historical lender/borrower for the new agreement: their nonce and balance history is residual and the borrower’s existing collateral is already locked.

Funding is testnet-only and must be performed by the operator after approval:

- Obtain Base Sepolia ETH from a faucet for the root operator, fresh lender and fresh borrower; obtain Unichain Sepolia ETH for the fresh borrower. The collateral value is test ETH and is permanently locked by contract design.
- Use the existing token-authority role to mint only bounded cMOCK inventory: `1,000,000,000` base units to the lender and a bounded repayment inventory (for example `200,100,000` base units) to the borrower. The repayment amount remains the live `debtPreview` result, not a precomputed promise.
- Do not fund or reconfigure Lasna during the run unless the preflight reserve gate fails and a separately approved provider-funding action exists. The current reserve/debt reads pass the proposed operational thresholds.
- Keep faucet receipts, funding transaction hashes and actor addresses in the private operator evidence bundle; publish no key material or credential-bearing URL.

## Fresh agreement versus fresh deployment

A fresh agreement on the current deployment is sufficient for this verification, subject to the final preflight. A new deployment is not presently justified: runtime hashes, immutable bindings, proxy implementations, active route, filter UID and provider reserves are coherent across current reads and independent RPC sources. A fresh deployment would require additional deployer funding, new code/constructor evidence, a new Reactive subscription and a separate authorization scope.

The fresh agreement must use new lender/borrower addresses, fresh unused manager nonces, a new `agreementId`, a new derived collateral lot and new EIP-712 signatures. Historical records remain untouched. If any current code hash, proxy implementation, binding, route filter, provider reserve/debt or source-finality check changes, stop and switch to a separately reviewed fresh deployment plan.

## Residual public testnet state

The following is a current read-only inventory; it is not a reset claim:

| State | Current observation |
| --- | --- |
| Base vault total free / reserved | `1,000,001,141` / `0` cMOCK base units |
| Historical lender free / reserved | `1,000,001,141` / `0`; historical lender cMOCK balance `0` |
| cMOCK total supply | `1,200,027,398` base units |
| Historical borrower cMOCK / vault allowance | `26,257` / `26,257` base units |
| Manager lifetime principal created | `200,000,000` base units |
| Historical agreement `0xeb989f…c4be` | Archived evidence says it was closed; current `agreement()` is all-zero, so it is not a usable live agreement. Its stale reservation ID resolves to a zero reservation record. |
| Current Draft `0x4d42b6…a8239` | Borrower `0x18cd…a295`, lender `0x7345…6f6`, commitment `300,000,000`, principal `0`; draw deadline `1796100726` is expired relative to the current chain timestamp. Do not reuse. |
| Current Draft collateral | Lot `0x22d297…1b6c3`, borrower position locked for `1,000,000,000,000,000` wei; no release path. |
| Unichain total locked / released | `2,000,000,000,000,000` / `0` wei. At least one additional historical locked lot remains beyond the queried current Draft. |
| Root latest nonces | Base `36`, Unichain `9`; re-read latest and pending immediately before any approved action. |
| Historical participant latest nonces | lender Base `7`; borrower Base `3`, Unichain `2`; these are not used as the fresh actors. |

The residual state proves why public reset is impossible. The fresh run must be identified by a new agreement, fresh actors and a complete before/after snapshot, not by expecting old state to disappear.

## Proposed complete lifecycle sequence

Every row is sequential: receipt, decoded calldata, expected event and independent state reads must pass before the next row. The sequence stops at the first mismatch.

1. Read chain IDs, pinned deployment code/implementation hashes, immutable bindings, route/filter, provider reserves/debts, actor balances and latest/pending nonces from two approved sources where available.
2. Fund fresh Base/Unichain actors with test ETH and mint bounded cMOCK inventory; reconcile each funding receipt and balance delta.
3. Fresh lender approval to the liquidity vault, then exact lender deposit; verify allowance consumption and vault free liquidity.
4. Fresh borrower/lender Covenant v3 EIP-712 signatures and manager registration with fresh nonces/deadlines; verify `AgreementRegistered` and Draft terms.
5. Lender `setCommitment`; verify consent recorded while reservation remains zero.
6. Binder `bind` on Unichain, then borrower `lock` with exactly `1e15` wei; capture `CollateralLocked`, lot, position and balance deltas.
7. Obtain finalized source evidence from official Unichain plus the operator-approved independent archive source. Only then collect three current 3-of-4 attestation signatures and submit `acceptLock`.
8. Refresh the oracle, verify freshness, then activate the Draft; verify `AgreementActivated`, exact `300,000,000` reservation and zero principal.
9. Set healthy market state and verify nonqualifying risk rejection by read-only simulation. Set the final distressed market state only after activation and verify the risk predicate.
10. Submit exactly one `signal(agreementId)` under the approved ceiling. Observe the real Lasna `FinancialSignalObserved` and `FinancialCallbackRequested`, then locate the actual Base proxy callback and verify injected Reactive identity, `Disposition`, `DrawExecuted`, market debt, principal and vault accounting.
11. Read `debtPreview` immediately before repayment. Borrower approves exactly the quoted amount to the vault, then repays exactly that amount with a fresh payment nonce. Verify `DebtRepaid`, `RepaymentCredited`, `AgreementClosed`, principal/interest zero, borrower/vault balance deltas and lender free liquidity.
12. Run only non-mutating negative checks after closure: duplicate repayment `eth_call`, stale/expired draft simulation, wrong-chain/deployment preflight, unauthorized callback sender `eth_call`, missing-attestation activation simulation and insufficient-reservation simulation. Do not force an unsupported callback. Existing live transport route-C evidence supplies the separately recorded duplicate callback/retry observation.
13. Reconcile all three chains and providers, preserve the irreversible locked-collateral state, and publish no claim of public reset.

## Planning ceilings and stop conditions

The following are planning ceilings, not approvals. The Stage 6 setup envelope remains a useful upper bound but is stale until exact current calldata, L1 fee and operator-fee quotes are regenerated. Current gas quotes observed read-only were Base `6,000,000` wei/gas, Unichain `1,500,000` wei/gas and Lasna `100,000,000,000` wei/gas.

| Action group | Planning ceiling / limit | Approval rule |
| --- | ---: | --- |
| Root setup/funding/attestation/market envelope (Stage 6 reference) | `1,313,851,129,115,352` wei across Base + Unichain | Recompute exact per-transaction ceilings; participant transfers are not double-counted. |
| Base `signal(bytes32)` | `25,000,000,000,000` wei | One signal only; exact simulation and L1 quote required. |
| Borrower approval | `3,718,635,856,792` wei reference | Exact calldata and current fee quote required. |
| Borrower repayment | `5,668,635,856,792` wei reference | Amount is live `debtPreview`; stop if quote or fee exceeds inventory/ceiling. |
| Lasna provider reserve consumption | `300,000,000,000,000,000` lREACT monitoring threshold | Not an enforceable protocol cap; stop on unexpected charge, debt or redelivery. |
| Base receiver provider reserve consumption | `100,000,000,000,000` wei monitoring threshold | Not an enforceable protocol cap; stop on unexpected charge or debt. |
| Collateral value | `1,000,000,000,000,000` wei | Permanent lock; no release/recovery action. |

Stop immediately on wrong chain, code or implementation hash; binding/filter mismatch; unavailable or disagreeing finality source; stale/expired attestation; nonce drift; insufficient actor/provider balance; nonzero provider debt; fee above ceiling; failed simulation/receipt; ambiguous callback attribution; missing authenticated sender; duplicate source observation; unexpected agreement state; or any request to add a retry, resignal, draw, provider funding or collateral exit.

## Evidence and reconciliation plan

For every broadcast that is later approved, capture the public endpoint class, chain ID, signer, nonce, target, decoded calldata, value, gas/fee components, transaction hash, receipt status, block number/hash/timestamp, event logs and independent before/after reads. Compare Base and Unichain receipts across the approved public sources. For the collateral lock, archive-provider qualification must record only public block/receipt/event/position results and must not expose its credential-bearing URL.

For Reactive execution, preserve the source `RiskSignaled` receipt, Lasna observation/request receipt, exact callback request/result lookup, Base proxy receipt, callback trace where available, receiver disposition, manager draw event, market debt, principal and vault/provider reserve/debt deltas. A request or outer success receipt without matching destination state is not success. If delivery times out, preserve pending evidence and stop; do not infer failure or manually retry.

For closure, capture the exact live debt quote, approval event/allowance, payment ID, repayment events, token balance deltas, lender free/reserved values, agreement state, collateral position and remaining allowance. Negative checks must be `eth_call`/simulation unless separately approved as a public transaction.

## Security assumptions and unresolved risks

- `SEC-RISK-01` remains unresolved. `RiskSignalRegistry.signal` is permissionless; a designated reporter is an operational policy, not on-chain authorization.
- cMOCK, DemoMarket and DemoOracle are simulated testnet dependencies and do not establish production financial safety.
- Three-of-four attestors are within one developer trust domain. Their signatures are not independent consensus or source-chain finality.
- Official/public/archive RPC independence and shared infrastructure are not cryptographically proven. The operator archive endpoint must be qualified privately before signing.
- Lasna currently has one observed RNK RPC source in this workspace. Subscription configuration is current, but delivery SLA, source confirmation depth and automatic redelivery attribution remain unresolved.
- Reactive contract limits are application guards (`MAX_ATTEMPTS=3`, `RETRY_DELAY=60`); provider automatic redelivery and billing behavior are not fully enforceable by the application.
- Collateral is lock-only. No release, recovery, liquidation or reset path exists.

## Go/no-go recommendation and remediation

Technical deployment and endpoint blockers are substantially reduced: the public endpoints respond, current code/bindings match across independent sources, the financial route is active with one matching filter, provider debts are zero and a fresh agreement on the existing deployment is viable. This is not yet a live-run go because the operator has not approved the fresh actors, funding envelope or exact current fee ceilings, and the independent archive/finality evidence and Lasna single-source limitation remain unresolved.

Before changing the verdict, the operator must:

1. Approve fresh encrypted lender/borrower actors and the testnet-only funding/mint plan without disclosing keys.
2. Run the private Unichain archive qualification and return only public block/receipt/event/position results; resolve any disagreement with the official source.
3. Explicitly accept the single-source Lasna RPC limitation or provide a second independently controlled Lasna read source.
4. Requote exact calldata/L1/operator fees and approve the per-transaction ceilings and one-signal/no-retry policy.
5. Confirm that all negative checks remain non-mutating and that no collateral exit or public reset claim is expected.

Only after those items are approved may the operator execute the sequence above. E2E-9 is not started by this investigation.

