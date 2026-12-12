# E2E-0 verification

## Baseline

Branch `main`, HEAD `8f40d3ca85fe4e6a51aab9122c00002dd758f4f8`. The working tree already contained a user edit in `docs/learning/SOURCE-INVENTORY.md`. That edit was preserved. No branch, worktree, commit or public deployment was created.

The baseline had historical deployment constants and three optional RPC overrides, a browser-injected account and switch flow, live RPC chain checks, read-only API operations and unsigned draft preparation. It included a Chromium mock regression and the Foundry M3-D/M4 integration tests. There was no `docs/e2e` directory, explicit mocked mode, local manifest loader or three-node deployment runner. Baseline lint, typecheck and all 15 frontend unit tests passed.

## Files

| Files | Purpose |
| --- | --- |
| `frontend/lib/financial-environment.ts` | Server-selected modes, manifest completeness, local endpoint restrictions, validation and historical defaults. |
| `frontend/lib/financial-reads.ts`, `frontend/app/api/financial/route.ts` | Build read adapters from validated configuration, verify RPC identity, refuse unmocked fixture requests and label responses. |
| `frontend/app/dashboard/[[...section]]/page.tsx`, `frontend/components/wallet.tsx`, `frontend/components/live-financial.tsx` | Test-environment labels, synthetic wallet boundary and use of the active verified draft domain for the existing offline calldata encoder. |
| `frontend/scripts/local-financial.mjs` | Start, deploy, verify, snapshot, reset and shut down three disposable chains using existing compiled contracts and test fixtures. |
| `frontend/tests/draft-lifecycle.browser.mjs`, `frontend/tests/live-financial.test.ts`, `frontend/tests/financial-environment.test.ts` | Retained browser and read regressions, explicit mocked mode, fixture receipt states and new safety coverage. |
| `docs/e2e/` | Architecture, example configuration, verification and E2E-1 acceptance criteria. |

Historical constants, chain definitions, receipt evidence, homepage, Rive assets, guidance pages, production contracts, checked-in ABIs, and historical deployment manifests match HEAD. Historical reads still use the original public addresses and chain checks. Existing pinned-read and unsigned encoding tests passed. A simulated RPC outage yielded a 503 error with no fixture fallback. Server selection ignored request-level attempts to switch mode. The fixture runner used loopback nodes and their disposable Anvil accounts for deployment and callback route setup. There were no public writes or key reads.

## Results

| Check | Result |
| --- | --- |
| Lint and TypeScript | Passed on the final code. |
| Frontend unit tests | 22 passed, 0 failed. The original 15 tests remain, with seven additional environment tests. |
| Unsigned-draft browser regression | Passed at widths 375 and 1440 px on the production build in mocked mode, including stale draft removal, wallet changes, fixture error recovery and disabled registration signing/submission controls. |
| Existing Foundry lifecycle simulation | Two matching tests passed, zero failed. The run exercised mock attestation and transport already present in the repository. |
| Local fixture deployment | Fresh chain identities and code verified on 84532, 1301 and 5318007. Base and Lasna callback bindings matched and the local Lasna route was active. A second fresh setup produced a byte-identical deployment manifest. |
| Local reset | Mined a block on every chain after snapshot, restored all original heads and checked deployment bytecode. An explicit interactive reset also passed. |
| Historical production smoke | Homepage, guide, dashboard overview, demonstration, and live agreement creation rendered with the original labels and evidence. An attempted request-level mode override was ignored. |
| Local production API | Cash, custody, activity, callback readiness and unsigned approval passed. The draft targets the local token and authorizes the local vault in its calldata. POST returned 405. |
| Production build | Passed. Next.js reported the existing multiple-lockfile root inference warning. |
| Whitespace | E2E-0 files passed. Repository-wide `git diff --check` reports pre-existing trailing whitespace in the preserved user edit at `docs/learning/SOURCE-INVENTORY.md:10`. |

The verified local fixture state is intentionally pre-origination. It supports reads and unsigned contract preflight without creating financial positions. Actual Reactive delivery, public RPC availability and complete browser-driven financial execution remain outside this milestone. See [architecture and commands](E2E-ARCHITECTURE.md) and [E2E-1 acceptance criteria](E2E-ROADMAP.md).
