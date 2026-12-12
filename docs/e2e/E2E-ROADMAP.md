# Covenant E2E roadmap

## E2E-0

Establish separate historical, browser-mocked and disposable chain modes. Verify read-only APIs, unsigned preparation, fixture startup and reset, and existing browser regressions. The frontend financial write gates remain closed.

## E2E-1 acceptance criteria

E2E-1 requires separate authorization. A complete financial lifecycle test must demonstrate all of the following on disposable fixtures.

- Pin the generated local manifests, assert chain identities and deployed code, and isolate test execution from public and historical RPCs.
- Use independently assigned disposable borrower, lender, attestor and operator roles. Derive attestations from the actual local custody receipt and verify authorization and signer quorum.
- Exercise the agreement, liquidity commitment, custody, activation, authorized risk signal, simulated callback and emergency draw in order, with assertions on both market and Covenant accounting.
- Verify documented rejection paths, stale state, duplicate callbacks, repayment, closure and preservation of lock-only custody. Confirm reset returns cash, debt and custody to their initial fixture values.
- Prove that any separately authorized test execution capability is unavailable to a historical or mocked deployment.
- Publish a repeatable command, expected outputs and failure isolation checks. Use the existing Foundry contract-level workflow as a reference for assertions.

Public testnet deployment and actual Reactive delivery require separate infrastructure and authorization. The local mock provider does not exercise network finality, callback scheduling or provider service costs.
