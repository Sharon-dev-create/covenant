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
        self.assertNotEqual(p.returncode,0); self.assertIn('callback gas not approved',p.stderr)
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

if __name__ == '__main__': unittest.main()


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

    def validate(self, broadcast=False):
        with redirect_stdout(io.StringIO()):
            v.validate_stage5(self.m, self.prior, broadcast)

    def rejected(self, broadcast=False):
        with self.assertRaises((ValueError, KeyError, TypeError)):
            self.validate(broadcast)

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
    def test_completed_verification_record_passes(self):
        self.approve_synthetic()
        self.m['verification']['configurationReceipt'] = '0x' + '33' * 32
        self.m['verification']['subscriptionVerified'] = True
        self.m['verification']['postConfigurationStateVerified'] = True
        self.validate(True)
    def test_incomplete_post_configuration_record_rejected(self):
        self.approve_synthetic()
        self.m['verification']['configurationReceipt'] = '0x' + '33' * 32
        self.rejected(True)
    def test_post_configuration_claim_without_receipt_rejected(self):
        self.approve_synthetic()
        self.m['verification']['subscriptionVerified'] = True
        self.rejected(True)
    def test_unexpected_financial_operation_rejected(self):
        self.m['scope']['agreementActivation'] = True;self.rejected()
    def test_financial_execution_scope_rejected(self):
        self.m['scope']['managerExecution'] = True;self.rejected()
    def test_unexpected_network_spend_rejected(self):
        self.m['ceilings']['unichainWei'] = 1;self.rejected()
    def test_full_readiness_remains_blocked(self):
        p = subprocess.run(['python3', str(ROOT / 'script/check_m4_manifest.py'), str(ROOT / 'deployments/m4.financial-readiness.proposed.json'), 'plan'], capture_output=True, text=True)
        self.assertNotEqual(p.returncode, 0); self.assertIn('callback gas not approved', p.stderr)
