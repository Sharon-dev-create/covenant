# Covenant — E2E-8 verification

## Verdict

**E2E-8 NOT READY — SPECIFIC BLOCKERS DOCUMENTED**

This review was limited to read-only repository and deployment evidence. No public-testnet transaction, wallet signature, funding action, Reactive subscription change, retry, collateral operation, or credential-bearing RPC request was issued for E2E-8. The existing live records are preserved as historical evidence and are not presented as a fresh E2E-8 run.

## Scope and safety boundary

E2E-8 authorizes verification of a real testnet lifecycle only when the actor, chain, deployment identity, preflight, expenditure ceiling, receipt proof and reset/isolation plan are all available. This review therefore keeps the following boundaries in force:

- Base Sepolia (84532) is the financial execution chain; Unichain Sepolia (1301) is lock-only collateral custody; Lasna (5318007) is the Reactive execution chain.
- The public deployment uses cMOCK, a simulated market and simulated oracle. It is not a production lending market or a mainnet release.
- Collateral remains permanently locked. No release, recovery or liquidation operation is authorized.
- `SEC-RISK-01` remains unresolved: the deployed risk registry is permissionless and a reporter identity is an operational trust assumption.
- Historical mode is read-only; mocked mode is synthetic and non-broadcasting; local mode accepts only the disposable Anvil manifest and loopback endpoints.
- No private key, keystore password, archive credential, or credential-bearing RPC URL is copied into this report.

## Deployment and routing inventory

The checked-in historical deployment configuration in `frontend/lib/financial-deployment.ts` matches the public inventory in `docs/M4_PUBLIC_DEPLOYMENT_HANDOFF.md`:

| Network | Chain ID | Covenant deployment(s) | Reactive/provider route |
| --- | ---: | --- | --- |
| Base Sepolia | 84532 | manager `0xF3EB9c4bDD0cB5B538c8B9ccb6b81A7898798E81`; liquidity vault `0x87B3E5Ca30C3CCdD6182539Ffff004dbA47F3865`; registry `0xDdAc9a747Cbd7108709Ca23445d3aF175eeDF5e8`; receiver `0x857B0Cc84742B24458FA7632FC70AF7C478e54AE` | callback proxy `0x476F44b11F5C942c58f4c8E3d0300E5710743585` |
| Unichain Sepolia | 1301 | collateral vault `0x21AB80a429b48Cc4dFBE35308096930472f56954` | documented Omni destination/origin route |
| Reactive Lasna | 5318007 | FinancialReactive `0x50F06f109762F5100678F3Ee48b01bd08fCef167` | system `0x8888888888888888888888888888888888888888` |

The deployment handoff records deployment blocks, provider reserves and one active financial subscription. `docs/NETWORK_VERIFICATION.md` and `docs/TRANSPORT_VERIFICATION.md` also record chain IDs, provider implementation observations and route trials. Those records explicitly warn that code presence and subscription configuration do not, by themselves, prove delivery or source finality.

## Environment isolation and wallet routing

The implementation is correctly fail-closed for the three supported environments:

1. `loadFinancialConfiguration()` defaults to `historical`, pins the public deployment, permits only explicit HTTP(S) RPC overrides, and rejects loopback endpoints in historical mode.
2. The financial API exposes only `GET` read/preparation queries. Historical workflow guards reject collateral locking, activation and risk reporting, and the historical browser regression records zero signing/broadcasting requests.
3. `mocked` uses deterministic browser fixtures and rejects external wallet methods. `local` requires the exact three loopback Anvil endpoints, a generated manifest, non-historical addresses, code/deployment anchors and disposable fixture identities.
4. Public deployment addresses cannot be accepted in a local manifest, preventing an accidental local-to-public write route.

The historical unit suite (`frontend/tests/live-financial.test.ts` and `frontend/tests/financial-environment.test.ts`) covers pinned-block reads, wrong-chain/RPC failure, receipt interpretation, unsigned calldata and the no-write boundary. These are software-isolation proofs, not authorization to broadcast to a public chain.

## Existing live evidence (not a fresh E2E-8 run)

The following records are independently useful but remain attributable to earlier, separately authorized work:

