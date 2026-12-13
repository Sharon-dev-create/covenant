# E2E-3 verification

## Baseline and scope

Branch `main`, HEAD `8aa0b2a770a0bb1ca3dde9b951502ba9e9a59018`, initially clean. The 31-test baseline passed. The accepted E2E-0 environment boundary, E2E-1 explicit wallet consent and E2E-2 lender execution and accounting remain in place. The approved E2E-3 brief aligns with the roadmap by authorizing both fixture parties to sign and a narrowly scoped registration. There is no activation or borrower collateral operation in this increment.

## Contract-derived specification

The exact EIP-712 domain is `EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)`. The values are `Covenant`, `3`, the Base fixture chain ID 84532 and the validated fixture manager address. In ABI order, the primary type is:

```text
Terms(address borrower,address lender,address collateralVault,uint256 collateralChainId,bytes32 lotId,uint256 collateralAmount,address market,address debtor,bytes32 policy,uint256 cap,uint256 autonomousRepayment,uint256 maxHealth,uint256 borrowerNonce,uint256 lenderNonce,uint64 consentDeadline,uint64 drawDeadline,uint64 maturity,uint64 grace,uint16 ltvBps)
```

The type hash is Keccak-256 of this exact UTF-8 string, `0x669c38bed1ae421d32d2b337fb86ee03fb2ce82f79fedaf8c20d96b007d63523`. The struct hash is Keccak-256 of the ABI encoding of the type hash and static terms, with lot ID normalized to zero. The domain separator ABI-encodes the domain type hash, hashed name, hashed version, chain ID and manager. The signing digest is Keccak-256 over `0x1901 || domainSeparator || termsHash`. The existing frontend derivation is checked independently against `termsHash`, `digest` and `agreementId` on the deployed manager.

The agreement ID hashes ABI-encoded `("AGREEMENT_V1", chainId, manager, borrower, lender, borrowerNonce, termsHash)`. The registration lot hashes ABI-encoded `("LOT_V1", collateralChainId, collateralVault, agreementId)`. The wallet signs zero in the lot field; calldata contains the derived lot. The signed borrower must equal the debtor, policy is 1, cap and autonomous draw are positive and bounded by 300 cMOCK and the draw cannot exceed the cap. LTV is 1–5000 basis points, health and collateral amount must be positive. Consent deadline can equal the current block time, draw deadline must be later than it, and maturity must follow draw deadline by at most 365 days. Grace is uint64. Interest is a protocol constant of 500 bps and is outside the signed fields. Amounts use integer base units. cMOCK uses six decimals and collateral amount is wei.

Both role addresses independently sign exactly the same digest. The contract requires 65-byte signatures, canonical low-s, v 27 or 28 and a nonzero recovered address for each declared role. The contract scopes nonces by role and address and consumes both atomically. It also rejects an existing agreement or lot. An unrelated caller can submit valid signatures on-chain. The UI locally restricts submission to one of the fixture parties. `register(Terms,bytes,bytes)` emits `AgreementRegistered(bytes32,address,address)`, creates Draft (state 1), and sets reservation ID to zero. A balance or standing commitment is not a registration prerequisite. Reservation occurs later when `activate` calls `LiquidityVault.reserve` after its collateral and value checks. The registered contract terms, protocol rules and ABI files are unchanged.

## Authorization architecture

The existing unsigned draft and pasted-signature inspection remain available. In the bilateral fixture, the server attaches a context verified against the local manifest, Anvil, token, vault, manager runtime hash and deployment anchor. The browser reconstructs canonical typed data and checks its exact schema, normalized message, digest, IDs, domain and party scope before contacting the wallet. It rechecks nonce and deadline conditions before signing, including after consent. Signs use `eth_signTypedData_v4` only at the fixed local Anvil origin and every signature is independently recovered. A test-only method supplies deterministic mock signatures. Historical mode receives no execution context. There is no coordination server, signature upload to Next.js, file export or persistent browser storage. Signatures are held in the mounted browser view.

A term edit or re-preparation creates a new request revision. A domain or deployment mismatch blocks use. Intentional party switching preserves prior signatures on the same draft. A response arriving after a wallet or form change cannot update it. The interface distinguishes Draft/validated, each pending role, partial and full authorization, rejection or invalidation, registration submission, chain pending, mined verification pending, registered, and failed or uncertain outcomes.

