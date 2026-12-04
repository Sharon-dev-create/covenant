#!/usr/bin/env python3
"""Generate unsigned renewal typed data only after independently verified live gates.

Never signs, broadcasts, prints credentials, or transmits committee signatures.
Archive access is inherited only via UNICHAIN_ARCHIVE_RPC_URL in the operator process.
"""
import json, os, pathlib, subprocess, sys, urllib.request, urllib.parse
ROOT=pathlib.Path(__file__).resolve().parents[1]
CAST=os.path.expanduser('~/.foundry/bin/cast')
BASE='https://base-sepolia-rpc.publicnode.com'; BASE2='https://base-sepolia.gateway.tenderly.co'; LASNA='https://lasna-rpc.rnk.dev/'
SIGNER='0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F'; BORROWER='0x18cd37C55cDc0F4e948AAaEFC68B23F4a327a295'; LENDER='0x7345d4b839b6567525268dc89d12301eb86ef6f6'
MANAGER='0xF3EB9c4bDD0cB5B538c8B9ccb6b81A7898798E81'; VERIFIER='0x62932522aD51c7674EfdC6eEEd9ff34d2cC9c8bb'; SOURCE='0x21AB80a429b48Cc4dFBE35308096930472f56954'; ORACLE='0xeBC6B76b9cA1dA2934D89e43bd72Ef0ba9258680'; MARKET='0x2e1DF1C633972B4C8e2d9148484f592A5b48e244'; VAULT='0x87B3E5Ca30C3CCdD6182539Ffff004dbA47F3865'; REGISTRY='0xDdAc9a747Cbd7108709Ca23445d3aF175eeDF5e8'; REACTIVE='0x50F06f109762F5100678F3Ee48b01bd08fCef167'; RECEIVER='0x857B0Cc84742B24458FA7632FC70AF7C478e54AE'; PROXY='0x476F44b11F5C942c58f4c8E3d0300E5710743585'; SYSTEM='0x8888888888888888888888888888888888888888'; GAS_ORACLE='0x420000000000000000000000000000000000000F'
AGREEMENT='0xeb989f85b80f2e0edf99d8535d8df2ad0a670711422c8182ef0b2d626bd6c4be'; LOT='0x200d9563d336eab4253d1ff05e11e08dfadb70d62760b7b106f1fba84a8b8c1d'; BLOCK_HASH='0xcb4951baf648f58caee51f17eb9a4c1ee63a9cf42a7b10312f632449c8bcaf8e'; TX_HASH='0x339304681bc6b71dd36d4cc3d7ffb1b340ce85705930e6f27f9670f22fb5dcec'; TERMS_HASH='0x8b7fda2a05e2610b281ff65cb4ab2765449261d1be362c53175dc4733e6bed40'; EVENT_ID='0x14b1d62d72b7e2df084b90c1ca398044134d9e0aec271338ce16488112683247'; DRAW_DEADLINE=1796902321
SIGNERS=['0xb108b6f40e5aefdc8475b053be4248c53ef07b0f','0x6f4ae62fee718db67652500807886052e98ea422','0xac1a3b8c98883e8f1d5e014e547cc0e109ead4c9','0x1243b643c14e8a916f3cef5474b0e047af0757a0']
FIELDS=[('sourceChainId','uint256'),('sourceVault','address'),('destinationChainId','uint256'),('destinationVerifier','address'),('destinationManager','address'),('sourceBlockNumber','uint256'),('sourceBlockHash','bytes32'),('sourceTxHash','bytes32'),('sourceLogIndex','uint256'),('agreementId','bytes32'),('lotId','bytes32'),('borrower','address'),('collateralAmount','uint256'),('termsHash','bytes32'),('signerEpoch','uint64'),('policyVersion','uint64'),('expiresAt','uint64')]
def require(ok,message):
 if not ok: raise ValueError(message)
def rpc(url,method,params):
 request=urllib.request.Request(url,data=json.dumps({'jsonrpc':'2.0','id':1,'method':method,'params':params}).encode(),headers={'Content-Type':'application/json'})
 try:
  with urllib.request.urlopen(request,timeout=25) as response: result=json.load(response)
 except Exception as error: raise RuntimeError('RPC '+method+' unavailable ('+type(error).__name__+')') from None
 if 'error' in result: raise RuntimeError('RPC '+method+' rejected')
 return result['result']
