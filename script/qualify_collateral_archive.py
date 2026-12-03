#!/usr/bin/env python3
"""Public-state qualification; never print RPC URLs, credentials, raw exceptions, or env values."""
import json,os,urllib.request,subprocess,sys
archive=os.environ.get('UNICHAIN_ARCHIVE_RPC_URL');official='https://sepolia.unichain.org'
if not archive: print('ERROR: UNICHAIN_ARCHIVE_RPC_URL is not set in this process');sys.exit(2)
C=os.path.expanduser('~/.foundry/bin/cast');vault='0x21ab80a429b48cc4dfbe35308096930472f56954';borrower='0x18cd37c55cdc0f4e948aaaefc68b23f4a327a295';aid='0xeb989f85b80f2e0edf99d8535d8df2ad0a670711422c8182ef0b2d626bd6c4be';lot='0x200d9563d336eab4253d1ff05e11e08dfadb70d62760b7b106f1fba84a8b8c1d';tx='0x339304681bc6b71dd36d4cc3d7ffb1b340ce85705930e6f27f9670f22fb5dcec';bh='0xcb4951baf648f58caee51f17eb9a4c1ee63a9cf42a7b10312f632449c8bcaf8e';topic='0x333254b79544214f6973ac66080e9865401322b179d340ca83dab03f99c01157';block=69446849

def rpc(u,m,p):
 req=urllib.request.Request(u,data=json.dumps({'jsonrpc':'2.0','id':1,'method':m,'params':p}).encode(),headers={'Content-Type':'application/json'});o=json.load(urllib.request.urlopen(req,timeout=20))
 if 'error' in o: raise RuntimeError('RPC method failed: '+m)
 return o.get('result')

def data(sig,arg):return subprocess.check_output([C,'calldata',sig,arg],stderr=subprocess.DEVNULL,text=True).strip()
def inspect(label,url):
 chain=int(rpc(url,'eth_chainId',[]),16);final=rpc(url,'eth_getBlockByNumber',['finalized',False]);canonical=rpc(url,'eth_getBlockByNumber',[hex(block),False]);receipt=rpc(url,'eth_getTransactionReceipt',[tx]);assert chain==1301 and int(final['number'],16)>=block and canonical['hash'].lower()==bh and receipt and receipt['status']=='0x1' and receipt['blockHash'].lower()==bh and receipt['transactionHash'].lower()==tx and receipt['from'].lower()==borrower and receipt['to'].lower()==vault
 logs=[x for x in receipt['logs'] if x['address'].lower()==vault and int(x['logIndex'],16)==0 and len(x['topics'])==4 and x['topics'][0].lower()==topic and x['topics'][1].lower()==aid and x['topics'][2].lower()==lot and int(x['topics'][3],16)==int(borrower,16) and int(x['data'],16)==10**15];assert len(logs)==1
 raw=rpc(url,'eth_call',[{'to':vault,'data':data('positions(bytes32)',lot)},hex(block)]);w=[raw[2:][i:i+64] for i in range(0,len(raw)-2,64)];assert len(w)==4 and int(w[0],16)==int(borrower,16) and '0x'+w[1].lower()==aid and int(w[2],16)==10**15 and int(w[3],16)==1
 for sig,expected in [('borrowers(bytes32)',int(borrower,16)),('lockAmounts(bytes32)',10**15),('positionId(bytes32)',int(lot,16))]:assert int(rpc(url,'eth_call',[{'to':vault,'data':data(sig,aid)},hex(block)]),16)==expected
 return {'source':label,'chainId':chain,'finalizedBlock':int(final['number'],16),'finalizedHash':final['hash'],'canonicalHash':canonical['hash'],'receiptStatus':'success','transactionHash':tx,'logIndex':0,'agreementId':aid,'lotId':lot,'borrower':borrower,'amountWei':10**15,'historicalPosition':'locked','allChecksPassed':True}
try:
 if archive.strip().rstrip('/').lower()==official.rstrip('/'):raise RuntimeError('archive endpoint is the official endpoint; independent provider required')
 for label,url in [('archive',archive),('official',official)]:print(json.dumps(inspect(label,url)),flush=True)
 print('Technical source checks passed. Provider ownership and independence still require explicit operator confirmation.')
except Exception as e:
 print('ERROR: source qualification failed; type='+type(e).__name__+'; endpoint details suppressed.',file=sys.stderr);sys.exit(1)