Registration reuses the E2E-1/2 wallet identity, explicit consent, bounded method routing, validated hash, rejection handling and read-only receipt observation. It verifies both signatures before building canonical calldata with the checked-in ABI, decodes the selector and lot, simulates before consent, and rechecks the call after consent. The submitted transaction targets the pinned manager with zero value. A synchronous in-flight guard prevents duplicate clicks. Receipt verification uses the original chain and sender, checks the exact calldata, contract and event, and verifies stored terms, Draft state, zero reservation, both nonce transitions and unchanged lender free/reserved cash and commitment. It rejects multi-transaction blocks where attribution is ambiguous. A temporary post-receipt error keeps verification pending. An ambiguous send is not retried.

The opt-in command `node scripts/local-financial.mjs start agreement` uses disposable borrower and lender addresses, mints 10 cMOCK and seeds 3 cMOCK of lender free liquidity before taking the reset snapshot. It leaves commitment and reservation at zero. The default and E2E-2 fixture commands remain available.

## Files

- `frontend/lib/financial-signing.ts` and `agreement-authorization.ts` implement exact typed-data serialization, role recovery, canonical scope checks and registration calldata.
- `frontend/lib/approval-wallet.ts` reuses the loopback wallet route and submission mechanism, adds typed authorization and validates the registration receipt and resulting state.
- `frontend/lib/financial-reads.ts`, `financial-environment.ts` and `frontend/scripts/local-financial.mjs` add the verified bilateral fixture and contract-checked authorization context.
- `frontend/components/agreement-authorization.tsx`, `live-financial.tsx`, `wallet.tsx` and `frontend/app/dashboard/[[...section]]/page.tsx` integrate party switching, independent signature status and registration in the existing agreement view.
- `frontend/tests/agreement-authorization.test.ts`, `agreement.browser.mjs` and the static synthetic signing vector in `frontend/tests/fixtures/agreement-mock.json` cover policy and browser verification. The vector targets a fictional manager and contains no signing keys.
- `docs/e2e/E2E-ARCHITECTURE.md`, `E2E-ROADMAP.md` and this report record architecture, evidence and the next milestone's criteria.

## Verification evidence

The local Base fixture was started with `node scripts/local-financial.mjs start agreement`, and the built frontend was served on `127.0.0.1:3266` with the generated manifest. The independent browser journey completed at fixture block 11 and registration block 12:

```text
agreementId  0xe076da31b45d07d25ec8899f2e0cb194ab8e3f7361af8e8c289ef9f45493484f
digest       0xab77534370bc84f099c9425931ed02df4f3ee222c232ce2b2e6d2d759285f001
lotId        0x90ad6acd98ab87dbaae4b0a53808653e9ab525837cd10026dbea4b09a2f585a9
txHash       0x0f2c6cc2bd77f7debdaed857a78232df2ea2757f11dfdb909fd85c9c10454c5d
state        Draft (1), reservationId zero
borrower     0x90F79bf6EB2c4f870365E785982E1f101E93b906
lender       0x15d34AAf54267DB7D7c367839AAf71A00a2c6a65
lender cash  free 3000000, reserved 0, commitment 0 (unchanged)
```

The receipt decoder recovered both signatures to the declared borrower and lender, matched the `AgreementRegistered` event and stored terms, observed both role nonces change from unused to used, confirmed one transaction in the mined block, and rejected an immediate replay. The fixture runner reset was then verified independently: agreement absent, both nonces unused, original lender accounting restored and the registration receipt absent.

The deterministic mocked journey passed at viewport widths 375 and 1440, covering wrong party and chain, wallet rejection, malformed signature, expired authorization, slow-response invalidation, simulation failure, rejected transaction, transient reconciliation, revert, unexpected outcome and duplicate-submit protection. Historical mode passed with zero signing or broadcast requests. Frontend unit tests: 35 passed. Foundry suite: all tests passed, including CreditManager (19), M3BEngine (8), CreditLiquidityVault (8), Vaults (13), and the integrated invariant suite (38). `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`, and `git diff --check` completed successfully; the build uses the project `next.config.mjs` setting to use Next's TypeScript API checker, while the standalone typecheck remains enabled.
