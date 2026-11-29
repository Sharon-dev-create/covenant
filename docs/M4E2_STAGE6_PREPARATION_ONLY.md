# Stage 6 preparation only — no transaction authorized

Status: **preparation-only; not approved, not broadcast, and not executable from this package**. Stage 5 verified the financial reactive route but did not authorize any Stage 6 transaction. No command is supplied here. No risk signal, reactive reaction, callback request, callback delivery, manager execution, draw, repayment, collateral release or provider funding is included or authorized.

This package records the exact setup transaction order, fixed parameters, account requirements, derivation rules for fresh signatures/deadlines, fee model and all-inclusive planning ceilings so a later authorization can be reviewed against a concrete plan. Every ceiling is a planning allowance only; it is not approval. Fresh RPC reads, signer-specific simulations, fee quotes and a separate explicit authorization are required before any action. The concise review request is `docs/M4E2_STAGE6_SETUP_AUTHORIZATION_REQUEST.md`; it does not grant approval.

## Prerequisite state from Stage 5 verification

- Stage 5 artifact: `deployments/m4e2.stage5.verified.json`; its authorization is consumed and closed.
- `FinancialReactive.active=true`, callback gas `1000000`, exact registry `0xDdAc9a747Cbd7108709Ca23445d3aF175eeDF5e8`, manager `0xF3EB9c4bDD0cB5B538c8B9ccb6b81A7898798E81`, receiver `0x857B0Cc84742B24458FA7632FC70AF7C478e54AE`, and one intended active subscription.
- Provider reserves already paid: Lasna `750000000000000000` wei, Base `120000000000000` wei; both debts zero. They are not spent again.
- Observed financial state at `2026-11-29T07:49:42Z`: lifetime principal `0` of `300000000`; DemoToken supply `0`; vault free/reserved `0/0`; collateral locked `0`; borrower market debt `0`; oracle value/updated timestamp `0/0`; borrower health `type(uint256).max`.
- Public signer: Base block `65083570`, `29578409046814170` wei, nonce `22/22`; Unichain block `69086162`, `9915062365238172` wei, nonce `5/5`; Lasna block `9520228`, `2858943234415605033` lREACT, nonce `10/10`.
- Lender `0x7345d4b839b6567525268dc89d12301eb86ef6f6` and borrower `0x18cd37C55cDc0F4e948AAaEFC68B23F4a327a295` had zero native balance on Base and Unichain at preparation time.
- Deployed runtime hashes were reconciled against Stage 3B evidence. Current local `out/` bytecode differs by metadata, so Stage 3B artifact/runtime evidence remains authoritative.

## Exact setup order — financial effects excluded

1. **Fund participants** from `covenant-testnet`.
   - Base → lender: `160000000000000` wei; all-inclusive ceiling `163169429554656`.
   - Base → borrower: `50000000000000` wei retained for later settlement; all-inclusive ceiling `53169429554656`. No Base borrower setup transaction.
   - Unichain → borrower: `1050000000000000` wei, comprising the irreversible `1000000000000000` wei lock and `50000000000000` wei gas allowance; all-inclusive ceiling `1053924782876312`.

2. **Mint test cMOCK** on Base from token authority `0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F`.
   - `mint(lender,1000000000)`; ceiling `4354429554656`.
   - `mint(borrower,200027398)`; ceiling `4354429554656`. Interest arithmetic: `200000000 × 86400 / 630720000 = 27397` whole, remainder `164160000`, one carry unit → `27398`, one-day payoff `200027398`. Later payoff must use live `debtPreview`; no repayment is authorized.

3. **Lender liquidity and consent** on Base from the lender account.
   - Token `approve(vault,1000000000)`; ceiling `3904429554656`.
   - Vault `deposit(1000000000)`; ceiling `4354429554656`.
   - Manager `register(...)` with the exact 19-field tuple described below; ceiling `14389655579708`. Signing `lotId` is zero; submitted `lotId` is recomputed with `LOT_V1`.
   - Vault `setCommitment(agreementId,300000000)`; ceiling `4291103825220`. This records consent only; `totalReserved` remains zero.

4. **Bind and permanently lock collateral** on Unichain.
   - Binder `bind(agreementId,borrower,1000000000000000)`; ceiling `4176530247632`.
   - Borrower `lock(agreementId)` with exact value `1000000000000000`; ceiling `1004206530247632`. No release path exists.

5. **Finalized evidence, then fresh oracle, then activation** on Base.
   - `CollateralAttestationVerifier.acceptLock(...)` with finalized Unichain source evidence and three distinct 3-of-4 attestations; ceiling `12282618408760`. No pre-signing; `expiresAt <= now+1800`.
   - `DemoOracle.update(1000000000000)`; ceiling `4291103825220`. Fresh `updatedAt` must be at most `3600` seconds old.
   - `TestnetCreditManager.activate(agreementId)`; ceiling `5791103825220`. Requires Draft state, `now < drawDeadline`, accepted evidence and fresh price. The `300000000` cMOCK reservation occurs here, not at `setCommitment`.

6. **Market fixtures** on Base.
   - `setPosition(borrower,800000000,1000000000)` healthy precheck; ceiling `4168635856792`.
   - `setPosition(borrower,800000000,840000000)` final distressed boundary; ceiling `4168635856792`. Verify `health=1050000000000000000` and `isDistressed=true`.

The setup ends with collateral locked, evidence accepted, oracle fresh, agreement Active/reserved, and the simulated market distressed. It deliberately stops before a `RiskSignaled` source event; no Lasna reaction or Base callback is triggered. Market position is only relevant to the excluded `observeRisk`/`executePending` route.

