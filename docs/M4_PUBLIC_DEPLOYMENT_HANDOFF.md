# Covenant — verified public financial deployment handoff

Snapshot: 2026-11-28. These are **testnet contracts**; deployment does not mean financial execution, callbacks, collateral release, or lender recovery is enabled. The market and token are simulated. Four attestors are controlled within one developer trust domain. Frontend callers must not present this as production lending or independent consensus verification.

| Chain | Contract | Address | Block | Deployment transaction | ABI artifact |
|---|---|---|---:|---|---|
| Base Sepolia 84532 | DemoToken (cMOCK, 6 decimals) | `0xC8013185D548990956B9b0CF4bee55C3BE3DF3e9` | 64593406 | `0x645fa98bbd596b914bae5c9004c9463a589b3f77659ed6527257d304db06b996` | `out/DemoToken.sol/DemoToken.json` |
| Base Sepolia 84532 | DemoOracle | `0xeBC6B76b9cA1dA2934D89e43bd72Ef0ba9258680` | 64595148 | `0x46ee624c1dcde7e5706d4db8a98e9d1c98f45a8368f4dd0bafef2c599fdec189` | `out/DemoOracle.sol/DemoOracle.json` |
| Base Sepolia 84532 | DemoMarket | `0x2e1DF1C633972B4C8e2d9148484f592A5b48e244` | 64611095 | `0x377359c66bdac5c651c7423a203fd22bc0700e44b48f0efd9d568fece65b3eb2` | `out/DemoMarket.sol/DemoMarket.json` |
| Unichain Sepolia 1301 | CollateralVault | `0x21AB80a429b48Cc4dFBE35308096930472f56954` | 68989688 | `0x9f9aef17c74e69f63a3bcf455c64d53822bba128fda831b6257e3bf2028c0dfd` | `out/CollateralVault.sol/CollateralVault.json` |
| Base Sepolia 84532 | CollateralAttestationVerifier | `0x62932522aD51c7674EfdC6eEEd9ff34d2cC9c8bb` | 64621765 | `0xffcf6af7011da85b2913074bcbde40fc7464589898bd6e3f638625c029227c5e` | `out/CollateralAttestationVerifier.sol/CollateralAttestationVerifier.json` |
| Base Sepolia 84532 | DemoAdapter | `0x4505Adc907a4706B46502f2a2120320eeA45D214` | 64623262 | `0xc56fbebcb7b2d771679d50d38387073ff62f88dc7b781b86bfd54a34dd729000` | `out/DemoAdapter.sol/DemoAdapter.json` |
| Base Sepolia 84532 | DemoDeploymentFactory | `0x7636Ef980CAcf50A85FD0544294A25c9E022a1f6` | 64809957 | `0x2353170d451d0e127fc923389cbb34e26a34786ab1183480de792c2c1eaec3e2` | `out/DemoDeploymentFactory.sol/DemoDeploymentFactory.json` |
| Base Sepolia 84532 | TestnetCreditFactory, nested | `0x525d7D8a4856008dbc7C56C2380F5D9cBC3B1bC2` | 64809957 | Same factory transaction above | `out/TestnetCreditFactory.sol/TestnetCreditFactory.json` |
| Base Sepolia 84532 | TestnetCreditManager, nested | `0xF3EB9c4bDD0cB5B538c8B9ccb6b81A7898798E81` | 64809957 | Same factory transaction above | `out/TestnetCreditManager.sol/TestnetCreditManager.json` |
| Base Sepolia 84532 | CreditLiquidityVault, nested | `0x87B3E5Ca30C3CCdD6182539Ffff004dbA47F3865` | 64809957 | Same factory transaction above | `out/CreditLiquidityVault.sol/CreditLiquidityVault.json` |


| Base Sepolia 84532 | RiskSignalRegistry | `0xDdAc9a747Cbd7108709Ca23445d3aF175eeDF5e8` | 64870269 | `0x2396d588e1768186386ddce05fd84cdfc8e8bb4dd2ac00152fd3c32bb74af423` | `out/RiskSignalRegistry.sol/RiskSignalRegistry.json` |
| Reactive Lasna 5318007 | FinancialReactive | `0x50F06f109762F5100678F3Ee48b01bd08fCef167` | 9481820 | `0x9a8717842ff6b0023e2b4531516d4d051e58ff5cd1b5ac1741b84e7ec1cd63b9` | `out/FinancialReactive.sol/FinancialReactive.json` |
| Base Sepolia 84532 | FinancialCallbackReceiver | `0x857B0Cc84742B24458FA7632FC70AF7C478e54AE` | 64882984 | `0xcfeb213956e3962cf6f66f8b9873050a5c7583323690b595e22eef86b96da3da` | `out/FinancialCallbackReceiver.sol/FinancialCallbackReceiver.json` |

The JSON artifacts contain the ABIs. Relevant read methods include token `balanceOf`, `decimals`, manager `agreement`, `debtPreview`, `principal`, vault `free`, `reserved`, `totalFree`, `totalReserved`, and verifier `verify`. Manager ABI includes `register`, `activate`, `observeRisk`, `executePending` and `repay`; vault ABI includes `deposit`, `withdraw`, and `setCommitment`. These interfaces exist on chain but are not an authorization to expose an active financial flow. The collateral vault does not imply an authorized release workflow. Use actual ABI entries, chain-aware provider configuration and contract authorization checks.

Stage 4 registry, financial Reactive and financial callback receiver are deployed but **not operationally configured**. FinancialReactive is inactive with zero callback gas and no subscription; both financial provider reserves were zero at verification. Do not substitute the similarly purposed M1-B transport probe addresses. Callback gas, reserves, subscription, attestation operations, demo asset issuance, deposits and agreement activation remain separately gated. Core manager has 300 cMOCK demonstration commitment/principal/lifetime limits. Core and vault cash were zero at verification.
