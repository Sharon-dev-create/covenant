# Covenant frontend

Use Node 24 and pnpm 12. Run `pnpm install --frozen-lockfile`, then `pnpm dev`. Verification commands are `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build`.

## Demo and live testnet

Demonstration mode is the default and uses an explicitly labeled pre-execution snapshot. **View live testnet** selects a separate read path for the deployed Base Sepolia, Unichain Sepolia, and Reactive Lasna contracts. Live mode reports loading, absence, and read errors without substituting demonstration values. The guided demonstration presents a separately labeled, verified historical execution timeline; it does not need a wallet or fall back to live values.

The inventory is pinned to the [public deployment handoff](../docs/M4_PUBLIC_DEPLOYMENT_HANDOFF.md). Public RPC defaults are in `lib/financial-deployment.ts`. Optional server-only overrides are `COVENANT_BASE_RPC_URL`, `COVENANT_UNICHAIN_RPC_URL`, and `COVENANT_LASNA_RPC_URL`. Wallet chain addition uses public defaults only. The read layer checks the upstream chain and pins state reads to a block. RPC configuration is never sent to the browser.

## Integration

- `components/wallet.tsx` handles injected wallet consent, account changes, and switching or adding Base Sepolia and Unichain Sepolia. Lasna is read-only in the application.
- `lib/financial-reads.ts` and `app/api/financial/route.ts` provide public vault accounting, agreement and debt preview by ID, collateral custody, bounded event queries, and receipt lookup. `lib/use-financial-read.ts` handles client loading and retry states.
- The collateral and repayment forms can prepare unsigned, unsimulated ABI transaction drafts after checking on-chain prerequisites. The agreement form validates an unsigned EIP-712 draft against the deployed manager digest and derives the lot ID. Submission and wallet signing stay gated. The frontend makes no financial write requests.
- Activity separates Base risk signals, Lasna observations and request attempts, Base receiver dispositions, and manager draw events. Trigger lookup reads Lasna request state and the Base receiver record independently. Event results are bounded to the latest 1,000 blocks per chain, at most 30 logs per chain. A reverted receipt is failure evidence for that transaction. Identifying it as a retryable callback requires additional correlation.
- `lib/abis/live.ts` and `lib/abis/reads.json` are generated from the Foundry artifacts. Run `pnpm generate:abis` after building the reviewed contracts.

The financial registry, Reactive contract, and receiver are deployed. Readiness reports live route bindings, active state, callback gas, provider reserves and debt. The recorded testnet lifecycle includes an authenticated callback, autonomous draw, borrower repayment and closure. Current provider reserves, debt and live agreement state must still be read at the time of use. Live writes stay gated even if infrastructure readings change. cMOCK and the test market are simulated contracts.

## Vercel deployment

Set the Vercel project root directory to `frontend`. Use Node 24 and pnpm 12, install with `pnpm install --frozen-lockfile`, and build with `pnpm build`; Next.js is detected automatically. No environment variables are required for the public default endpoints. Optional **server-only** environment variables are `COVENANT_BASE_RPC_URL`, `COVENANT_UNICHAIN_RPC_URL`, and `COVENANT_LASNA_RPC_URL`; configure them in Vercel only when using your own RPC services. Do not prefix credentials with `NEXT_PUBLIC_`, commit `.env` files, or add signing keys to Vercel. Public RPC services may rate-limit or fail; errors are displayed instead of substituting sample data.

A deployment, DNS change or publication requires separate operator authorization. cMOCK, the market and valuation are simulated; the committee shares one developer trust domain. Collateral is permanently locked by this testnet vault, the borrower retains a bounded token allowance, and callback latency is not guaranteed. The historical evidence is not a promise of future execution or production collateral recovery.