| Capability | Recorded evidence | E2E-8 interpretation |
| --- | --- | --- |
| Reactive transport | `docs/TRANSPORT_VERIFICATION.md` records one successful authenticated operation on each of routes A, B and C, plus a controlled failure, recovery and live destination duplicate rejection for route C. | Proves those recorded operations only; it does not establish finality, a latency distribution or universal delivery. |
| Financial risk observation and callback | `docs/M4E2_LIVE_FINANCIAL_EXECUTION.md` records Base risk signal `0x8c6f12f005ceb6213b938855bb145485c8323baf157ae04ca226ae06f3728340`, Lasna observation `0x86c5f1da15a7117260bf1b85a19ccb06d405ec7ea768a944820c9f62bf48ab80`, and Base callback/draw `0x6160a0534215343850665d207eb75931b2f39825e49ca625173ef8b6ae1bc621`. | One real callback and draw were observed through the configured proxy and receiver, with matching operation/state/accounting evidence. |
| Borrower repayment and closure | The same record documents approval `0xcfbfd1b5bc9a62997df17f36c5416ca7ec5d172c9414fbb1d8a7f78fc97db755`, partial repayment `0x1eb0ae8fe5a2bb41b1df70dd41e2ef5ec7d13b137e904393d85a33069c8b7572`, and corrective closure `0x2c197c8004f7fb9a9a77e4f22179cb446e71db28c26d7e90e8347d628074f578`. | Closure and zero principal/interest were reconciled; collateral stayed locked and residual allowance remained. |
| Collateral source evidence | `docs/M4E2_COORDINATED_TIMING_RUNBOOK.md` and related Stage 6 records preserve a Unichain lock receipt, source block/hash/log and a locked position. | The evidence is historical and has provider/archive qualification caveats; it is not a fresh disposable collateral run. |

The financial record starts from an already established agreement and does not provide one current, fresh, same-run chain of lender deposit, bilateral registration, collateral bind/lock, attestation acceptance, activation, risk signal, callback, repayment and reset. Public testnet state cannot be reset by this repository.

## E2E-8 phase review

| Phase | Result | Evidence or blocker |
| --- | --- | --- |
| 1. Architecture, chain IDs, addresses, ABI/deployment inventory | **Partially verified** | Checked-in configuration and handoff agree; archived network preflights exist. A new RPC preflight in this review timed out before completing, so no current-height/code snapshot is claimed here. |
| 2. Bounded live lifecycle | **Not verified as a fresh lifecycle** | Draw/callback/repayment are historical live evidence. The complete prerequisite path and a disposable funded signer were not available for a new controlled run. |
| 3. Evidence capture | **Partially verified** | Earlier records contain transaction/block/event/state evidence, but not a new E2E-8 evidence bundle with independent current RPC reads and a single agreement timeline. |
| 4. Negative and replay cases | **Partially verified** | Live transport failure/retry/duplicate delivery exists for route C; local suites cover additional financial negatives. Fresh public wrong-chain, expiry, stale-attestation, premature-activation, insufficient-reservation and duplicate-repayment checks were not run for E2E-8. |
| 5. Reset and isolation | **Isolation verified; public reset unavailable** | Historical/mocked/local separation is covered by code and tests. Local E2E-7 reset passed. Public testnet state is irreversible and contains residual locked collateral/allowance, so a claim of public reset would be false. |

## Specific blockers to readiness

1. **No disposable live execution authority for this review.** A fresh run needs explicitly scoped, funded testnet actors and per-transaction ceilings. No new signer, private key, or credential was supplied or used.
2. **No clean public reset.** The recorded public agreement has already been drawn and closed, while collateral remains locked; other preparation/recovery records describe additional residual Draft/locked state. Reusing those addresses cannot establish a clean lifecycle or safely exercise every negative case.
3. **Incomplete same-run evidence.** Existing artifacts prove a live callback/draw and repayment/closure, but do not establish a new single-run sequence from lender funding through registration, collateral attestation and activation on the current deployment.
4. **Current provider state was not re-established in this run.** Archived route/subscription and reserve observations are time-bound. The read-only retry here hit a connection timeout; no current reserve, debt, subscription, nonce or finalized-block claim is made.
5. **Finality and reporter trust remain bounded assumptions.** Source finality, independent archive-provider agreement, automatic redelivery guarantees and `SEC-RISK-01` reporter authorization remain unresolved as documented in the existing M4 and transport records.

## Required next evidence before a verified verdict

Keep the verdict above until a separately authorized operator supplies a disposable testnet deployment or an explicitly isolated agreement and funded actors, then records: current chain/code/implementation/subscription/reserve preflight; exact lender approval/deposit/commitment; fresh bilateral registration; source lock and independently qualified finalized receipt; attestation and activation; one eligible signal and actual Reactive observation/callback; authenticated draw; exact borrower approval/repayment/closure; duplicate/replay and negative receipts; independent RPC state reads; and an honest residual-state report. No manual retry or collateral exit should be inferred from this document.

## Validation record

No production Solidity, ABI, deployment address, financial rule, authorization gate or wallet signing path was changed for E2E-8. The only intended changes are this verification report and the E2E architecture/roadmap references. The attempted public RPC probe was read-only and broadcast nothing.

