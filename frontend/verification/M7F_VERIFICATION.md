# M7-F frontend verification

The existing homepage visual direction and artwork remain in use. The wallet-free `/dashboard/demo` presents the verified historical lifecycle and links to transaction explorers; the agreement link opens the separate live read by its actual ID. Other demonstration-mode pages retain their labeled pre-execution simulated data. No signing, broadcasting or financial writes were enabled.

Checks in this workspace: `npm run lint`, `npm run typecheck`, `npm test` (13 passing tests), and `npm run build` passed. Next.js reports a multiple-lockfile root inference warning. A local headless Brave browser rendered the homepage and evidence at 320, 375, 768, 1024 and 1440 CSS pixels without horizontal document overflow; the evidence page displayed eight transaction links. Dashboard overview, agreement list and creation, liquidity, collateral, activity, demo, design-foundation and the actual live agreement route rendered. No JavaScript exceptions or browser log errors were observed in the automated route pass. Browser reduced-motion emulation was enabled and detected; this does not prove every animation is absent. Keyboard Tab reached a link.

A mock injected provider was used to test wallet connection, unsupported network indication, Base testnet switching and in-app disconnect. This is not a test of a real wallet extension or its permission-revocation interface. The live financial API returned the actual closed agreement in a local read-only check; existing tests cover unavailable RPC behavior. Uniscan and Reactscan transaction URLs returned HTTP 200 in a read-only check; BaseScan returned HTTP 403 to the automated client, so browser access to that explorer remains unverified. Explorer availability can change. External RPC and actual wallet behavior remain deployment-time checks.

Screenshots: `screenshots/evidence-375.png`, `screenshots/evidence-1440.png`, `screenshots/home-375.png` and `screenshots/home-1440.png`. Captures use the local development server and may contain its development indicator. They are static evidence, not an accessibility audit.

No public deployment or write transaction was performed.

Tracked-path checks found no `.env` file, keystore, signature file or private-key file. A limited scan of tracked files found no PEM private-key headers or Alchemy-key-pattern strings; this is not a complete secret audit. `.env.example` contains configuration examples only.

## Final production pass

The operator-hosted production server on `localhost:3001` was inspected in headless Brave. Homepage and guided evidence were rendered at 320, 375, 768, 1024 and 1440 pixels with no horizontal document overflow. Desktop Protocol and Architecture links stayed on the approved homepage at `/#protocol` and `/#architecture`; the latter target landed 76px below the viewport top. Launch App opened `/dashboard`. On mobile, the navigation opened with named controls, the Architecture link remained on the homepage, and Escape closed the menu and restored focus. Keyboard Tab produced a visible focus outline. The homepage heading sequence was H1 → H2 → H3; the evidence sequence was H1 → H2 → H3 → H4. No unnamed buttons were found on those two tested views. Reduced-motion emulation was detected. Evidence-page body text and muted text were inspected against the black body background; this is a focused check, not a comprehensive contrast or accessibility audit.

Dashboard, agreements, liquidity, collateral, activity, guided evidence, and the replacement agreement route rendered. Production live agreement API returned state 3 (Closed), principal 0 and payable 0. The test deliberately requested `/design-foundation`; it returned 404 and generated a browser console resource error because the development-only page is explicitly disabled in production. No other runtime exceptions were observed in that automated pass.

Fresh production screenshots: `screenshots/production-home-375.png`, `screenshots/production-home-1440.png`, `screenshots/production-evidence-375.png`, and `screenshots/production-evidence-1440.png`. RPC and explorer availability can vary. Uniscan and Reactscan public URLs returned 200; BaseScan returned 403 to the automated client. The transaction hash and chain were independently reconciled against public RPC receipts, but successful BaseScan browser access remains an operator check.

Real-wallet extension verification is pending operator observation; the previous wallet test used a mock provider. Operator procedure: connect an installed wallet without signing; confirm the displayed account; select an unsupported network and confirm the warning; switch to Base Sepolia; use Disconnect and verify the in-app account is cleared. Disconnect does not revoke the extension's site permissions; revoke them in the wallet separately if desired. Do not enter recovery phrases or submit a transaction.

Final checks: lint, typecheck, 13 frontend tests, production build and `git diff --check` passed. Build emits a multiple-lockfile workspace-root inference warning. A limited tracked/index filename and credential-pattern scan found no candidate sensitive paths or matching secret strings; it is not a comprehensive security audit.

## Final release evidence

The public production captures named `m8-production-*` show the current dark-violet interface, including the desktop guided demonstration and mobile overview. Earlier captures in this directory document prior development, production and before-redesign states; they are historical records and must not be used to represent the current release. The historical execution guide is reachable from the homepage and dashboard without a wallet. Live reads, the historical record and the pre-execution simulated scenario remain labeled separately.

The real-wallet extension check and manual BaseScan browser access remain pending operator observations; no pass is claimed. Automated public checks and the mock-wallet test are recorded above. A previous attempt to associate the production alias directly with a Git SHA could not access authenticated Vercel deployment metadata; verify the alias assignment in the existing Vercel project after deployment.
