"""Synthetic negative controls: mutations of copied public fixtures, not live evidence."""
import copy
import importlib.util
import io
from contextlib import redirect_stdout
import json
from pathlib import Path
import subprocess
import unittest

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('m4_validator', ROOT / 'script/check_m4_manifest.py')
v = importlib.util.module_from_spec(spec)
spec.loader.exec_module(v)

def read(p):
    return json.loads((ROOT / p).read_text())

class Stage3AValidationTests(unittest.TestCase):
    def setUp(self):
        self.m = read('deployments/m4e2.stage3a.pending.json')
        self.o = read('deployments/m4.financial-readiness.proposed.json')
        # Synthetic pre-deployment fixture: the real Stage 3A may already be closed.
        self.m['status'] = 'stage3a-authorized-market-preflight-passed-not-broadcast'
        self.m['marketReceipt'] = None
        self.o['stage3AMarketProposal']['status'] = 'authorized-preflight-passed-not-broadcast'
        self.s1 = read('deployments/m4e2.stage1.verified.json')
        self.s2 = read('deployments/m4e2.stage2.verified.json')
        self.sim = read('deployments/m4e2.stage3a.simulation.json')
        self.art = read('out/DemoMarket.sol/DemoMarket.json')
    def validate(self):
        v.validate_stage3a(self.m,self.o,self.s1,self.s2,self.sim,self.art)
    def rejected(self):
        with self.assertRaises((ValueError,KeyError,TypeError)):
            self.validate()
    def test_valid_scoped_pass(self):
        out=io.StringIO()
        with redirect_stdout(out): self.validate()
        self.assertIn("Validated command:",out.getvalue())
        self.assertIn("deployMarket(address,address)",out.getvalue())
        self.assertNotIn("deployAdapter(",out.getvalue())
    def test_full_plan_stays_blocked(self):
        p=subprocess.run(['python3',str(ROOT/'script/check_m4_manifest.py'),str(ROOT/'deployments/m4.financial-readiness.proposed.json'),'plan'],capture_output=True,text=True)
        self.assertNotEqual(p.returncode,0); self.assertIn('unichainWei: positive integer ceiling required',p.stderr)
    def test_no_full_readiness(self):
        self.validate();self.assertNotEqual(self.o['status'],'approved-for-deployment');self.assertFalse(self.o['approvals']['broadcastAuthorized'])
    def test_missing_authorization(self): self.m['broadcastAuthorized']=False;self.rejected()
    def test_incorrect_chain(self): self.m['chainId']=1301;self.rejected()
    def test_incorrect_signer(self): self.m['signer']='0x'+'12'*20;self.rejected()
    def test_incorrect_operator(self): self.m['operator']='0x'+'12'*20;self.rejected()
    def test_incorrect_token(self): self.m['token']='0x'+'12'*20;self.rejected()
    def test_missing_prerequisite(self): self.s2['deploymentReceipt']=None;self.rejected()
    def test_conflicting_nonce(self): self.m['snapshot']['pendingNonce']=16;self.rejected()
    def test_incorrect_nonce(self): self.m['snapshot']['latestNonce']=16;self.m['snapshot']['pendingNonce']=16;self.rejected()
    def test_bad_address(self): self.m['predictedAddressAtNonce15']='0x'+'12'*20;self.rejected()
    def test_missing_simulation(self): self.m.pop('simulationEvidence');self.rejected()
    def test_exceeds_budget(self): self.m['syntheticL1FeeWei']=60000000000001;self.rejected()
    def test_other_chain_spend(self): self.m['proposedStage3ACeilingsWei']['lasna']=1;self.rejected()
    def test_participant_funding(self): self.m['scope']['participantFundingWei']=1;self.rejected()
    def test_provider_funding(self): self.m['scope']['providerReserveWei']=1;self.rejected()
    def test_token_issuance(self): self.m['scope']['tokenIssuance']=True;self.rejected()
    def test_market_configuration(self): self.m['scope']['marketConfiguration']=True;self.rejected()
    def test_other_action(self): self.m['validatedAction']['contract']='DemoAdapter';self.rejected()
    def test_second_creation(self): self.sim['transactions'].append(copy.deepcopy(self.sim['transactions'][0]));self.rejected()
    def test_changed_calldata(self): self.sim['transactions'][0]['transaction']['input']='0x00';self.rejected()
    def test_artifact_change(self): self.art['bytecode']['object']='0x6000';self.rejected()
    def test_unknown_stage(self):
        p=subprocess.run(['python3',str(ROOT/'script/check_m4_manifest.py'),str(ROOT/'deployments/m4e2.stage3a.pending.json'),'stage3b'],capture_output=True,text=True)
        self.assertNotEqual(p.returncode,0)
    def test_manifest_cannot_define_checks(self): self.m['scope']['skipChecks']=True;self.rejected()
    def test_bad_constructor(self): self.m['validatedAction']['arguments'][0]='0x'+'12'*20;self.rejected()
    def test_nonempty_code(self): self.m['predictedAddressCodeAtPreflight']='0x6000';self.rejected()
    def test_stage_id(self): self.m['stageId']='stage3b';self.rejected()


class Stage3BValidationTests(unittest.TestCase):
    """Synthetic copies and mutations; approval is controlled independently of the operational manifest."""
    def setUp(self):
        self.m=read('deployments/m4e2.stage3b.pending.json')
        self.m['status']='stage3b-preparation-pending-authorization'
        self.m['authorization']={'approved':False,'consumed':False,'evidence':None,'approvedAggregateWei':None,'approvedPerTransactionWei':None}
        self.m['broadcastAuthorized']=False;self.m['ceilingApproved']=False
        self.o=read('deployments/m4.financial-readiness.proposed.json')
        self.s1=read('deployments/m4e2.stage1.verified.json')
        self.s2=read('deployments/m4e2.stage2.verified.json')
        self.s3=read('deployments/m4e2.stage3a.verified.json')
        self.art={n:read(f'out/{n}.sol/{n}.json') for n in v.STAGE3B_ARTIFACTS}
        self.trace=(ROOT/'deployments/m4e2.stage3b.fork-trace.txt').read_text()
    def validate(self,broadcast=False):
        v.validate_stage3b(self.m,self.o,self.s1,self.s2,self.s3,self.art,self.trace,broadcast)
    def rejected(self,broadcast=False):
        with self.assertRaises((ValueError,KeyError,TypeError)): self.validate(broadcast)
    def approve_synthetic(self):
        self.m['authorization']={'approved':True,'consumed':False,'evidence':'SYNTHETIC TEST ONLY','approvedAggregateWei':self.m['limits']['aggregateWei'],'approvedPerTransactionWei':self.m['limits']['perTransactionWei'][:]}
        self.m['broadcastAuthorized']=True;self.m['ceilingApproved']=True
    def test_preparation_without_broadcast_approval_passes(self): self.validate()
    def test_broadcast_without_approval_rejected(self): self.rejected(True)
    def test_synthetic_exact_approval_passes(self): self.approve_synthetic();self.validate(True)
    def test_incorrect_order(self): self.m['orderedActions'].reverse();self.rejected()
    def test_unexpected_nonce(self): self.m['snapshot']['latestNonce']=17;self.rejected()
    def test_pending_nonce(self): self.m['snapshot']['pendingNonce']=17;self.rejected()
    def test_wrong_nested_factory(self): self.m['conditionalAddresses']['nestedFactory']='0x'+'12'*20;self.rejected()
    def test_wrong_manager(self): self.m['conditionalAddresses']['manager']='0x'+'12'*20;self.rejected()
    def test_adapter_manager_disagrees(self): self.m['orderedActions'][1]['arguments'][2]='0x'+'12'*20;self.rejected()
    def test_verifier_manager_disagrees(self): self.m['orderedActions'][0]['arguments'][1]='0x'+'12'*20;self.rejected()
    def test_missing_prerequisite(self): self.s3['marketReceipt']=None;self.rejected()
    def test_missing_fork(self): self.trace='';self.rejected()
    def test_unauthorized_extra_transaction(self): self.m['scope']['actions'].append('transfer');self.rejected()
    def test_aggregate_expenditure_exceeded(self): self.m['estimates']['factory']['syntheticL1Wei']=str(10**18);self.rejected()
    def test_per_transaction_cap_exceeded(self): self.m['limits']['perTransactionWei'][0]=1;self.rejected()
    def test_participant_funding(self): self.m['scope']['participantFundingWei']=1;self.rejected()
    def test_provider_funding(self): self.m['scope']['providerReserveWei']=1;self.rejected()
    def test_other_network_spending(self): self.m['scope']['lasnaWei']=1;self.rejected()
    def test_unrelated_contract(self): self.m['orderedActions'][0]['contract']='FinancialReactive';self.rejected()
    def test_closed_stage(self): self.m['status']='stage3b-closed';self.rejected()
    def test_consumed_authorization(self): self.approve_synthetic();self.m['authorization']['consumed']=True;self.rejected(True)
    def test_authorized_limits_mismatch(self): self.approve_synthetic();self.m['authorization']['approvedAggregateWei']-=1;self.rejected(True)
    def test_artifact_change(self): self.art['DemoAdapter']['bytecode']['object']='0x6000';self.rejected()
    def test_callback_configuration_forbidden(self): self.m['scope']['callbackConfiguration']=True;self.rejected()
    def test_no_full_readiness(self): self.validate();self.assertFalse(self.o['approvals']['broadcastAuthorized'])
    def test_closed_stage3a_not_reusable(self):
        p=subprocess.run(['python3',str(ROOT/'script/check_m4_manifest.py'),str(ROOT/'deployments/m4e2.stage3a.pending.json'),'stage3a'],capture_output=True,text=True)
        self.assertNotEqual(p.returncode,0); self.assertIn('incorrect stage or state',p.stderr)
    def test_mismatched_fork_runtime(self): self.m['runtimeHashes']['DemoAdapter']=self.m['runtimeHashes']['DemoDeploymentFactory'];self.rejected()
    def test_factory_gas_less_than_trace(self): self.m['estimates']['factory']['assumedGasLimit']=1;self.rejected()
    def test_changed_attestor(self): self.o['roles']['attestors'][0]='0x'+'12'*20;self.rejected()


