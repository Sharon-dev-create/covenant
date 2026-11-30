# Stage 6 transaction 7 expenditure amendment request

Status: **request only; not approved, not authorized, and not executable from this document**. This record is narrowly scoped to the fresh fee reconciliation for transaction 7 and the directly consequential ceiling review for transactions 8–16. It does not change any manifest, ceiling, receipt, nonce, funding allocation, binding, contract, frontend, or operational state. No command is supplied. No live signature, credential access, collateral lock, financial execution, staging, commit, push, or branch switch was performed.

All RPC access below was read-only. Quote basis: Base block `65438584`, block hash `0x9802718903fe767ffa1a7f83518cab1943175d0095ae65e2e6905b68fab41f65`, block timestamp `1796009585` / `2026-11-30T03:33:05Z`. Fee model remains the approved formula `valueWei + gasLimit * maxExecutionGasPriceWei + 4 * observedL1FeeWei + operatorFeeWei`, with Base execution cap `15000000` wei/gas, Unichain execution cap `1500000` wei/gas, L1 multiplier `4`, and observed operator fee `0`.

## Fresh transaction 7 preflight

Expected action: Base `0x87B3E5Ca30C3CCdD6182539Ffff004dbA47F3865.deposit(uint256)` from lender `0x7345d4b839b6567525268dc89d12301eb86ef6f6` / `covenant-lender`, amount `1000000000`, value `0`.

| Check | Fresh observation |
|---|---|
| Lender nonce | latest `1`, pending `1` |
| Lender cMOCK balance | `1000000000` |
| Lender → vault allowance | `1000000000` |
| Vault token balance | `0` |
| Vault `totalFree` / `totalReserved` | `0` / `0` |
| Lender vault `free` / `reserved` | `0` / `0` |
| Manager `lifetimePrincipalCreated` | `0` |
| Root signer nonce | latest `26`, pending `26` |
| Root signer native balance | `29366282367155494` wei |
| Lender native balance | `158158447622861` wei |
| Chain ID / gas price | `84532` / `6000000` wei |
| Calldata | `0xb6b55f25000000000000000000000000000000000000000000000000000000003b9aca00` |
| Signer-specific `eth_estimateGas` | `134979` |
| Signer-specific `eth_call` | success (`0x`) |
| Gas limit used in quote | `134979` |
| Max fee / priority fee | `15000000` / `1000000` wei |
| Exact unsigned transaction | `0x02f84d83014a3401830f424083e4e1c083020f439487b3e5ca30c3ccdd6182539ffff004dba47f386580a4b6b55f25000000000000000000000000000000000000000000000000000000003b9aca00c0` |
| Observed L1 fee via exact unsigned transaction | `1980528938910` wei |
| Operator fee | `0` wei |
| Max execution fee | `2024685000000` wei |
| 4× L1 allowance | `7922115755640` wei |
| Projected all-inclusive expenditure | `9946800755640` wei |
| Existing individual ceiling | `4354429554656` wei |
| Excess over ceiling | `5592371200984` wei |
| Required observed L1 fee to fit | `<= 582436138664` wei |

Contract bindings and Stage 5 route state were freshly reconciled and unchanged: token authority, vault asset/manager/consumer, manager vault/asset/verifier/oracle/adapter, verifier source vault/manager/epoch/policy/pause/validity, oracle operator/value/timestamp, market operator/asset/debt/distress, adapter manager/asset/market, all reviewed runtime hashes, Lasna reactive active/callback gas/route/provider reserves and debts, Unichain binder/total locked, and unused manager role nonces. The six accepted receipts remain contiguous and `verification.nextOrder` remains `7`.

### Why gas limit increased from 100000 to 134979

`100000` is the original preparation-time planning gas limit recorded in `feeModel.gasLimits["7"]`. A fresh signer-specific `eth_estimateGas` from the exact lender, to the exact vault, with the exact calldata and zero value returned **`134979`**. The original limit would be `34979` gas below the fresh supported estimate and could fail as out-of-gas. The fresh quote therefore uses `134979`, the exact supported estimate; it is not reduced below that value. The increase adds `524685000000` wei to the execution-fee allowance at the `15000000` wei/gas cap, but the ceiling breach is driven primarily by the current L1 fee: `1980528938910` observed, `7922115755640` after the preserved `4×` allowance.

## Amendment requested for transaction 7

- Existing transaction 7 ceiling: **`4354429554656` wei**.
- Fresh projected expenditure: **`9946800755640` wei**.
- Recommended revised individual ceiling: **`12000000000000` wei**.
- Justification: the recommendation uses the unchanged `4×` L1 allowance, the freshly supported `134979` gas limit, the approved `15000000` execution cap, operator fee `0`, and `2053199244360` wei of additional review headroom above the fresh projection (`20.6%`). It is a planning allowance only, not an authorization, and must not be treated as approval. The observed-floor minimum for the current quote is `9946800755640` wei; no ceiling below that can pass.

With the recommended ceiling, transaction 7 remains lender-funded and does not consume the root signer ceiling. Participant funding is not added to the root aggregate.

