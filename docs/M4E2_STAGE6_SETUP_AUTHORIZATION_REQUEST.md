# Stage 6 demonstration setup — authorization request

Status: **request only; not approved, not broadcast, and not executable from this document**. No command, private key, password, sensitive cache access, risk signal, reactive reaction, callback request/delivery, manager execution, financial draw, repayment, collateral release or provider funding is included or authorized here. This is the concise review package derived from `docs/M4E2_STAGE6_PREPARATION_ONLY.md` and `deployments/m4e2.stage6.preparation-only.json`.

## Requested scope

Request separate explicit authorization for exactly the 16 ordered setup transactions below. Their purpose is to fund participants, mint test cMOCK, establish the bilateral facility, record lender consent, lock collateral, accept finalized collateral evidence, refresh the oracle, reserve the commitment at activation, and set the simulated market to its final distressed fixture. The sequence deliberately stops before a `RiskSignaled` event.

Critical ordering correction: finalized collateral evidence (`acceptLock`) and a fresh oracle (`update`) must both succeed **before** `activate`. The lender's `setCommitment` only records consent; `300000000` cMOCK becomes reserved **only** at `manager.activate` via `vault.reserve`. No market position is required for `register` or `activate`; it is only needed for the excluded `observeRisk`/`executePending` route.

Static demonstration parameters to preserve exactly:

| Parameter | Static value |
|---|---:|
| Lender liquidity | `1000000000` cMOCK base units |
| Commitment | `300000000` cMOCK base units |
| Autonomous repayment authorization | `200000000` cMOCK base units |
| Initial market debt | `800000000` cMOCK base units |
| Unichain collateral | `1000000000000000` wei test ETH |
| Lifetime principal capacity | `300000000` cMOCK base units |
| Borrower cMOCK mint | `200027398` base units |
| Interest denominator `D` | `630720000` |
| Oracle value | `1000000000000` cMOCK base units per ETH |
| Final distressed market | debt `800000000`, collateral `840000000` |
| Final expected health | `1050000000000000000` |

Interest reconciliation: for `200000000` principal over `86400` seconds at `500` bps with `D=630720000`, whole interest is `27397`, remainder is `164160000`, and one final carry unit makes rounded interest `27398`; the one-day payoff is `200027398`. `repay` crystallizes the carry on exact payoff or principal-zero-short. The static mint is bounded to that one-day horizon only; any later payoff must obtain and pay live `debtPreview`. No repayment is authorized here.

## Static bindings and signing material

- Networks: Base `84532`, Unichain `1301`, Lasna `5318007`. No Lasna setup transaction is included.
- Root signer/account label: `0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F` / `covenant-testnet`. It is also token authority, oracle operator, market operator and collateral binder.
- Lender: `0x7345d4b839b6567525268dc89d12301eb86ef6f6`. Borrower: `0x18cd37C55cDc0F4e948AAaEFC68B23F4a327a295`.
- Contracts on Base: token `0xC8013185D548990956B9b0CF4bee55C3BE3DF3e9`; liquidity vault `0x87B3E5Ca30C3CCdD6182539Ffff004dbA47F3865`; manager `0xF3EB9c4bDD0cB5B538c8B9ccb6b81A7898798E81`; verifier `0x62932522aD51c7674EfdC6eEEd9ff34d2cC9c8bb`; oracle `0xeBC6B76b9cA1dA2934D89e43bd72Ef0ba9258680`; market `0x2e1DF1C633972B4C8e2d9148484f592A5b48e244`; adapter `0x4505Adc907a4706B46502f2a2120320eeA45D214`. Collateral vault on Unichain: `0x21AB80a429b48Cc4dFBE35308096930472f56954`.
- Attestors: `0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F`, `0x6F4AE62FeE718db67652500807886052e98eA422`, `0xAc1a3B8c98883e8F1D5e014e547cc0E109Ead4c9`, `0x1243b643C14E8A916f3Cef5474B0E047Af0757A0`; threshold `3` of `4`. They remain one developer trust domain.

