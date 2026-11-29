# M4-E.2 validator regression reconciliation

Status: **regression discrepancy resolved; no live transaction performed**.

## Finding

The reported 107-test Stage 5A result is substantiated. The tests were never deleted or relocated: all 107 `unittest` cases were present in `test/test_m4_validator.py` at the start of investigation. The apparent reduction to 57 was an execution-path artifact.

`if __name__ == '__main__': unittest.main()` was at `test/test_m4_validator.py:128`, immediately after `Stage3BValidationTests` and before `Stage4ValidationTests` and `Stage5ValidationTests`. Running the file directly (`python3 test/test_m4_validator.py`) invoked `unittest.main()` during module execution, before the later classes were defined, so it ran only:

- `Stage3AValidationTests`: 28 tests
- `Stage3BValidationTests`: 29 tests
- Direct-file total: **57**

`python3 -m unittest discover -s test -p 'test_m4_validator.py'` imported the whole module before running tests, so it saw the classes defined after line 128 and ran:

- Stage 3A/3B: 57
- Stage 4: 19
- Stage 5: 31
- Discovery total: **107**, matching Stage 5A. The “76 inherited” figure is 28 + 29 + 19.

## Evidence

- Current and `HEAD` versions of `test/test_m4_validator.py` contain four classes with 28, 29, 19 and 31 `test_*` methods respectively.
- `git blame -L 125,132 -- test/test_m4_validator.py` attributes the premature `unittest.main()` to `a36a1c3` (“collateral attestation verifier deployment”). `git log -S` confirms that commit introduced the early main guard.
- `748a603` later added the 19 Stage 4 tests after that guard; `e60b884` and `03458c0` added the 31 Stage 5 tests after it. None moved the guard.
- Iterating every commit touching the test file confirms the sequence `57 → 76 → 107` tests with the main guard remaining at line 127/128.
- `docs/M4E2_STAGE5_TX1_PREFLIGHT.md` records `107 tests passed`; `docs/M4E2_STAGE5_PRECONFIG_GATE.md` records `Ran 107 tests ... OK`. Both are historical Stage 5A discovery results, not direct-file results.
- At investigation start `git status --short` showed no working-tree modification to `test/test_m4_validator.py`; no stash contained a relocated copy, and filesystem/glob searches found no alternate validator regression file.

## Missing cases hidden by the premature main guard

These 50 cases were hidden only from direct-file execution. They were restored by moving the main guard to the end of the file; their implementations were not replaced with weaker assertions.

### Stage 4 — 19 cases

| Test name | Purpose |
|---|---|
| `test_preparation` | Accept a structurally valid unapproved Stage 4 preparation record. |
| `test_no_authorization` | Reject Stage 4 broadcast without Stage 4-specific authorization. |
| `test_synthetic_authorization` | Accept exact synthetic Stage 4 authorization without granting live broadcast. |
| `test_wrong_order` | Reject incorrect Stage 4 transaction ordering. |
| `test_nonce` | Reject an unexpected deployment nonce. |
| `test_pending_nonce` | Reject a pending-nonce mismatch. |
| `test_wrong_manager` | Reject a wrong manager binding. |
| `test_wrong_receiver` | Reject a wrong receiver binding. |
| `test_unexpected_funding` | Reject unapproved funding or expenditure in Stage 4 scope. |
| `test_missing_trace` | Reject missing required fork-trace evidence. |
| `test_missing_prerequisite` | Reject missing verified Stage 3B prerequisite. |
| `test_low_base_cap` | Reject an understated Base expenditure ceiling. |
| `test_low_lasna_cap` | Reject an understated Lasna expenditure ceiling. |
| `test_modified_artifact` | Reject changed deployment artifact hashes. |
| `test_reused_authorization` | Reject reuse of a consumed Stage 4 authorization. |
| `test_approval_mismatch` | Reject approval evidence that does not match the reviewed record. |
| `test_unrelated_top_level_action` | Reject unrelated top-level actions. |
| `test_unrelated_chain_action` | Reject unrelated chain actions. |
| `test_understated_gas` | Reject gas assumptions below the reproduced trace. |

### Stage 5 — 31 original cases

