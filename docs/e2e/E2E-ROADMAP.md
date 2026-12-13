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

Risk signaling, authenticated callback delivery, draw, repayment, release and liquidation are separate milestones. E2E-6 must separately authorize repayment, closure, collateral release, liquidation or production Reactive delivery with a named actor, exact contract method and chain, independently checked preflight and receipt semantics, negative cases, historical/mocked isolation and a reset proof.
