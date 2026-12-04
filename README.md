<div align="center">
  <img src="docs/assets/covenant-banner.svg" alt="Covenant — cross-chain liquidity backstop protocol" width="100%" />
  <p><strong>Capital committed. Liquidity when it matters.</strong></p>
  <p><a href="https://covenant-sable.vercel.app/">Live application</a> · <a href="https://covenant-sable.vercel.app/dashboard/demo">Guided demonstration</a> · <a href="docs/M4E2_LIVE_FINANCIAL_EXECUTION.md">Execution evidence</a></p>
  <p>Reactive Omni Buildathon · Every Second Counts · Testnet prototype</p>
</div>

## Overview

Covenant is a **cross-chain liquidity backstop protocol**: a lender commits bounded capital in advance, and an eligible risk event can initiate a purpose-bound repayment of a borrower's designated obligation. Reactive Network coordinates the event and authenticated callback; the Base-side credit manager remains the authoritative financial ledger.

The recorded testnet demonstration completes the lifecycle: collateral is locked on Unichain Sepolia, a Base Sepolia risk signal is observed on Reactive Lasna, and an authenticated callback triggers a 200 cMOCK draw on Base. The borrower then repays principal and interest. **cMOCK, the external market and the oracle are simulated testnet dependencies; Covenant is not a production lending service.**

## The problem

A borrower approaching liquidation may hold assets on one network while needing immediate liquidity on another. Manual monitoring, sourcing capital and executing transactions introduce delay. A lender providing that capital also needs clear limits on the amount and purpose of a draw. Covenant explores prearranged, purpose-bound credit; it does not guarantee liquidation prevention or remove credit risk.

## The approach

- **Commit before distress.** A lender deposits test tokens and authorizes a bounded agreement with the borrower.
- **Verify collateral evidence.** A trusted committee attests to a finalized Unichain collateral lock under a defined policy.
- **Coordinate execution.** Reactive observes an eligible Base risk signal and requests an authenticated Base callback.
- **Constrain the draw.** The manager rechecks eligibility and routes the authorized amount through an adapter to the designated market.
- **Settle debt.** Borrower repayment is credited to the bound lender, with interest allocated before principal.

## Three-chain architecture

```mermaid
flowchart LR
    subgraph U["Unichain Sepolia · 1301"]
        CV["CollateralVault"]
    end
    C["Trusted 3-of-4 attestor committee"]
    subgraph B["Base Sepolia · 84532"]
        V["Collateral attestation verifier"]
        LV["CreditLiquidityVault"]
        M["CreditManager"]
        S["RiskSignalRegistry"]
        P["Callback proxy"]
        R["FinancialCallbackReceiver"]
        A["DemoAdapter"]
        D["Simulated market and oracle"]
        T["Mock cMOCK"]
    end
    subgraph N["Reactive Lasna · 5318007"]
        F["FinancialReactive"]
    end
    CV -->|"Finalized lock evidence"| C --> V --> M
    D --> S -->|"Risk signal"| F -->|"Callback request"| P --> R --> M
    LV -->|"Reserved liquidity"| M --> A -->|"Market repayment"| D
    T --- LV
```

The collateral attestation is a **separate trusted process**, not a trustless Reactive bridge. The demonstrated financial signal originates on Base and returns to Base through Lasna.

## Financial lifecycle

```mermaid
sequenceDiagram
    participant L as Lender
    participant B as Borrower
    participant U as Unichain vault
    participant C as Attestor committee
    participant V as Base verifier
    participant M as Base credit manager
    participant Q as Base liquidity vault
    participant S as Base risk registry
    participant R as Reactive Lasna
    participant P as Base callback receiver
    participant D as Simulated market
    L->>Q: Deposit and authorize commitment
    B->>M: Register bilateral signed agreement
    B->>U: Lock bound collateral
    C->>V: Attest to finalized lock
    M->>Q: Activate and reserve liquidity
    S->>R: Emit eligible risk signal
    R->>P: Request callback through provider proxy
    P->>M: Authenticate and invoke eligible execution
    M->>Q: Consume reservation
    M->>D: Repay market through adapter
    M->>M: Record verified repayment as principal
    B->>M: Repay principal and interest
    M->>Q: Credit the bound lender
    M->>M: Close when debt is zero
```

