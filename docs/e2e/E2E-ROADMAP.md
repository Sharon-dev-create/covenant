# Covenant E2E roadmap

## E2E-0

Establish separate historical, browser-mocked and disposable chain modes. Verify read-only APIs, unsigned preparation, fixture startup and reset, and existing browser regressions. The frontend financial write gates remain closed.

## E2E-1

The operator narrowed this milestone to one explicitly authorized local ERC-20 approval. Acceptance requires a verified local deployment and connected fixture wallet, canonical draft and simulation checks, independent receipt and allowance reconciliation, snapshot reset, mocked rejection paths and a historical mode with zero wallet transaction requests. The existing Foundry lifecycle remains a contract-level reference. See [E2E-1 verification](E2E-1-VERIFICATION.md).

## E2E-2 acceptance criteria

A subsequent increment requires explicit authorization for each additional operation. Candidate acceptance criteria are:

- Define the permitted operation, designated contract, independently assigned fixture actor and exact states required before expanding the wallet policy.
- Bind new drafts to local deployment and actor identities. Authenticate state transitions with canonical input checks, simulation, relevant events and independent state reads.
- Verify wallet rejection, reverts, stale and duplicate requests, pending tracking and isolation from historical or public execution. Verify snapshot reset and preserve the approval regression.
- Before testing a complete lifecycle, assign borrower, lender, attestor and operator roles and derive attestations from the actual local custody receipt. Simulate callback delivery through the authenticated fixture route and verify market, debt and vault accounting at each step.
- Publish repeatable commands and evidence. Actual Reactive delivery and public testnet infrastructure require separate authorization.

E2E-2 authorization covers the four lender operations only. Verification uses a funded fixture lender and an unregistered test ID for standing consent. [E2E-2 verification](E2E-2-VERIFICATION.md).

## E2E-3 acceptance criteria

A separately authorized increment should identify the exact borrower-side operation and actor before expanding the allowlist. Verify agreement identity and role binding against the actual deployed manager. If typed-data authorization is included, pin the domain, message, nonce and deadlines, and test mismatch, replay and stale-state rejection. Reconcile the resulting registered state independently. Preserve historical read-only behavior, the E2E-2 lender path and snapshot reset. Collateral, activation, risk generation, callback execution and repayment need individually approved scope and their own state proofs.

E2E-3 scope is local bilateral typed authorization and registration through Draft state. [E2E-3 verification](E2E-3-VERIFICATION.md).

## E2E-4 acceptance criteria

Require explicit authorization for the exact collateral-side operation and actor. Verify that the registered Draft, borrower, Unichain custody binding, native amount and agreement-derived lot match before opening any wallet request. Validate a successful custody event against independent position and balance reads, and verify unauthorized actors, mismatched lots, stale drafts, duplicate attempts, rollback and snapshot reset. Preserve the historical read-only boundary and earlier lender and registration tests. Attestation submission, activation, risk signaling, credit execution and repayment each require separately identified scope and evidence.

E2E-4 is scoped to the bounded local cross-chain journey: bind and lock native collateral on Unichain (1301), derive source event evidence, submit a three-of-four committee attestation to the Base verifier, and activate a Draft agreement only after the verifier, oracle, LTV and lender-commitment gates pass. Activation may reserve the exact cap and consume the standing commitment; it must not draw principal. Evidence includes the original lock and activation hashes, source block/log identity, recovered committee signers, invalid pre-attestation activation rejection, valid Active-state reconciliation, and reset to Absent/zero accounting. No release, risk callback, draw, repayment, liquidation or public testnet execution is included.

## E2E-5 acceptance criteria

Authorize only the bounded local autonomous execution path: a designated fixture reporter may submit the existing `RiskSignalRegistry.signal` operation for an activated agreement; an independent local transport must observe the real `RiskSignaled` event, pass it through the deployed Reactive contract, deliver the generated callback through the authenticated proxy, and reconcile the manager's exact emergency repayment. Acceptance requires healthy/nonqualifying rejection, exact source event evidence, callback destination/payload evidence, callback authentication, duplicate source/callback handling, no borrower execution button, browser-independent execution, historical zero-write behavior, mocked mobile/desktop journeys and a full reset.

E2E-5 does not add on-chain reporter authentication: the existing registry is permissionless, so the local reporter binding is a documented trust assumption. Repayment, closure, release, liquidation, production reporter authorization, real Reactive Network delivery and public testnet execution remain outside scope.

## E2E-6 acceptance criteria

E2E-6 is the bounded local borrower repayment milestone. The authorized operation is `CreditManagerCore.repay(bytes32,uint256,uint256)` on Base Anvil (84532), executed by the disposable borrower fixture against a Drawn agreement with an existing consumed lender reservation. Acceptance requires:

