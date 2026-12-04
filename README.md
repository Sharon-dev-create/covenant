# Covenant

Covenant is a cross-chain liquidity backstop for the Reactive Omni Buildathon’s Every Second Counts track. Borrowers lock ETH on Unichain Sepolia. Lenders commit mock cMOCK on Base Sepolia in the testnet demonstration. Reactive Lasna coordinates activation and can trigger a bounded repayment of a distressed Base position. Base records Covenant debt only after that repayment succeeds.

**M4-E.2 LIVE FINANCIAL LIFECYCLE VERIFIED — AUTONOMOUS DRAW AND FULL BORROWER REPAYMENT COMPLETE**

A Base Sepolia risk signal was observed by Reactive Lasna and delivered through an authenticated Base callback. The callback repaid 200 cMOCK of a simulated external position and recorded Covenant debt. See [live financial execution evidence](docs/M4E2_LIVE_FINANCIAL_EXECUTION.md) and the [public deployment handoff](docs/M4_PUBLIC_DEPLOYMENT_HANDOFF.md). The market and oracle are simulated; the attestors share one developer trust domain. The borrower fully repaid the resulting debt in two testnet transactions, and the testnet collateral vault has no release path.

| Specification | Documents |
|---|---|
| Scope and design | [Product](docs/PRODUCT.md), [Architecture](docs/ARCHITECTURE.md), [Financial model](docs/FINANCIAL_MODEL.md) |
| Safety and execution | [State machines](docs/STATE_MACHINE.md), [Invariants](docs/INVARIANTS.md), [Threat model](docs/THREAT_MODEL.md), [Reactive integration](docs/REACTIVE_INTEGRATION.md) |
| Validation | [Network verification](docs/NETWORK_VERIFICATION.md), [Transport verification](docs/TRANSPORT_VERIFICATION.md), [Test plan](docs/TEST_PLAN.md), [Demo](docs/DEMO.md), [Roadmap](docs/ROADMAP.md) |

The Foundry scaffold pins Solidity 0.8.29 as the initial Omni-compatible baseline. M1-A adds local collateral and liquidity vaults and tests. M1-B adds isolated transport probes under `src/reactive/transport/`. Use Foundry 1.10.0 and run `forge fmt --check`, `forge build --force` and `forge test -vvv` from the repo root. The collateral vault permanently locks deposits in this version. Deployed contracts are restricted testnet demonstrations; real-value use is not supported.