### Exact `Terms` fields in implementation order

1. `borrower` = borrower address
2. `lender` = lender address
3. `collateralVault` = Unichain collateral vault
4. `collateralChainId` = `1301`
5. `lotId` = zero while signing; submitted value `keccak256(abi.encode("LOT_V1",1301,collateralVault,agreementId))`
6. `collateralAmount` = `1000000000000000`
7. `market` = Base demo market
8. `debtor` = borrower address
9. `policy` = `bytes32(uint256(1))`
10. `cap` = `300000000`
11. `autonomousRepayment` = `200000000`
12. `maxHealth` = `1100000000000000000`
13. `borrowerNonce` = fresh unused live manager borrower nonce
14. `lenderNonce` = fresh unused live manager lender nonce
15. `consentDeadline` = fresh `uint64` `anchor+21600`
16. `drawDeadline` = fresh `uint64` `anchor+86400`
17. `maturity` = fresh `uint64` `drawDeadline+31536000`
18. `grace` = `86400`
19. `ltvBps` = `5000`

`TERMS_TYPEHASH=0x669c38bed1ae421d32d2b337fb86ee03fb2ce82f79fedaf8c20d96b007d63523`. Domain struct is `EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)` with name `Covenant`, version `3`, chain `84532`, verifying contract the Base manager; computed separator `0x6ef70a07c22811c1c5fee3f4762dc1031418a2b18776fb8b0d7c060579eb10f8`. `termsHash` normalizes `lotId` to zero. `agreementId=keccak256(abi.encode("AGREEMENT_V1",84532,manager,borrower,lender,borrowerNonce,termsHash))`. Signature digest is `keccak256(0x1901 || liveDomainSeparator || termsHash)`. Attestation domain name/version are `CovenantCollateralAttestation`/`1`, type hash `0x6ebb10ba7003ed61c79060a32ca548ea1414859a3922d0adf075ccf2e036b9bf`, and `expiresAt <= now+1800`; no attestation may be signed before finalized source evidence.

### Dynamic values — must not be invented

`agreementId`, submitted `lotId`, both independent nonces, all three deadlines, finalized Unichain block number/hash/transaction hash/log index, `termsHash`, domain separator, both borrower/lender signatures, verifier epoch, three attestation signatures and expiry, and all latest/pending nonces, balances, gas limits and fee quotes must be read or derived fresh immediately before the relevant transaction. Absolute timestamps are not supplied here. `fabricatedDynamicValuesPermitted=false`.

## Exact ordered setup transactions

Each transaction must be signed by the listed signer from its actual account at its actual nonce. `valueWei` is `0` for every contract call unless stated otherwise. Every ceiling below is **all-inclusive**: transfer value where applicable, execution gas at the reviewed price cap, four times the freshly observed L1 fee, and the separately observed operator fee (`0`). No broadcast command is provided.

