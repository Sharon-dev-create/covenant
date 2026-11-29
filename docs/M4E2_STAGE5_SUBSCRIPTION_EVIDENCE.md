# Stage 5 subscription evidence

Status: **exactly one intended active financial subscription verified**. This document verifies the provider subscription created by Stage 5 transaction 3. It does not imply a signal, reaction, callback request, callback delivery, or financial execution.

Transaction: `0x1154a793be472ffd0d89b5c6c851ce05f579d254f7c03b6a446264133fb81397`
Configure block: `9515138`
`rnk_getFilters` version at verification: `17556`

## Filter inventory

`rnk_getFilters` returned `8498` topic filters. There was exactly one registry/topic match and exactly one financial-address match, both the same filter:

| Field | Observed value |
|---|---|
| UID | `0x457a59d917b5614ca94aa8c8f891e20d` |
| Active | `true` |
| Chain ID | `84532` |
| Source contract | `0xDdAc9a747Cbd7108709Ca23445d3aF175eeDF5e8` |
| Topic 0 | `0x63981ac04bbe88760011899ec4dc494562c83d96b77e2f6600b789802ef57994` |
| Topic 1 | `null` |
| Topic 2 | `null` |
| Topic 3 | `0x000000000000000000000000f3eb9c4bdd0cb5b538c8b9ccb6b81a7898798e81` |
| Config contract | `0x50F06f109762F5100678F3Ee48b01bd08fCef167` |
| Config RVM ID | `0x0000000000000000000000000000000000000000` |
| Config active | `true` |

Topic 0 is `keccak256("RiskSignaled(bytes32,uint64,address)")`. Topic 3 is the manager as `uint256(uint160(manager))` = `1392539047763455954600554814185894829378204438145`. The config contract is the deployed financial reactive contract.

## Configure receipt reconciliation

The configure receipt emitted two logs:

1. Lasna system log `0xe9b38458922e1af481b2244c7c2bb32e465e90c352946042d2a09472fad6c246`, indexed to reactive `0x50F0…f167`, source chain `84532`, and registry `0xDdAc…5e8`. Its data words are:
   - event/topic filter: `0x63981ac04bbe88760011899ec4dc494562c83d96b77e2f6600b789802ef57994`;
   - first ignored topic: `0xa65f96fc951c35ead38878e0f0b7a3c744a6f5ccc1476b313353ce31712313ad`;
   - second ignored topic: `0xa65f96fc951c35ead38878e0f0b7a3c744a6f5ccc1476b313353ce31712313ad`;
   - subscriber identity: `0x000000000000000000000000f3eb9c4bdd0cb5b538c8b9ccb6b81a7898798e81`.
2. `FinancialReactive` log `FinancialRouteConfigured(address,address,address,uint64)`, topic `0x5fe7eb945a6a9fb3eb3a82bbe34e0f552f45430b6f81fa3816506c3dcc665cb5`, indexed registry `0xDdAc…5e8`, manager `0xF3EB…8E81`, receiver `0x857B…54AE`, and data callback gas `1000000`.

The `rnk_getFilters` response and receipt logs jointly match the pre-configuration expectation: source chain `84532`, registry `0xDdAc…5e8`, `RiskSignaled` topic, both IGNORE fields, manager subscriber identity, configured reactive contract, exact route and approved callback gas. The provider filter itself carries the event topic and manager identity; the IGNORE words are present in the provider subscription-creation log data. Receiver and callback gas are enforced by the reactive contract state and configuration event, not by an extra provider filter field.

## No unintended subscription

The search counted both registry/topic matches and any filter whose contract or RVM identity referenced the reactive contract, manager or receiver. Both counts were exactly one and resolved to the same UID. No duplicate, stale, or alternative financial route was observed.

## Boundaries

This is public provider-filter and receipt evidence at the stated blocks/filters version. It does not prove future provider behavior, delivery, forwarded gas, source finality, or execution. Bounded post-configuration event checks are recorded in `docs/M4E2_STAGE5_POSTCONFIG_EVENT_CHECKS.md`.
