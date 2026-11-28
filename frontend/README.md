# Covenant frontend

Use Node 24 and pnpm 12. Run `pnpm install --frozen-lockfile`, then `pnpm dev`. Verification commands are `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build`.

## Demo and live testnet

Demonstration mode is the default and uses an explicitly labeled pre-execution snapshot. **View live testnet** selects a separate read path for the deployed Base Sepolia and Unichain Sepolia contracts. Live mode reports loading, absence, and read errors without substituting demonstration values. The guided demonstration always opens in demonstration mode.

The inventory is pinned to the [public deployment handoff](../docs/M4_PUBLIC_DEPLOYMENT_HANDOFF.md). Public RPC defaults are in `lib/financial-deployment.ts`. Optional server-only overrides are `COVENANT_BASE_RPC_URL` and `COVENANT_UNICHAIN_RPC_URL`. Wallet chain addition uses public defaults only. The read layer checks the upstream chain and pins state reads to a block. RPC configuration is never sent to the browser.

## Integration

- `components/wallet.tsx` handles injected wallet consent, account changes, and switching or adding the two supported testnets.
- `lib/financial-reads.ts` and `app/api/financial/route.ts` provide public vault accounting, agreement and debt preview by ID, collateral custody, bounded event queries, and receipt lookup. `lib/use-financial-read.ts` handles client loading and retry states.
- The collateral and repayment forms can prepare unsigned, unsimulated ABI transaction drafts after checking on-chain prerequisites. The agreement form validates an unsigned EIP-712 draft against the deployed manager digest and derives the lot ID. Submission and wallet signing stay gated. The frontend makes no financial write requests.
- Activity separates Unichain source observations, Base financial outcomes, and unavailable Reactive callback requests. Event results are bounded to the latest 1,000 blocks per chain, at most 30 logs per chain. Receipt status alone does not establish financial execution.
- `lib/abis/live.ts` and `lib/abis/reads.json` are generated from the Foundry artifacts. Run `pnpm generate:abis` after building the reviewed contracts.

Financial registry, Reactive, callback receiver, callback gas and reserves, attestation operations, demo asset issuance, lender deposits, and activation remain operational dependencies. cMOCK and the test market are simulated contracts.