The test agreement used a 300 cMOCK commitment, one 200 cMOCK draw, a maximum 50% LTV and 5% simple APR. Those are demonstration parameters, not a commercial offer. Collateral remains locked after closure.

### Liquidity through the lifecycle

```mermaid
flowchart LR
    A["Funded<br/>1,000 free"] --> B["Activated<br/>700 free + 300 reserved"]
    B --> C["Drawn<br/>800 free + 200 receivable"]
    C --> D["Repaid<br/>1,000.001141 free"]
```

Vault cash and the outstanding receivable are different accounting quantities. The unused 100 cMOCK reservation returns to free liquidity after the 200 cMOCK draw.

## Reactive Network integration

`FinancialReactive` subscribes to the Base risk registry, observes a matching event and requests a callback. The Base receiver checks the provider and Reactive sender, validates the route and trigger, and calls the manager. The manager independently revalidates the agreement, risk and financial conditions; Reactive is not the financial ledger. A callback request alone is not proof of delivery or successful financial execution.

The demonstrated callback gas setting was 1,000,000. The signal and callback block timestamps differed by three seconds; that is **not a measured wall-clock latency, delivery guarantee or proof of finality**.

## Verified financial results

These are reconciled **historical testnet results**, not current live balances.

| Metric | Before draw | After draw | After repayment |
|---|---:|---:|---:|
| Simulated market debt | 800 cMOCK | 600 cMOCK | 600 cMOCK |
| Simulated health factor | 1.05 | 1.40 | 1.40 |
| Covenant outstanding principal | 0 | 200 cMOCK | 0 |
| Lender free liquidity | 700 cMOCK | 800 cMOCK | 1,000.001141 cMOCK |
| Reserved liquidity | 300 cMOCK | 0 | 0 |
| Agreement state | Active | Drawn | Closed |

**Principal repaid:** 200 cMOCK · **Interest paid:** 0.001141 cMOCK · **Outstanding principal and interest:** zero · **Lifetime principal created:** 200 cMOCK.

![Chart showing simulated market debt falling from 800 to 600 cMOCK](docs/assets/financial-results.svg)

The first borrower payment left two token base units because interest accrued between preview and inclusion. A separately authorized corrective payment cleared both and closed the agreement. Provider debts were zero at the checked closeout snapshot, and one matching draw event was observed.

## On-chain transaction evidence

