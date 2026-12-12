# Covenant E2E architecture

`COVENANT_FINANCIAL_ENV` selects the server-side financial mode. Existing deployments with the variable omitted keep historical mode. Use explicit `mocked` or `local` for tests. Browser query parameters select dashboard views and cannot change this environment.

```mermaid
flowchart LR
    UI[Dashboard and unsigned preparation] --> API[GET financial API]
    UI --> Wallet[Wallet boundary]
    API --> Historical[Historical read-only RPCs]
    API --> Local[Validated loopback manifest]
    Local --> Base[Base Anvil]
    Local --> Uni[Unichain Anvil]
    Local --> Lasna[Lasna Anvil]
    Mock[Browser fixture harness] --> UI
    Mock --> Wallet
    Wallet --> Account[Disposable account or fixture wallet in test modes]
    Uni -. lock evidence in future tests .-> Base
    Base -. risk event in future tests .-> Lasna
    Lasna -. simulated callback in future tests .-> Base
```

| Mode | Financial data | Wallet |
| --- | --- | --- |
| Historical | Pinned public contracts and existing RPC defaults or server-side overrides. Guided evidence and demonstration remain available. | Existing injected wallet and public Base/Unichain network switching. |
| Mocked | The browser harness intercepts financial API calls with deterministic fixture responses. The server refuses financial queries and never creates an RPC client in this mode. Receipt fixtures model pending, confirmed and unknown observations. | Fixture-only injected provider rejects methods outside its explicit test responses. |
| Local | A complete explicit manifest points to deployed fixtures on loopback. The read and unsigned-preparation API reuses the normal contract adapters. | Connect selects the public address of a disposable account. Network changes select the local view and never contact an injected wallet or add a public network. |

Financial signing and submission are disabled in all modes. RPC credentials remain server-side. No key material enters the frontend. Existing historical RPC errors are surfaced without returning fixtures.

## Local topology and trust

| Node | Chain ID | Endpoint | Components |
| --- | --- | --- | --- |
| Base | 84532 | `http://127.0.0.1:18545` | Demo token, oracle, market, verifier, adapter, factory, manager, credit vault, risk registry, callback receiver and test proxy. |
| Unichain | 1301 | `http://127.0.0.1:18546` | Native collateral custody. |
| Lasna | 5318007 | `http://127.0.0.1:18547` | Financial Reactive contract and existing mock system. |

Production contracts require these chain IDs. Each node is a fresh Anvil child process, with no forks, upstream RPCs or inherited environment settings other than executable search path. The setup checks that ports are free and verifies chain ID, Anvil identity, genesis timestamp and a fresh head before deployment. The frontend permits only the three exact loopback URLs in local manifests, blocks redirects, checks the RPC chain ID and Anvil identity, and rejects missing, duplicate, malformed, zero or historical contract addresses. Historical overrides reject the three reserved ports. Contract deployment block numbers and all addresses are validated before reads, with deployed bytecode checked by the fixture runner.

Deployment order is Unichain custody, Base token/market/oracle, verifier and adapter using the predicted manager address, Base factory (manager and vault), registry, test system/proxy, Lasna Reactive, Base receiver, and Lasna route configuration. The runner reads only Foundry artifact ABI and bytecode. Production contract source and checked-in frontend ABIs are unchanged.

Anvil account positions are deterministic. Account 0 deploys Base contracts and acts as demo operator and verifier governance/emergency authority. Account 1 owns the custody binder role, account 2 operates the simulated Reactive route, accounts 3 and 4 are borrower and lender, and accounts 5 through 8 are verifier attestors. These disposable accounts are shared fixtures across nodes. No production credential is needed. The public fixture account and role addresses may appear in the generated manifest.

The existing Foundry M3-D harness exercises three-of-four attestation signatures, risk observation, receiver authentication, draw and repayment using simulated transport. E2E-0 installs those existing system/proxy fixtures but creates no loans, locks no collateral and originates no financial execution. Future browser tests must bind attestation facts to the actual local custody event and use three fixture attestors. A relay must map the real local risk event to the simulated system and authenticated proxy and check the receiver and manager separately. This setup does not model Reactive Network operation, source finality, provider funding or real delivery timing.

## Commands

From the repository root, build Foundry artifacts with `forge build --offline` when needed. From `frontend`:

```sh
node scripts/local-financial.mjs start
```

Keep the process open. It deploys and checks all nodes, then writes `/tmp/covenant-e2e-0-local.json`. Enter `reset` to revert all nodes to their post-deployment snapshots and renew snapshot IDs. Pause reads while resetting. If any chain fails to restore, the runner shuts down the nodes. Enter `quit` or press Ctrl-C to stop. Restart for fresh deterministic deployments.

In a second terminal from `frontend`, explicitly select local mode using the generated manifest:

```sh
node scripts/local-financial.mjs verify
COVENANT_FINANCIAL_ENV=local COVENANT_LOCAL_MANIFEST="$(cat /tmp/covenant-e2e-0-local.json)" pnpm start --hostname 127.0.0.1 --port 3266
```

After building Next.js, check `http://127.0.0.1:3266/api/financial?query=cash`, then `collateral` and `readiness`. The response header is `X-Covenant-Environment: local`. The dashboard marks local fixtures and can prepare unsigned drafts using the disposable account.

Run `pnpm test` for the frontend unit suite. To verify mocked mode, start the built frontend with `COVENANT_FINANCIAL_ENV=mocked pnpm start --hostname 127.0.0.1 --port 3265`. Use a disposable Chromium profile with its loopback debugging endpoint on port 9290 and run `node tests/draft-lifecycle.browser.mjs`. Set `COVENANT_TEST_WIDTH=1440` for desktop. The harness probes the server mode before injecting a wallet or operating the browser. Chromium CDP covers the existing draft, stale input and wallet events directly. Playwright is deferred until fixture orchestration and test isolation justify migrating that coverage.

The existing complete **contract-level simulated** path runs from the repository root with `forge test --offline --match-test testEndToEndAuthenticatedFinancialExecutionAndRepayment`. A complete browser-driven financial lifecycle command requires E2E-1 and specific authorization. See [roadmap](E2E-ROADMAP.md).