def cast(*args):return subprocess.check_output([CAST,*map(str,args)],stderr=subprocess.DEVNULL,text=True,timeout=15).strip()
def data(sig,*args):return cast('calldata',sig,*args)
def read(url,to,sig,*args,block='latest'):return rpc(url,'eth_call',[{'to':to,'data':data(sig,*args)},block])
def number(value):return int(value,16)
def manifest_gate(manifest):
 e=manifest['expenditure']; a=manifest['authorization']; extra=e['additionalOracleAuthorizedAmendment']; receipt=a['additionalOracleRefresh'].get('receipt')
 require(extra['status']=='operator-approved-conditional' and extra['maxTransactions']==1 and extra['price']==10**12 and extra['individualCeilingWei']==25_000_000_000_000,'additional oracle authorization mismatch')
 require(a['additionalOracleRefresh']['status']=='verified' and isinstance(receipt,dict) and receipt.get('status')=='0x1' and receipt.get('nonce')==31 and receipt.get('oracleValue')==10**12,'additional oracle receipt not reconciled')
 setup=a['preAttestationSetup'];require(setup['oracleReceipt']['status']=='0x1' and setup['healthyReceipt']['status']=='0x1' and setup['healthyReceipt']['nonce']==30,'pre-attestation setup incomplete')
 require(setup['attestorsAvailable']==3 and setup['operatorAvailabilityConfirmed'] and setup['singleTrustDomainAcknowledged'],'committee session not confirmed')
 require(a['operationalBottleneckPreparation']['proposedTimingPolicyApproved'] is True,'900/900 timing policy not approved')
 session=a.get('streamlinedFinalPreparation',{});require(all(session.get(k) is True for k in ('operatorAndAttestorsReady','sourceQualificationFresh','distinctProvidersConfirmed','generatorReviewed','timingPolicyApproved','feeDisclosureApproved')),'coordinated session prerequisites not met')
 require(a['coordinatedFinancialExecutionPreparation']['operatorFinancialAuthorization']['oneSignal'] is True,'financial signal authorization missing')
 require(e['collateralRenewalFinalAuthorizedAmendment']['revisedIndividualCeilingWei']==200_000_000_000_000,'renewal authorization mismatch')
 return receipt
def source_gate(output):
 results=[json.loads(x) for x in output.splitlines() if x.startswith('{')]
 require(len(results)==2 and {x['source'] for x in results}=={'archive','official'},'two source observations required')
 for x in results:require(x['allChecksPassed'] is True and x['chainId']==1301 and x['finalizedBlock']>=69446849 and x['canonicalHash'].lower()==BLOCK_HASH and x['transactionHash'].lower()==TX_HASH and x['agreementId'].lower()==AGREEMENT and x['lotId'].lower()==LOT and x['historicalPosition']=='locked' and x['receiptStatus']=='success' and x['logIndex']==0 and x['borrower'].lower()==BORROWER.lower() and x['amountWei']==10**15,'source qualification mismatch')
 return results
def make_message(now,epoch,policy):
 return {'sourceChainId':1301,'sourceVault':SOURCE,'destinationChainId':84532,'destinationVerifier':VERIFIER,'destinationManager':MANAGER,'sourceBlockNumber':69446849,'sourceBlockHash':BLOCK_HASH,'sourceTxHash':TX_HASH,'sourceLogIndex':0,'agreementId':AGREEMENT,'lotId':LOT,'borrower':BORROWER,'collateralAmount':10**15,'termsHash':TERMS_HASH,'signerEpoch':epoch,'policyVersion':policy,'expiresAt':now+1800}
def compute_eip712(message):
 values=[str(message[k]) for k,_ in FIELDS];types=','.join(t for _,t in FIELDS);type_string='CollateralLockAttestationV1('+','.join(t+' '+k for k,t in FIELDS)+')';type_hash=cast('keccak',type_string);struct_hash=cast('keccak',cast('abi-encode','f(bytes32,'+types+')',type_hash,*values));domain_type=cast('keccak','EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)');domain=cast('keccak',cast('abi-encode','f(bytes32,bytes32,bytes32,uint256,address)',domain_type,cast('keccak','CovenantCollateralAttestation'),cast('keccak','1'),84532,VERIFIER));digest=cast('keccak','0x1901'+domain[2:]+struct_hash[2:]);return types,'('+','.join(values)+')',domain,digest

