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
