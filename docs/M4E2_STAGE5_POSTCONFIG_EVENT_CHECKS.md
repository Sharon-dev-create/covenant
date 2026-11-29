# Stage 5 post-configuration event checks

Status: **no unintended financial or ledger activity observed in bounded public scans**. Absence is established only through the stated block ranges, not perpetually. No credentials, keystore, password, private key or sensitive cache was accessed.

The scans were run after configure transaction `0x1154a793be472ffd0d89b5c6c851ce05f579d254f7c03b6a446264133fb81397`. Base used `https://base-sepolia-rpc.publicnode.com` for the wider `eth_getLogs` window; Unichain was chunked into ≤1000-block ranges for its public endpoint.

| Network | Address | Range | Event | Logs |
|---|---|---:|---|---:|
| Lasna | `FinancialReactive` | 9515138–9515200 | `FinancialRouteConfigured` | 1 |
| Lasna | `FinancialReactive` | 9515138–9515200 | `FinancialSignalObserved` | 0 |
| Lasna | `FinancialReactive` | 9515138–9515200 | `FinancialCallbackRequested` | 0 |
| Lasna | `FinancialReactive` | 9515138–9515200 | `FinancialSignalDuplicate` | 0 |
| Lasna | `FinancialReactive` | 9515138–9515200 | `FinancialRouteStopped` | 0 |
| Base | `RiskSignalRegistry` | 65049442–65056277 | `RiskSignaled` | 0 |
| Base | `TestnetCreditManager` | 65049442–65056277 | `AgreementRegistered` | 0 |
| Base | `TestnetCreditManager` | 65049442–65056277 | `AgreementActivated` | 0 |
| Base | `TestnetCreditManager` | 65049442–65056277 | `DrawExecuted` | 0 |
| Base | `TestnetCreditManager` | 65049442–65056277 | `RiskObserved` | 0 |
| Base | `DemoToken` | 65049442–65056277 | `Transfer` | 0 |
| Unichain | `CollateralVault` | 69079332–69080703 | `CollateralLocked` | 0 |

Event topics were recomputed from the reviewed Solidity signatures:

- `FinancialRouteConfigured(address,address,address,uint64)` = `0x5fe7eb94…665cb5`
- `FinancialSignalObserved(bytes32,bytes32,uint64,uint256,uint256,uint256)` = `0x5caf6ac3…f7bfcbe58`
- `FinancialCallbackRequested(bytes32,uint8)` = `0x8978d1c7…53d9d96bd`
- `FinancialSignalDuplicate(bytes32,uint256,uint256,uint256)` = `0xafea2088…10e554320`
- `FinancialRouteStopped()` = `0xe042db6a…2b052b964`
- `RiskSignaled(bytes32,uint64,address)` = `0x63981ac0…ef57994`
- `AgreementRegistered(bytes32,address,address)` = `0x5105d4a1…79737984e3`
- `AgreementActivated(bytes32,bytes32)` = `0xde0c7ec1…b3dbd7346e07a9fe9166df5b9f6b4`
- `DrawExecuted(bytes32,bytes32,uint256,uint256)` = `0xec47eee0…e105c1`
- `RiskObserved(bytes32,bytes32,uint64)` = `0x3d4d0987…83db89b`
- `Transfer(address,address,uint256)` = `0xddf252ad…df523b3ef`
- `CollateralLocked(bytes32,bytes32,address,uint256)` = `0x333254b7…3f99c01157`

The single Lasna route-configuration log is the expected transaction 3 event. No correlated signal was observed, no callback was requested, no duplicate or stop occurred, and no agreement, risk, draw, token transfer or collateral lock was recorded after configuration. These checks complement, but do not replace, the state reads in `docs/M4E2_STAGE5_TX3_VERIFICATION.md` and the subscription check in `docs/M4E2_STAGE5_SUBSCRIPTION_EVIDENCE.md`.
