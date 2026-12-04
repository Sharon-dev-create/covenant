#!/usr/bin/env python3
"""Build exact unsigned renewal data locally; never broadcasts or makes RPC calls."""
import hashlib,json,os,pathlib,stat,subprocess,sys
from prepare_fresh_renewal import compute_eip712,FIELDS,CAST
ROOT=pathlib.Path(__file__).resolve().parents[1];CACHE=ROOT/'cache';EXPECTED=['0xb108b6F40E5Aefdc8475b053BE4248C53eF07B0F','0x6F4AE62FeE718db67652500807886052e98eA422','0xAc1a3B8c98883e8F1D5e014e547cc0E109Ead4c9']
def rlp(v):
 if isinstance(v,int):v=v.to_bytes((v.bit_length()+7)//8,'big') if v else b''
 if isinstance(v,bytes):
  n=len(v)
  if n==1 and v[0]<128:return v
  if n<56:return bytes([128+n])+v
  w=n.to_bytes((n.bit_length()+7)//8,'big');return bytes([183+len(w)])+w+v
 b=b''.join(rlp(x) for x in v);n=len(b)
 if n<56:return bytes([192+n])+b
 w=n.to_bytes((n.bit_length()+7)//8,'big');return bytes([247+len(w)])+w+b
def produce():
 typed_path=CACHE/'covenant-live-renewal.attestation.json';typed=json.loads(typed_path.read_text());evidence=json.loads((CACHE/'covenant-live-renewal.evidence.json').read_text());message=typed['message'];types,tuple_value,_,digest=compute_eip712(message)
 if digest!=evidence['digest'] or typed['domain']!={'name':'CovenantCollateralAttestation','version':'1','chainId':84532,'verifyingContract':'0x62932522aD51c7674EfdC6eEEd9ff34d2cC9c8bb'} or evidence['rootNonce']!=32:raise ValueError('typed data, domain or nonce mismatch')
 signatures=[]
 for i,addr in enumerate(EXPECTED,1):
  path=CACHE/f'covenant-live-attestor-{i}.sig';st=path.stat()
  if stat.S_IMODE(st.st_mode)!=0o600 or st.st_size!=133:raise ValueError('signature file mode or size invalid')
  sig=path.read_text().strip();result=subprocess.run([CAST,'wallet','verify','--data','--from-file','--address',addr,str(typed_path),sig],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=15)
  if result.returncode:raise ValueError('committee signature invalid')
  signatures.append(sig)
 calldata=subprocess.check_output([CAST,'calldata','acceptLock(('+types+'),bytes[])',tuple_value,'['+','.join(signatures)+']'],stderr=subprocess.DEVNULL,text=True,timeout=15).strip();raw=b'\x02'+rlp([84532,32,1000000,15000000,550000,bytes.fromhex('62932522ad51c7674efdc6eeed9ff34d2cc9c8bb'),0,bytes.fromhex(calldata[2:]),[]])
 if len(raw)!=1139:raise ValueError('unexpected unsigned transaction length')
 paths=[CACHE/'covenant-live-renewal.calldata',CACHE/'covenant-live-renewal.unsigned'];
 if any(p.exists() for p in paths):raise ValueError('output already exists; reconcile before replacing')
 os.umask(0o077)
 for path,value in zip(paths,[calldata+'\n','0x'+raw.hex()+'\n']):
  with path.open('x') as f:f.write(value)
 print(json.dumps({'calldataSha256':hashlib.sha256((calldata+'\n').encode()).hexdigest(),'unsignedBytes':len(raw),'signaturesVerified':3,'transmitted':False,'broadcast':False}))
def main():
 try:produce()
 except Exception as e:print('Local construction failed: '+type(e).__name__+'; signature details suppressed.',file=sys.stderr);sys.exit(1)
if __name__=='__main__':main()