- an exact `DemoToken.approve(CreditLiquidityVault, amount)` preflight when allowance is insufficient, followed by an exact manager repayment draft, canonical payment ID and explicit borrower consent;
- independent simulation, receipt/event checks (`InterestAccrued`, `DebtRepaid`, `RepaymentCredited`, and automatic `AgreementClosed`) and state reconciliation for principal, interest, allowance, borrower/vault balances and lender free/reserved liquidity;
- partial-payment support plus rejection of unsupported state, zero/overpayment, duplicate payment IDs, stale full-payoff quotes and insufficient balance;
- real local browser evidence, deterministic mocked approval/repayment evidence with zero external broadcasts, historical unsigned read-only behavior, and a fixture reset proof;
- an explicit lock-only boundary: repayment does not release, recover or liquidate collateral. Production Reactive delivery, reporter authentication and public testnet execution remain out of scope.

See [E2E-6 verification](E2E-6-VERIFICATION.md).

## E2E-7 acceptance criteria

E2E-7 is verified as the complete supported local lifecycle on one fresh fixture session: lender liquidity and agreement-specific commitment, browser bilateral authorization and registration, collateral bind/lock/attestation/activation, authorized risk signal, independent Reactive observation, authenticated callback, emergency external debt repayment, browser borrower approval and repayment, principal/interest settlement, automatic closure, locked-collateral verification and complete reset. Acceptance requires one continuous same-agreement evidence timeline, actual browser-driven local transactions for supported wallet operations, independent receipt/event/accounting reads, browser-independent transport execution, mocked mobile/desktop coverage, historical zero-write behavior, negative/replay checks, full Foundry/frontend verification and post-reset reads.

E2E-7 retains the existing boundaries: local Reactive transport is simulated, `RiskSignalRegistry.signal` remains permissionless under SEC-RISK-01, collateral remains lock-only, and no public testnet, production Reactive delivery, collateral release/recovery or liquidation is enabled. See [E2E-7 verification](E2E-7-VERIFICATION.md).

## E2E-8 acceptance criteria

The blocker-resolution investigation found the prior timeout to be an IPv6/transient-DNS transport-path issue, verified current deployment/runtime/bindings across responsive public RPCs, confirmed one active financial subscription and zero provider debt, and established that a fresh agreement with fresh participant actors is sufficient without redeploying the contracts. The live lifecycle is still not approved: independent archive/finality qualification, safe actor/funding approval, exact fee ceilings and the single-source Lasna limitation require remediation and operator sign-off. See [E2E-8 verification](E2E-8-VERIFICATION.md) and [E2E-8 blocker resolution](E2E-8-BLOCKER-RESOLUTION.md).

**E2E-8 BLOCKERS UNRESOLVED — SPECIFIC REMEDIATION REQUIRED**. Do not start the live lifecycle or E2E-9 from this planning milestone.

## E2E-8C operator preflight

E2E-8C completed the read-only operator preflight. The private fresh-actor checklist, exact testnet-only funding quantities, lifecycle order, one-signal/no-manual-retry policy, negative-check boundary and evidence/reconciliation plan are documented. The current deployment remains suitable for a fresh agreement in principle; a redeploy is not required by the observed code, bindings or route facts.

The milestone is not ready for approval. The Unichain archive source has not been independently qualified in this environment, Lasna still has only one observed read source pending an explicit operator decision, and fresh actor-dependent calldata, simulations, L1/operator/provider fees, exact per-transaction ceilings and the total budget cannot be certified without generating private keystores and recording only their public addresses. `SEC-RISK-01` remains unresolved, collateral remains lock-only, and public reset is unavailable.

See [E2E-8C operator preflight](E2E-8C-OPERATOR-PREFLIGHT.md). **E2E-8C PREFLIGHT NOT READY — SPECIFIC GATES UNRESOLVED**. Do not execute the live lifecycle or start E2E-9 until the listed gates are separately resolved and the operator gives explicit approval.

## E2E-8D Lasna RPC qualification

The independent Lasna RPC discovery searched Reactive's official documentation, the Omni migration announcement, commercial provider support catalogs and public/community infrastructure references. The only documented Lasna endpoints are Reactive/RNK-controlled (`lasna-rpc.rnk.dev` and the migration hostname `lasna-omni-rpc.rnk.dev`); no independently operated provider with confirmed chain `5318007`, required JSON-RPC methods and archive capability was identified. The official public materials also do not currently provide a complete, version-pinned Omni node distribution, genesis/state package, peer configuration and validator/onboarding procedure from which an independent canonical node could be run. The migration hostname is therefore not a second source, and the current DNS failure prevented a fresh same-block probe.

See [E2E-8D Lasna RPC qualification](E2E-8D-LASNA-RPC-QUALIFICATION.md). **NOT AVAILABLE — NO SUITABLE PROVIDER FOUND**. The E2E-8 single-source limitation remains unresolved, the existing E2E-8C no-go status is unchanged, and E2E-9/live execution must not begin.
