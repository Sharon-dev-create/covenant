# Covenant protocol study: source inventory

Inventory date: 2026-12-08. This guide separates **target design**, **implemented code**, **local-test evidence**, and **historical live-testnet evidence**. A document's existence is not proof that its proposed behavior shipped. For current behavior, prefer the Solidity source and verified transaction artifacts over older milestone plans.

## Internal specifications and evidence

Repository paths below are relative to the repository root.

| Topic | Authoritative source and relevant lines | What it establishes |
|---|---|---| 
| Product and economic objective | [`docs/PRODUCT.md`](../PRODUCT.md#L1-L9); [`README.md`](../../README.md#L8-L35) | Prearranged, bounded, purpose-specific credit; intended users and MVP assumptions. Product text is conceptual, not a complete contract specification. |
| System architecture | [`docs/ARCHITECTURE.md`](../ARCHITECTURE.md#L1-L34) | Three-chain target roles, identifiers, trust boundary, and a crucial M1-A boundary: the preceding component table is target design; the described M1-A contracts are only local custody/cash accounting. |
| Financial theory and accounting | [`docs/FINANCIAL_MODEL.md`](../FINANCIAL_MODEL.md#L1-L15); [`src/CreditManagerCore.sol`](../../src/CreditManagerCore.sol#L85-L110); [`src/LiquidityVault.sol`](../../src/LiquidityVault.sol#L42-L153) | Fixed simple interest, cash buckets, exact transfer accounting, LTV and draw bounds, payment allocation, and the difference between cash and receivables. `FINANCIAL_MODEL.md` also contains proposed future recovery separately. |
| Lifecycle and failure ordering | [`docs/STATE_MACHINE.md`](../STATE_MACHINE.md#L1-L58); [`src/CreditManagerCore.sol`](../../src/CreditManagerCore.sol#L212-L323) | Intended state transitions and their guards; Base-local transactions are atomic, but cross-chain messages are not. State-machine sections explicitly separate proposed settlement from M1 implemented state. |
| Bilateral agreement and EIP-712 | [`docs/M2_SIGNING_VECTOR.md`](../M2_SIGNING_VECTOR.md#L1-L37); [`src/CreditManagerCore.sol`](../../src/CreditManagerCore.sol#L98-L105) | Exact v3 `Terms` schema, domain, normalized lot derivation, typed-data digest, roles, nonce namespaces, and a reproducible test vector. |
| Collateral verifier and quorum trust | [`docs/COLLATERAL_ATTESTATION.md`](../COLLATERAL_ATTESTATION.md#L1-L19); [`src/demo/CollateralAttestationVerifier.sol`](../../src/demo/CollateralAttestationVerifier.sol#L7-L45) | Implemented Base Sepolia demo verifier: 3-of-4 canonical ECDSA assertions, binding fields, validity, epochs, conflict behavior, rotation, and limits of signer trust. It is not a source-chain consensus proof. |
| Reactive Omni integration | [`docs/REACTIVE_INTEGRATION.md`](../REACTIVE_INTEGRATION.md#L1-L22); [`src/reactive/transport/IOmniTransport.sol`](../../src/reactive/transport/IOmniTransport.sol#L1-L39) | The repository's Omni wire model, current documentation basis, supported chain IDs, callback authentication, subscriptions, fee model, and distinction from older Reactive examples. |
| Financial callback schema and local integration | [`docs/M3_CALLBACK_SCHEMA.md`](../M3_CALLBACK_SCHEMA.md#L1-L57), especially implementation-status updates at [`#L92-L104`](../M3_CALLBACK_SCHEMA.md#L92); [`src/reactive/financial/FinancialReactive.sol`](../../src/reactive/financial/FinancialReactive.sol#L9-L133); [`src/reactive/financial/FinancialCallbackReceiver.sol`](../../src/reactive/financial/FinancialCallbackReceiver.sol#L9-L91) | Exact trigger domain and callback semantics. The document's early sections are proposed design; its appended M3-C/M3-D status explains what was later implemented locally. |
| Risk signal meaning | [`src/reactive/financial/RiskSignalRegistry.sol`](../../src/reactive/financial/RiskSignalRegistry.sol#L6-L75); [`src/CreditManagerCore.sol`](../../src/CreditManagerCore.sol#L257-L319) | A permissionless hint about a fixed simulated market. It does not choose amount or authorize credit; the manager performs risk and debt checks again. |
| Security assumptions | [`docs/THREAT_MODEL.md`](../THREAT_MODEL.md#L1-L19), with milestone-specific boundaries at [`#L21-L63`](../THREAT_MODEL.md#L21) | Replay, reentrancy, source-finality, oracle, market, provider, signer, default, and recovery threats; residual assumptions and explicit non-guarantees. |
| Accounting/security invariants | [`docs/INVARIANTS.md`](../INVARIANTS.md#L1-L23), with numerical limits at [`#L33-L45`](../INVARIANTS.md#L33) | Cash conservation, principal conservation, one-draw rule, exact receipts, finality gate, collateral conservation, and testnet lifetime limit. Some are future acceptance criteria, not claims that collateral release exists. |
| Test strategy and evidence | [`docs/TEST_PLAN.md`](../TEST_PLAN.md#L1-L56); [`docs/M2_SECURITY_VERIFICATION.md`](../M2_SECURITY_VERIFICATION.md) | Unit, integration, concurrency, fuzz, invariant and fork test intent; identifies what mocked tests cannot establish. Verification reports are revision-specific. |
| Network / source finality | [`docs/NETWORK_VERIFICATION.md`](../NETWORK_VERIFICATION.md#L1-L27); [`docs/SOURCE_FINALITY_RUNBOOK.md`](../SOURCE_FINALITY_RUNBOOK.md#L1-L25) | Historical read-only chain/proxy observations and a source-evidence procedure. RPC finalized tags are evidence under RPC trust, not an on-chain proof of another chain's consensus. |
| Deployment and operational gating | [`docs/M4_PUBLIC_DEPLOYMENT_HANDOFF.md`](../M4_PUBLIC_DEPLOYMENT_HANDOFF.md#L1-L33); [`docs/M4_FINANCIAL_READINESS.md`](../M4_FINANCIAL_READINESS.md) | Testnet addresses, deployment/operational state, and restrictions. Manifests and runbooks are scoped to a particular stage and authorization; they are not reusable permission to transact. |
| Historical end-to-end result | [`docs/M4E2_LIVE_FINANCIAL_EXECUTION.md`](../M4E2_LIVE_FINANCIAL_EXECUTION.md#L1-L24); [`docs/INTEGRATED_VERIFICATION.md`](../INTEGRATED_VERIFICATION.md#L1-L28) | One actual Base→Lasna→Base callback and 200 cMOCK draw, two borrower repayments, and local integration/gas test details. Historical observations do not constitute an SLA or repeatable production guarantee. |
| Frontend status | [`docs/FRONTEND_INTEGRATION.md`](../FRONTEND_INTEGRATION.md#L1-L9); [`frontend/components/live-financial.tsx`](../../frontend/components/live-financial.tsx#L1); [`frontend/lib/financial-reads.ts`](../../frontend/lib/financial-reads.ts#L1) | Dashboard reads, unsigned drafts, receipt inspection, and the deliberate lack of signing/broadcast. |

### Source-of-truth hierarchy

1. **Runtime behavior:** deployed bytecode/state and the Solidity revision used to build it.
2. **Executable local behavior:** Solidity tests and the implementation source.
3. **Target requirements:** architecture, state-machine, financial-model, security and integration specifications, but only where marked implemented.
4. **Operational evidence:** deployment manifests, reconciliations, receipts and read-only snapshots, each tied to its stage and block.
5. **Product/marketing descriptions:** useful orientation, not a substitute for the preceding sources.

The repository includes many stage-specific `docs/M4E2_*` plans, preflights, authorizations, transaction reconciliations and recovery records. Treat these as historical, transaction-scoped evidence; do not combine their statuses into a timeless claim. `deployments/` contains machine-readable deployment and transaction evidence, while `script/` contains preparation/validation/deployment tooling. Neither is a standalone protocol specification.

## External standards and dependencies

“Mandatory” means relevant to the code's interoperability or correctness. It does not mean every feature in the cited standard is implemented.

| Source | Status for Covenant | Exact use / sections to study |
|---|---|---|
| [EIP-712: Typed structured data hashing and signing](https://eips.ethereum.org/EIPS/eip-712) | Mandatory authorization standard | `encodeType`, `hashStruct`, domain separator, `\x19\x01` digest, RPC typed-data form, and replay/security considerations. Covenant adds its own nonces and agreement/lot ID rules; EIP-712 itself does **not** provide replay protection. |
| [ERC-20 / EIP-20](https://eips.ethereum.org/EIPS/eip-20) | Mandatory token interface assumption for liquidity accounting | `transfer`, `transferFrom`, `approve`, `allowance`, and the requirement to handle `false`. Covenant further requires exact balance deltas and excludes fee-on-transfer/rebasing assets. |
| [EIP-1193 Ethereum Provider JavaScript API](https://eips.ethereum.org/EIPS/eip-1193) | Mandatory browser-wallet interoperability context | `Provider.request`, account/chain events, and wallet error handling. Current UI uses an injected provider for connection/network changes, but does not request signatures or send transactions. |
| [Solidity v0.8.29 documentation](https://docs.soliditylang.org/en/v0.8.29/) | Mandatory compiler/language reference | Solidity types, storage, ABI, events, errors, calls, security considerations and checked arithmetic. Build pins compiler 0.8.29 and Cancun target in [`foundry.toml`](../../foundry.toml#L1). |
| [Foundry documentation](https://getfoundry.sh/) | Mandatory development/test toolchain | Forge test/build, fuzz/invariant testing, Cast and fork testing. The repo records Foundry 1.10.0 in [`docs/ARCHITECTURE.md`](../ARCHITECTURE.md#L34); this version is documented, not pinned in `foundry.toml`. |
| [Reactive Network official docs: Reactive Contracts](https://dev.reactive.network/reactive-contracts) | Mandatory current orchestration interface | Omni `react(LogRecord)`, `subscribe`/`unsubscribe`, system contract, exact-match topic filters, and reaction funding. Current docs retrieved 2026-12-08; docs are continuously updated and do not publish a semantic version. |
| [Reactive Network official docs: Callback Contracts](https://dev.reactive.network/callback-contracts) | Mandatory destination authentication model | Proxy caller authentication **and** injected Reactive-sender authentication; payload first-address injection and callback fee behavior. |
| [Reactive Network official docs: Origins and Destinations](https://dev.reactive.network/origins-and-destinations) | Mandatory configured network/proxy reference | Testnet chain IDs and destination proxies. Cross-check these against current deployment state; addresses/network support can change. |
| [Reactive Network official docs: Economy](https://dev.reactive.network/economy) | Mandatory operational dependency | Separate Lasna reaction reserves and destination-native callback reserves/debt; fee formula, failed-call billing and gas overhead. |
| [Reactive Omni Solidity library, reviewed commit `3ade0dcf1d27e67e5783ef807e73a1b9e0c0cce8`](https://github.com/Reactive-Network/reactive-lib-omni/tree/3ade0dcf1d27e67e5783ef807e73a1b9e0c0cce8) | Exact wire reference; **not imported as a repo dependency** | `IOmniTransport.sol` records the Omni `LogRecord`, callback configuration and system API. Covenant has local minimal interface/payer definitions instead of linking the library. Reconcile ABI and provider code before reuse. |
| [Unichain Network Information](https://developers.uniswap.org/docs/unichain/technical-information/network-information) and [Reactive testnet routing table](https://dev.reactive.network/origins-and-destinations) | Network dependency | Unichain Sepolia 1301 and Base Sepolia 84532 are the collateral and financial chains; Reactive Lasna 5318007 is orchestration. |
| [viem documentation / source](https://viem.sh/) · [locked source tag](https://github.com/wevm/viem/tree/viem@2.58.8) | Frontend implementation dependency | RPC reads, ABI encode/decode, typed-data hashing/recovery. `viem` 2.58.8 is locked in `frontend/pnpm-lock.yaml`; it is not the Solidity execution engine. |

### Versions actually declared/locked

- Solidity: `0.8.29`; EVM target: `cancun` (`foundry.toml`).
- Foundry: `1.10.0` as documented in `docs/ARCHITECTURE.md`; not pinned by a tool-version file.
- Frontend lockfile: Next.js `16.4.5`, React/React DOM `19.3.0`, viem `2.58.8`, TypeScript `5.9.3`, ESLint `9.39.5`.
- Package manager declaration: pnpm `12.18.0` in `frontend/package.json`; README states Node.js 24.
- Reactive wire reference: exact commit above, reviewed 2026-11-24 in `docs/REACTIVE_INTEGRATION.md`; do not infer that the full package is vendored or linked.

Repository implementation inspection found no OpenZeppelin dependency, no imported full `reactive-lib-omni` package, and no committed Solidity library submodule under `lib/`. `IOmniTransport.sol` and `OmniPayer.sol` define local minimal surfaces. The current Solidity source is the definitive source for those local implementations.

### Reactive Omni versus Reactive Legacy

Use the **Omni** model for this repository:

- The Reactive contract executes directly on Lasna; the System calls `react(LogRecord)`.
- Subscription and callback requests use the Omni system interface, including `requestCallbackV_1_0`.
- A destination callback arrives through the pinned callback proxy; the proxy injects the requesting Reactive contract in the first address argument.
- Authenticate both the proxy caller and injected Reactive identity. Fund the Reactive contract in Lasna currency and each receiver in its destination native currency.

Do not treat older examples using `vm`/RVM dual execution or an emitted `Callback` event as the Covenant interface. `docs/REACTIVE_INTEGRATION.md` explicitly says those assumptions are not used; it notes that some legacy examples remain in the official demo catalog. The catalog is supplementary for patterns, not the wire authority for the Omni implementation. An Omni callback request is also not a source-chain finality proof, delivery receipt, or guarantee of automatic redelivery.

## Supplementary, not current Covenant dependencies

- [Reactive official demo catalog](https://github.com/Reactive-Network/reactive-smart-contract-demos): useful patterns; inspect each demo's API generation before copying.
- [Aave V3 Pool interface](https://github.com/aave-dao/aave-v3-origin/blob/main/src/contracts/interfaces/IPool.sol), [Circle USDC address reference](https://developers.circle.com/stablecoins/usdc-contract-addresses), and [Circle CCTP supported chains](https://developers.circle.com/cctp/concepts/supported-chains-and-domains): investigated for possible real-market/settlement paths. No production Aave, Circle USDC, or CCTP execution is implemented by the current demo. Current historical financial execution used Covenant's simulated `cMOCK`, `DemoMarket`, and `DemoOracle`.
- Chainlink and Uniswap oracle documents in [`docs/NETWORK_VERIFICATION.md`](../NETWORK_VERIFICATION.md#L1-L27): candidate research; not a claim that a production oracle is integrated.

## What is and is not proved

- A passing local unit/invariant test establishes behavior in its local fixture and test model, not external network correctness.
- A recorded transaction establishes that particular historical transaction and event, not a delivery SLA, safe repeated journey, honest market valuation, independent committee, or production-ready recovery path.
- The final testnet lifecycle is genuine testnet execution, but its token, market and oracle are simulations; the signer committee is one developer trust domain; and collateral remains locked.