| # | Network / signer | Target and signature | Exact arguments / value | Critical precondition / expected state | All-inclusive ceiling (wei) |
|---:|---|---|---|---|---:|
| 1 | Base / `covenant-testnet` | Native transfer to lender | value `160000000000000` | Fresh nonces; lender native `+160000000000000` before participant gas | `163169429554656` |
| 2 | Base / `covenant-testnet` | Native transfer to borrower | value `50000000000000` | Fresh nonces; borrower retains native for later settlement; no setup spend | `53169429554656` |
| 3 | Unichain / `covenant-testnet` | Native transfer to borrower | value `1050000000000000` | Fresh nonces; `1000000000000000` lock plus `50000000000000` gas allowance | `1053924782876312` |
| 4 | Base / `covenant-testnet` | Token `mint(address,uint256)` | lender, `1000000000` | Authority unchanged; lender cMOCK `1000000000` | `4354429554656` |
| 5 | Base / `covenant-testnet` | Token `mint(address,uint256)` | borrower, `200027398` | Prior mint verified; borrower cMOCK `200027398`; one-day horizon only | `4354429554656` |
| 6 | Base / lender | Token `approve(address,uint256)` | vault, `1000000000` | Mint verified; allowance `1000000000` | `3904429554656` |
| 7 | Base / lender | Vault `deposit(uint256)` | `1000000000` | Allowance verified; free `1000000000`, reserved `0` | `4354429554656` |
| 8 | Base / lender | Manager `register(...)` with 19 fields | Static terms plus live nonce/deadline values; signing `lotId=0`, submitted `lotId` derived | Fresh domain/digest; recovered borrower and lender signatures exact; Draft state | `14389655579708` |
| 9 | Base / lender | Vault `setCommitment(bytes32,uint256)` | live `agreementId`, `300000000` | Consent recorded only; `totalReserved` remains `0` | `4291103825220` |
| 10 | Unichain / `covenant-testnet` | CollateralVault `bind(bytes32,address,uint256)` | live `agreementId`, borrower, `1000000000000000` | Binder unchanged; exact lot bound; no lock yet | `4176530247632` |
| 11 | Unichain / borrower | CollateralVault `lock(bytes32)` | live `agreementId`; value `1000000000000000` | Permanent lock; exact `CollateralLocked` log; no release path | `1004206530247632` |
| 12 | Base / `covenant-testnet` | Verifier `acceptLock(...)` | Finalized source fields plus live agreement/lot/terms hash/epoch, `expiresAt<=now+1800`, three signatures | 3-of-4 attestors, signed only after finality; evidence accepted before activation | `12282618408760` |
| 13 | Base / `covenant-testnet` | Oracle `update(uint256)` | `1000000000000` | After accepted evidence; fresh `updatedAt`, age `<=3600` | `4291103825220` |
| 14 | Base / `covenant-testnet` | Manager `activate(bytes32)` | live `agreementId` | After **both** step 12 and step 13; Draft and `now<drawDeadline`; reserves `300000000` now | `5791103825220` |
| 15 | Base / `covenant-testnet` | Market `setPosition(address,uint256,uint256)` | borrower, `800000000`, `1000000000` | Healthy precheck `isDistressed=false` | `4168635856792` |
| 16 | Base / `covenant-testnet` | Market `setPosition(address,uint256,uint256)` | borrower, `800000000`, `840000000` | Final distressed boundary `health=1050000000000000000`, `isDistressed=true`, lifetime principal `0` | `4168635856792` |

## Expenditure ceilings and balance treatment

Fee basis: Base execution price cap `15000000` wei/gas, Unichain `1500000` wei/gas, L1 allowance `4 ×` the freshly observed `getL1Fee(bytes)` per exact unsigned calldata, operator allowance `0` as observed at `2026-11-29T07:49:42Z`. Gas-price caps do not cap L1 data fees. The offline local sequence at `test/Stage6SetupSequence.t.sol` passed with trace `deployments/m4e2.stage6.setup-simulation-trace.txt`; it is deterministic local evidence, not live-network proof.

| Account / chain | Root outlay ceiling | Composition |
|---|---:|---|
| Base `covenant-testnet` | `255749815991408` wei | Steps 1, 2, 4, 5, 12, 13, 14, 15, 16 at their all-inclusive ceilings |
| Unichain `covenant-testnet` | `1058101313123944` wei | Step 3 transfer plus step 10 bind ceiling |
| Lasna `covenant-testnet` | `0` | No Stage 6 setup transaction |
| Root signer total | `1313851129115352` wei ETH-equivalent | Sum of Base and Unichain root outlays only |

Participant allocations are sub-allocations of those transfers and must not be added again to the root total:

- Base lender receives `160000000000000` from step 1; its four gas ceilings total `26939618514240`, leaving `133060381485760` native at ceiling and `0` cMOCK after deposit.
- Base borrower retains `50000000000000` native from step 2 and holds `200027398` cMOCK; no Base borrower setup transaction is included.
- Unichain borrower receives `1050000000000000` from step 3; `1000000000000000` is permanently locked and `4206530247632` is its step 11 gas ceiling, leaving `45793469752368` native at ceiling.
- Earlier figures `470000000000000`, `1080000000000000`, `1550000000000000` and `1710000000000000` are stale or double-counted and are replaced by the table above. Stage 5 reserves are not spent again.

Ceiling-based closing balances from the fresh snapshot:

| Account / chain | Native at ceiling | Other state |
|---|---:|---|
| Base `covenant-testnet` | `29322659230822762` wei | nonce advanced by 9 root-signer transactions |
| Unichain `covenant-testnet` | `8856961052114228` wei | nonce advanced by 2 root-signer transactions |
| Lasna `covenant-testnet` | `2858943234415605033` wei | unchanged |
| Base lender | `133060381485760` wei | `0` cMOCK |
| Base borrower | `50000000000000` wei | `200027398` cMOCK |
| Unichain borrower | `45793469752368` wei | `1000000000000000` wei locked |
| Facility | — | `300000000` cMOCK reserved; lifetime principal `0` |

Future, **not authorized** Base borrower native requirement for a later approve plus repay at reviewed caps is `3718635856792 + 5668635856792 = 9387271713584` wei, leaving `40612728286416` wei headroom from the retained step 2 funding. This horizon is outside Stage 6, excluded from the root total, and any actual payoff must use live `debtPreview`.

## Sequential receipt verification

Do not proceed to the next transaction until the prior receipt and state checks pass. For every transaction require status `0x1`, expected chain, signer, target, function signature, decoded arguments, value, nonce, gas usage and total fee within its ceiling; then refresh signer and recipient balances/nonces. Only the next order may pass the sequential gate: recorded receipts must be a contiguous prefix and `verification.nextOrder` must equal the next unreceipted step.

Additional gate checks:

1. Funding: verify recipient balance increase and signer nonce/balance delta; do not recount transfers as participant expenditure.
2. Mint: verify exact cMOCK balances and total supply; the borrower mint is not a live payoff quote.
3. Liquidity: verify allowance, deposit, lender free balance and that `setCommitment` leaves `totalReserved` zero.
4. Register: verify live `agreementId`, derived `lotId`, all 19 fields, recovered signers, deadlines, nonces and Draft state.
5. Bind/lock: verify exact Unichain lot, borrower, `msg.value`, permanent `CollateralLocked` event and no release path.
6. Evidence/oracle: verify finalized source block/hash/tx/log, three distinct 3-of-4 attestations, no pre-signing, then fresh oracle age `<=3600`.
7. Activate: verify that evidence and oracle both preceded activation and that exactly `300000000` is reserved only now.
8. Fixtures: healthy precheck first, then final distressed boundary; lifetime principal remains `0`.
9. Final boundary: no `RiskSignaled`, reactive reaction, callback request/delivery, manager `RiskObserved`/`executePending`, draw, repayment, collateral release or provider funding.

Stop on failed receipt, nonce drift, changed binding/implementation/route, fee quote above ceiling, finality disagreement, attestation mismatch, or any request to add a risk trigger, callback, manager execution, draw, repayment or provider funding.

## Authorization request

A later, separate written approval would need to name these 16 transactions, the static values and 19-field tuple above, the dynamic derivation rules, the required signatures, fresh signer-specific simulations, the individual ceilings, the `1313851129115352` wei root aggregate, the non-additive participant sub-allocations, and the closing-balance checkpoints. The offline validator supports `stage6-plan`, `stage6-broadcast` and `stage6-verify`; none of those modes broadcasts or supplies a command, and broadcast mode requires a Stage 6-specific, setup-only authorization object. **This document requests that review; it does not grant it.**