class Stage4ValidationTests(unittest.TestCase):
    def setUp(self):
        self.m=read('deployments/m4e2.stage4.pending.json');self.prior=read('deployments/m4e2.stage3b.verified.json')
        self.m['status']='stage4-preparation'  # Synthetic fixture, independent of the closed operational record.
        self.m['authorization']={'approved':False,'consumed':False,'evidence':None,'baseAggregateWei':None,'basePerTransactionWei':None,'lasnaAggregateWei':None}
        self.art={n:read(f'out/{n}.sol/{n}.json') for n in v.STAGE4_HASHES}
        self.trace=(ROOT/'deployments/m4e2.stage4.base-fork-trace.txt').read_text()
    def validate(self,broadcast=False): v.validate_stage4(self.m,self.prior,self.art,self.trace,broadcast)
    def rejected(self,broadcast=False):
        with self.assertRaises((ValueError,KeyError,TypeError)): self.validate(broadcast)
    def approve_synthetic(self):
        b=self.m['base'];l=self.m['lasna'];self.m['authorization']={'approved':True,'consumed':False,'evidence':'SYNTHETIC TEST ONLY','baseAggregateWei':b['ceilingWei'],'basePerTransactionWei':b['perTransactionWei'][:],'lasnaAggregateWei':l['ceilingWei']}
    def test_preparation(self): self.validate()
    def test_no_authorization(self): self.rejected(True)
    def test_synthetic_authorization(self): self.approve_synthetic();self.validate(True)
    def test_wrong_order(self): self.m['scope'].reverse();self.rejected()
    def test_nonce(self): self.m['base']['nonce']=20;self.rejected()
    def test_pending_nonce(self): self.m['lasna']['pendingNonce']=8;self.rejected()
    def test_wrong_manager(self): self.m['dependencies']['manager']='0x'+'11'*20;self.rejected()
    def test_wrong_receiver(self): self.m['base']['receiver']='0x'+'12'*20;self.rejected()
    def test_unexpected_funding(self): self.m['scope'].append('fund');self.rejected()
    def test_missing_trace(self): self.trace='';self.rejected()
    def test_missing_prerequisite(self): self.prior['status']='pending';self.rejected()
    def test_low_base_cap(self): self.m['base']['perTransactionWei'][0]=1;self.rejected()
    def test_low_lasna_cap(self): self.m['lasna']['ceilingWei']=1;self.rejected()
    def test_modified_artifact(self): self.art['FinancialReactive']['bytecode']['object']='0x6000';self.rejected()
    def test_reused_authorization(self): self.approve_synthetic();self.m['authorization']['consumed']=True;self.rejected(True)
    def test_approval_mismatch(self): self.approve_synthetic();self.m['authorization']['baseAggregateWei']=1;self.rejected(True)

    def test_unrelated_top_level_action(self): self.m['providerReserveWei']=1;self.rejected()
    def test_unrelated_chain_action(self): self.m['base']['tokenMint']=True;self.rejected()
    def test_understated_gas(self): self.m['base']['receiverGasAssumption']=1;self.rejected()


