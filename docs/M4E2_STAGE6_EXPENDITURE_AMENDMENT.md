# Stage 6 consolidated expenditure amendment — authorized

Status: **operator approved; recorded, not yet applied by any broadcast**. This document records the explicit 2026-11-30 expenditure amendment to the existing Stage 6 setup-only authorization. It covers exactly orders 7–16. Transactions 1–6 remain completed and verified and must not be repeated. The machine-readable artifact is `deployments/m4e2.stage6.expenditure.amendment.json`; the authoritative operational manifest remains `deployments/m4e2.stage6.pending.json` with `nextOrder=7`.

The original authorization (`docs/M4E2_STAGE6_SETUP_AUTHORIZATION_REQUEST.md` and the original manifest fields) is preserved as historical evidence. This amendment supersedes only the explicitly approved expenditure ceilings, gas-limit basis, participant sub-allocations and projected closing balances for orders 7–16. It does not add transactions, participants, funding, financial execution or setup scope.

## Fee policy

Preserved without change:

- Base execution gas-price cap: `15000000` wei/gas.
- Unichain execution gas-price cap: `1500000` wei/gas.
- L1 fee safety multiplier: `4`.
- Operator fee: `0`.
- Formula: `valueWei + gasLimit * maxExecutionGasPriceWei + 4 * observedL1FeeWei + operatorFeeWei`.

Fresh signer-specific estimates supersede stale planning estimates. A safely supported gas limit with headroom is used where the approved ceiling permits; no gas limit is reduced merely to pass an expenditure gate. Every actual parameter and exact unsigned-transaction L1 quote must still satisfy the amended ceilings. No further ceiling increase is authorized.

## Consolidated individual ceilings

All values are wei. “Observed” means a quote from the exact unsigned transaction; “conservative” means a fixed-size placeholder quote for unresolved dynamic calldata. The operator fee is `0` in every row.

| # / purpose | Network / signer | Original gas limit | Revised supported gas limit | Gas-price cap | Observed / conservative L1 fee | 4× L1 allowance | Projected all-inclusive expenditure | Original ceiling | Approved ceiling | Justification |
|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 7 — vault `deposit(1000000000)` | Base / lender | `100000` | `175000` (`134979` exact estimate + `40021` headroom) | `15000000` | `1980528938910` observed at prior quote; fresh quote still required | `7922115755640` | `9946800755640` at the prior quote | `4354429554656` | `12000000000000` | Original limit was `34979` gas below the fresh estimate; preserves `4×`; approved ceiling covers the quote and leaves `2053199244360` headroom at that quote. |
| 8 — manager `register(...)` | Base / lender | `500000` | fresh signer-specific estimate required | `15000000` | `4839103597069`–`5369251583436` conservative 932-byte placeholder | `19356414388276`–`21477006333744` | `26856414388276`–`28977006333744` | `14389655579708` | `35000000000000` | Dynamic tuple, lot ID, nonces, deadlines and two signatures unresolved; covers high placeholder case with about 21% headroom; exact requote mandatory. |
| 9 — vault `setCommitment(bytes32,uint256)` | Base / lender | `100000` | fresh signer-specific estimate required | `15000000` | `1980528938910` placeholder; zero/all-`ff` IDs quoted identically | `7922115755640` | `9422115755640` | `4291103825220` | `12000000000000` | Agreement ID unresolved until order 8; preserves `4×`; approved ceiling leaves about 27% headroom at the current quote. |
| 10 — collateral `bind(...)` | Unichain / root signer | `100000` | fresh signer-specific estimate required | `1500000` | `3343024263265` conservative placeholder | `13372097053060` | `13522097053060` | `4176530247632` | `17000000000000` | Dynamic agreement ID; current projection exceeded the original ceiling; approved ceiling leaves about 26% headroom. |
| 11 — collateral `lock(bytes32)` | Unichain / borrower | `120000` | fresh signer-specific estimate required | `1500000` | `3268859024095` conservative placeholder | `13075436096380` | `1013255436096380` including `1000000000000000` permanent value | `1004206530247632` | `1040000000000000` | Covers the projection and stays below the borrower's `1050000000000000` funding; no additional funding. |
| 12 — verifier `acceptLock(...)` | Base / root signer | `400000` | fresh signer-specific estimate required | `15000000` | `3894777496351`–`4905372095365` conservative placeholder | `15579109985404`–`19621488381460` | `21579109985404`–`25621488381460` | `12282618408760` | `31000000000000` | Finalized evidence and three fresh signatures unresolved; covers high placeholder case with about 21% headroom; exact requote mandatory after finality and ABI reconciliation. |
| 13 — oracle `update(1000000000000)` | Base / root signer | `100000` | fresh signer-specific estimate required | `15000000` | `1980528938910` exact from prior unsigned tx | `7922115755640` | `9422115755640` | `4291103825220` | `12000000000000` | Static calldata; preserves `4×`; approved ceiling leaves about 27% headroom at the prior quote. |
| 14 — manager `activate(bytes32)` | Base / root signer | `200000` | fresh signer-specific estimate required | `15000000` | `1980528938910` fixed-size placeholder | `7922115755640` | `10922115755640` | `5791103825220` | `14000000000000` | Agreement ID unresolved; execution allowance is twice order 13; approved ceiling leaves about 28% headroom. |
| 15 — market `setPosition(...,1000000000)` | Base / root signer | `100000` | fresh signer-specific estimate required | `15000000` | `1980528938910` exact from prior unsigned tx | `7922115755640` | `9422115755640` | `4168635856792` | `12000000000000` | Static calldata; approved ceiling leaves about 27% headroom at the prior quote. |
| 16 — market `setPosition(...,840000000)` | Base / root signer | `100000` | fresh signer-specific estimate required | `15000000` | `1980528938910` exact from prior unsigned tx | `7922115755640` | `9422115755640` | `4168635856792` | `12000000000000` | Static calldata; final distressed fixture remains setup-only; approved ceiling leaves about 27% headroom at the prior quote. |