| Event | Network | Transaction |
|---|---|---|
| Replacement collateral lock | Unichain Sepolia | [View lock](https://sepolia.uniscan.xyz/tx/0x339304681bc6b71dd36d4cc3d7ffb1b340ce85705930e6f27f9670f22fb5dcec) |
| Risk signal | Base Sepolia | [View signal](https://base-sepolia.blockscout.com/tx/0x8c6f12f005ceb6213b938855bb145485c8323baf157ae04ca226ae06f3728340) |
| Reactive observation and request | Lasna | [View reaction](https://lasna.reactscan.net/tx/0x86c5f1da15a7117260bf1b85a19ccb06d405ec7ea768a944820c9f62bf48ab80) |
| Authenticated callback and draw | Base Sepolia | [View callback](https://base-sepolia.blockscout.com/tx/0x6160a0534215343850665d207eb75931b2f39825e49ca625173ef8b6ae1bc621) |
| Initial borrower repayment | Base Sepolia | [View repayment](https://base-sepolia.blockscout.com/tx/0x1eb0ae8fe5a2bb41b1df70dd41e2ef5ec7d13b137e904393d85a33069c8b7572) |
| Corrective repayment and closure | Base Sepolia | [View closure](https://base-sepolia.blockscout.com/tx/0x2c197c8004f7fb9a9a77e4f22179cb446e71db28c26d7e90e8347d628074f578) |

Agreement: `0xeb989f85b80f2e0edf99d8535d8df2ad0a670711422c8182ef0b2d626bd6c4be`. See the [reconciliation](docs/M4E2_LIVE_FINANCIAL_EXECUTION.md) for operation identifiers, token movements, blocks and provider reserves.

## Smart contracts and deployed addresses

Addresses are testnet deployments. Chain ID is part of each contract's identity.

| Network | Contract | Address |
|---|---|---|
| Unichain Sepolia | CollateralVault | [`0x21AB80a429b48Cc4dFBE35308096930472f56954`](https://sepolia.uniscan.xyz/address/0x21AB80a429b48Cc4dFBE35308096930472f56954) |
| Reactive Lasna | FinancialReactive | [`0x50F06f109762F5100678F3Ee48b01bd08fCef167`](https://lasna.reactscan.net/address/0x50F06f109762F5100678F3Ee48b01bd08fCef167) |
| Base Sepolia | DemoToken | [`0xC8013185D548990956B9b0CF4bee55C3BE3DF3e9`](https://base-sepolia.blockscout.com/address/0xC8013185D548990956B9b0CF4bee55C3BE3DF3e9) |
| Base Sepolia | DemoOracle | [`0xeBC6B76b9cA1dA2934D89e43bd72Ef0ba9258680`](https://base-sepolia.blockscout.com/address/0xeBC6B76b9cA1dA2934D89e43bd72Ef0ba9258680) |
| Base Sepolia | DemoMarket | [`0x2e1DF1C633972B4C8e2d9148484f592A5b48e244`](https://base-sepolia.blockscout.com/address/0x2e1DF1C633972B4C8e2d9148484f592A5b48e244) |
| Base Sepolia | CollateralAttestationVerifier | [`0x62932522aD51c7674EfdC6eEEd9ff34d2cC9c8bb`](https://base-sepolia.blockscout.com/address/0x62932522aD51c7674EfdC6eEEd9ff34d2cC9c8bb) |
| Base Sepolia | DemoAdapter | [`0x4505Adc907a4706B46502f2a2120320eeA45D214`](https://base-sepolia.blockscout.com/address/0x4505Adc907a4706B46502f2a2120320eeA45D214) |
| Base Sepolia | DemoDeploymentFactory | [`0x7636Ef980CAcf50A85FD0544294A25c9E022a1f6`](https://base-sepolia.blockscout.com/address/0x7636Ef980CAcf50A85FD0544294A25c9E022a1f6) |
| Base Sepolia | TestnetCreditFactory | [`0x525d7D8a4856008dbc7C56C2380F5D9cBC3B1bC2`](https://base-sepolia.blockscout.com/address/0x525d7D8a4856008dbc7C56C2380F5D9cBC3B1bC2) |
| Base Sepolia | TestnetCreditManager | [`0xF3EB9c4bDD0cB5B538c8B9ccb6b81A7898798E81`](https://base-sepolia.blockscout.com/address/0xF3EB9c4bDD0cB5B538c8B9ccb6b81A7898798E81) |
| Base Sepolia | CreditLiquidityVault | [`0x87B3E5Ca30C3CCdD6182539Ffff004dbA47F3865`](https://base-sepolia.blockscout.com/address/0x87B3E5Ca30C3CCdD6182539Ffff004dbA47F3865) |
| Base Sepolia | RiskSignalRegistry | [`0xDdAc9a747Cbd7108709Ca23445d3aF175eeDF5e8`](https://base-sepolia.blockscout.com/address/0xDdAc9a747Cbd7108709Ca23445d3aF175eeDF5e8) |
| Base Sepolia | FinancialCallbackReceiver | [`0x857B0Cc84742B24458FA7632FC70AF7C478e54AE`](https://base-sepolia.blockscout.com/address/0x857B0Cc84742B24458FA7632FC70AF7C478e54AE) |

The [deployment handoff](docs/M4_PUBLIC_DEPLOYMENT_HANDOFF.md) includes deployment transactions, blocks and ABI artifact locations.

## Application

Judges can explore the [recorded lifecycle](https://covenant-sable.vercel.app/dashboard/demo) without a wallet, testnet funds or transactions. The interface distinguishes verified historical evidence, current live reads and illustrative simulation. Live financial submission and wallet signing are disabled in the interface.

### Cinematic homepage

![Covenant production homepage](docs/assets/homepage.png)

### Unified dashboard

![Covenant historical execution dashboard](docs/assets/dashboard.png)

### Guided execution evidence

![Covenant guided historical execution timeline](docs/assets/evidence.png)

### Mobile

<img src="docs/assets/mobile-home.png" width="300" alt="Covenant mobile homepage" /> <img src="docs/assets/mobile-dashboard.png" width="300" alt="Covenant mobile dashboard" />

## Security and trust model

- Agreement authorization uses bilateral EIP-712 consent and independent borrower and lender nonces.
- Collateral evidence uses a trusted 3-of-4 committee with expiry, epoch and conflict checks. All four demonstration signers are in **one developer-controlled trust domain**; these attestations are not decentralized consensus proofs.
- Commitments, one non-revolving draw, purpose-bound adapter execution and replay protection constrain the financial path. Successful principal creation is atomic with verified market repayment.
- The testnet manager has a 300 cMOCK lifetime principal cap; repayment does not replenish it. Emergency suspension restricts new verification and draws while repayment remains available.
- Interest accounting retains fractional carry; full payoff rounds up when needed. The token allowance spender for repayment is the **CreditLiquidityVault**, not the manager.
- At closeout, the borrower's remaining vault allowance was **0.026257 cMOCK** and had not been revoked.

These controls are not a substitute for independent audit, operational security or economic risk assessment.

## Technology stack

| Layer | Technology |
|---|---|
| Contracts | Solidity 0.8.29, Foundry, Cancun EVM target |
| Orchestration | Reactive Network / Lasna |
| Testnets | Base Sepolia and Unichain Sepolia |
| Frontend | Next.js App Router, React, TypeScript, CSS |
| EVM integration | viem and an injected wallet provider |
| Verification | Foundry tests and Python manifest validators |
| Hosting | Vercel |

## Repository structure

| Path | Purpose |
|---|---|
| `src/` | Solidity vaults, credit engine, testnet fixtures and Reactive contracts |
| `test/` | Contract, invariant and validator tests |
| `script/` | Deployment and verification tooling |
| `deployments/` | Deployment and execution manifests |
| `docs/` | Architecture, security model, evidence and runbooks |
| `frontend/` | Application and marketing site |

## Local development

Requirements: Foundry, Node.js 24 and pnpm 12. Clone the repository and run from its root:

```bash
git clone https://github.com/Sharon-dev-create/convenant.git
cd convenant
forge build
forge test

cd frontend
pnpm install --frozen-lockfile
pnpm dev
```

Open `http://localhost:3000`. The public testnet RPC defaults require no environment variables for local browsing. Optional server-only overrides are `COVENANT_BASE_RPC_URL`, `COVENANT_UNICHAIN_RPC_URL` and `COVENANT_LASNA_RPC_URL`; see [frontend setup](frontend/README.md). Keep credential-bearing URLs and secrets out of Git. Exploring historical evidence requires no signer or transaction.

## Testing and verification

From the repository root:

```bash
forge test
python3 -m unittest discover -s test -p 'test_*.py'
git diff --check

cd frontend
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

| Suite | Last verified result |
|---|---|
| Foundry | 208 passed, 0 failed |
| Python validator suite | 407 passed |
| Frontend tests | 13 passed |
| Frontend lint, typecheck and production build | Passed |

These are project verification results, **not an independent audit**. Public RPC and explorer availability can vary. The documented real-wallet extension check remained pending. Base transaction links use Blockscout because automated BaseScan requests returned HTTP 403. The Next.js build reports a multiple-lockfile workspace-root inference warning.

## Current limitations

- Testnet-only prototype with mock cMOCK, market and oracle; no real-value lending.
- The collateral vault is lock-only. Collateral release, liquidation recovery and production cross-chain recovery are unsupported.
- Committee attestations are trusted and are not independently decentralized source-finality proofs.
- Callback delivery and liquidation prevention are not guaranteed. The completed agreement cannot be drawn again.
- The frontend presents historical evidence and read-only testnet state; unsigned drafts are not executed transactions.
- A small borrower-to-vault token allowance remains at the recorded closeout snapshot.

## Future roadmap

Possible future work includes collateral release and recovery design, stronger finality verification and independently operated attestors, integration with real lending markets and oracles, production monitoring and failure recovery, independent audits, and economic stress testing. These are **proposed**, not shipped functionality.

---

<div align="center"><strong>Covenant</strong> · Capital committed. Liquidity when it matters.</div>