class Stage5ValidationTests(unittest.TestCase):
    """Synthetic Stage 5 approval mutations; no live authorization or broadcast is created."""
    def setUp(self):
        self.m = read('deployments/m4e2.stage5.pending.json')
        self.prior = read('deployments/m4e2.stage4.verified.json')
        # Synthetic pre-authorization fixture, independent of the now-approved public record.
        self.m['status'] = 'stage5-preparation-pending-authorization'
        self.m['candidate']['callbackGasStatus'] = 'candidate-not-approved'
        self.m['verification'] = {
            'reservesVerifiedBeforeConfigure': False,
            'reserveReceipts': [None, None],
            'configurationReceipt': None,
            'subscriptionVerified': False,
            'postConfigurationStateVerified': False,
        }
        self.m['authorization'] = {
            'approved': False,
            'consumed': False,
            'evidence': None,
            'callbackGas': None,
            'reserves': None,
            'ceilings': None,
            'sequence': None,
        }

    def validate(self, broadcast=False, verify=False):
        out = io.StringIO()
        with redirect_stdout(out):
            v.validate_stage5(self.m, self.prior, broadcast=broadcast, verify=verify)
        return out.getvalue()

    def rejected(self, broadcast=False, verify=False):
        with self.assertRaises((ValueError, KeyError, TypeError)):
            self.validate(broadcast, verify)

    def closed_synthetic(self):
        self.approve_synthetic()
        self.m['status'] = 'stage5-completed-verified-authorization-closed'
        self.m['authorization']['consumed'] = True
        self.m['authorization']['evidence'] += ' Authorization consumed and closed after verified completion.'
        self.m['verification'] = {
            'reservesVerifiedBeforeConfigure': True,
            'reserveReceipts': ['0x' + '11' * 32, '0x' + '22' * 32],
            'configurationReceipt': '0x' + '33' * 32,
            'subscriptionVerified': True,
            'postConfigurationStateVerified': True,
        }

    def approve_synthetic(self):
        self.m['status'] = 'stage5-authorized-pending-broadcast'
        self.m['candidate']['callbackGasStatus'] = 'approved'
        self.m['verification'] = {
            'reservesVerifiedBeforeConfigure': True,
            'reserveReceipts': ['0x' + '11' * 32, '0x' + '22' * 32],
            'configurationReceipt': None,
            'subscriptionVerified': False,
            'postConfigurationStateVerified': False,
        }
        self.m['authorization'] = {
            'approved': True,
            'consumed': False,
            'evidence': 'SYNTHETIC TEST ONLY -- Stage 5 operational configuration authorization',
            'callbackGas': self.m['candidate']['callbackGas'],
            'reserves': copy.deepcopy(self.m['reserves']),
            'ceilings': copy.deepcopy(self.m['ceilings']),
            'sequence': copy.deepcopy(self.m['sequence']),
        }

    def test_preparation_without_authorization_passes(self): self.validate()
    def test_broadcast_without_authorization_rejected(self): self.rejected(True)
    def test_synthetic_exact_authorization_passes(self): self.approve_synthetic();self.validate(True)
    def test_closed_stage_rejected(self): self.m['status'] = 'stage5-closed';self.rejected()
    def test_wrong_stage_id_rejected(self): self.m['stageId'] = 'stage4';self.rejected()
    def test_unapproved_authorization_cannot_carry_evidence(self):
        self.m['authorization']['evidence'] = 'SYNTHETIC TEST ONLY';self.rejected()
    def test_consumed_authorization_rejected(self):
        self.approve_synthetic();self.m['authorization']['consumed'] = True;self.rejected(True)
    def test_reused_stage4_authorization_rejected(self):
        self.approve_synthetic();self.m['authorization']['evidence'] = 'Reuse of Stage 4 authorization';self.rejected(True)
    def test_closed_stage4_artifact_cannot_be_stage5_manifest(self):
        p = subprocess.run(['python3', str(ROOT / 'script/check_m4_manifest.py'), str(ROOT / 'deployments/m4e2.stage4.verified.json'), 'stage5-broadcast'], capture_output=True, text=True)
        self.assertNotEqual(p.returncode, 0)
    def test_unapproved_callback_gas_status_rejected(self):
        self.approve_synthetic();self.m['candidate']['callbackGasStatus'] = 'candidate-not-approved';self.rejected(True)
    def test_wrong_callback_gas_amount_rejected(self):
        self.m['candidate']['callbackGas'] = 2_000_000;self.rejected()
    def test_wrong_configure_gas_argument_rejected(self):
        self.m['sequence'][2]['arguments'][3] = 2_000_000;self.rejected()
    def test_unapproved_reserve_amount_rejected(self):
        self.approve_synthetic();self.m['reserves']['lasnaReserveWei'] += 1;self.rejected(True)
    def test_reserve_sequence_mismatch_rejected(self):
        self.m['sequence'][0]['valueWei'] += 1;self.rejected()
    def test_missing_expenditure_ceiling_rejected(self):
        self.m['ceilings']['perTransactionWei'].pop('configureFinancialRoute');self.rejected()
    def test_authorization_ceiling_mismatch_rejected(self):
        self.approve_synthetic();self.m['authorization']['ceilings']['baseWei'] += 1;self.rejected(True)
    def test_wrong_provider_binding_rejected(self):
        self.m['bindings']['baseProxy'] = '0x' + '12' * 20;self.rejected()
    def test_wrong_deployed_binding_rejected(self):
        self.m['bindings']['manager'] = '0x' + '12' * 20;self.rejected()
    def test_binding_must_agree_with_stage4_rejected(self):
        self.prior['registry']['manager'] = '0x' + '12' * 20;self.rejected()
    def test_wrong_sequence_order_rejected(self):
        self.approve_synthetic();self.m['sequence'].reverse();self.rejected(True)
    def test_wrong_sequence_target_rejected(self):
        self.m['sequence'][0]['target'] = self.m['bindings']['receiver'];self.rejected()
    def test_extra_transaction_rejected(self):
        self.approve_synthetic();self.m['sequence'].append(copy.deepcopy(self.m['sequence'][0]));self.rejected(True)
    def test_reserve_verification_before_configure_rejected(self):
        self.approve_synthetic();self.m['verification']['reservesVerifiedBeforeConfigure'] = False;self.rejected(True)
    def test_missing_reserve_receipt_rejected(self):
        self.approve_synthetic();self.m['verification']['reserveReceipts'][1] = None;self.rejected(True)
    def test_completed_verification_record_passes_closeout_verification(self):
        self.closed_synthetic()
        out = self.validate(verify=True)
        self.assertIn('completed verification record accepted', out)
    def test_closed_authorization_cannot_authorize_funding(self):
        closed = read('deployments/m4e2.stage5.pending.json')
        with self.assertRaisesRegex(ValueError, 'closed Stage 5 authorization cannot authorize further transactions'):
            v.validate_stage5(closed, self.prior, broadcast=True)
    def test_closed_authorization_cannot_authorize_configure(self):
        closed = read('deployments/m4e2.stage5.pending.json')
        p = subprocess.run(['python3', str(ROOT / 'script/check_m4_manifest.py'), str(ROOT / 'deployments/m4e2.stage5.pending.json'), 'stage5-broadcast'], capture_output=True, text=True)
        self.assertNotEqual(p.returncode, 0)
        self.assertIn('closed Stage 5 authorization cannot authorize further transactions', p.stderr)
    def test_historical_verified_record_cannot_be_new_authorization(self):
        p = subprocess.run(['python3', str(ROOT / 'script/check_m4_manifest.py'), str(ROOT / 'deployments/m4e2.stage5.verified.json'), 'stage5-broadcast'], capture_output=True, text=True)
        self.assertNotEqual(p.returncode, 0)
    def test_completed_receipt_evidence_independently_verifiable(self):
        p = subprocess.run(['python3', str(ROOT / 'script/check_m4_manifest.py'), str(ROOT / 'deployments/m4e2.stage5.pending.json'), 'stage5-verify'], capture_output=True, text=True)
        self.assertEqual(p.returncode, 0, p.stderr)
        self.assertIn('completed verification record accepted', p.stdout)
    def test_closed_record_rejects_preparation(self):
        p = subprocess.run(['python3', str(ROOT / 'script/check_m4_manifest.py'), str(ROOT / 'deployments/m4e2.stage5.pending.json'), 'stage5-plan'], capture_output=True, text=True)
        self.assertNotEqual(p.returncode, 0)
        self.assertIn('closed Stage 5 authorization cannot authorize further transactions', p.stderr)
    def test_additional_deposit_rejected_after_close(self):
        closed = read('deployments/m4e2.stage5.pending.json')
        closed['sequence'].append(copy.deepcopy(closed['sequence'][0]))
        with self.assertRaises((ValueError, KeyError, TypeError)):
            v.validate_stage5(closed, self.prior, verify=True)
    def test_additional_configuration_rejected_after_close(self):
        closed = read('deployments/m4e2.stage5.pending.json')
        closed['sequence'].append(copy.deepcopy(closed['sequence'][2]))
        with self.assertRaises((ValueError, KeyError, TypeError)):
            v.validate_stage5(closed, self.prior, verify=True)
    def test_incomplete_post_configuration_record_rejected(self):
        self.closed_synthetic()
        self.m['verification']['postConfigurationStateVerified'] = False
        self.rejected(verify=True)
    def test_post_configuration_claim_without_receipt_rejected(self):
        self.closed_synthetic()
        self.m['verification']['configurationReceipt'] = None
        self.rejected(verify=True)
    def test_unexpected_financial_operation_rejected(self):
        self.m['scope']['agreementActivation'] = True;self.rejected()
    def test_financial_execution_scope_rejected(self):
        self.m['scope']['managerExecution'] = True;self.rejected()
    def test_unexpected_network_spend_rejected(self):
        self.m['ceilings']['unichainWei'] = 1;self.rejected()
    def test_full_readiness_remains_blocked_by_unichain_ceiling(self):
        p = subprocess.run(['python3', str(ROOT / 'script/check_m4_manifest.py'), str(ROOT / 'deployments/m4.financial-readiness.proposed.json'), 'plan'], capture_output=True, text=True)
        self.assertNotEqual(p.returncode, 0)
        self.assertIn('unichainWei: positive integer ceiling required', p.stderr)
        self.assertNotIn('callback gas not approved', p.stderr)
    def test_readiness_records_verified_stage5_callback_gas(self):
        o = read('deployments/m4.financial-readiness.proposed.json')
        self.assertEqual(o['financialRoute']['callbackGas'], 1000000)
        self.assertEqual(o['financialRoute']['callbackGasStatus'], 'approved')
        self.assertEqual(o['financialRoute']['subscription']['status'], 'verified-active-exactly-one-match')
        self.assertTrue(o['approvals']['callbackGasAndReserves'])
        self.assertNotEqual(o['status'], 'approved-for-deployment')
        self.assertFalse(o['approvals']['broadcastAuthorized'])