## Aggregate expenditure reconciliation

Actual expenditure for completed orders 1–6:

- Base root signer: `212126679658676`
- Unichain root signer: `1050352097967117`
- Combined root: `1262478777625793`
- Lender participant sub-allocation: `1841552377139` — **not** added to root

| Scope | Original ceiling | Approved ceiling | Change | Ceiling use after actual 1–6 |
|---|---:|---:|---:|---:|
| Base root signer | `255749815991408` | `293126679658676` | `+37376863667268` | orders 12–16 = `81000000000000` |
| Unichain root signer | `1058101313123944` | `1067352097967117` | `+9250784843173` | order 10 = `17000000000000` |
| Lasna root signer | `0` | `0` | `0` | none |
| Combined root aggregate | `1313851129115352` | `1360478777625793` | `+46627648510441` | `98000000000000` |

Participant sub-allocations:

- Lender total for orders 6–9: `60841552377139`.
- Lender remaining for orders 7–9: `59000000000000` (`12000000000000 + 35000000000000 + 12000000000000`).
- Unichain borrower total: `1040000000000000`.
- Permanent collateral value: `1000000000000000`.
- Unichain borrower fee allowance: `40000000000000`.
- Additional participant funding: **not authorized**.
- Participant expenditures are not added again to the root aggregate.

Projected closing balances if each approved ceiling is fully consumed:

| Account | Current balance | Approved ceiling use | Projected closing |
|---|---:|---:|---:|
| Base root signer | `29366282367155494` | `81000000000000` | `29285282367155494` |
| Unichain root signer | `8864710267271055` | `17000000000000` | `8847710267271055` |
| Lasna root signer | `2858943234415605033` | `0` | `2858943234415605033` |
| Base lender | `158158447622861` | `59000000000000` | `99158447622861` |
| Base borrower | `50000000000000` | `0` | `50000000000000` |
| Unichain borrower | `1050000000000000` | `1040000000000000` | `10000000000000` |

**Additional participant funding is not necessary.** All proposed ceilings fit inside existing participant balances.

## Corrected final market statement

The earlier consolidated draft incorrectly stated that final market debt would be zero. The corrected, approved outcome after order 16 is:

- External mock market debt: `800000000`.
- Covenant outstanding principal: `0`.
- Market health: `1050000000000000000`.
- Market distressed: `true`.

No draw or repayment occurs; the external fixture debt is set directly by `DemoMarket.setPosition` and does not create Covenant principal.

## Transaction 12 ABI reconciliation

Resolved against the reviewed deployed ABI at `out/CollateralAttestationVerifier.sol/CollateralAttestationVerifier.json` without changing the implementation:

- Function: `acceptLock`
- Canonical signature: `acceptLock((uint256,address,uint256,address,address,uint256,bytes32,bytes32,uint256,bytes32,bytes32,address,uint256,bytes32,uint64,uint64,uint64),bytes[])`
- Selector: `0x1b844366`
- Tuple field order/types: `sourceChainId uint256`, `sourceVault address`, `destinationChainId uint256`, `destinationVerifier address`, `destinationManager address`, `sourceBlockNumber uint256`, `sourceBlockHash bytes32`, `sourceTxHash bytes32`, `sourceLogIndex uint256`, `agreementId bytes32`, `lotId bytes32`, `borrower address`, `collateralAmount uint256`, `termsHash bytes32`, `signerEpoch uint64`, `policyVersion uint64`, `expiresAt uint64`.
- Second argument: `bytes[] signatures`.
- Encoding: standard ABI encoding of the dynamic 17-field struct followed by the dynamic `bytes[]` array.
- The manifest sequence signature and attestation field order match this ABI.
- This reconciliation must be resolved before order 11's irreversible collateral lock; no implementation change is authorized.

## Dynamic transaction limitations

Orders 8 and 12 use **conservative planning estimates**, not exact live calldata fee quotes. Order 8 requires freshly derived agreement/lot values, role nonces, deadlines, domain separator, terms hash and two valid fresh signatures. Order 12 requires finalized Unichain source evidence, live IDs, terms hash, epoch, expiry and three distinct attestations signed only after finality. Orders 9, 10, 11 and 14 also depend on the live agreement ID. Exact signer-specific simulation and exact unsigned-transaction fee quotes remain mandatory before release of any command.

## Amendment lifecycle

The amendment is additive and separately recorded. It does not invalidate the six completed receipts, reopen completed orders, rewrite the original authorization, reset `nextOrder=7`, weaken sequential validation, add orders, or expand setup-only authority into financial execution. The original manifest and preparation artifacts remain historical evidence; the pending manifest remains the single authoritative operational manifest. The `4×` L1 allowance is preserved throughout.

M4-E.2 STAGE 6 CONSOLIDATED EXPENDITURE AMENDMENT — OPERATOR APPROVAL REQUIRED
