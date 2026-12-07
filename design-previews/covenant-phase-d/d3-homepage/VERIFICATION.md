# Phase D3 homepage verification

Production preview: http://localhost:3265/ (local server required). Screenshots are captures of the production build, not live blockchain verification.

The story covers the liquidity problem, advance commitment, lifecycle, the distinct Unichain collateral-attestation and Base-to-Lasna callback paths, verified historical execution, and the testnet trust and recovery limitations. Transaction identifiers and accounting were checked against `docs/M4E2_LIVE_FINANCIAL_EXECUTION.md`, `docs/M4_PUBLIC_DEPLOYMENT_HANDOFF.md`, and repository deployment evidence. Explorer links point to the corresponding network; explorer availability is not independently established by these screenshots.

## Verification

- Lint, TypeScript, all 15 frontend tests, production build, and `git diff --check`: passed. The existing multiple-lockfile warning remains.
- Existing isolated mock-wallet browser regression: passed, with no financial transaction signed or broadcast.
- Production browser viewport checks: 320, 375, 390, 425, 768, 1024, 1440 and 1920 pixels. Captures and measurements are in this directory. No horizontal document overflow, broken in-page anchors, or clipped sampled text was detected.
- Mobile navigation opened and closed with Escape, restoring focus. Keyboard traversal reached the evidence link with a visible focus outline. The guided demonstration link navigated to `/dashboard/demo` at desktop and mobile widths.
- Automated axe checks at 320, 375 and 1440 pixels reported no violations. Automated contrast analysis remained incomplete for artwork-backed content; this is not a comprehensive accessibility audit. Text/token contrast was reviewed separately.
- Main text on the base background: 17.47:1; supporting text: 9.51:1; accent: 5.01:1. On the secondary surface: 15.8:1, 8.6:1 and 4.53:1 respectively. These are token-pair calculations, not proof for every composited pixel.
- The new story is static and introduces no animation or external font downloads. The approved existing hero, reduced-motion behavior, and financial application were not altered as part of this phase.
- Headless local measurements are not a substitute for field performance or real-device testing. Real-wallet and live-chain testing remain separate.