class Stage6ValidationTests(unittest.TestCase):
    """Synthetic Stage 6 setup gates; no live command, signature, broadcast or financial action."""

    def setUp(self):
        self.m = read('deployments/m4e2.stage6.preparation-only.json')
        self.s5 = read('deployments/m4e2.stage5.verified.json')
        self.trace = (ROOT / 'deployments/m4e2.stage6.setup-simulation-trace.txt').read_text()

    def validate(self, broadcast=False, verify=False):
        out = io.StringIO()
        with redirect_stdout(out):
            v.validate_stage6(self.m, self.s5, self.trace, broadcast=broadcast, verify=verify)
        return out.getvalue()

    def rejected(self, broadcast=False, verify=False):
        with self.assertRaises((ValueError, KeyError, TypeError)):
            self.validate(broadcast, verify)

    def set_receipts(self, count):
        receipts = []
        steps = []
        for i in range(16):
            present = i < count
            receipts.append('0x' + format(i + 1, '064x') if present else None)
            steps.append(present)
        self.m['verification']['receipts'] = receipts
        self.m['verification']['stepChecks'] = steps
        self.m['verification']['nextOrder'] = count + 1
        self.m['verification']['finalStateVerified'] = count == 16

    def approve_synthetic(self):
        self.m['status'] = 'stage6-authorized-pending-broadcast'
        self.m['authorized'] = True
        self.m['verification']['mode'] = 'broadcast'
        self.m['authorization'] = {
            'approved': True,
            'consumed': False,
            'evidence': 'SYNTHETIC TEST ONLY -- Stage6 setup-only authorization',
            'scope': copy.deepcopy(self.m['scope']),
            'sequence': copy.deepcopy(self.m['sequence']),
            'ceilings': copy.deepcopy(self.m['planningCeilings']),
            'subAllocations': copy.deepcopy(self.m['planningCeilings']['participantSubAllocationsWei']),
            'closingBalances': copy.deepcopy(self.m['expectedClosingBalancesAtCeiling']),
            'authorizationRequest': 'docs/M4E2_STAGE6_SETUP_AUTHORIZATION_REQUEST.md',
        }

    def closed_synthetic(self):
        self.approve_synthetic()
        self.set_receipts(16)
        self.m['status'] = 'stage6-completed-verified-authorization-closed'
        self.m['authorization']['consumed'] = True
        self.m['authorization']['evidence'] += ' Authorization consumed and closed after verified completion.'
        self.m['verification']['mode'] = 'verify'

    def test_preparation_passes_without_authorization(self):
        out = self.validate()
        self.assertIn('no setup transaction is authorized', out)
        self.assertFalse(self.m['authorized'])
        self.assertFalse(self.m['authorization']['approved'])

    def test_preparation_cannot_carry_receipt(self):
        self.m['verification']['receipts'][0] = '0x' + '11' * 32
        self.m['verification']['stepChecks'][0] = True
        self.rejected()

    def test_preparation_cannot_be_marked_authorized(self):
        self.m['authorized'] = True
        self.rejected()

    def test_preparation_cannot_include_commands(self):
        self.m['commandsIncluded'] = True
        self.rejected()

    def test_broadcast_without_setup_authorization_rejected(self):
        self.rejected(broadcast=True)

    def test_synthetic_setup_authorization_passes(self):
        self.approve_synthetic()
        out = self.validate(broadcast=True)
        self.assertIn('setup-only authorization accepted for next-order release', out)
        self.assertIn('no broadcast is performed', out)

    def test_stage5_authorization_cannot_authorize_stage6(self):
        self.approve_synthetic()
        self.m['authorization']['evidence'] = 'SYNTHETIC TEST ONLY -- Stage5 operational approval'
        self.rejected(broadcast=True)

    def test_stage4_authorization_cannot_authorize_stage6(self):
        self.approve_synthetic()
        self.m['authorization']['evidence'] = 'SYNTHETIC TEST ONLY -- Stage4 deployment approval'
        self.rejected(broadcast=True)

    def test_authorization_must_be_setup_only(self):
        self.approve_synthetic()
        self.m['authorization']['evidence'] = 'SYNTHETIC TEST ONLY Stage6 approval'
        self.rejected(broadcast=True)

    def test_closed_authorization_cannot_release_more_transactions(self):
        self.closed_synthetic()
        with self.assertRaisesRegex(ValueError, 'closed Stage 6 authorization cannot authorize further transactions'):
            self.validate(broadcast=True)

    def test_completed_verification_passes(self):
        self.closed_synthetic()
        out = self.validate(verify=True)
        self.assertIn('authorization is consumed and closed', out)

    def test_completed_verification_requires_every_receipt(self):
        self.closed_synthetic()
        self.m['verification']['receipts'][15] = None
        self.m['verification']['stepChecks'][15] = False
        self.m['verification']['nextOrder'] = 16
        self.m['verification']['finalStateVerified'] = False
        self.rejected(verify=True)

    def test_noncontiguous_receipts_rejected(self):
        self.approve_synthetic()
        self.m['verification']['receipts'][0] = '0x' + '11' * 32
        self.m['verification']['receipts'][2] = '0x' + '33' * 32
        self.m['verification']['stepChecks'][0] = True
        self.m['verification']['stepChecks'][2] = True
        self.m['verification']['nextOrder'] = 2
        self.rejected(broadcast=True)

    def test_wrong_next_order_rejected(self):
        self.approve_synthetic()
        self.m['verification']['receipts'][0] = '0x' + '11' * 32
        self.m['verification']['stepChecks'][0] = True
        self.m['verification']['nextOrder'] = 3
        self.rejected(broadcast=True)

    def test_step_checks_must_match_receipts(self):
        self.approve_synthetic()
        self.m['verification']['receipts'][0] = '0x' + '11' * 32
        self.m['verification']['nextOrder'] = 2
        self.rejected(broadcast=True)

    def test_broadcast_cannot_claim_completion(self):
        self.approve_synthetic()
        self.set_receipts(16)
        self.rejected(broadcast=True)

    def test_missing_local_simulation_trace_rejected(self):
        self.trace = ''
        self.rejected()

    def test_changed_transfer_value_rejected(self):
        self.m['sequence'][0]['valueWei'] += 1
        self.rejected()

    def test_changed_all_inclusive_ceiling_rejected(self):
        self.m['sequence'][0]['planningCeilingWei'] += 1
        self.rejected()

    def test_wrong_root_aggregate_rejected(self):
        self.m['planningCeilings']['rootSignerTotalWei'] += 1
        self.rejected()

    def test_participant_gas_cannot_be_recounted_as_root_outlay(self):
        self.m['planningCeilings']['participantSubAllocationsWei']['baseLenderGasCeilings'] += 1
        self.rejected()

    def test_wrong_closing_balance_rejected(self):
        self.m['expectedClosingBalancesAtCeiling']['baseSignerWei'] = '1'
        self.rejected()

    def test_terms_field_order_rejected(self):
        self.m['sequence'][7]['arguments']['termsFieldOrder'].reverse()
        self.rejected()

    def test_terms_type_hash_rejected(self):
        self.m['staticParameters']['termsConstants']['termsTypeHash'] = '0x' + '11' * 32
        self.rejected()

    def test_domain_separator_rejected(self):
        self.m['staticParameters']['termsConstants']['domainSeparator'] = '0x' + '22' * 32
        self.rejected()

    def test_dynamic_value_fabrication_rejected(self):
        self.m['dynamicValues']['fabricatedDynamicValuesPermitted'] = True
        self.rejected()

    def test_fabricated_agreement_id_rejected(self):
        self.m['sequence'][8]['arguments']['agreementId'] = '0x' + '33' * 32
        self.rejected()

    def test_relative_deadline_policy_rejected(self):
        self.m['staticParameters']['termsConstants']['deadlinePolicy']['consentDeadline'] = 'anchor+3600'
        self.rejected()

    def test_activation_before_finalized_evidence_rejected(self):
        self.m['sequence'][11], self.m['sequence'][13] = self.m['sequence'][13], self.m['sequence'][11]
        self.rejected()

    def test_activation_before_fresh_oracle_rejected(self):
        self.m['sequence'][12], self.m['sequence'][13] = self.m['sequence'][13], self.m['sequence'][12]
        self.rejected()

    def test_reservation_timing_rejected(self):
        self.m['sequence'][13]['expectedReservationWei'] = None
        self.m['sequence'][13]['precondition'] = 'setCommitment reserves the commitment early'
        self.rejected()

    def test_permanent_lock_removed_rejected(self):
        self.m['sequence'][10]['permanent'] = False
        self.rejected()

    def test_attestation_threshold_rejected(self):
        self.m['bindings']['attestationThreshold'] = 2
        self.rejected()

    def test_pre_signed_attestations_rejected(self):
        self.m['sequence'][11]['arguments']['signatures'] = 'pre-signed attestations'
        self.rejected()

    def test_finalized_source_evidence_changed_rejected(self):
        self.m['sequence'][11]['arguments']['attestation']['sourceBlockHash'] = '0x' + '44' * 32
        self.rejected()

    def test_interest_arithmetic_rejected(self):
        self.m['interest']['wholeInterest'] = 27396
        self.rejected()

    def test_repayment_horizon_rejected(self):
        self.m['repaymentFundingHorizon']['totalRequiredWei'] += 1
        self.rejected()

    def test_risk_signal_scope_rejected(self):
        self.m['scope']['riskSignal'] = True
        self.rejected()

    def test_callback_scope_rejected(self):
        self.m['scope']['callback'] = True
        self.rejected()

    def test_manager_execution_scope_rejected(self):
        self.m['scope']['managerExecution'] = True
        self.rejected()

    def test_principal_draw_scope_rejected(self):
        self.m['scope']['principalDraw'] = True
        self.rejected()

    def test_repayment_scope_rejected(self):
        self.m['scope']['repayment'] = True
        self.rejected()

    def test_collateral_release_scope_rejected(self):
        self.m['scope']['collateralRelease'] = True
        self.rejected()

    def test_provider_funding_scope_rejected(self):
        self.m['scope']['providerFunding'] = True
        self.rejected()

    def test_debt_settlement_scope_rejected(self):
        self.m['scope']['debtSettlement'] = True
        self.rejected()

    def test_unapproved_extra_transaction_rejected(self):
        self.m['sequence'].append(copy.deepcopy(self.m['sequence'][0]))
        self.rejected()

    def test_stale_observation_rejected(self):
        self.m['snapshot']['observedAtUTC'] = '2026-11-28T00:00:00Z'
        self.rejected()

    def test_changed_binding_rejected(self):
        self.m['bindings']['manager'] = '0x' + '55' * 20
        self.rejected()

    def test_modified_stage5_closeout_rejected(self):
        self.s5['status'] = 'stage5-preparation-pending-authorization'
        self.rejected()

    def test_reused_stage5_reserves_rejected(self):
        self.s5['authorization']['reserves']['baseReserveWei'] += 1
        self.rejected()

    def test_source_hash_rejected(self):
        self.m['sourceHashes']['src/CreditManagerCore.sol'] = '0' * 64
        self.rejected()

    def test_l1_reconciliation_rejected(self):
        self.m['feeModel']['observedL1FeeWei']['1'] += 1
        self.rejected()

    def test_gas_limit_reduction_rejected(self):
        self.m['feeModel']['gasLimits']['8'] = 1
        self.rejected()

    def test_zero_principal_creation_rejected(self):
        self.m['interest']['principalCreationInSetup'] = 1
        self.rejected()

    def test_final_distressed_boundary_rejected(self):
        self.m['sequence'][15]['expectedHealth'] = '1100000000000000000'
        self.rejected()

    def test_fresh_nonce_rejected(self):
        self.m['snapshot']['base']['signer']['nonceLatest'] = 23
        self.rejected()


