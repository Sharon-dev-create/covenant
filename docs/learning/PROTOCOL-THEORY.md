# Covenant protocol theory

This is an explanatory model, not a new protocol specification. For exact implementation and evidence paths, start with [the source inventory](./SOURCE-INVENTORY.md) and [the specification map](./SPECIFICATION-MAP.md).

## 1. The economic problem

A borrower can face a time-sensitive debt or liquidation risk on one application while the assets and available liquidity are elsewhere. Sourcing a lender only after distress can add negotiation, monitoring and transaction delay. A lender, meanwhile, needs to know in advance how much cash is tied up, when it can be drawn, what it may repay, and what claim exists afterward.

Covenant's proposal is to arrange a conditional backstop before distress. The lender deposits and earmarks a bounded amount. The borrower consents to immutable terms. If a risk predicate is met, the facility uses only the signed amount for a specified market repayment. The borrower then owes the amount actually applied plus interest. An unused commitment creates no principal. This is a timing and authorization mechanism—not a guarantee that a liquidation is prevented, that the reserved amount is always sufficient, or that collateral can be recovered.

Repository basis: [`docs/PRODUCT.md`](../PRODUCT.md#L3-L9); [`docs/FINANCIAL_MODEL.md`](../FINANCIAL_MODEL.md#L7-L15).

## 2. Actors and chain roles

| Actor/component | Role |
|---|---|
| Borrower | Signs the agreement, locks the exact collateral lot, is the named market debtor, and may repay the claim. |
| Lender | Deposits the demo token and signs a commitment cap. Its free cash is separated from reserved cash. |
| Credit manager (Base Sepolia) | Sole agreement, reservation, risk-operation, principal and interest ledger. Checks and accounts for the financial transition. |
| Liquidity vault (Base Sepolia) | Holds the simulated six-decimal asset; segregates lender free and reserved balances; permits only the manager to reserve/consume. |
| Collateral vault (Unichain Sepolia) | Holds native test ETH for a binder-authorized borrower and agreement. The current deployed vault has no release function. |
| Attestor committee | Signs a claim about a specific source lock. The 3-of-4 verifier checks signatures and bindings, not Unichain consensus itself. |
| Risk registry / market / oracle (Base Sepolia) | Test fixture and policy inputs. The market, risk state and valuation are simulated/operator-controlled in the demo. |
| Reactive contract (Lasna) | Observes a Base event and requests a destination callback. It coordinates but is not the financial ledger. |
| Callback proxy / receiver (Base Sepolia) | Proxy delivers and bills the callback; receiver authenticates the proxy and injected Reactive identity, validates the trigger, then asks the manager to act. |

Repository basis: [`docs/ARCHITECTURE.md`](../ARCHITECTURE.md#L1-L18); current deployed roles and trust caveats in [`docs/M4_PUBLIC_DEPLOYMENT_HANDOFF.md`](../M4_PUBLIC_DEPLOYMENT_HANDOFF.md#L1-L33).

## 3. Capital movement and the meaning of “reserved”

### Deposit and buckets

The lender transfers cMOCK to `CreditLiquidityVault`. Let:

- `B` = actual vault token balance;
- `F` = sum of lender free balances;
- `R` = sum of lender reserved balances;
- `S` = unsolicited surplus.

The accounting invariant is `B = F + R + S`. Only `F` can be withdrawn or committed. `S` is not lender credit. A reserve is a bookkeeping and withdrawal restriction over cash already held; it is not principal, an external promise to obtain capital, or a borrower liability.

At activation, the manager asks the vault to move the authorized cap from lender free to lender reserved. A reserve can be returned on unused close/expiry. On the one successful draw, the vault pays the exact applied amount to the bound consumer path and returns the unused reserve to free cash. This is why a lender can have an outstanding receivable while the vault's cash is lower: receivable/debt is not vault cash.

Core references: [`src/LiquidityVault.sol`](../../src/LiquidityVault.sol#L62-L153); [`docs/INVARIANTS.md`](../INVARIANTS.md#L1-L14).

### Draw accounting

For reservation amount `r` and verified repayment amount `d` (where `0 < d <= r`):

```text
vault cash after draw       B' = B - d
reserved cash after draw    R' = R - r
free cash after draw        F' = F + r - d
new Covenant principal     P' = P + d
```

In the current manager, successful principal is exactly the amount the adapter's market-repayment path verifies was applied. A pending signal or a reservation alone cannot create principal. Local transaction atomicity means an adapter/market/postcondition failure reverts the manager, vault and synchronous market state changes on that Base transaction. It cannot atomically roll back a transaction already committed on Unichain or Lasna.

Core references: [`src/CreditManagerCore.sol`](../../src/CreditManagerCore.sol#L291-L390); [`docs/FINANCIAL_MODEL.md`](../FINANCIAL_MODEL.md#L23-L32).

## 4. Agreement authorization and identifiers

Borrower and lender sign the same normalized v3 typed `Terms`. It binds the manager and chain through the EIP-712 domain, and binds borrowers/lenders, collateral vault/chain/amount, target market/debtor, policy, cap, exact autonomous repayment, health bound, role nonces, deadlines and LTV. The lot ID is derived from the agreement ID, so the signed message sets `lotId` to zero when hashing to avoid a circular identifier; registration recomputes and checks the deterministic lot.

The contract verifies two ECDSA signatures, canonical low-`s` form, role-to-address matching, unused borrower and lender nonce namespaces, policy/time/amount limits, and unique agreement/lot. Both nonces are consumed atomically with registration. EIP-712 provides structured hashing and domain separation; Covenant's explicit nonces and unique ID/state checks provide replay protection.

Core references: [`docs/M2_SIGNING_VECTOR.md`](../M2_SIGNING_VECTOR.md#L1-L38); [`src/CreditManagerCore.sol`](../../src/CreditManagerCore.sol#L98-L105) and [`#L212-L254`](../../src/CreditManagerCore.sol#L212).

## 5. Lifecycle, from agreement to repayment

1. **Fund and consent.** Lender deposits cMOCK. Borrower/lender sign v3 terms; a relayer can submit both signatures to `register()`.
2. **Lock collateral.** A binder first binds the agreement to a borrower and exact ETH amount. That borrower calls payable `lock()` with the exact amount, creating one lot and emitting a lock event.
3. **Verify lock evidence.** The Base verifier receives a 3-of-4 EIP-712 committee attestation binding source/destination domains, source vault, source block/tx/log, agreement, lot, borrower, amount, terms hash, epoch and expiry. `verify()` checks this accepted record and present validity. It does not independently prove source consensus or inspect Unichain state.
4. **Activate.** Before the draw deadline, `activate()` verifies the accepted evidence and fresh valuation, checks the signed cap against LTV, and reserves the full cap from the named lender. It is still not a draw.
5. **Observe risk.** The fixed Base registry emits a monotonic signal only for an active, eligible test-market position. Covenant's policy predicate includes simulated distress/health and enough market debt for the signed repayment. A registry hint does not itself authorize money.
6. **React and request callback.** Lasna's `FinancialReactive` validates the observed envelope and source fields, deduplicates the agreement/generation, records a trigger, and requests a Base callback. One request is not delivery.
7. **Authenticate and recheck.** The Base receiver checks the callback proxy and injected Reactive address, the chain, immutable route fields, version and trigger hash. It checks registry state and asks the manager to observe/use a pending operation. The manager rechecks current collateral evidence, oracle freshness, risk, market binding/debt, deadline, exact signed amount and reservation.
8. **Repay and book.** The manager/adapter performs exact test-token movement and the fixed simulated market repayment, verifies the postconditions, then stores principal and consumes the one successful draw. `DrawExecuted` and the receiver disposition are evidence of different layers.
9. **Service debt.** Any payer can submit a measured payment while Drawn or Defaulted. The manager accrues interest, applies receipts interest-first then principal, and credits the original lender through the bound vault. A full payoff closes the agreement.
10. **Default is not recovery.** After maturity plus grace, anyone can mark a positive remaining claim Defaulted. That records status; it does not seize collateral, release it, sell it, or pay the lender.

Implementation anchors: [`src/CollateralVault.sol`](../../src/CollateralVault.sol#L16-L62); [`src/demo/CollateralAttestationVerifier.sol`](../../src/demo/CollateralAttestationVerifier.sol#L109-L171); [`src/CreditManagerCore.sol`](../../src/CreditManagerCore.sol#L212-L323) and [`#L405-L535`](../../src/CreditManagerCore.sol#L405); [`src/reactive/financial/RiskSignalRegistry.sol`](../../src/reactive/financial/RiskSignalRegistry.sol#L23-L75); [`FinancialReactive`](../../src/reactive/financial/FinancialReactive.sol#L61-L150); [`FinancialCallbackReceiver`](../../src/reactive/financial/FinancialCallbackReceiver.sol#L46-L91).

## 6. Interest and repayment accounting

The current core has immutable `APR_BPS = 500` (5% simple annual interest). Interest accrues only on outstanding principal. For principal `P`, elapsed seconds `t`, basis-point rate `a`, and carry `c`, the conceptual accrual is:

```text
denominator = 10,000 * 365 days
whole interest increment = floor((P * a * t + c) / denominator)
new carry = (P * a * t + c) mod denominator
```

For `a = 500`, the compiled denominator is `630,720,000`. The code decomposes arithmetic to avoid overflowing intermediates. Repeated checkpoints telescope through the carry, so the result does not depend on checkpoint frequency under unchanged principal. At full payoff, a nonzero remaining fraction is rounded up by at most one smallest token unit. Payments are bounded by the current claim and allocated interest-first. Interest continues after maturity/default until payment; default does not freeze or forgive it.

The vault receives only measured transfers. A six-decimal asset is required by the manager. Fee-on-transfer/rebasing assets are outside the supported assumptions.

Implementation anchors: [`src/CreditManagerCore.sol`](../../src/CreditManagerCore.sol#L90-L93), [`#L405-L480`](../../src/CreditManagerCore.sol#L405), and [`docs/FINANCIAL_MODEL.md`](../FINANCIAL_MODEL.md#L1-L15).

## 7. Cross-chain execution: what is authenticated

Reactive Omni observes event logs off-chain/on its network and runs `react(LogRecord)` on Lasna. A reaction asks the system for a callback on Base. The Base callback proxy invokes the receiver and injects the Reactive sender into the first address slot. Covenant validates both identities. Trigger IDs/domain fields and manager operation IDs distinguish the same semantic operation from another agreement, chain, generation or receiver.

These are separate facts:

- **A log was observed** by Reactive.
- **A callback was requested** on Lasna.
- **A callback reached the receiver** through the configured Base proxy.
- **The manager executed** the financial path and emitted `DrawExecuted`.
- **A transaction receipt is finalized/accepted** under the relevant chain's policy.

Do not collapse them. Reactive finality on Lasna does not prove a source-chain event is canonical/final, and a successful outer proxy transaction can represent a skipped disposition rather than a draw. Destination callback billing is separate from Lasna reaction billing; unpaid provider debt blocks execution, and failed callbacks may still be charged. Covenant's retry functions are bounded application-level requests, not a network-guaranteed redelivery service.

Sources: [`docs/REACTIVE_INTEGRATION.md`](../REACTIVE_INTEGRATION.md#L7-L22) and [`#L29-L57`](../REACTIVE_INTEGRATION.md#L29); [`docs/NETWORK_VERIFICATION.md`](../NETWORK_VERIFICATION.md#L1-L20); official [Reactive Contracts](https://dev.reactive.network/reactive-contracts), [Callback Contracts](https://dev.reactive.network/callback-contracts), [Economy](https://dev.reactive.network/economy).

## 8. Failure cases and safe outcomes

| Failure | Expected safe behavior / actual boundary |
|---|---|
| Invalid signature, nonce, role, terms or duplicate lot | Registration reverts before accepting a new agreement. |
| Insufficient free lender cash or commitment | Activation/reservation fails; no successful draw is authorized. |
| Stale/missing oracle, stale/expired/wrong collateral evidence, healthy/recovered market | Activation/draw predicate fails. The manager does not book principal. |
| Callback forged or wrong route/trigger | Receiver rejects; no financial operation. Both proxy and injected sender are required. |
| Duplicate callback | Receiver returns the stored prior disposition; no second draw. |
| Adapter/market/token failure on Base | The synchronous Base transaction reverts; no partial manager/vault bookkeeping. |
| Reactive request missing, delayed, or callback funding insufficient | No assumption of delivery; reconcile the destination state and fee provider. Funds can remain reserved or collateral locked while waiting. |
| Conflicting valid committee evidence | Verifier permanently flags a conflict for the agreement; verification fails. It cannot undo a draw already completed. |
| Borrower default | Claim remains open and repayable; collateral is still locked. No implemented recovery procedure follows automatically. |
| Base close succeeds but a hypothetical release message is lost | The target design plans durable release authorization/retry, but current `CollateralVault` has no such release path. Do not treat the target design as deployed behavior. |

Related test suites: [`test/CreditExecution.t.sol`](../../test/CreditExecution.t.sol#L106-L279), [`test/CreditDebt.t.sol`](../../test/CreditDebt.t.sol#L21-L167), [`test/M3CDemo.t.sol`](../../test/M3CDemo.t.sol#L159-L406), [`test/M3DFinancialCallback.t.sol`](../../test/M3DFinancialCallback.t.sol#L153-L503), [`test/Transport.t.sol`](../../test/Transport.t.sol#L123-L350).

## 9. Trust and security guarantees

The system's safety is layered, not trustless:

- **Contract authorization:** bilateral signatures, chain/contract domain, role-specific nonces, immutable terms, operation IDs, state checks and replay guards constrain the manager.
- **Atomic Base execution:** the manager, vault and mock market all execute on Base; a reverted top-level transaction rolls back these synchronous state changes.
- **Collateral attestor trust:** three current signers can assert the source-lock facts. The verifier enforces membership, uniqueness, domains and terms binding, but not Unichain consensus. Three compromised signers can authorize false evidence; two unavailable signers prevent new attestations.
- **Reactive/proxy trust and liveness:** the system/proxy and its configured identity behavior are external dependencies. Callback authenticity is not event-finality proof. Fee reserves and network operation are required.
- **Mock dependency trust:** market state and oracle values are operator-controlled test fixtures; cMOCK is not Circle USDC.
- **Recovery gap:** there is no implemented collateral release, liquidation, bridge settlement, lender recovery or write-off path.

## 10. Implemented behavior versus target behavior

| Topic | Implemented / demonstrated | Target, simulated, or absent |
|---|---|---|
| Agreement/cash/interest | Solidity manager/vault logic and local tests; one historical testnet agreement lifecycle | General production origination or real-value credit |
| Collateral lock | Binder-bound exact ETH lock in the deployed Unichain test vault | Release, claim, liquidation, or default recovery |
| Attestation | Base Sepolia 3-of-4 demo verifier; testnet evidence accepted | Trustless proof of source finality and independent operators |
| Risk and market | Fixed registry, demo oracle/market, exact adapter path | Real production oracle, lending market, or liquidation prevention guarantee |
| Reactive | Omni-oriented contract code, bounded retries, and a historical callback/draw | SLA, automatic redelivery guarantee, finality bridge, or general-purpose cross-chain messaging |
| Testnet policy | Existing testnet manager caps each commitment/principal and successful lifetime principal at 300e6 units | Unlimited reusable facility; repayments do not restore lifetime draw capacity |
| Current test deployment | Historical 200 cMOCK principal was fully repaid and agreement closed | Reopening or reusing the historical agreement |

The deployment handoff records a 300 cMOCK lifetime cap and the historical draw consumed 200 cMOCK; the deployed manager therefore has at most 100 cMOCK of remaining lifetime principal capacity, subject to current chain state. A new manager deployment would have a separate counter but would be a different deployment and requires its own authorization.

Historical evidence: [`docs/M4E2_LIVE_FINANCIAL_EXECUTION.md`](../M4E2_LIVE_FINANCIAL_EXECUTION.md#L1-L24); policy code [`src/TestnetCreditManager.sol`](../../src/TestnetCreditManager.sol#L7-L28); no-release behavior [`src/CollateralVault.sol`](../../src/CollateralVault.sol#L16-L62) and [`test/Vaults.t.sol`](../../test/Vaults.t.sol#L91-L100).
