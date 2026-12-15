# E2E-8D — Lasna RPC discovery and qualification

## Verdict

NOT AVAILABLE — NO SUITABLE PROVIDER FOUND

This was an infrastructure-discovery and read-only verification exercise. No wallet, key, signature, transaction, funding, mint, subscription change, provider deposit, retry, or production configuration change was made. E2E-8 remains no-go and E2E-9 was not started.

## Observation window and method

Public documentation was researched on 2026-12-14. Read-only endpoint probes were attempted at `2026-12-14T16:38:07Z` using IPv4-only JSON-RPC requests with bounded timeouts. The environment could not resolve the RNK hostnames during that probe. The last successful RNK observations carried forward from the E2E-8 blocker investigation were captured at approximately `2026-12-14T15:44:32Z`.

No credential-bearing URL, API key, authorization header, private key or keystore was used or recorded.

## 1. Provider discovery

### Official and RNK-operated sources

Reactive's official network documentation lists Lasna chain ID `5318007`, system contract `0x8888888888888888888888888888888888888888`, and the public RPC hostname `lasna-rpc.rnk.dev`. The official origins/destinations table lists the same endpoint. Reactive's Omni migration announcement also published `lasna-omni-rpc.rnk.dev` for the same chain ID. These are documented as Reactive Network endpoints, not independently operated services.

Sources:

- [Reactive Mainnet / Lasna Testnet](https://dev.reactive.network/reactive-mainnet)
- [Origins & Destinations](https://dev.reactive.network/origins-and-destinations)
- [Reactive Omni testnet announcement](https://blog.reactive.network/reactives-next-chapter-starts-testnet-launch-team-news/)
- [Reactscan documentation](https://dev.reactive.network/reactscan)

| Candidate | Documented identity/provenance | Authentication | Archive claim | Assessment |
| --- | --- | --- | --- | --- |
| `lasna-rpc.rnk.dev` | Reactive Network/RNK public Lasna RPC; listed by official docs | Public JSON-RPC, no key observed | No independent archive/SLA statement found | Existing RNK source; not a second source. |
| `lasna-omni-rpc.rnk.dev` | Reactive Network/RNK Omni migration endpoint in the official announcement | Not established in this environment | No independent archive/SLA statement found | Same operator and likely same service control; not independent. |
| `mcp.rnk.dev` | Reactive Network MCP service documented by RNK | MCP connector/service, not JSON-RPC | Not an archive RPC | Same operator and wrong interface; not a candidate RPC. |
| Reactscan / Lasna explorer | Reactive Network explorer and diagnostics UI | Web/API access, not documented as a JSON-RPC node | Explorer indexing is not archive-RPC proof | Useful evidence surface, not an independent RPC source. |

### Commercial and public-provider search

The published support material for major RPC providers was checked for an explicit Lasna/Reactive chain entry. No provider published a credential-free endpoint or a confirmed `5318007` service during this investigation. EVM compatibility or support for another custom chain was not treated as evidence of Lasna support.

| Provider/service | Published evidence checked | Result for chain `5318007` |
| --- | --- | --- |
| Alchemy | [Feature Support By Chain](https://www.alchemy.com/docs/reference/feature-support-by-chain) | No Lasna/Reactive chain entry or public endpoint identified. A custom-network/private endpoint would require provider confirmation and credentials. |
| Infura | [Supported networks FAQ](https://www.infura.io/faq/general) | Published network list does not include Reactive Lasna. No endpoint or chain confirmation found. |
| Chainstack | [Supported blockchain protocols](https://chainstack.com/protocols/) | Published protocol list includes many EVM networks but no Reactive Lasna entry. Self-hosted capability is not evidence that Chainstack operates a synced Lasna RPC. |
| QuickNode | [Supported chains, node types and pruning](https://www.quicknode.com/docs/platform/supported-chains-node-types) | No Lasna/`5318007` entry found. No public endpoint or archive confirmation found. |
| Chainlist / community lists | Official Reactive origins table and search results | Lasna entries point back to RNK; no independently operated RPC was identified. |

No credible candidate met the minimum requirement of an identified operator, documented `5318007` support and a usable read endpoint. The discovery result is therefore “not available,” not an assumption that no provider could ever offer a private service.

## 2. Ownership and independence assessment

The two named Lasna hostnames are both published by Reactive Network and use the RNK domain. The Omni announcement describes a migration/new architecture, not a separate infrastructure operator. There is no public disclosure establishing that either hostname is served by a different node operator, cloud account, consensus peer set or upstream provider. A different hostname alone is insufficient.

The MCP service and Reactscan explorer are also Reactive-controlled surfaces. Community repositories and tutorials consistently repeat the RNK endpoint; they are documentation mirrors, not independent infrastructure. No evidence was found that a community endpoint proxies a separately operated Lasna node.

**Independence result:** no candidate is independently controlled or independently proven. The existing RNK source remains a single-source dependency.

## 3. Endpoint capability and probe results

The existing RNK endpoint had already answered the standard EVM reads in the E2E-8 blocker investigation, including `eth_chainId`, `eth_blockNumber`, `eth_getBlockByNumber`, `eth_getBlockByHash`, `eth_getTransactionByHash`, `eth_getTransactionReceipt`, `eth_getLogs`, `eth_call`, `eth_getCode` and `eth_getStorageAt`. It also answered the RNK-specific `rnk_getFilters` method; the observed response version was `32560` with exactly one matching active financial filter.

Those observations qualify the existing endpoint's observed interface only. They do not qualify a second source, prove archive retention, or establish independent finality.

At `2026-12-14T16:38:07Z`, the following read-only probes were attempted:

| Candidate | `eth_chainId` | Standard methods | `rnk_getFilters` | Latency/errors |
| --- | --- | --- | --- | --- |
| RNK `lasna-rpc` | Not reached | Not reached | Not reached | DNS resolution failure in this environment. |
| RNK `lasna-omni-rpc` | Not reached | Not reached | Not reached | DNS resolution failure in this environment. |
| Commercial/community candidates | No verified endpoint | Not attempted | Not attempted | No documented `5318007` endpoint to probe. |

The current probe failure is a transport observation, not evidence that the chain is down or that the two RNK hostnames are inconsistent. It does prevent a fresh same-block comparison in this environment.

Latency and limits: no successful response was available from either hostname at the probe timestamp, so no round-trip latency, throughput or rate-limit number is reported. The DNS errors occurred before an HTTP request and must not be interpreted as an RPC rate-limit response. No provider-published rate limit or archive retention guarantee for an independent Lasna service was found.

## 4. Read-only comparison evidence

The approved RNK comparison baseline from the blocker investigation was:

| Field | RNK observation |
| --- | --- |
| Chain ID | `5318007` |
| Latest block | `10,739,512` |
| Latest block hash | `0x3de18690d9de59c6d6927969088724f900cee54ee7cf8b93195081f4dc8b2b04` |
| FinancialReactive runtime hash | `0xb503d92558c75f5a5a0a23fcb4e620b4ae5bfa28e607296640a063a52d135f89` |
| System runtime hash | `0xcd91126ed666997bcf1522fd3f502aea129c440b353b8a8f3aa73636938010ad` |
| FinancialReactive active/callback gas | `true` / `1,000,000` |
| FinancialReactive reserve/debt | `727244000000000000` wei / `0` |
| Matching filter | UID `0x457a59d917b5614ca94aa8c8f891e20d`, one active match |

There is no second-source row because no independent candidate was reachable and qualified. Consequently, the required comparisons—same pinned block number/hash, transaction and receipt, event logs, FinancialReactive bytecode, system/provider accounting, and historical state—remain **not performed against an independent source**. No temporary height difference is being misclassified as a chain inconsistency.

## 5. Historical and archive capability

Neither official RNK documentation nor the provider materials reviewed promise an independently verifiable archive service for Lasna. The RNK endpoint's prior historical reads establish only what that service returned at that time; they do not establish a separate archive node or retention guarantee. The Reactscan explorer's indexed pages are not a substitute for `eth_call` at a pinned historical block or a second receipt/log source.

The required Covenant archive checks—historical block/hash, receipt, event topics/data, `positions`, `borrowers`, `lockAmounts`, `positionId`, system state and provider accounting—therefore cannot be independently qualified. `rnk_getFilters` is a proprietary RNK method; no equivalent method was found in any independent service. Contract state and event history could partially establish filter behavior, but cannot prove the service's current subscription registry without an independent RPC or authenticated provider export.

## 6. Officially supported node-software investigation

The question was whether an independently operated node can be run from officially supported Reactive software, rather than whether a generic EVM RPC can be pointed at chain ID `5318007`.

### What the official material establishes

- Current Reactive documentation says Omni runs as a standard EVM chain on CometBFT, that ordinary `cast`/EVM tooling works, and that the public RNK RPC and RNK-specific RPC methods are the supported connection path. It does not publish a Lasna node-operator installation guide, binary, genesis package, peer list, state-sync instructions, validator onboarding procedure or archive-node profile. See [Getting Started](https://dev.reactive.network/) and [Reactive Mainnet / Lasna Testnet](https://dev.reactive.network/reactive-mainnet).
- The official roadmap states an intention to open the full stack and add independent validator teams. It describes a planned 7–15 genesis-validator launch and a phased timeline, but it is a roadmap statement, not a currently reproducible node distribution or an authorization to join Lasna. See [Reactive Network roadmap](https://blog.reactive.network/reactive-network-roadmap/).
- The official GitHub organization currently exposes public application/tooling repositories, including `system-smart-contracts`, `reactive-lib-omni`, `reactive-conformance`, `reactive-test-lib`, `backrest-operator` and `geth-rnk2-genesis`. The [organization repository index](https://github.com/Reactive-Network) does not identify a complete current Omni validator/full-node distribution. `backrest-operator` is a Kubernetes backup operator, and `geth-rnk2-genesis` is a Geth/genesis repository; neither is a documented Lasna CometBFT application plus network deployment package. The latter repository's own description identifies it as a Geth genesis loader, not an Omni node.
- CometBFT's generic documentation explains how to run a node only after an application, exact genesis, validator set and peer configuration are supplied. A stock `cometbft node` or stock `geth` process would create/join a different or incomplete network; it is not evidence of a canonical Lasna replica. See [CometBFT node usage](https://github.com/cometbft/cometbft/blob/main/docs/core/using-cometbft.md).

### Missing artifacts required for a genuine independent replica

An operator would need, at minimum, the exact Reactive Omni application/execution binary and version, chain genesis and application state, validator-set and upgrade information, peer/seed or state-sync configuration, RPC/ABCI wiring, system-contract and event-ingestion behavior, and an explicit admission path for a non-validator archive/full node. Archive service operation would additionally require a retention policy, snapshot/checkpoint process and proof that historical state is served locally rather than proxied to RNK.

None of those artifacts or procedures were found in the public official materials reviewed. The existence of public CometBFT source, a Geth fork, Solidity system contracts or a generic local testnet recipe is insufficient. Building a private fork, replaying a public snapshot, or running a generic EVM node would not be an officially supported canonical Lasna node and would not satisfy E2E-8D independence.

### Conditional path if Reactive publishes the package

If Reactive later publishes a complete, version-pinned Omni node package and permits independent read-only peers, an operator could run it on separately controlled infrastructure without touching Covenant keys. Qualification would then require: local chain ID and genesis/app-hash verification; peer identity and sync evidence; same pinned block/header hash and receipts as RNK; bytecode/system/provider state comparison; historical `eth_call` and log/receipt checks; latency/error/rate-limit measurements; and an explicit finding on whether `rnk_getFilters` is implemented or replaced by independently verifiable contract/event state. Only after those checks could the endpoint be considered for E2E-8D.

**Node-software result:** an independently operated canonical Lasna node is not currently reproducible from officially published Reactive node software and deployment artifacts. This preserves the discovery verdict below.

## 7. Unresolved differences and limitations

- Official materials currently expose both `lasna-rpc.rnk.dev` and `lasna-omni-rpc.rnk.dev` across the migration timeline. Their ownership is the same, and their infrastructure relationship is undisclosed.
- The current sandbox experienced DNS failures for both hostnames at the probe timestamp; no fresh latency or rate-limit distribution can be reported.
- No provider confirmed archive depth, rate limits, authentication model, or `rnk_getFilters` compatibility for an independent endpoint.
- A hosted custom-network endpoint, if offered privately by a commercial provider, would require operator confirmation, credential handling outside this repository, and a new read-only qualification run. It is not inferred from generic EVM support.
- `SEC-RISK-01` and every E2E-8 lifecycle gate remain unchanged.

## 8. Qualification decision

The discovery found only Reactive/RNK-controlled endpoints and community references to those endpoints. No independent operator with documented chain `5318007` support, required JSON-RPC methods, historical access and comparable provider state was identified or reachable. The RNK Omni hostname is not an independent second source.

**NOT AVAILABLE — NO SUITABLE PROVIDER FOUND**

Do not add an unverified endpoint to production configuration. Keep the E2E-8 single-source risk explicit; the operator may later qualify a separately controlled provider, or formally accept the single-source limitation as a distinct decision. This document does not authorize live execution or E2E-9.