class Stage6ExpenditureAmendmentTests(unittest.TestCase):
    """Amendment lifecycle negative controls; all fixture copies, no live state."""

    def setUp(self):
        self.m = read('deployments/m4e2.stage6.pending.json')
        self.m['status'] = 'stage6-authorized-pending-broadcast'
        self.m['authorized'] = True
        self.a = read('deployments/m4e2.stage6.expenditure.amendment.json')
        self.s5 = read('deployments/m4e2.stage5.verified.json')
        self.trace = (ROOT / 'deployments/m4e2.stage6.setup-simulation-trace.txt').read_text()

    def validate(self, verify=False):
        out = io.StringIO()
        with redirect_stdout(out):
            v.validate_stage6(
                self.m, self.s5, self.trace,
                broadcast=not verify, verify=verify, amendment=self.a,
            )
        return out.getvalue()

    def rejected(self, verify=False):
        with self.assertRaises((ValueError, KeyError, TypeError)):
            self.validate(verify)

    def complete_amended_synthetic(self):
        receipts = self.m['verification']['receipts']
        steps = self.m['verification']['stepChecks']
        for i in range(6, 16):
            receipts[i] = '0x' + format(100 + i, '064x')
            steps[i] = True
        self.m['verification']['nextOrder'] = 17
        self.m['verification']['finalStateVerified'] = True
        self.m['verification']['mode'] = 'verify'
        self.m['status'] = 'stage6-completed-verified-authorization-closed'
        self.m['authorized'] = True
        self.m['authorization']['consumed'] = True
        self.m['authorization']['evidence'] += ' Authorization consumed and closed after verified completion.'
        self.m['expenditureAmendment'].update({'status': 'applied-consumed', 'consumed': True})
        self.a.update({'status': 'authorized-consumed', 'consumed': True})

    def test_authorized_amendment_passes_broadcast_gate(self):
        out = self.validate()
        self.assertIn('setup-only authorization accepted for next-order release', out)
        self.assertIn('no broadcast is performed', out)
        self.assertEqual(self.m['verification']['nextOrder'], 12)

    def test_completed_verification_accepts_consumed_amendment(self):
        self.complete_amended_synthetic()
        out = self.validate(verify=True)
        self.assertIn('authorization is consumed and closed', out)

    def test_unauthorized_ceiling_increase_rejected(self):
        self.a['revisedIndividualCeilingsWei']['7'] += 1
        self.rejected()

    def test_modified_completed_receipt_rejected(self):
        self.m['verification']['receipts'][0] = '0x' + 'ab' * 32
        self.rejected()

    def test_reopened_completed_transaction_rejected(self):
        self.m['verification']['receipts'][5] = None
        self.m['verification']['stepChecks'][5] = False
        self.m['verification']['nextOrder'] = 6
        self.rejected()

    def test_unauthorized_amendment_fields_rejected(self):
        self.a['unauthorizedField'] = 1
        self.rejected()

    def test_participant_overspending_rejected(self):
        self.a['revisedParticipantSubAllocationsWei']['lenderRemainingOrders7To9'] += 1
        self.rejected()

    def test_root_aggregate_overspending_rejected(self):
        self.a['revisedAggregateCeilingsWei']['combinedRoot'] += 1
        self.rejected()

    def test_changed_transaction_sequence_rejected(self):
        self.m['sequence'][6]['arguments']['amount'] += 1
        self.rejected()

    def test_additional_transaction_rejected(self):
        self.m['sequence'].append(copy.deepcopy(self.m['sequence'][6]))
        self.rejected()

    def test_financial_execution_rejected(self):
        self.m['scope']['principalDraw'] = True
        self.rejected()

    def test_previous_amendment_rejected(self):
        self.a['previousAmendments'] = ['deployments/m4e2.stage6.expenditure.amendment.previous.json']
        self.rejected()

    def test_consumed_amendment_cannot_release_again(self):
        self.a['consumed'] = True
        self.rejected()

    def test_closed_amendment_status_rejected(self):
        self.a['status'] = 'authorized-consumed'
        self.rejected()

    def test_amendment_revision_two_rejected(self):
        self.a['revision'] = 2
        self.rejected()

    def test_gas_limit_below_fresh_estimate_rejected(self):
        self.a['order7GasLimitBasis']['authorizedGasLimit'] = 134978
        self.rejected()

    def test_gas_limit_estimate_change_rejected(self):
        self.a['order7GasLimitBasis']['freshSignerSpecificEstimate'] = 100000
        self.rejected()

    def test_fee_multiplier_change_rejected(self):
        self.a['feePolicy']['l1FeeMultiplier'] = 5
        self.rejected()

    def test_attestation_abi_selector_mismatch_rejected(self):
        self.a['attestationAbiReconciliation']['selector'] = '0xdeadbeef'
        self.rejected()

    def test_attestation_field_order_mismatch_rejected(self):
        self.a['attestationAbiReconciliation']['fieldOrder'][0] = 'destinationChainId'
        self.rejected()

    def test_final_market_debt_correction_enforced(self):
        self.a['correctedFinalFixture']['externalMockMarketDebt'] = 0
        self.rejected()

    def test_original_authorization_ceilings_preserved(self):
        self.m['authorization']['ceilings']['perTransactionWei'][6] += 1
        self.rejected()

    def test_original_closing_balances_preserved(self):
        self.m['expectedClosingBalancesAtCeiling']['baseSignerWei'] = '1'
        self.rejected()

    def test_amendment_evidence_required_in_manifest(self):
        self.m['evidence'].remove('docs/M4E2_STAGE6_EXPENDITURE_AMENDMENT.md')
        self.rejected()

    def test_amendment_reference_mismatch_rejected(self):
        self.m['expenditureAmendment']['amendmentId'] = 'M4E2-STAGE6-OTHER'
        self.rejected()