## Exact signed terms

The 19 fields, in implementation order, are: `borrower`, `lender`, `collateralVault`, `collateralChainId`, `lotId`, `collateralAmount`, `market`, `debtor`, `policy`, `cap`, `autonomousRepayment`, `maxHealth`, `borrowerNonce`, `lenderNonce`, `consentDeadline`, `drawDeadline`, `maturity`, `grace`, `ltvBps`.

| Field | Required value or derivation |
|---|---|
| borrower | `0x18cd37C55cDc0F4e948AAaEFC68B23F4a327a295` |
| lender | `0x7345d4b839b6567525268dc89d12301eb86ef6f6` |
| collateralVault | `0x21AB80a429b48Cc4dFBE35308096930472f56954` |
| collateralChainId | `1301` |
| lotId | zero while signing; submitted `keccak256(abi.encode("LOT_V1",1301,collateralVault,agreementId))` |
| collateralAmount | `1000000000000000` wei |
| market | `0x2e1DF1C633972B4C8e2d9148484f592A5b48e244` |
| debtor | borrower address |
| policy | `bytes32(uint256(1))` |
| cap | `300000000` |
| autonomousRepayment | `200000000` |
| maxHealth | `1100000000000000000` |
| borrowerNonce / lenderNonce | fresh unused live manager values in independent namespaces |
| consentDeadline | fresh `uint64 anchor+21600` |
| drawDeadline | fresh `uint64 anchor+86400` |
| maturity | fresh `uint64 drawDeadline+31536000` |
| grace | `86400` |
| ltvBps | `5000` |

`TERMS_TYPEHASH=0x669c38bed1ae421d32d2b337fb86ee03fb2ce82f79fedaf8c20d96b007d63523`; domain `EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)` with name `Covenant`, version `3`, chain `84532`, contract the manager; separator `0x6ef70a07c22811c1c5fee3f4762dc1031418a2b18776fb8b0d7c060579eb10f8`. `termsHash` zeroes `lotId`; `agreementId=keccak256(abi.encode("AGREEMENT_V1",84532,manager,borrower,lender,borrowerNonce,termsHash))`; signature digest is `keccak256(0x1901 || separator || termsHash)`. Attestation type hash `0x6ebb10ba7003ed61c79060a32ca548ea1414859a3922d0adf075ccf2e036b9bf`, domain name/version `CovenantCollateralAttestation`/`1`, validity at most `1800` seconds. Absolute timestamps are never fabricated here.

## All-inclusive ceilings — not authorization

Fee model at the `2026-11-29T07:49:42Z` observation: Base cap `15000000` wei/gas, Unichain cap `1500000` wei/gas, L1 allowance `4 ×` exact-calldata `getL1Fee(bytes)`, operator fee `0`. Individual ceilings are:

| Step | Ceiling (wei) | Step | Ceiling (wei) |
|---:|---:|---:|---:|
| 1 | `163169429554656` | 9 | `4291103825220` |
| 2 | `53169429554656` | 10 | `4176530247632` |
| 3 | `1053924782876312` | 11 | `1004206530247632` |
| 4 | `4354429554656` | 12 | `12282618408760` |
| 5 | `4354429554656` | 13 | `4291103825220` |
| 6 | `3904429554656` | 14 | `5791103825220` |
| 7 | `4354429554656` | 15 | `4168635856792` |
| 8 | `14389655579708` | 16 | `4168635856792` |

Root signer outlays are Base `255749815991408` and Unichain `1058101313123944`, for a root total of `1313851129115352` wei ETH-equivalent; Lasna is `0`. These supersede the stale `470000000000000`, `1080000000000000`, `1550000000000000` and double-counted `1710000000000000` drafts.

Participant funding is a sub-allocation and is not added again to the root total: Base lender `160000000000000` with `26939618514240` gas ceilings and `133060381485760` retained native; Base borrower `50000000000000` retained; Unichain borrower `1050000000000000` with `1000000000000000` permanent lock and `4206530247632` gas ceiling, leaving `45793469752368` native. Ceiling-based signer closing balances are Base `29322659230822762` and Unichain `8856961052114228`; Stage 5 reserves are excluded.

The future, unapproved Base borrower native horizon for approve plus repay is `9387271713584` wei (`3718635856792 + 5668635856792`), with `40612728286416` wei headroom from the retained step 2 funding. It is outside Stage 6 and excluded from the root total.

## Mandatory gates before any future authorization

- Support `stage6-plan`, `stage6-broadcast` and `stage6-verify` offline modes; `stage6-broadcast` requires a Stage 6-specific setup-only authorization object, and no mode supplies a broadcast command.
- Refresh all chain IDs, provider code/implementation, route state, subscription, nonces, balances, role bindings and fee quotes; stop on drift.
- Generate and verify fresh EIP-712 v3 and attestation signatures; never reuse local fixtures or pre-sign before finalized source evidence.
- Simulate every exact call from its actual sender at its actual nonce; quote L1 and operator fees on exact unsigned calldata; do not treat gas-price caps as data-fee caps.
- Enforce contiguous receipts and `nextOrder`; only the next unreceipted transaction may pass the sequential gate. Offline validator output is not live proof.
- Obtain a separate explicit written authorization for the exact sequence, order, ceilings and sub-allocations, then re-run all checks immediately before each transaction.
- Do not signal risk, request or expect a callback, call `executePending`, draw principal, repay, fund providers more, settle debt or release collateral. `docs/M4E2_STAGE6_PREPARATION_ONLY.md` and `deployments/m4e2.stage6.preparation-only.json` authorize nothing.