## Lender transactions 8 and 9

Current observed L1 fee remains `1980528938910` wei. All values below preserve the `4×` L1 allowance and operator fee `0`.

| Order | Action | Fresh projected expenditure | Existing ceiling | Result |
|---:|---|---:|---:|---|
| 7 | Vault `deposit(1000000000)` | `9946800755640` | `4354429554656` | exceeds by `5592371200984` |
| 8 | Manager `register(...)` | `26856414388276` to `28977006333744` | `14389655579708` | exceeds by `12466758808568` to `14587350754036` |
| 9 | Vault `setCommitment(bytes32,uint256)` | `9422115755640` | `4291103825220` | exceeds by `5131011930420` |

Transaction 8 projection range uses a fixed-size `932`-byte calldata placeholder: lower bound with zero dynamic fields/signatures and upper bound treating dynamic `lotId`, manager nonces, deadlines and both 65-byte signatures as nonzero. Exact calldata cannot be quoted until fresh agreement/lot values, EIP-712 signatures, domain separator and deadlines are derived; gas limit `500000` is still the planning value and is not freshly estimable while prerequisites are unmet.

Transaction 9 has fixed-size calldata, but the `agreementId` is unresolved until transaction 8 is verified. Zero and all-`ff` agreement placeholders produced the same current L1 quote; gas limit `100000` is the planning value and is not freshly estimable before the agreement exists.

Lender native balance after transaction 6 is `158158447622861` wei. Projected transactions 7–9 total `46225330899556` to `48345922845024` wei, leaving `111933116723305` to `109812524777837` wei. **The native funding allocation remains sufficient.** However, the originally approved lender gas-ceiling sub-allocation remaining after transaction 6 is only `25098066137101` wei, which is insufficient for the projected 7–9 expenditure; any ceiling revision would also require a separate decision on that participant sub-allocation. This request does not change it.

## Review of remaining transactions 8–16

| Order | Network / signer | Quote basis | Fresh projected expenditure | Existing ceiling | Determination |
|---:|---|---|---:|---:|---|
| 8 | Base / lender | Dynamic tuple and signatures; fixed-size placeholder range | `26856414388276`–`28977006333744` | `14389655579708` | individual ceiling exceeded |
| 9 | Base / lender | Dynamic `agreementId`; fixed-size calldata | `9422115755640` | `4291103825220` | individual ceiling exceeded |
| 10 | Unichain / root | Dynamic `agreementId`; fixed-size calldata | `13522097053060` | `4176530247632` | individual ceiling exceeded |
| 11 | Unichain / borrower | Dynamic `agreementId`; includes `1000000000000000` value | `1013255436096380` | `1004206530247632` | individual ceiling exceeded |
| 12 | Base / root | Dynamic finalized evidence and three signatures; placeholder range | `21579109985404`–`25621488381460` | `12282618408760` | individual ceiling exceeded |
| 13 | Base / root | Exact static calldata | `9422115755640` | `4291103825220` | individual ceiling exceeded |
| 14 | Base / root | Dynamic `agreementId`; fixed-size calldata | `10922115755640` | `5791103825220` | individual ceiling exceeded |
| 15 | Base / root | Exact static calldata | `9422115755640` | `4168635856792` | individual ceiling exceeded |
| 16 | Base / root | Exact static calldata | `9422115755640` | `4168635856792` | individual ceiling exceeded |

Limitations: transactions 8, 9, 10, 11, 12 and 14 have unresolved dynamic calldata, so exact L1 quotes are not available yet. Their projections use fixed-size placeholder calldata and the unchanged `4×` allowance; gas limits remain the reviewed planning assumptions, except where the exact static calldata permitted a fresh unsigned-transaction quote. For transaction 12, the placeholder quote uses the reviewed 17-field Solidity struct; the manifest tuple text should be reconciled against the live ABI before any exact quote. No exact deadlines, IDs, hashes, signatures, or evidence are fabricated here.

Root aggregate review, using actual expenditure through transaction 6:

| Scope | Actual remaining at ceiling | Fresh projected remaining work | Result |
|---|---:|---:|---|
| Base root signer, orders 12–16 | `43623136332732` | `60767573007964`–`64809951404020` | exceeds by `17144436675232`–`21186815071288` |
| Unichain root signer, order 10 | `7749215156827` | `13522097053060` | exceeds by `5772881896233` |
| Root aggregate, orders 10 and 12–16 | `51372351489559` | `74289670061024`–`78332048457080` | exceeds by `22917318571465`–`26959696967521` |

Therefore, under current L1 conditions, transaction 7's individual ceiling and the remaining lender gas sub-allocation require amendment, and the remaining individual ceilings 8–16 plus the Base, Unichain and root aggregate ceilings also require a separate amendment before the sequence can continue. No ceiling is increased by this request. The `4×` L1 allowance is preserved throughout; any change to it would require separate justification and approval.

M4-E.2 STAGE 6 TRANSACTION 7 HELD — EXPENDITURE AMENDMENT REQUIRED