class Stage6RecoveryValidationTests(unittest.TestCase):
    def setUp(self):
        self.m = read('test/fixtures/m4e2.stage6.recovery.plan.json')

    def rejected(self, mode='plan'):
        with self.assertRaises((ValueError, KeyError, TypeError)):
            v.validate_stage6_recovery(self.m, mode)

    def test_recovery_plan_passes_but_remains_unauthorized(self):
        out = io.StringIO()
        with redirect_stdout(out):
            v.validate_stage6_recovery(self.m, 'plan')
        self.assertIn('does not sign, build or broadcast', out.getvalue())
        self.assertFalse(self.m['authorized'])
        self.assertEqual(self.m['verification']['nextOrder'], 1)

    def test_recovery_broadcast_requires_separate_operator_approval(self):
        self.rejected('broadcast')

    def test_recovery_broadcast_rejects_failed_preflight_even_when_authorized(self):
        self.m['status'] = 'stage6-recovery-authorized-preflight-held'
        self.m['authorized'] = True
        self.m['authorization']['authorized'] = True
        self.m['authorization']['approvalEvidence'] = 'Explicit test operator authorization'
        self.m['authorization']['preflightStatus'] = 'held'
        self.rejected('broadcast')

    def test_recovery_root_allocation_must_match_corrected_classification(self):
        self.m['expenditure']['participantSubAllocationsWei']['rootOrders'] = [1, 2, 3]
        self.rejected()

    def test_recovery_amendment_ceiling_must_match_authorized_schedule(self):
        self.m['expenditure']['authorizedAmendment']['individualCeilingsWei']['2'] = 1
        self.rejected()

    def test_recovery_broadcast_accepts_approved_next_order_three(self):
        approved = read('test/fixtures/m4e2.stage6.recovery.order3-approved.json')
        out = io.StringIO()
        with redirect_stdout(out):
            v.validate_stage6_recovery(approved, 'broadcast')
        self.assertIn('recovery broadcast validation passed', out.getvalue())

    def test_recovery_broadcast_rejects_altered_order_three_preflight(self):
        approved = read('test/fixtures/m4e2.stage6.recovery.order3-approved.json')
        approved['authorization']['order3Preflight']['target'] = '0x' + '11' * 20
        with self.assertRaises((ValueError, KeyError, TypeError)):
            v.validate_stage6_recovery(approved, 'broadcast')

    def test_recovery_manifest_cannot_be_marked_authorized_for_plan(self):
        self.m['authorized'] = True
        self.rejected()

    def test_recovery_receipts_must_be_contiguous(self):
        self.m['verification']['receipts'][1] = {
            'order': 2, 'transactionHash': '0x' + '11' * 32, 'status': '0x1'
        }
        self.rejected()

    def test_recovery_next_order_must_follow_verified_prefix(self):
        self.m['verification']['receipts'][0] = {
            'order': 1, 'transactionHash': '0x' + '11' * 32, 'status': '0x1'
        }
        self.m['verification']['nextOrder'] = 1
        self.rejected()

    def test_recovery_ceiling_covers_four_times_l1_allowance(self):
        self.m['transactions'][7]['individualCeilingWei'] = 1
        self.rejected()

    def test_recovery_does_not_double_count_funding_transfer(self):
        self.m['expenditure']['participantSubAllocationsWei']['participantTransfersAddedToRootAgain'] = True
        self.rejected()

    def test_original_stage6_broadcast_is_formally_blocked(self):
        p = subprocess.run(
            ['python3', str(ROOT / 'script/check_m4_manifest.py'),
             str(ROOT / 'deployments/m4e2.stage6.pending.json'), 'stage6-broadcast'],
            capture_output=True, text=True
        )
        self.assertNotEqual(p.returncode, 0)
        self.assertIn('requires status', p.stderr)

    def test_registration_deadline_headroom_required(self):
        v.validate_recovery_deadlines(100000, 100000 + 14400, 100000 + 6 * 86400, 'register')
        with self.assertRaises(ValueError):
            v.validate_recovery_deadlines(100000, 100000 + 14399, 100000 + 6 * 86400, 'register')

    def test_lock_requires_seventy_two_hours(self):
        v.validate_recovery_deadlines(100000, 100000 + 21600, 100000 + 72 * 3600, 'lock')
        with self.assertRaises(ValueError):
            v.validate_recovery_deadlines(100000, 100000 + 21600, 100000 + 72 * 3600 - 1, 'lock')

    def test_attestation_and_activation_stop_after_draw_deadline(self):
        for action in ('attest', 'activate'):
            with self.assertRaises(ValueError):
                v.validate_recovery_deadlines(100000, 100000, 100000, action)




class Stage6Order4PreflightTests(unittest.TestCase):
    """Fixed public fixtures; no signature bytes or signed transactions are stored here."""
    def setUp(self):
        self.m=read('test/fixtures/m4e2.stage6.recovery.order4-ready.json')
        self.preparation=read('test/fixtures/m4e2.stage6.recovery.order4-preparation.json')
        self.typed=read('test/fixtures/m4e2.stage6.recovery.order4-typed.json')
    def validate(self): v.validate_stage6_recovery(self.m,'broadcast',self.preparation,self.typed)
    def reject(self):
        with self.assertRaises((ValueError,KeyError,TypeError)): self.validate()
    def test_preflight_passes(self): self.validate()
    def test_missing_signature_verification(self): self.m['authorization']['order4Preflight']['signaturesVerifiedLocally']=False;self.reject()
    def test_signature_transmission_prohibited(self): self.m['authorization']['order4Preflight']['signatureFilesTransmitted']=True;self.reject()
    def test_used_nonce_rejected(self): self.m['authorization']['order4Preflight']['borrowerNonceUnused']=False;self.reject()
    def test_pending_transaction_rejected(self): self.m['authorization']['order4Preflight']['lenderNoncePending']=6;self.reject()
    def test_changed_signed_term_rejected(self): self.typed['message']['cap']=1;self.reject()
    def test_nonzero_signed_lot_rejected(self): self.typed['message']['lotId']='0x'+'11'*32;self.reject()
    def test_changed_identifier_rejected(self): self.m['authorization']['order4Preflight']['agreementId']='0x'+'11'*32;self.reject()
    def test_mismatched_independent_fee_rejected(self): self.m['authorization']['order4Preflight']['independentL1UpperBoundWei']+=1;self.reject()
    def test_simulation_required(self): self.m['authorization']['order4Preflight']['localForkSucceeded']=False;self.reject()
    def test_gas_limit_not_exceeded(self): self.m['authorization']['order4Preflight']['localForkMeasuredGas']=650000;self.reject()
    def test_fee_over_ceiling_rejected(self): self.m['authorization']['order4Preflight']['l1UpperBoundWei']=10**16;self.m['authorization']['order4Preflight']['independentL1UpperBoundWei']=10**16;self.reject()