| Test name | Purpose |
|---|---|
| `test_preparation_without_authorization_passes` | Accept an unapproved Stage 5 preparation record. |
| `test_broadcast_without_authorization_rejected` | Reject Stage 5 broadcast without Stage 5-specific authorization. |
| `test_synthetic_exact_authorization_passes` | Accept exact synthetic Stage 5 authorization without broadcasting. |
| `test_closed_stage_rejected` | Reject an invented closed Stage 5 status. |
| `test_wrong_stage_id_rejected` | Reject a Stage 4 artifact presented as Stage 5. |
| `test_unapproved_authorization_cannot_carry_evidence` | Reject configuration evidence in an unapproved authorization. |
| `test_consumed_authorization_rejected` | Reject already-consumed authorization for new operation. |
| `test_reused_stage4_authorization_rejected` | Reject closed Stage 4 authorization as Stage 5 approval. |
| `test_closed_stage4_artifact_cannot_be_stage5_manifest` | Reject the Stage 4 verified artifact in the Stage 5 CLI mode. |
| `test_unapproved_callback_gas_status_rejected` | Reject broadcast with unapproved callback-gas status. |
| `test_wrong_callback_gas_amount_rejected` | Reject callback gas other than the reviewed exact value. |
| `test_wrong_configure_gas_argument_rejected` | Reject altered `configure` callback-gas argument. |
| `test_unapproved_reserve_amount_rejected` | Reject reserve amounts outside the authorization. |
| `test_reserve_sequence_mismatch_rejected` | Reject reserve values that disagree with the ordered sequence. |
| `test_missing_expenditure_ceiling_rejected` | Reject a missing per-transaction ceiling. |
| `test_authorization_ceiling_mismatch_rejected` | Reject authorization ceilings that do not match the reviewed record. |
| `test_wrong_provider_binding_rejected` | Reject changed Base proxy/Lasna system bindings. |
| `test_wrong_deployed_binding_rejected` | Reject changed deployed registry/manager/receiver bindings. |
| `test_binding_must_agree_with_stage4_rejected` | Reject bindings inconsistent with verified Stage 4 evidence. |
| `test_wrong_sequence_order_rejected` | Reject the three operational transactions out of order. |
| `test_wrong_sequence_target_rejected` | Reject an altered transaction target. |
| `test_extra_transaction_rejected` | Reject any transaction outside the exact three-transaction scope. |
| `test_reserve_verification_before_configure_rejected` | Reject `configure` before reserve verification. |
| `test_missing_reserve_receipt_rejected` | Reject absent verified reserve receipts. |
| `test_completed_verification_record_passes` | Accept a fully evidenced completed Stage 5 record (now `test_completed_verification_record_passes_closeout_verification`). |
| `test_incomplete_post_configuration_record_rejected` | Reject incomplete post-configuration evidence. |
| `test_post_configuration_claim_without_receipt_rejected` | Reject post-configuration claims without the configure receipt. |
| `test_unexpected_financial_operation_rejected` | Reject activation or other unintended financial scope. |
| `test_financial_execution_scope_rejected` | Reject manager execution in Stage 5 scope. |
| `test_unexpected_network_spend_rejected` | Reject unexpected Unichain expenditure. |
| `test_full_readiness_remains_blocked` | Keep full readiness blocked; the blocker is now the unresolved Unichain ceiling (renamed `test_full_readiness_remains_blocked_by_unichain_ceiling`). |

## Restoration and added lifecycle controls

The premature `unittest.main()` was removed from line 128 and appended at the end of `test/test_m4_validator.py`. The validator now exposes distinct modes:

- `stage5-plan`: preparation only, no authorization, no execution evidence.
- `stage5-broadcast`: authorized transaction validation, only pre-configuration evidence.
- `stage5-verify`: completed-record verification, consumed/closed authorization, complete receipt evidence.
- Closed authorization: rejected by both `stage5-plan` and `stage5-broadcast` with `stage5: closed Stage 5 authorization cannot authorize further transactions`.

Eight net new negative/positive controls were added beyond the restored 107:

- `test_closed_authorization_cannot_authorize_funding`
- `test_closed_authorization_cannot_authorize_configure`
- `test_historical_verified_record_cannot_be_new_authorization`
- `test_completed_receipt_evidence_independently_verifiable`
- `test_closed_record_rejects_preparation`
- `test_additional_deposit_rejected_after_close`
- `test_additional_configuration_rejected_after_close`
- `test_readiness_records_verified_stage5_callback_gas`

Two pre-existing cases were renamed and tightened to the corrected lifecycle/readiness facts: `test_completed_verification_record_passes` became `test_completed_verification_record_passes_closeout_verification`, and `test_full_readiness_remains_blocked` became `test_full_readiness_remains_blocked_by_unichain_ceiling`. The total therefore moved from 107 to 115. No existing gate was removed or relaxed.

## Final regression result

- `python3 test/test_m4_validator.py`: `Ran 115 tests ... OK`
- `python3 -m unittest discover -s test -p 'test_m4_validator.py'`: `Ran 115 tests ... OK`
- `python3 script/check_m4_manifest.py deployments/m4e2.stage5.pending.json stage5-verify`: accepted; authorization consumed and closed.
- `python3 script/check_m4_manifest.py deployments/m4e2.stage5.pending.json stage5-broadcast`: rejected as closed.
- `python3 script/check_m4_manifest.py deployments/m4e2.stage5.pending.json stage5-plan`: rejected as closed.
- `python3 script/check_m4_manifest.py deployments/m4e2.stage5.verified.json stage5-broadcast`: rejected; historical record is not a new authorization.
- `python3 script/check_m4_manifest.py deployments/m4.financial-readiness.proposed.json plan`: rejected by `unichainWei: positive integer ceiling required`.

These are offline structural checks only. They do not authorize, simulate for broadcast, or perform any live transaction.
