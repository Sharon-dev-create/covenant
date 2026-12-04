import copy, importlib.util, json, pathlib, sys, unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('renewal',ROOT/'script/prepare_fresh_renewal.py');renewal=importlib.util.module_from_spec(spec);spec.loader.exec_module(renewal)
sys.path.insert(0,str(ROOT/'script'))
import build_unsigned_renewal as builder
class RenewalPreparationPureTests(unittest.TestCase):
 def setUp(self):
  self.m=json.loads((ROOT/'deployments/m4e2.stage6.recovery.pending.json').read_text());self.m['authorization']['additionalOracleRefresh']={'status':'verified','receipt':{'status':'0x1','nonce':31,'oracleValue':10**12}}
  self.m['authorization']['streamlinedFinalPreparation']={k:True for k in ('operatorAndAttestorsReady','sourceQualificationFresh','distinctProvidersConfirmed','generatorReviewed','timingPolicyApproved','feeDisclosureApproved')}
  self.source={'allChecksPassed':True,'chainId':1301,'finalizedBlock':69446849,'canonicalHash':renewal.BLOCK_HASH,'transactionHash':renewal.TX_HASH,'agreementId':renewal.AGREEMENT,'lotId':renewal.LOT,'historicalPosition':'locked','receiptStatus':'success','logIndex':0,'borrower':renewal.BORROWER,'amountWei':10**15}
 def test_manifest_scope_accepted(self): self.assertEqual(renewal.manifest_gate(self.m)['nonce'],31)
 def test_oracle_receipt_required(self):
  self.m['authorization']['additionalOracleRefresh']['receipt']=None
  with self.assertRaises(ValueError):renewal.manifest_gate(self.m)
 def test_source_recheck_required(self):
  self.m['authorization']['streamlinedFinalPreparation']['sourceQualificationFresh']=False
  with self.assertRaises(ValueError):renewal.manifest_gate(self.m)
 def test_session_presence_required(self):
  self.m['authorization']['streamlinedFinalPreparation']['operatorAndAttestorsReady']=False
  with self.assertRaises(ValueError):renewal.manifest_gate(self.m)
 def test_one_oracle_only(self):
  self.m['expenditure']['additionalOracleAuthorizedAmendment']['maxTransactions']=2
  with self.assertRaises(ValueError):renewal.manifest_gate(self.m)
 def test_two_distinct_sources_required(self):
  a=dict(self.source,source='archive');b=dict(self.source,source='official');self.assertEqual(len(renewal.source_gate(json.dumps(a)+'\n'+json.dumps(b))),2)
  with self.assertRaises(ValueError):renewal.source_gate(json.dumps(a)+'\n'+json.dumps(a))
 def test_wrong_lot_rejected(self):
  a=dict(self.source,source='archive');b=dict(self.source,source='official',lotId='0x'+'00'*32)
  with self.assertRaises(ValueError):renewal.source_gate(json.dumps(a)+'\n'+json.dumps(b))
 def test_historical_unsigned_vector_matches_verified_digest(self):
  typed=json.loads((ROOT/'deployments/m4e2.stage6.postsetup-renewal.attestation.json').read_text());evidence=json.loads((ROOT/'deployments/m4e2.stage6.postsetup-renewal.evidence.json').read_text());self.assertEqual(renewal.compute_eip712(typed['message'])[3],evidence['digest'])
 def test_unsigned_rlp_known_vectors(self):
  self.assertEqual(builder.rlp(0),bytes.fromhex('80'));self.assertEqual(builder.rlp(15),bytes.fromhex('0f'));self.assertEqual(builder.rlp([1,2]),bytes.fromhex('c20102'))
 def test_expiry_exactly_1800_seconds(self):
  a=renewal.make_message(100,1,1);self.assertEqual(a['expiresAt'],1900);self.assertEqual(a['sourceTxHash'],renewal.TX_HASH)
if __name__=='__main__':unittest.main()