class Stage6Order8AmendmentTests(Stage6Order4PreflightTests):
    def setUp(self):
        super().setUp()
        a={"status":"operator-approved","approvalEvidence":"User explicitly authorized recovery order 8 expenditure amendment in conversation.","order":8,"previousIndividualCeilingWei":26_000_000_000_000,"revisedIndividualCeilingWei":150_000_000_000_000,"additionalAuthorizationWei":124_000_000_000_000,"previousBaseRootCeilingWei":131_000_000_000_000,"revisedBaseRootCeilingWei":255_000_000_000_000,"previousRootAggregateWei":1_179_000_000_000_000,"revisedRootAggregateWei":1_303_000_000_000_000}
        self.m['expenditure']['order8AuthorizedAmendment']=a
        self.m['expenditure']['baseRootCeilingWei']=255_000_000_000_000
        self.m['expenditure']['additionalRootExpenditureCeilingWei']=1_303_000_000_000_000
        self.m['transactions'][7]['individualCeilingWei']=150_000_000_000_000
    def test_authorized_amendment_passes(self): self.validate()
    def test_amendment_increase_must_match(self): self.m['expenditure']['order8AuthorizedAmendment']['additionalAuthorizationWei']+=1;self.reject()
    def test_other_transaction_ceiling_unchanged(self): self.m['transactions'][8]['individualCeilingWei']+=1;self.reject()
    def test_amendment_approval_required(self): self.m['expenditure']['order8AuthorizedAmendment']['status']='pending';self.reject()
    def test_aggregate_must_match(self): self.m['expenditure']['additionalRootExpenditureCeilingWei']+=1;self.reject()


class Stage6RenewalAmendmentTests(Stage6Order8AmendmentTests):
    def setUp(self):
        super().setUp()
        self.m['expenditure']['collateralRenewalAuthorizedAmendment']={'status':'operator-approved-conditional','approvalEvidence':'User explicitly authorized one collateral attestation renewal conditional on source verification and exact preflight.','maxTransactions':1,'individualCeilingWei':80_000_000_000_000,'previousBaseRootCeilingWei':255_000_000_000_000,'revisedBaseRootCeilingWei':335_000_000_000_000,'previousRootAggregateWei':1_303_000_000_000_000,'revisedRootAggregateWei':1_383_000_000_000_000}
        self.m['expenditure']['baseRootCeilingWei']=335_000_000_000_000
        self.m['expenditure']['additionalRootExpenditureCeilingWei']=1_383_000_000_000_000
    def test_renewal_amendment_passes(self): self.validate()
    def test_renewal_cannot_increase_ceiling(self): self.m['expenditure']['collateralRenewalAuthorizedAmendment']['individualCeilingWei']+=1; self.reject()
    def test_renewal_cannot_add_second_transaction(self): self.m['expenditure']['collateralRenewalAuthorizedAmendment']['maxTransactions']=2; self.reject()
    def test_renewal_requires_explicit_approval(self): self.m['expenditure']['collateralRenewalAuthorizedAmendment']['status']='pending'; self.reject()


class Stage6CoordinatedAmendmentTests(Stage6RenewalAmendmentTests):
    def setUp(self):
        super().setUp()
        self.m['expenditure']['coordinatedFinancialAuthorizedAmendment']={'status':'operator-approved-conditional','approvalEvidence':'User explicitly authorized one oracle refresh and one risk signal, conditional on source qualification and preflight.','oracleRefreshMaxTransactions':1,'oraclePrice':1_000_000_000_000,'oracleIndividualCeilingWei':25_000_000_000_000,'signalMaxTransactions':1,'signalIndividualCeilingWei':25_000_000_000_000,'previousBaseRootCeilingWei':335_000_000_000_000,'revisedBaseRootCeilingWei':385_000_000_000_000,'previousRootAggregateWei':1_383_000_000_000_000,'revisedRootAggregateWei':1_433_000_000_000_000}
        self.m['expenditure']['baseRootCeilingWei']=385_000_000_000_000
        self.m['expenditure']['additionalRootExpenditureCeilingWei']=1_433_000_000_000_000
    def test_coordinated_scope_passes(self): self.validate()
    def test_coordinated_extra_signal_rejected(self): self.m['expenditure']['coordinatedFinancialAuthorizedAmendment']['signalMaxTransactions']=2; self.reject()
    def test_coordinated_price_change_rejected(self): self.m['expenditure']['coordinatedFinancialAuthorizedAmendment']['oraclePrice']+=1; self.reject()
    def test_coordinated_ceiling_change_rejected(self): self.m['expenditure']['coordinatedFinancialAuthorizedAmendment']['signalIndividualCeilingWei']+=1; self.reject()


class Stage6FinalRenewalAmendmentTests(Stage6CoordinatedAmendmentTests):
    def setUp(self):
        super().setUp()
        self.m['expenditure']['collateralRenewalFinalAuthorizedAmendment']={'status':'operator-approved-conditional','approvalEvidence':'User explicitly authorized the final single-renewal expenditure amendment.','maxTransactions':1,'previousIndividualCeilingWei':80_000_000_000_000,'revisedIndividualCeilingWei':200_000_000_000_000,'additionalAuthorizationWei':120_000_000_000_000,'previousBaseRootCeilingWei':385_000_000_000_000,'revisedBaseRootCeilingWei':505_000_000_000_000,'previousRootAggregateWei':1_433_000_000_000_000,'revisedRootAggregateWei':1_553_000_000_000_000}
        self.m['expenditure']['baseRootCeilingWei']=505_000_000_000_000
        self.m['expenditure']['additionalRootExpenditureCeilingWei']=1_553_000_000_000_000
    def test_final_renewal_scope_passes(self): self.validate()
    def test_final_renewal_ceiling_change_rejected(self): self.m['expenditure']['collateralRenewalFinalAuthorizedAmendment']['revisedIndividualCeilingWei']+=1; self.reject()
    def test_final_renewal_second_transaction_rejected(self): self.m['expenditure']['collateralRenewalFinalAuthorizedAmendment']['maxTransactions']=2; self.reject()
    def test_final_renewal_aggregate_change_rejected(self): self.m['expenditure']['additionalRootExpenditureCeilingWei']+=1; self.reject()


class Stage6PreAttestationOracleTests(unittest.TestCase):
    def setUp(self): self.m=read('test/fixtures/m4e2.stage6.preattest.oracle-ready.json')
    def validate(self): v.validate_stage6_recovery(self.m,'preattest-oracle')
    def reject(self):
        with self.assertRaises((ValueError,KeyError,TypeError)): self.validate()
    def test_exact_authorization_passes(self): self.validate()
    def test_reorder_authorization_required(self): self.m['authorization']['preAttestationSetup']['reorderAuthorized']=False;self.reject()
    def test_timing_risk_acceptance_required(self): self.m['authorization']['preAttestationSetup']['timingRiskAccepted']=False;self.reject()
    def test_source_verification_required(self): self.m['authorization']['preAttestationSetup']['oraclePreflight']['sourceFinalityReconciled']=False;self.reject()
    def test_prior_oracle_receipt_blocks_duplicate(self): self.m['authorization']['preAttestationSetup']['oracleReceipt']={'status':'0x1'};self.reject()
    def test_pending_nonce_rejected(self): self.m['authorization']['preAttestationSetup']['oraclePreflight']['noncePending']=30;self.reject()
    def test_wrong_oracle_price_rejected(self): self.m['authorization']['preAttestationSetup']['oraclePreflight']['price']+=1;self.reject()
    def test_wrong_oracle_calldata_rejected(self): self.m['authorization']['preAttestationSetup']['oraclePreflight']['calldata']='0x';self.reject()
    def test_still_fresh_oracle_rejected(self):
        p=self.m['authorization']['preAttestationSetup']['oraclePreflight'];p['oracleUpdatedAt']=p['baseTimestamp'];self.reject()
    def test_wrong_source_lot_rejected(self): self.m['authorization']['preAttestationSetup']['sourceQualification']['lotId']='0x'+'00'*32;self.reject()
    def test_provider_debt_rejected(self): self.m['authorization']['preAttestationSetup']['oraclePreflight']['lasnaDebtWei']=1;self.reject()
    def test_fee_ceiling_enforced(self): self.m['authorization']['preAttestationSetup']['oraclePreflight']['l1UpperBoundWei']=10**16;self.reject()
    def test_ordinary_activation_remains_held(self):
        with self.assertRaises((ValueError,KeyError,TypeError)): v.validate_stage6_recovery(self.m,'broadcast')