def produce():
 m=json.loads((ROOT/'deployments/m4e2.stage6.recovery.pending.json').read_text());receipt=manifest_gate(m)
 archive=os.environ.get('UNICHAIN_ARCHIVE_RPC_URL');require(bool(archive),'archive endpoint not available to this process');parsed=urllib.parse.urlsplit(archive);require(parsed.scheme=='https' and parsed.hostname=='unichain-sepolia.g.alchemy.com','archive host does not match operator-confirmed provider')
 require(m['authorization']['coordinatedFinancialExecutionPreparation']['archiveQualification']['status']=='operator-assisted-qualified','operator archive qualification not recorded')
 q=subprocess.run([sys.executable,str(ROOT/'script/qualify_collateral_archive.py')],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,timeout=90)
 require(q.returncode==0,'operator archive qualification failed');sources=source_gate(q.stdout)
 require(number(rpc(BASE,'eth_chainId',[]))==84532 and number(rpc(LASNA,'eth_chainId',[]))==5318007,'chain mismatch')
 b=rpc(BASE,'eth_getBlockByNumber',['latest',False]);block=b['number'];now=number(b['timestamp']);require(rpc(BASE2,'eth_getBlockByNumber',[block,False])['hash']==b['hash'],'independent Base block mismatch')
 latest=number(rpc(BASE,'eth_getTransactionCount',[SIGNER,'latest']));pending=number(rpc(BASE,'eth_getTransactionCount',[SIGNER,'pending']));require(latest==pending==32,'root nonce must be 32 with no pending transaction')
 txr=rpc(BASE,'eth_getTransactionReceipt',[receipt['transactionHash']]);tx=rpc(BASE,'eth_getTransactionByHash',[receipt['transactionHash']]);require(txr is not None and tx is not None and txr['status']=='0x1' and txr['blockHash']==receipt['blockHash'] and tx['from'].lower()==SIGNER.lower() and tx['to'].lower()==ORACLE.lower() and number(tx['nonce'])==31 and number(tx['value'])==0 and tx['input'].lower()==data('update(uint256)',10**12).lower(),'oracle receipt mismatch')
 def rd(to,sig,*a):return read(BASE,to,sig,*a,block=block)
 require(number(rpc(BASE,'eth_getBalance',[SIGNER,block]))>=280_000_000_000_000,'root balance insufficient for remaining individual ceilings')
 for address,expected in [(VERIFIER,'0x2177b31f48a4094a183d4415517188e5694580226f50bcdebe7305024ba1d375'),(MANAGER,'0xb15816636f880a02935e8cf806b624778646d67346a77c233a86d9e39f2eedb0'),(ORACLE,'0x6c06c05b4b117a146140b74ef9678100653172d7b8546606ee9a5a31d429e52e'),(MARKET,'0x8eedb99eb7ed89d9b77469ab149c4a8ca8dd671df541801aa9c13454b50eb836')]:require(cast('keccak',rpc(BASE,'eth_getCode',[address,block])).lower()==expected,'deployed runtime mismatch')
 require(number(rd(ORACLE,'valuePerEther()'))==10**12 and number(rd(ORACLE,'updatedAt()'))==receipt['oracleUpdatedAt'] and 0<=now-receipt['oracleUpdatedAt']<=1800,'oracle cannot cover full attestation window')
 agreement=rd(MANAGER,'agreement(bytes32)',AGREEMENT)[2:];words=[agreement[i:i+64] for i in range(0,len(agreement),64)];require(len(words)==21 and int(words[-2],16)==1 and int(words[0],16)==int(BORROWER,16) and int(words[1],16)==int(LENDER,16) and int(words[2],16)==int(SOURCE,16) and int(words[3],16)==1301 and '0x'+words[4].lower()==LOT and int(words[5],16)==10**15 and int(words[6],16)==int(MARKET,16) and int(words[15],16)==DRAW_DEADLINE and DRAW_DEADLINE-now>1800,'agreement terms, Draft state or draw window mismatch')
 prior=json.loads((ROOT/'deployments/m4e2.stage6.recovery.tx4.signing-preparation.json').read_text());require(rd(MANAGER,'termsHash(('+prior['tupleTypes']+'))',prior['submittedTuple']).lower()==TERMS_HASH,'manager terms hash mismatch')
 require(number(rd(MARKET,'debt(address)',BORROWER))==800_000_000 and number(rd(MARKET,'simulatedCollateral(address)',BORROWER))==1_000_000_000 and number(rd(MARKET,'isDistressed(address)',BORROWER))==0,'healthy market state mismatch')
 require(number(rd(VAULT,'free(address)',LENDER))==1_000_000_000 and number(rd(VAULT,'reserved(address)',LENDER))==0 and number(rd(VAULT,'commitments(address,bytes32)',LENDER,AGREEMENT))==300_000_000 and number(rd(MANAGER,'principal(bytes32)',AGREEMENT))==0,'financial state mismatch')
 require(number(rd(REGISTRY,'latestGeneration(bytes32)',AGREEMENT))==0 and number(rd(REGISTRY,'outstanding(bytes32)',AGREEMENT))==0,'risk already signaled')
 require(number(read(LASNA,REACTIVE,'observed(bytes32,uint64)',AGREEMENT,1))==0,'reactive operation already observed')
 epoch=number(rd(VERIFIER,'signerEpoch()'));policy=number(rd(VERIFIER,'policyVersion()'));require(epoch==policy==1 and number(rd(VERIFIER,'paused()'))==number(rd(VERIFIER,'conflict(bytes32)',AGREEMENT))==0,'verifier epoch or status mismatch')
 for sig,expected in [('sourceVault()',SOURCE),('manager()',MANAGER)]:require(number(rd(VERIFIER,sig))==int(expected,16),'verifier immutable mismatch')
 require([('0x'+rd(VERIFIER,'signers(uint256)',i)[-40:]).lower() for i in range(4)]==SIGNERS,'committee membership changed')
 require(rd(VERIFIER,'eventAgreement(bytes32)',EVENT_ID).lower()==AGREEMENT and rd(VERIFIER,'lotAgreement(bytes32)',LOT).lower()==AGREEMENT,'prior event or lot binding mismatch')
 for url,provider,account,minimum in [(BASE,PROXY,RECEIVER,100_000_000_000_000),(LASNA,SYSTEM,REACTIVE,300_000_000_000_000_000)]:require(number(read(url,provider,'debt(address)',account))==0 and number(read(url,provider,'reserves(address)',account))>=minimum,'provider debt or reserve gate failed')
 require(number(read(LASNA,REACTIVE,'active()'))==1 and number(read(LASNA,REACTIVE,'callbackGas()'))==1_000_000,'financial route inactive')
 filters=rpc(LASNA,'rnk_getFilters',[]);topic=cast('keccak','RiskSignaled(bytes32,uint64,address)').lower();manager_topic='0x'+'00'*12+MANAGER[2:].lower();matches=[f for f in filters['TopicFilters'] if f.get('ChainId')==84532 and str(f.get('Contract','')).lower()==REGISTRY.lower() and f.get('Topics')==[topic,None,None,manager_topic] and any(str(c.get('Contract','')).lower()==REACTIVE.lower() and c.get('Active') is True for c in f.get('Configs',[]))];require(len(matches)==1 and matches[0]['Uid']=='0x457a59d917b5614ca94aa8c8f891e20d','financial subscription missing or duplicated')
 fee_args=data('getL1FeeUpperBound(uint256)',1139);quotes=[number(rpc(url,'eth_call',[{'to':GAS_ORACLE,'data':fee_args},block])) for url in (BASE,BASE2)];require(quotes[0]==quotes[1],'independent fee estimates disagree');operator=number(rd(GAS_ORACLE,'getOperatorFee(uint256)',550000));projection=(6*(550000*15000000+4*quotes[0]+operator)+4)//5;require(projection<=200_000_000_000_000,'renewal preliminary fee exceeds ceiling')
 message=make_message(now,epoch,policy);types,tuple_value,domain,digest=compute_eip712(message);require(rd(VERIFIER,'digest(('+types+'))',tuple_value).lower()==digest and rd(VERIFIER,'domainSeparator()').lower()==domain,'independent digest mismatch')
 typed={'types':{'EIP712Domain':[{'name':'name','type':'string'},{'name':'version','type':'string'},{'name':'chainId','type':'uint256'},{'name':'verifyingContract','type':'address'}],'CollateralLockAttestationV1':[{'name':k,'type':t} for k,t in FIELDS]},'primaryType':'CollateralLockAttestationV1','domain':{'name':'CovenantCollateralAttestation','version':'1','chainId':84532,'verifyingContract':VERIFIER},'message':message}
 public={'baseBlock':number(block),'baseBlockHash':b['hash'],'baseTimestamp':now,'expiresAt':now+1800,'digest':digest,'sourceObservations':sources,'rootNonce':latest,'syntheticUnsignedBytes':1139,'l1UpperBoundWei':quotes[0],'operatorFeeWei':operator,'projectedRenewalWei':projection,'exactSignatureFeeQuoteStillRequired':True,'liveTimingNotGuaranteed':True}
 out=ROOT/'cache';out.mkdir(mode=0o700,exist_ok=True);os.umask(0o077)
 require(not any((out/name).exists() for name in ('covenant-live-renewal.attestation.json','covenant-live-renewal.evidence.json')),'fresh output path already exists; preserve and supersede explicitly')
 for name,obj in [('covenant-live-renewal.attestation.json',typed),('covenant-live-renewal.evidence.json',public)]:
  path=out/name
  with path.open('x') as f:json.dump(obj,f,indent=2);f.write('\n')
 print(json.dumps({'baseBlock':number(block),'baseTimestamp':now,'expiresAt':now+1800,'digest':digest,'typedDataPath':'cache/covenant-live-renewal.attestation.json','signaturesGenerated':False}))
def main():
 try:produce()
 except Exception as error:print('Preparation failed: '+type(error).__name__+'; sensitive endpoint details suppressed.',file=sys.stderr);sys.exit(1)
if __name__=='__main__':main()
