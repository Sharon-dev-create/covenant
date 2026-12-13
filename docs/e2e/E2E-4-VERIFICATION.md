# E2E-4 verification

## Verdict scope

This report covers only local native-collateral custody, committee attestation, and agreement activation. It does not authorize draw, repayment, release, liquidation, risk callbacks, Reactive delivery, deployment, or public-testnet execution. Historical mode remains read-only and mocked mode uses deterministic synthetic receipts.

The implementation baseline observed before this increment was branch `main` at `341940a6fbb8f5024a5dda5b5ff45efbebfdb9eb`; the working tree contained the accepted E2E-3 report and the local Next configuration needed for the production build. No production Solidity, checked-in ABI, deployment, push, or new commit is part of this verification turn.

## Contract-derived protocol

1. `CollateralVault` on Unichain (chain 1301) is native-value, lock-only custody. The binder binds `(agreementId, borrower, amount)`; only that borrower can call `lock(agreementId)` with the exact wei amount. The resulting position is `Locked`, keyed by `keccak256("LOT_V1", deploymentChainId, vault, agreementId)`. There is no release or recovery path.
2. `CollateralAttestationVerifier` on Base (chain 84532) accepts `CollateralLockAttestationV1` only for the exact source chain/vault, destination verifier/manager, source block/hash/transaction/log, agreement, lot, borrower, amount and manager terms hash. It requires three unique signatures from the configured four attestors, current epoch/policy, and an expiry no more than 30 minutes ahead. This is trusted committee evidence; it is not source-chain consensus or finality proof.
3. `CreditManagerCore.activate` requires Draft state, accepted verifier evidence, a fresh oracle value within LTV, and a lender commitment with free liquidity. It changes state to Active, reserves exactly the cap, consumes the standing commitment, and leaves principal at zero.

```mermaid
sequenceDiagram
  participant B as Borrower fixture
  participant U as Unichain CollateralVault
  participant C as Committee (3 of 4)
  participant V as Base AttestationVerifier
  participant L as Lender fixture
  participant M as Base CreditManager
  B->>U: lock(agreementId) + exact native amount
  U-->>B: CollateralLocked receipt / Locked position
  C->>V: acceptLock(attestation, 3 signatures)
  V-->>M: verify(id, lot, borrower, amount) = true
  L->>M: activate(id), after commitment/oracle gates
  M-->>L: AgreementActivated + exact reservation
```

## Local journey evidence

The disposable three-chain fixture was started with `node scripts/local-financial.mjs start agreement`; the frontend ran only on `http://127.0.0.1:3266` with the generated manifest. A fresh agreement was registered through the E2E-3 bilateral flow and began in Draft:

```text
agreementId  0xe076da31b45d07d25ec8899f2e0cb194ab8e3f7361af8e8c289ef9f45493484f
borrower     0x90F79bf6EB2c4f870365E785982E1f101E93b906
lender       0x15d34AAf54267DB7D7c367839AAf71A00a2c6a65
state        Draft (1)
```

The binder bound the exact agreement and native amount on Unichain:

```text
bind tx     0x0f25c361bda9d8a6976fd9bf264072ae11da47379ad46d5ed97f71a31f44378d
lock tx     0xe1913c642aad6ea8c4425628ece2f140ce5c014fbb8b6b406b9b71e108a62eaa
lock block  3
```

The browser used the borrower fixture, selected Unichain, displayed the exact value and required explicit confirmation. Receipt reconciliation independently matched the original sender, destination, calldata, value, `CollateralLocked` event, position owner, agreement and amount.

Before attestation, activation was rejected by the preflight gate: `activationReady` was false and the unsigned response carried `Activation requires a draft, an open draw window, accepted collateral, fresh valuation within LTV, free liquidity, and lender commitment.` The activation control remained disabled until verifier evidence was accepted. The deterministic mocked browser journey also covers this negative state before transitioning to accepted evidence.

The operator-only local script then read the actual source position and the single lock log, built the exact typed attestation, independently recovered three signatures, and submitted it to Base:

```text
digest          0x307ea8ec88e20f3bd23e41086b2e210e81659da71a17019cd5c83692b7093793
source block    3
source hash     0x84c612650d1f6bbba7ce76aa5a99491a12f7792363e15be198f06a983794919d
source tx       0xe1913c642aad6ea8c4425628ece2f140ce5c014fbb8b6b406b9b71e108a62eaa
source log      0
attestation tx  0xc88f29dce7313078c48a72b3f922b86c80850b52fb788d83bb94fc3d45e9074a
attestation blk 14
accepted        true
signers         0x9965507d1a55bcc2695c58ba16fb37d819b0a4dc
                0x976ea74026e726554db657fa54763abd0c3a0aa9
                0x14dc79964da2c08b23698b3d3cc7ca32193d9955
```

The lender commitment was set to exactly `2,000,000` cMOCK and the operator refreshed the oracle to `4,000,000,000` value-per-ether, giving a `4,000,000` valuation for the `0.001 ETH` collateral and a `2,000,000` cap at 50% LTV. The lender selected Base and explicitly approved activation:

```text
activation tx  0xa967cf8d22b4c493b97b51567936debbefd4e4b340f08289f97b0a49a90e6296
activation blk 17
state          Active (2)
reservation    0xdca069339636a9a640eb9813036054f2179f9c900296a2308a1414df673a8013
free cash      1,000,000
reserved cash  2,000,000
commitment     0 (consumed by reserve)
principal      0
receipt        success; two logs, including AgreementActivated
```

An independent Base read, separate from the browser state, matched the reservation event and manager/vault state. No draw was attempted.

## Reset and isolation

The fixture runner was reset after activation and independently read:

```json
{"state":0,"reservation":"0x0000000000000000000000000000000000000000000000000000000000000000","free":"3000000","reserved":"0","commit":"0","principal":"0","locked":"0"}
```

This proves the agreement returned to Absent, reservation and principal are zero, lender free liquidity returned to its baseline, and no collateral remains locked. The browser never receives committee private keys; the operator CLI uses only unlocked disposable Anvil accounts.

## Mode and regression checks

- Mocked browser: `node tests/collateral.mock.browser.mjs` passed with deterministic lock, pre-attestation block, attestation transition and activation.
- Historical: execution gates reject collateral lock and activation in historical mode; the existing historical browser regression completed with zero signing/broadcast requests. Historical API responses contain no local execution context.
- Frontend: `pnpm typecheck`, `pnpm lint`, `pnpm test` (36 tests), `pnpm build`, and `git diff --check` passed.
- Foundry: the complete offline suite passed: 208 tests, including CreditManager (19), M3BEngine (8), CreditLiquidityVault (8), Vaults (13), and the integrated invariant suite (38).

The changed surface is limited to local financial environment anchoring, collateral workflow/preflight and receipt reconciliation, the agreement detail UI, local fixture/attestation scripts and browser harnesses, tests, and E2E documentation. Production contract source and checked-in ABI files are unchanged. E2E-5 must separately authorize risk signaling, callbacks, draw, repayment, release and liquidation.