class Stage6PreAttestationHealthyTests(unittest.TestCase):
    def setUp(self): self.m=read('test/fixtures/m4e2.stage6.preattest.healthy-ready.json')
    def validate(self): v.validate_stage6_recovery(self.m,'preattest-healthy')
    def reject(self):
        with self.assertRaises((ValueError,KeyError,TypeError)): self.validate()
    def test_exact_authorization_passes(self): self.validate()
    def test_verified_oracle_receipt_required(self): self.m['authorization']['preAttestationSetup']['oracleReceipt']=None;self.reject()
    def test_oracle_receipt_signer_required(self): self.m['authorization']['preAttestationSetup']['oracleReceipt']['from']='0x'+'00'*20;self.reject()
    def test_reorder_authorization_required(self): self.m['authorization']['preAttestationSetup']['reorderAuthorized']=False;self.reject()
    def test_duplicate_healthy_rejected(self): self.m['authorization']['preAttestationSetup']['healthyReceipt']={'status':'0x1'};self.reject()
    def test_healthy_amount_fixed(self): self.m['authorization']['preAttestationSetup']['healthyPreflight']['collateral']+=1;self.reject()
    def test_healthy_calldata_fixed(self): self.m['authorization']['preAttestationSetup']['healthyPreflight']['calldata']='0x';self.reject()
    def test_pending_nonce_rejected(self): self.m['authorization']['preAttestationSetup']['healthyPreflight']['noncePending']=31;self.reject()
    def test_fresh_oracle_required(self): self.m['authorization']['preAttestationSetup']['healthyPreflight']['oracleUpdatedAt']=1;self.reject()
    def test_source_finality_required(self): self.m['authorization']['preAttestationSetup']['sourceQualification']['operatorReportedBothProvidersPassed']=False;self.reject()
    def test_provider_debt_rejected(self): self.m['authorization']['preAttestationSetup']['healthyPreflight']['baseDebtWei']=1;self.reject()
    def test_fee_ceiling_enforced(self): self.m['authorization']['preAttestationSetup']['healthyPreflight']['l1UpperBoundWei']=10**16;self.reject()
    def test_ordinary_activation_remains_held(self):
        with self.assertRaises((ValueError,KeyError,TypeError)): v.validate_stage6_recovery(self.m,'broadcast')


class Stage6PreAttestationSigningTests(unittest.TestCase):
    def setUp(self): self.m=read('test/fixtures/m4e2.stage6.preattest.signing-ready.json')
    def validate(self): v.validate_stage6_recovery(self.m,'preattest-signing')
    def reject(self):
        with self.assertRaises((ValueError,KeyError,TypeError)): self.validate()
    def test_setup_receipts_and_plan_pass(self): self.validate()
    def test_healthy_receipt_required(self): self.m['authorization']['preAttestationSetup']['healthyReceipt']=None;self.reject()
    def test_source_finality_required(self): self.m['authorization']['preAttestationSetup']['sourceQualification']['operatorReportedBothProvidersPassed']=False;self.reject()
    def test_callback_subscription_required(self): self.m['authorization']['renewalSigningReadiness']['uniqueFinancialSubscription']=False;self.reject()
    def test_committee_availability_required(self): self.m['authorization']['preAttestationSetup']['attestorsAvailable']=2;self.reject()
    def test_pending_nonce_rejected(self): self.m['authorization']['renewalSigningReadiness']['rootNoncePending']=32;self.reject()
    def test_evidence_reserve_required(self): self.m['authorization']['renewalSigningReadiness']['baseReserveWei']=0;self.reject()
    def test_oracle_must_cover_full_window(self): self.m['authorization']['renewalSigningReadiness']['oracleUpdatedAt']=1;self.reject()
    def test_no_prior_signal_allowed(self): self.m['authorization']['renewalSigningReadiness']['generation']=1;self.reject()
    def test_fee_plan_ceiling_enforced(self): self.m['authorization']['renewalSigningReadiness']['remainingFeePlan'][0]['l1UpperBoundWei']=10**17;self.reject()
    def test_ordinary_activation_remains_held(self):
        with self.assertRaises((ValueError,KeyError,TypeError)): v.validate_stage6_recovery(self.m,'broadcast')


class Stage6AdditionalOracleAmendmentTests(Stage6FinalRenewalAmendmentTests):
    def setUp(self):
        super().setUp()
        self.m['expenditure']['additionalOracleAuthorizedAmendment']={'status':'operator-approved-conditional','approvalEvidence':'User explicitly authorized one additional oracle refresh at the unchanged price.','maxTransactions':1,'price':1_000_000_000_000,'individualCeilingWei':25_000_000_000_000,'previousBaseRootCeilingWei':505_000_000_000_000,'revisedBaseRootCeilingWei':530_000_000_000_000,'previousRootAggregateWei':1_553_000_000_000_000,'revisedRootAggregateWei':1_578_000_000_000_000}
        self.m['expenditure']['baseRootCeilingWei']=530_000_000_000_000
        self.m['expenditure']['additionalRootExpenditureCeilingWei']=1_578_000_000_000_000
    def test_additional_oracle_scope_passes(self): self.validate()
    def test_extra_oracle_not_permitted(self): self.m['expenditure']['additionalOracleAuthorizedAmendment']['maxTransactions']=2; self.reject()
    def test_extra_oracle_price_fixed(self): self.m['expenditure']['additionalOracleAuthorizedAmendment']['price']+=1; self.reject()
    def test_extra_oracle_ceiling_fixed(self): self.m['expenditure']['additionalOracleAuthorizedAmendment']['individualCeilingWei']+=1; self.reject()


class Stage6AdditionalOraclePreflightTests(unittest.TestCase):
    def setUp(self): self.m=read('test/fixtures/m4e2.stage6.additional-oracle-ready.json')
    def validate(self): v.validate_stage6_recovery(self.m,'additional-oracle')
    def reject(self):
        with self.assertRaises((ValueError,KeyError,TypeError)): self.validate()
    def test_exact_gate_passes(self): self.validate()
    def test_source_recheck_required(self): self.m['authorization']['streamlinedFinalPreparation']['sourceQualificationFresh']=False;self.reject()
    def test_distinct_provider_confirmation_required(self): self.m['authorization']['streamlinedFinalPreparation']['distinctProvidersConfirmed']=False;self.reject()
    def test_operator_session_required(self): self.m['authorization']['streamlinedFinalPreparation']['operatorAndAttestorsReady']=False;self.reject()
    def test_fee_disclosure_approval_required(self): self.m['authorization']['streamlinedFinalPreparation']['feeDisclosureApproved']=False;self.reject()
    def test_no_duplicate_refresh(self): self.m['authorization']['additionalOracleRefresh']['receipt']={'status':'0x1'};self.reject()
    def test_pending_nonce_rejected(self): self.m['authorization']['additionalOracleRefresh']['preflight']['noncePending']=32;self.reject()
    def test_price_immutable(self): self.m['authorization']['additionalOracleRefresh']['preflight']['price']+=1;self.reject()
    def test_provider_debt_rejected(self): self.m['authorization']['additionalOracleRefresh']['preflight']['baseDebtWei']=1;self.reject()
    def test_ceiling_enforced(self): self.m['authorization']['additionalOracleRefresh']['preflight']['l1UpperBoundWei']=10**17;self.reject()
    def test_activation_remains_held(self):
        with self.assertRaises((ValueError,KeyError,TypeError)): v.validate_stage6_recovery(self.m,'broadcast')


if __name__ == '__main__':
    unittest.main()
