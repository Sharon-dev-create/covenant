#!/usr/bin/env python3
"""Offline check of public deployment configuration; never reads keys or connects to RPCs."""
import json
from decimal import Decimal, InvalidOperation
import re
import sys
import subprocess
from pathlib import Path


def fail(message):
    raise ValueError(message)


def address(value, name):
    if not isinstance(value, str) or not re.fullmatch(r"0x[0-9a-fA-F]{40}", value) or int(value, 16) == 0:
        fail(f"{name}: nonzero public address required")
    return value.lower()


def scan(value):
    if isinstance(value, dict):
        for key, item in value.items():
            if any(word in key.lower() for word in ("privatekey", "password", "mnemonic", "secret", "credential")):
                fail(f"sensitive field prohibited: {key}")
            scan(item)
    elif isinstance(value, list):
        for item in value:
            scan(item)



# Stage checks are deliberately fixed in code, never supplied by the manifest.
ROOT = Path(__file__).resolve().parent.parent
SIGNER = "0xb108b6f40e5aefdc8475b053be4248c53ef07b0f"
TOKEN = "0xc8013185d548990956b9b0cf4bee55c3be3df3e9"
VAULT = "0x21ab80a429b48cc4dfbe35308096930472f56954"
ORACLE = "0xebc6b76b9ca1da2934d89e43bd72ef0ba9258680"
MARKET_CODE_HASH = "0x95ed49ab5db7cabfda074896b60ab9dad80c5f66eb321d463770dfffc00bae2b"
STAGE3A_LIMIT = 60_000_000_000_000


def load_public(path):
    with open(path, encoding="utf-8") as stream:
        value = json.load(stream)
    scan(value)
    return value


def cast(*args):
    executable = Path.home() / ".foundry/bin/cast"
    try:
        return subprocess.run([str(executable), *args], check=True, text=True, capture_output=True).stdout.strip()
    except (OSError, subprocess.CalledProcessError) as exc:
        fail(f"required Foundry verification failed: {exc}")


def uint(value, name):
    if isinstance(value, bool) or not isinstance(value, int) or value < 0:
        fail(f"{name}: nonnegative integer required")
    return value


def validate_stage3a(m, operational, stage1, stage2, simulation, artifact):
    if m.get("stageId") != "stage3a" or m.get("status") != "stage3a-authorized-market-preflight-passed-not-broadcast":
        fail("stage3a: incorrect stage or state")
    action = m["validatedAction"]
    if set(action) != {"contract", "signature", "arguments", "valueWei", "count"}:
        fail("stage3a: unsupported action schema")
    if action["contract"] != "DemoMarket" or action["signature"] != "deployMarket(address,address)" or type(action["count"]) is not int or action["count"] != 1 or type(action["valueWei"]) is not int or action["valueWei"] != 0:
        fail("stage3a: only one zero-value DemoMarket creation is permitted")
    if len(action["arguments"]) != 2 or [address(v, "constructor argument") for v in action["arguments"]] != [TOKEN, SIGNER]:
        fail("stage3a: constructor arguments do not match authorization")
    if m["chainId"] != 84532 or address(m["signer"], "signer") != SIGNER or address(m["operator"], "operator") != SIGNER or address(m["token"], "token") != TOKEN:
        fail("stage3a: chain, signer, operator or token mismatch")
    if operational["networks"]["base"]["chainId"] != 84532 or address(operational["roles"]["deployer"], "approved deployer") != SIGNER or address(operational["roles"]["marketOperator"], "approved operator") != SIGNER or address(operational["networks"]["base"]["demoAsset"], "verified token") != TOKEN:
        fail("stage3a: operational binding mismatch")
    approved = operational["stage3AMarketProposal"]
    if approved["broadcastAuthorized"] is not True or approved["status"] != "authorized-preflight-passed-not-broadcast" or approved["proposedCeilingWei"] != str(STAGE3A_LIMIT) or m.get("broadcastAuthorized") is not True or not isinstance(m.get("authorization"), str) or not m["authorization"].strip():
        fail("stage3a: explicit scoped authorization missing")
    if stage1.get("status") != "stage1-both-deployments-verified" or stage2.get("status") != "stage2-deployment-verified-authorization-closed":
        fail("stage3a: prerequisite deployment evidence missing")
    token_receipt = stage1["tokenPreflight"]["receipt"]
    oracle_receipt = stage1["oracle"]["receipt"]
    vault_receipt = stage2["deploymentReceipt"]
    for rec, expected in ((token_receipt, TOKEN), (oracle_receipt, ORACLE), (vault_receipt, VAULT)):
        if not isinstance(rec, dict) or rec.get("status") != "success" or not re.fullmatch(r"0x[0-9a-fA-F]{64}", rec.get("transactionHash", "")) or address(rec.get("actualAddress", rec.get("contractAddress")), "prerequisite") != expected or rec.get("constructorAndCreationBytecodeMatch", rec.get("exactConstructorAndCreationCode")) is not True:
            fail("stage3a: prerequisite receipt evidence invalid")
    if token_receipt.get("runtimeHashMatches") is not True or oracle_receipt.get("runtimeHashWithImmutableMatches") is not True or vault_receipt.get("runtimeHash") != "0x5403b0445d1270d125ae86c25f4a6ca4daefd9ff1169a559e1aeb20c10f943c0":
        fail("stage3a: prerequisite runtime evidence invalid")
    if m.get("stage2Evidence") != "deployments/m4e2.stage2.verified.json" or operational["networks"]["base"]["deploymentReceipts"].get("demoAsset", "").lower() != token_receipt["transactionHash"].lower() or address(operational["networks"]["unichain"]["collateralVault"], "vault") != VAULT:
        fail("stage3a: conflicting prerequisite evidence")
    snapshot = m["snapshot"]
    latest = uint(snapshot["latestNonce"], "latest nonce")
    pending = uint(snapshot["pendingNonce"], "pending nonce")
    if latest != 15 or pending != latest or uint(snapshot["block"], "block") == 0 or not isinstance(snapshot.get("signerBalanceWei"), str) or not snapshot["signerBalanceWei"].isdigit() or int(snapshot["signerBalanceWei"]) < STAGE3A_LIMIT:
        fail("stage3a: unexpected or conflicting nonce evidence")
    predicted = address(m["predictedAddressAtNonce15"], "predicted address")
    if address(cast("compute-address", SIGNER, "--nonce", str(latest)), "computed address") != predicted or m["predictedAddressCodeAtPreflight"] != "0x":
        fail("stage3a: CREATE prediction or empty-code evidence invalid")
    code = artifact["bytecode"]["object"]
    if not isinstance(code, str) or not re.fullmatch(r"0x[0-9a-fA-F]+", code) or cast("keccak", code).lower() != MARKET_CODE_HASH or m["creationCodeHash"].lower() != MARKET_CODE_HASH:
        fail("stage3a: artifact creation code mismatch")
    if m["simulationEvidence"] != {"signerSpecificEstimate": True, "singleCreationScript": True, "source": "deployments/m4e2.stage3a.simulation.json"} or m.get("simulatedCreationCount") != 1:
        fail("stage3a: simulation evidence missing")
    txs = simulation["transactions"]
    if simulation.get("chain") != 84532 or len(txs) != 1:
        fail("stage3a: simulation must contain one Base creation")
    tx = txs[0]
    inner = tx["transaction"]
    expected_input = code.lower() + TOKEN[2:].rjust(64, "0") + SIGNER[2:].rjust(64, "0")
    if tx.get("hash") is not None or tx.get("transactionType") != "CREATE" or tx.get("contractName") != "DemoMarket" or tx.get("exactArtifactMatch") is not True or address(tx.get("contractAddress"), "simulation address") != predicted or [address(v, "simulation argument") for v in tx.get("arguments", [])] != [TOKEN, SIGNER] or address(inner.get("from"), "simulation sender") != SIGNER or inner.get("to") is not None or int(inner.get("value", "-1"), 16) != 0 or inner.get("input", "").lower() != expected_input:
        fail("stage3a: simulation action does not match exact constructor")
    gas = uint(m["forgeScriptBufferedGas"], "gas")
    price = uint(m["maxExecutionGasPriceWei"], "max gas price")
    l1 = uint(m["syntheticL1FeeWei"], "L1 estimate")
    operator = uint(m["operatorFeeEstimateWei"], "operator estimate")
    if gas == 0 or gas != int(inner["gas"], 16) or uint(m["gasEstimate"], "signer estimate") == 0 or price != 15_000_000 or gas * price + l1 + operator > STAGE3A_LIMIT:
        fail("stage3a: simulation or estimated expenditure exceeds ceiling")
    if m["proposedStage3ACeilingsWei"] != {"base": STAGE3A_LIMIT, "unichain": 0, "lasna": 0} or any(type(v) is not int for v in m["proposedStage3ACeilingsWei"].values()):
        fail("stage3a: expenditure authorization mismatch")
    if m["scope"] != {"actions": ["deployMarket"], "participantFundingWei": 0, "providerReserveWei": 0, "tokenIssuance": False, "marketConfiguration": False, "collateralLocking": False, "financialExecution": False} or any(type(m["scope"][k]) is not bool for k in ("tokenIssuance", "marketConfiguration", "collateralLocking", "financialExecution")) or any(type(m["scope"][k]) is not int for k in ("participantFundingWei", "providerReserveWei")):
        fail("stage3a: unsupported expenditure or expanded action scope")
    if m.get("marketReceipt") is not None:
        fail("stage3a: deployment already recorded")
    print("Stage 3A offline record accepted for exactly one DemoMarket creation; not full financial readiness. Recheck RPC state and exact command independently before broadcast.")
    print("Validated action: DeployM4.deployMarket(address,address), " + TOKEN + ", " + SIGNER + "; account=covenant-testnet; chain=84532; value=0")
    print("Validated command: M4_SIGNER=" + SIGNER + " ~/.foundry/bin/forge script script/DeployM4.s.sol:DeployM4 --rpc-url https://base-sepolia-rpc.publicnode.com --sender " + SIGNER + " --sig \"deployMarket(address,address)\" " + TOKEN + " " + SIGNER + " --account covenant-testnet --broadcast --with-gas-price 15000000 --priority-gas-price 1000000 --gas-estimate-multiplier 130")


def run_stage3a(m):
    validate_stage3a(m, load_public(ROOT / "deployments/m4.financial-readiness.proposed.json"),
        load_public(ROOT / "deployments/m4e2.stage1.verified.json"),
        load_public(ROOT / "deployments/m4e2.stage2.verified.json"),
        load_public(ROOT / "deployments/m4e2.stage3a.simulation.json"),
        load_public(ROOT / "out/DemoMarket.sol/DemoMarket.json"))



MARKET = "0x2e1df1c633972b4c8e2d9148484f592a5b48e244"
ATTESTORS = [SIGNER, "0x6f4ae62fee718db67652500807886052e98ea422", "0xac1a3b8c98883e8f1d5e014e547cc0e109ead4c9", "0x1243b643c14e8a916f3cef5474b0e047af0757a0"]
STAGE3B_ARTIFACTS = {
    "CollateralAttestationVerifier": "0x9edd6b48521b7ca536f2e1449b52460e7cdc90c1837cc86c7b5a4694bb138439",
    "DemoAdapter": "0x6fc119647640fbd6e99fb2dd316811de1770b01ef6e1cfd3010400cd58dd484b",
    "DemoDeploymentFactory": "0x3ebd93ec3f7a86e98712420aff177c6f22077c951e0a6ca020cadd6e0c7d5947",
    "TestnetCreditFactory": "0xb644aa597faa6d7fba63fd07749c95981ad16507df9f6791964184c75a603c96",
    "TestnetCreditManager": "0x81063f5e389a5b7371549abf78b01c96f46a20c4e5954881b9ba7338bcb047f9",
    "CreditLiquidityVault": "0x4e5b843d7823c9ed1370950119dce61355a7388c123da4fb767db10bd44b098f",
}


def validate_stage3b(m, operational, stage1, stage2, stage3a, artifacts, trace, broadcast=False):
    if m.get("stageId") != "stage3b" or m.get("status") != "stage3b-preparation-pending-authorization":
        fail("stage3b: incorrect, closed or consumed stage")
    if m.get("chainId") != 84532 or address(m.get("signer"), "signer") != SIGNER or address(operational["roles"]["deployer"], "approved signer") != SIGNER:
        fail("stage3b: chain or signer mismatch")
    if address(operational["roles"]["governance"], "governance") != SIGNER or address(operational["roles"]["emergencyAuthority"], "emergency") != SIGNER or [address(v, "attestor") for v in operational["roles"]["attestors"]] != ATTESTORS or len(set(ATTESTORS)) != 4 or operational["governance"]["threshold"] != 3:
        fail("stage3b: governance or attestor configuration mismatch")
    expected_dependencies = {"token": TOKEN, "oracle": ORACLE, "market": MARKET, "sourceVault": VAULT}
    if set(m["actualDependencies"]) != set(expected_dependencies) or any(address(m["actualDependencies"][k], k) != v for k, v in expected_dependencies.items()):
        fail("stage3b: dependency mismatch")
    if stage1.get("status") != "stage1-both-deployments-verified" or stage2.get("status") != "stage2-deployment-verified-authorization-closed" or stage3a.get("status") != "stage3a-market-verified-authorization-closed" or m.get("stage3aEvidence") != "deployments/m4e2.stage3a.verified.json":
        fail("stage3b: prerequisite evidence missing")
    for rec, expected in ((stage1["tokenPreflight"]["receipt"],TOKEN),(stage1["oracle"]["receipt"],ORACLE),(stage2["deploymentReceipt"],VAULT),(stage3a["marketReceipt"],MARKET)):
        if not isinstance(rec, dict) or rec.get("status") != "success" or not re.fullmatch(r"0x[0-9a-fA-F]{64}", rec.get("transactionHash", "")) or address(rec.get("actualAddress", rec.get("contractAddress")), "prerequisite") != expected or rec.get("constructorAndCreationBytecodeMatch", rec.get("exactConstructorAndCreationCode")) is not True:
            fail("stage3b: invalid prerequisite receipt")
    market_receipt = stage3a["marketReceipt"]
    if market_receipt.get("runtimeHash") != "0x8eedb99eb7ed89d9b77469ab149c4a8ca8dd671df541801aa9c13454b50eb836" or address(market_receipt.get("token"), "market token") != TOKEN or address(market_receipt.get("operator"), "market operator") != SIGNER or address(operational["networks"]["base"]["market"], "recorded market") != MARKET:
        fail("stage3b: market binding or runtime evidence mismatch")
    snapshot = m["snapshot"]
    if uint(snapshot["latestNonce"], "latest nonce") != 16 or uint(snapshot["pendingNonce"], "pending nonce") != 16 or uint(snapshot["block"], "block") == 0:
        fail("stage3b: unexpected or pending signer nonce")
    if not isinstance(snapshot.get("balanceWei"), str) or not snapshot["balanceWei"].isdigit():
        fail("stage3b: invalid signer balance evidence")
    addrs = m["conditionalAddresses"]
    names = ("verifierNonce16", "adapterNonce17", "outerFactoryNonce18", "nestedFactory", "manager", "liquidityVault")
    if set(addrs) != set(names) or set(m["codeChecks"]) != set(names) or any(m["codeChecks"][k] != "0x" for k in names):
        fail("stage3b: missing code or prediction checks")
    for k, nonce in (("verifierNonce16",16),("adapterNonce17",17),("outerFactoryNonce18",18)):
        if address(addrs[k], k) != address(cast("compute-address", SIGNER, "--nonce", str(nonce)), k):
            fail("stage3b: incorrect top-level CREATE prediction")
    for child, parent, nonce in (("nestedFactory","outerFactoryNonce18",1),("manager","nestedFactory",1),("liquidityVault","nestedFactory",2)):
        if address(addrs[child], child) != address(cast("compute-address", addrs[parent], "--nonce", str(nonce)), child):
            fail("stage3b: incorrect nested CREATE prediction")
    expected_actions = [
        {"contract":"CollateralAttestationVerifier","signature":"deployVerifier(address,address,address,address,address[4])","nonce":16,"address":addrs["verifierNonce16"],"arguments":[VAULT,addrs["manager"],SIGNER,SIGNER,ATTESTORS],"valueWei":0},
        {"contract":"DemoAdapter","signature":"deployAdapter(address,address,address)","nonce":17,"address":addrs["adapterNonce17"],"arguments":[TOKEN,MARKET,addrs["manager"]],"valueWei":0},
        {"contract":"DemoDeploymentFactory","signature":"deployFactory(address,address,address,address,address,address)","nonce":18,"address":addrs["outerFactoryNonce18"],"arguments":[SIGNER,TOKEN,addrs["verifierNonce16"],ORACLE,addrs["adapterNonce17"],addrs["outerFactoryNonce18"]],"valueWei":0},
    ]
    def lower_tree(v):
        if isinstance(v, str): return v.lower()
        if isinstance(v, list): return [lower_tree(x) for x in v]
        if isinstance(v, dict): return {k:lower_tree(x) for k,x in v.items()}
        return v
    if lower_tree(m["orderedActions"]) != lower_tree(expected_actions) or any(type(a["nonce"]) is not int or type(a["valueWei"]) is not int for a in m["orderedActions"]):
        fail("stage3b: action order, nonce, constructor or manager binding mismatch")
    if m["scope"] != {"actions":["deployVerifier","deployAdapter","deployFactory"],"unichainWei":0,"lasnaWei":0,"participantFundingWei":0,"providerReserveWei":0,"tokenIssuance":False,"marketConfiguration":False,"collateralLocking":False,"financialExecution":False,"callbackConfiguration":False} or any(type(m["scope"][k]) is not bool for k in ("tokenIssuance","marketConfiguration","collateralLocking","financialExecution","callbackConfiguration")) or any(type(m["scope"][k]) is not int for k in ("unichainWei","lasnaWei","participantFundingWei","providerReserveWei")):
        fail("stage3b: additional action or funding not allowed")
    if m["artifactHashes"] != STAGE3B_ARTIFACTS or set(artifacts) != set(STAGE3B_ARTIFACTS):
        fail("stage3b: artifact inventory mismatch")
    for k,h in STAGE3B_ARTIFACTS.items():
        code = artifacts[k]["bytecode"]["object"]
        if cast("keccak", code).lower() != h: fail("stage3b: artifact bytecode mismatch")
    fork=m["forkSimulation"]
    if fork.get("result") != "pass" or fork.get("test") != "testStage3BRemainingSequenceOnFork" or fork.get("trace") != "deployments/m4e2.stage3b.fork-trace.txt" or fork.get("source") != "docs/M4E2_STAGE3B_FORK_HARNESS.txt" or "[PASS] testStage3BRemainingSequenceOnFork()" not in trace:
        fail("stage3b: complete fork simulation evidence missing")
    trace_names={"CollateralAttestationVerifier":"verifierNonce16","DemoAdapter":"adapterNonce17","DemoDeploymentFactory":"outerFactoryNonce18","TestnetCreditFactory":"nestedFactory","TestnetCreditManager":"manager","CreditLiquidityVault":"liquidityVault"}
    if set(m["runtimeHashes"]) != set(trace_names): fail("stage3b: runtime evidence incomplete")
    for name,key in trace_names.items():
        if ("new " + name + "@" + addrs[key]).lower() not in trace.lower() or not re.fullmatch(r"0x[0-9a-fA-F]{64}",m["runtimeHashes"][name]) or not any(m["runtimeHashes"][name].lower() in line.lower() and addrs[key].lower() in line.lower() and "emit RuntimeHash(" in line for line in trace.splitlines()):
            fail("stage3b: fork creation or runtime evidence mismatch")
    lim=m["limits"]; aggregate=uint(lim["aggregateWei"],"aggregate limit"); caps=lim["perTransactionWei"]; price=uint(lim["maxExecutionPriceWei"],"max price")
    if aggregate == 0 or int(snapshot["balanceWei"]) < aggregate or len(caps)!=3 or any(uint(v,"transaction limit")==0 for v in caps) or sum(caps)>aggregate or price!=15_000_000 or m["candidateCeilingWei"] != str(aggregate):
        fail("stage3b: invalid or unfunded expenditure envelope")
    estimates=m["estimates"]; total=0
    for i,k in enumerate(("verifier","adapter","factory")):
        e=estimates[k];gas=e["assumedGasLimit"] if k=="factory" else e["bufferedGasAssumption"]
        if type(gas) is not int or gas<=0 or not isinstance(e["syntheticL1Wei"],str) or not e["syntheticL1Wei"].isdigit() or not isinstance(e["operatorFeeWei"],str) or not e["operatorFeeWei"].isdigit(): fail("stage3b: itemized estimate invalid")
        if k != "factory" and (type(e["ethEstimateGas"]) is not int or e["ethEstimateGas"]<=0 or gas < e["ethEstimateGas"]): fail("stage3b: live constructor estimate missing or gas limit too low")
        if k == "factory" and (e["ethEstimateGas"] is not None or type(e["forkConstructorTraceGas"]) is not int or e["forkConstructorTraceGas"]<=0 or gas < e["forkConstructorTraceGas"]): fail("stage3b: factory assumption evidence invalid")
        cost=gas*price+int(e["syntheticL1Wei"])+int(e["operatorFeeWei"]);total+=cost
        if cost>caps[i]: fail("stage3b: per-transaction estimate exceeds limit")
    if total>aggregate or estimates["illustrativeTotalWei"] != str(total): fail("stage3b: aggregate estimate exceeds limit")
    auth=m["authorization"]
    if set(auth) != {"approved","consumed","evidence","approvedAggregateWei","approvedPerTransactionWei"} or type(auth["approved"]) is not bool or auth["consumed"] is not False: fail("stage3b: invalid or consumed authorization")
    if broadcast and (auth["approved"] is not True or m.get("broadcastAuthorized") is not True or m.get("ceilingApproved") is not True or not isinstance(auth["evidence"],str) or not auth["evidence"].strip() or type(auth["approvedAggregateWei"]) is not int or auth["approvedAggregateWei"] != aggregate or auth["approvedPerTransactionWei"] != caps or any(type(v) is not int for v in auth["approvedPerTransactionWei"])):
        fail("stage3b: explicit sequence authorization and ceilings required")
    print("Stage 3B offline preparation record accepted; " + ("authorization record present" if broadcast else "preparation only; no broadcast authorization conferred") + "; not full financial readiness. Refresh RPC state before each transaction.")


def run_stage3b(m, broadcast):
    artifacts={n:load_public(ROOT / "out" / (n + ".sol") / (n + ".json")) for n in STAGE3B_ARTIFACTS}
    trace=(ROOT / "deployments/m4e2.stage3b.fork-trace.txt").read_text(encoding="utf-8")
    validate_stage3b(m,load_public(ROOT / "deployments/m4.financial-readiness.proposed.json"),load_public(ROOT / "deployments/m4e2.stage1.verified.json"),load_public(ROOT / "deployments/m4e2.stage2.verified.json"),load_public(ROOT / "deployments/m4e2.stage3a.verified.json"),artifacts,trace,broadcast)

STAGE4_HASHES = {
    'RiskSignalRegistry':'0xa78b90f6d6f8cc00536df086123e093e988b10091df75b5985c7dba232a57523',
    'FinancialReactive':'0x5c92ff868339c6907ec8a743935dcc7a64b9b050e35909f79572667b989f1959',
    'FinancialCallbackReceiver':'0xda3d7f5bd0ee71f7f17fa0aa64b70382fe262cea4cda23e9a4ecf2b6f2f8a914',
}

def validate_stage4(m, prior, artifacts, trace, broadcast=False):
    """Offline fixed deployment scope; live state and approval authenticity are external gates."""
    if m.get('stageId') != 'stage4' or m.get('status') != 'stage4-preparation': fail('stage4: wrong or closed stage')
    if set(m) != {'stageId','status','signer','prerequisite','base','lasna','scope','artifactHashes','dependencies','predictedCodeEmpty','evidence','authorization'}: fail('stage4: unrecognized action or configuration')
    if set(m['base']) != {'chainId','nonce','pendingNonce','balanceWei','registry','receiver','registryGas','receiverGasAssumption','gasPriceCapWei','registryL1Wei','receiverL1Wei','registryOperatorWei','receiverOperatorWei','perTransactionWei','ceilingWei'} or set(m['lasna']) != {'chainId','nonce','pendingNonce','balanceWei','reactive','gasLimit','gasPriceCapWei','ceilingWei'}: fail('stage4: unrecognized chain configuration')
    if address(m.get('signer'),'signer') != SIGNER or m.get('prerequisite') != 'deployments/m4e2.stage3b.verified.json': fail('stage4: signer or prerequisite mismatch')
    if prior.get('status') != 'stage3b-verified-authorization-closed' or prior.get('authorization',{}).get('consumed') is not True or prior.get('factoryDeployment',{}).get('transactionHash') != '0x2353170d451d0e127fc923389cbb34e26a34786ab1183480de792c2c1eaec3e2': fail('stage4: verified prerequisite missing')
    if m.get('scope') != ['deployRegistry','deployReactive','deployReceiver'] or m.get('predictedCodeEmpty') is not True: fail('stage4: scope or predicted code mismatch')
    dep=m['dependencies']; manager='0xf3eb9c4bdd0cb5b538c8b9ccb6b81a7898798e81'
    if set(dep) != {'manager','market'} or address(dep['manager'],'manager')!=manager or address(dep['market'],'market')!=MARKET or address(prior['conditionalAddresses']['manager'],'prior manager')!=manager: fail('stage4: dependency mismatch')
    b=m['base']; l=m['lasna']
    if b['chainId']!=84532 or l['chainId']!=5318007 or b['nonce']!=19 or b['pendingNonce']!=19 or l['nonce']!=7 or l['pendingNonce']!=7: fail('stage4: chain or nonce mismatch')
    for value,nonce in ((b['registry'],19),(b['receiver'],20),(l['reactive'],7)):
        if address(value,'prediction')!=address(cast('compute-address',SIGNER,'--nonce',str(nonce)),'calculated'): fail('stage4: incorrect CREATE prediction')
    if m.get('artifactHashes')!=STAGE4_HASHES or set(artifacts)!=set(STAGE4_HASHES): fail('stage4: artifact inventory mismatch')
    for name,want in STAGE4_HASHES.items():
        if cast('keccak',artifacts[name]['bytecode']['object']).lower()!=want: fail('stage4: creation bytecode mismatch')
    e=m['evidence']
    if e != {'baseFork':'deployments/m4e2.stage4.base-fork-trace.txt','baseForkTest':'testSequenceStage4Base','registryLiveSimulation':True,'reactiveLiveSimulation':True,'receiverLiveSimulation':False}: fail('stage4: simulation evidence mismatch')
    if '[PASS] testSequenceStage4Base()' not in trace or ('new RiskSignalRegistry@'+b['registry']).lower() not in trace.lower() or ('new FinancialCallbackReceiver@'+b['receiver']).lower() not in trace.lower(): fail('stage4: base fork trace mismatch')
    if b['gasPriceCapWei']!=15000000 or l['gasPriceCapWei']!=200000000001: fail('stage4: fee assumptions changed')
    if type(b['registryGas']) is not int or b['registryGas'] < 850808 or type(b['receiverGasAssumption']) is not int or b['receiverGasAssumption'] < 1135346 or type(l['gasLimit']) is not int or l['gasLimit'] < 1609520: fail('stage4: gas evidence understated')
    for field in ('registryL1Wei','receiverL1Wei','registryOperatorWei','receiverOperatorWei'):
        if not isinstance(b[field],str) or not b[field].isdigit(): fail('stage4: invalid fee evidence')
    gas=[uint(b['registryGas'],'registry gas'),uint(b['receiverGasAssumption'],'receiver gas')]; caps=b['perTransactionWei']
    if len(caps)!=2 or any(uint(x,'cap')==0 for x in caps) or sum(caps)>uint(b['ceilingWei'],'base ceiling') or int(b['balanceWei'])<b['ceilingWei'] or int(l['balanceWei'])<uint(l['ceilingWei'],'lasna ceiling'): fail('stage4: unfunded envelope')
    if any(gas[i]*b['gasPriceCapWei']+int(b[('registryL1Wei','receiverL1Wei')[i]])+int(b[('registryOperatorWei','receiverOperatorWei')[i]])>caps[i] for i in range(2)) or uint(l['gasLimit'],'lasna gas')*l['gasPriceCapWei']>l['ceilingWei']: fail('stage4: estimate exceeds ceiling')
    a=m['authorization']
    if set(a)!={'approved','consumed','evidence','baseAggregateWei','basePerTransactionWei','lasnaAggregateWei'} or type(a['approved']) is not bool or a['consumed'] is not False: fail('stage4: invalid or consumed authorization')
    if broadcast and (a['approved'] is not True or not isinstance(a['evidence'],str) or not a['evidence'].strip() or a['baseAggregateWei']!=b['ceilingWei'] or a['basePerTransactionWei']!=caps or a['lasnaAggregateWei']!=l['ceilingWei']): fail('stage4: scoped authorization and limits required')
    print('Stage 4 offline '+('authorization recorded' if broadcast else 'preparation only; no authorization')+'; actual-state receiver simulation, callback configuration and full financial readiness remain separate gates.')


STAGE5_BINDINGS = {
    "lasnaSystem": "0x8888888888888888888888888888888888888888",
    "baseProxy": "0x476f44b11f5c942c58f4c8e3d0300e5710743585",
    "reactive": "0x50f06f109762f5100678f3ee48b01bd08fcef167",
    "registry": "0xddac9a747cbd7108709ca23445d3af175eedf5e8",
    "manager": "0xf3eb9c4bdd0cb5b538c8b9ccb6b81a7898798e81",
    "receiver": "0x857b0cc84742b24458fa7632fc70af7c478e54ae",
}


def validate_stage5(m, stage4, broadcast=False, verify=False):
    """Offline Stage 5 lifecycle check; scope remains exactly three fixed transactions."""
    if broadcast and verify:
        fail("stage5: broadcast and completed-record verification are mutually exclusive")
    mode = "verify" if verify else "broadcast" if broadcast else "plan"
    expected_status = {
        "plan": "stage5-preparation-pending-authorization",
        "broadcast": "stage5-authorized-pending-broadcast",
        "verify": "stage5-completed-verified-authorization-closed",
    }[mode]
    if m.get("stageId") != "stage5":
        fail("stage5: wrong stage")
    if m.get("status") == "stage5-completed-verified-authorization-closed" and mode != "verify":
        fail("stage5: closed Stage 5 authorization cannot authorize further transactions")
    if m.get("status") != expected_status:
        fail(f"stage5: {mode} requires status {expected_status}")
    if set(m) != {
        "stageId", "status", "prerequisite", "signer", "bindings", "candidate", "sequence",
        "scope", "evidence", "reserves", "ceilings", "snapshot", "verification", "authorization",
    }:
        fail("stage5: unrecognized configuration field")
    if m.get("prerequisite") != "deployments/m4e2.stage4.verified.json":
        fail("stage5: prerequisite evidence mismatch")
    if stage4.get("status") != "stage4-all-deployments-verified-authorization-closed" or stage4.get("authorization", {}).get("consumed") is not True:
        fail("stage5: verified closed Stage 4 prerequisite missing")
    if address(m.get("signer"), "signer") != SIGNER:
        fail("stage5: signer mismatch")

    b = m["bindings"]
    if set(b) != set(STAGE5_BINDINGS) or any(address(b[k], k) != v for k, v in STAGE5_BINDINGS.items()):
        fail("stage5: provider or deployed contract binding mismatch")
    b = {key: address(value, key) for key, value in b.items()}
    if address(stage4["registry"]["address"], "stage4 registry") != b["registry"] or address(stage4["reactive"]["address"], "stage4 reactive") != b["reactive"] or address(stage4["receiver"]["address"], "stage4 receiver") != b["receiver"] or address(stage4["registry"]["manager"], "stage4 manager") != b["manager"]:
        fail("stage5: binding disagrees with verified Stage 4 evidence")

    c = m["candidate"]
    if set(c) != {"callbackGas", "callbackGasStatus", "providerRange"}:
        fail("stage5: invalid candidate schema")
    gas = uint(c["callbackGas"], "candidate callback gas")
    if gas != 1_000_000 or not 1_000_000 <= gas <= 3_000_000 or c["callbackGasStatus"] not in ("candidate-not-approved", "approved"):
        fail("stage5: callback gas is not the exact reviewed candidate or has an unrecognized approval status")
    if c["providerRange"] != {"documentedMinimum": 100_000, "documentedMaximum": None, "observedForwardedGas": 834_479}:
        fail("stage5: provider callback range evidence mismatch")

    if m["scope"] != {
        "actions": ["depositReactiveReserve", "depositReceiverReserve", "configureFinancialRoute"],
        "tokenIssuance": False, "agreementActivation": False, "collateralLock": False,
        "managerExecution": False, "callbackDelivery": False, "collateralRelease": False,
    }:
        fail("stage5: unexpected financial operation in scope")

    expected_sequence = [
        {"order": 1, "chainId": 5318007, "contract": "SystemContract", "signature": "depositTo(address)", "target": b["lasnaSystem"], "valueWei": None, "arguments": [b["reactive"]], "estimatedGas": None},
        {"order": 2, "chainId": 84532, "contract": "CallbackProxy", "signature": "depositTo(address)", "target": b["baseProxy"], "valueWei": None, "arguments": [b["receiver"]], "estimatedGas": None},
        {"order": 3, "chainId": 5318007, "contract": "FinancialReactive", "signature": "configure(address,address,address,uint64)", "target": b["reactive"], "valueWei": 0, "arguments": [b["registry"], b["manager"], b["receiver"], gas], "estimatedGas": None},
    ]
    seq = m["sequence"]
    if not isinstance(seq, list) or len(seq) != 3:
        fail("stage5: exactly three operational transactions required")
    for i, (item, want) in enumerate(zip(seq, expected_sequence)):
        if not isinstance(item, dict) or set(item) != set(want):
            fail("stage5: unrecognized transaction field")
        normalized = dict(item)
        normalized["target"] = address(item["target"], "transaction target")
        normalized["arguments"] = [address(arg, "transaction argument") if isinstance(arg, str) else arg for arg in item["arguments"]]
        if any(normalized[k] != v for k, v in want.items() if v is not None):
            fail("stage5: incorrect configuration sequence, chain, contract or arguments")
        if i == 0 and (uint(item["valueWei"], "reactive reserve") <= 0 or item["estimatedGas"] < 52_188):
            fail("stage5: reactive reserve simulation missing")
        if i == 1 and (uint(item["valueWei"], "receiver reserve") <= 0 or item["estimatedGas"] < 52_678):
            fail("stage5: receiver reserve simulation missing")
        if i == 2 and item["estimatedGas"] < 106_079:
            fail("stage5: configuration simulation missing")

    reserves = m["reserves"]
    if set(reserves) != {"lasnaReserveWei", "baseReserveWei"} or any(uint(reserves[k], k) <= 0 for k in reserves):
        fail("stage5: positive separate provider reserves required")
    if reserves["lasnaReserveWei"] != seq[0]["valueWei"] or reserves["baseReserveWei"] != seq[1]["valueWei"]:
        fail("stage5: reserve amounts disagree with transaction sequence")

    ceilings = m["ceilings"]
    if set(ceilings) != {"baseWei", "lasnaWei", "unichainWei", "perTransactionWei"}:
        fail("stage5: expenditure ceiling schema mismatch")
    if ceilings["unichainWei"] != 0 or any(uint(ceilings[k], k) <= 0 for k in ("baseWei", "lasnaWei")):
        fail("stage5: missing or unexpected network expenditure ceiling")
    caps = ceilings["perTransactionWei"]
    if set(caps) != {"depositReactiveReserve", "depositReceiverReserve", "configureFinancialRoute"} or any(uint(v, "transaction ceiling") <= 0 for v in caps.values()):
        fail("stage5: per-transaction ceilings missing")
    if uint(caps["depositReactiveReserve"], "lasna reserve+fee cap") + uint(caps["configureFinancialRoute"], "configure cap") != uint(ceilings["lasnaWei"], "lasna ceiling") or caps["depositReceiverReserve"] != ceilings["baseWei"]:
        fail("stage5: per-transaction ceilings do not aggregate to network ceilings")
    for key, item, cap in (("depositReactiveReserve", seq[0], caps["depositReactiveReserve"]), ("depositReceiverReserve", seq[1], caps["depositReceiverReserve"]), ("configureFinancialRoute", seq[2], caps["configureFinancialRoute"])):
        price = 200_000_000_001 if item["chainId"] == 5318007 else 15_000_000
        if item["estimatedGas"] * price + item["valueWei"] > uint(cap, key):
            fail("stage5: " + key + " estimate exceeds approved-execution envelope")

    e = m["evidence"]
    if set(e) != {"providerDocs", "proxyImplementation", "implementationHash", "proxyParameters", "forkTrace", "forkHarness", "transportEvidence", "measurements", "instrumentedNote"}:
        fail("stage5: evidence inventory mismatch")
    if "dev.reactive.network/economy" not in e["providerDocs"] or "CallbackProxy.sol" not in e["proxyImplementation"]:
        fail("stage5: official provider evidence missing")
    if e["proxyParameters"] != {"coefficient": 1100, "extraGas": 80000, "maxChargeGas": 50000, "calldataGasPerByte": 16}:
        fail("stage5: live proxy parameters disagree with reviewed implementation")
    if set(e["implementationHash"]) != {"implementation", "codeHash"} or address(e["implementationHash"]["implementation"], "implementation") != "0x49e4ac6954e39c006b0a31955a26a9655c7ce059" or not re.fullmatch(r"0x[0-9a-fA-F]{64}", e["implementationHash"]["codeHash"]):
        fail("stage5: proxy implementation evidence mismatch")
    if e["forkTrace"] != "deployments/m4e2.stage5.proxy-fork-trace.txt" or e["forkHarness"] != "docs/M4E2_STAGE5_PROXY_FORK_HARNESS.txt" or e["transportEvidence"] != "deployments/transport.stage5.verified.json":
        fail("stage5: fork or transport evidence reference mismatch")
    if e["measurements"] != {"failureGas": 276_194, "successGas": 702_575, "duplicateGas": 98_336, "callGasArgument": 834_479, "receiverExecutionGas": {"failure": 207_213, "success": 635_819, "duplicate": 31_569}}:
        fail("stage5: reproduced fork measurements missing or altered")
    if "instrument" not in e["instrumentedNote"].lower() or "path" not in e["instrumentedNote"].lower():
        fail("stage5: instrumented-path disclosure missing")

    snap = m["snapshot"]
    if set(snap) != {"base", "lasna", "unichain", "refreshedAt"} or not isinstance(snap["refreshedAt"], str) or not snap["refreshedAt"].strip():
        fail("stage5: refreshed public snapshot missing")
    for key, chain, nonce in (("base", 84532, stage4["baseLatestPendingNonce"][0]), ("lasna", 5318007, stage4["lasnaLatestPendingNonce"][0]), ("unichain", 1301, 5)):
        s = snap[key]
        if set(s) != {"chainId", "block", "nonceLatest", "noncePending", "balanceWei", "gasPriceWei"} or s["chainId"] != chain:
            fail("stage5: invalid " + key + " snapshot")
        if uint(s["nonceLatest"], "latest nonce") < nonce or uint(s["noncePending"], "pending nonce") != s["nonceLatest"] or uint(s["block"], "block") == 0 or uint(s["gasPriceWei"], "gas price") == 0 or not isinstance(s["balanceWei"], str) or not s["balanceWei"].isdigit():
            fail("stage5: " + key + " nonce, balance or fee observation invalid")
    if int(snap["lasna"]["balanceWei"]) < uint(ceilings["lasnaWei"], "lasna ceiling") or int(snap["base"]["balanceWei"]) < uint(ceilings["baseWei"], "base ceiling"):
        fail("stage5: signer balance does not cover ceiling")

    v = m["verification"]
    if set(v) != {"reservesVerifiedBeforeConfigure", "reserveReceipts", "configurationReceipt", "subscriptionVerified", "postConfigurationStateVerified"}:
        fail("stage5: verification gate schema mismatch")
    if type(v["reservesVerifiedBeforeConfigure"]) is not bool or type(v["subscriptionVerified"]) is not bool or type(v["postConfigurationStateVerified"]) is not bool or not isinstance(v["reserveReceipts"], list) or len(v["reserveReceipts"]) != 2:
        fail("stage5: verification gate malformed")
    if not all(r is None or re.fullmatch(r"0x[0-9a-fA-F]{64}", r) for r in v["reserveReceipts"]) or (v["configurationReceipt"] is not None and not re.fullmatch(r"0x[0-9a-fA-F]{64}", v["configurationReceipt"])):
        fail("stage5: receipt evidence malformed")

    a = m["authorization"]
    if set(a) != {"approved", "consumed", "evidence", "callbackGas", "reserves", "ceilings", "sequence"}:
        fail("stage5: authorization schema mismatch")
    expected_consumed = mode == "verify"
    if type(a["approved"]) is not bool or a["consumed"] is not expected_consumed:
        fail(f"stage5: invalid authorization lifecycle for {mode}")
    if mode in ("plan", "broadcast") and a["approved"] is not (mode == "broadcast"):
        fail(f"stage5: {mode} authorization state mismatch")
    if mode == "verify" and a["approved"] is not True:
        fail("stage5: completed record must retain its Stage 5 approval")
    if a["approved"] and (not isinstance(a["evidence"], str) or not a["evidence"].strip()):
        fail("stage5: Stage 5-specific authorization evidence required")
    if a["approved"] and "stage4" in re.sub(r"[^a-z0-9]", "", a["evidence"].lower()):
        fail("stage5: closed Stage 4 authorization cannot authorize Stage 5")
    if a["approved"] and (a["callbackGas"] != gas or a["reserves"] != reserves or a["ceilings"] != ceilings or a["sequence"] != seq):
        fail("stage5: authorization does not match the exact reviewed configuration")
    if not a["approved"] and any(a[key] is not None for key in ("evidence", "callbackGas", "reserves", "ceilings", "sequence")):
        fail("stage5: unapproved authorization cannot carry configuration evidence")
    if mode == "verify" and ("closed" not in a["evidence"].lower() or "consumed" not in a["evidence"].lower()):
        fail("stage5: completed record must state authorization closure")

    if mode == "plan":
        if (
            v["reservesVerifiedBeforeConfigure"] is not False
            or any(r is not None for r in v["reserveReceipts"])
            or v["configurationReceipt"] is not None
            or v["subscriptionVerified"]
            or v["postConfigurationStateVerified"]
        ):
            fail("stage5: preparation record cannot carry execution evidence")
    elif mode == "broadcast":
        if a["approved"] is not True:
            fail("stage5: missing Stage 5 broadcast authorization")
        if c["callbackGasStatus"] != "approved" or a["callbackGas"] != gas:
            fail("stage5: unapproved callback gas")
        if a["reserves"] != reserves or a["ceilings"] != ceilings or a["sequence"] != seq:
            fail("stage5: unapproved reserves, ceilings or sequence")
        if not v["reservesVerifiedBeforeConfigure"] or any(r is None for r in v["reserveReceipts"]):
            fail("stage5: configuration before required reserve verification")
        if v["configurationReceipt"] is not None or v["subscriptionVerified"] or v["postConfigurationStateVerified"]:
            fail("stage5: broadcast authorization cannot carry completed configuration evidence; use closed-record verification")
    else:
        if (
            not v["reservesVerifiedBeforeConfigure"]
            or any(r is None for r in v["reserveReceipts"])
            or v["configurationReceipt"] is None
            or not v["subscriptionVerified"]
            or not v["postConfigurationStateVerified"]
        ):
            fail("stage5: completed verification evidence incomplete")

    if mode == "verify":
        detail = "completed verification record accepted; authorization is consumed and closed"
    elif mode == "broadcast":
        detail = "authorization record accepted; no broadcast is performed by this validator"
    elif a["approved"]:
        detail = "scoped funding authorization accepted; configure remains gated on verified reserve receipts"
    else:
        detail = "preparation accepted; candidate parameters are unapproved"
    print("Stage 5 offline " + detail + ". Live delivery, source finality and financial execution remain separate gates.")


STAGE6_SIGNER = "0xb108b6f40e5aefdc8475b053be4248c53ef07b0f"
STAGE6_LENDER = "0x7345d4b839b6567525268dc89d12301eb86ef6f6"
STAGE6_BORROWER = "0x18cd37c55cdc0f4e948aaaefc68b23f4a327a295"
STAGE6_TOKEN = "0xc8013185d548990956b9b0cf4bee55c3be3df3e9"
STAGE6_VAULT = "0x87b3e5ca30c3ccdd6182539ffff004dba47f3865"
STAGE6_MANAGER = "0xf3eb9c4bdd0cb5b538c8b9ccb6b81a7898798e81"
STAGE6_VERIFIER = "0x62932522ad51c7674efdc6eeed9ff34d2cc9c8bb"
STAGE6_COLLATERAL = "0x21ab80a429b48cc4dfbe35308096930472f56954"
STAGE6_ORACLE = "0xebc6b76b9ca1da2934d89e43bd72ef0ba9258680"
STAGE6_MARKET = "0x2e1df1c633972b4c8e2d9148484f592a5b48e244"
STAGE6_ADAPTER = "0x4505adc907a4706b46502f2a2120320eea45d214"
STAGE6_ATTESTORS = [
    STAGE6_SIGNER,
    "0x6f4ae62fee718db67652500807886052e98ea422",
    "0xac1a3b8c98883e8f1d5e014e547cc0e109ead4c9",
    "0x1243b643c14e8a916f3cef5474b0e047af0757a0",
]
STAGE6_STATUS = {
    "plan": "stage6-preparation-pending-authorization",
    "broadcast": "stage6-authorized-pending-broadcast",
    "verify": "stage6-completed-verified-authorization-closed",
}
STAGE6_BINDINGS = {
    "signer": STAGE6_SIGNER,
    "accountLabel": "covenant-testnet",
    "tokenAuthority": STAGE6_SIGNER,
    "oracleOperator": STAGE6_SIGNER,
    "marketOperator": STAGE6_SIGNER,
    "binder": STAGE6_SIGNER,
    "lender": STAGE6_LENDER,
    "borrower": STAGE6_BORROWER,
    "demoToken": STAGE6_TOKEN,
    "baseVault": STAGE6_VAULT,
    "manager": STAGE6_MANAGER,
    "attestationVerifier": STAGE6_VERIFIER,
    "collateralVault": STAGE6_COLLATERAL,
    "oracle": STAGE6_ORACLE,
    "market": STAGE6_MARKET,
    "adapter": STAGE6_ADAPTER,
    "lasnaSystem": "0x8888888888888888888888888888888888888888",
    "callbackProxy": "0x476f44b11f5c942c58f4c8e3d0300e5710743585",
    "reactive": "0x50f06f109762f5100678f3ee48b01bd08fcef167",
    "registry": "0xddac9a747cbd7108709ca23445d3af175eedf5e8",
    "receiver": "0x857b0cc84742b24458fa7632fc70af7c478e54ae",
    "attestors": STAGE6_ATTESTORS,
    "attestationThreshold": 3,
}
STAGE6_STAGE5_STATE = {
    "observedAtUTC": "2026-11-29T07:49:42Z",
    "reactiveActive": True,
    "callbackGas": 1_000_000,
    "callbackGasStatus": "approved",
    "lasnaReserveWei": 750_000_000_000_000_000,
    "baseReserveWei": 120_000_000_000_000,
    "providerDebtsZero": True,
    "subscriptionMatches": 1,
    "registry": "0xddac9a747cbd7108709ca23445d3af175eedf5e8",
    "manager": STAGE6_MANAGER,
    "receiver": "0x857b0cc84742b24458fa7632fc70af7c478e54ae",
    "lifetimePrincipalCreatedWei": 0,
    "demoLifetimeLimitWei": 300_000_000,
    "intendedDrawWei": 200_000_000,
    "tokenTotalSupplyWei": 0,
    "vaultFreeWei": 0,
    "vaultReservedWei": 0,
    "collateralLockedWei": 0,
    "marketBorrowerDebtWei": 0,
}
STAGE6_CEILINGS = [
    163_169_429_554_656, 53_169_429_554_656, 1_053_924_782_876_312,
    4_354_429_554_656, 4_354_429_554_656, 3_904_429_554_656,
    4_354_429_554_656, 14_389_655_579_708, 4_291_103_825_220,
    4_176_530_247_632, 1_004_206_530_247_632, 12_282_618_408_760,
    4_291_103_825_220, 5_791_103_825_220, 4_168_635_856_792,
    4_168_635_856_792,
]
STAGE6_BASE_OUTLAY = 255_749_815_991_408
STAGE6_UNICHAIN_OUTLAY = 1_058_101_313_123_944
STAGE6_ROOT_TOTAL = 1_313_851_129_115_352
STAGE6_LENDER_GAS = 26_939_618_514_240
STAGE6_UNICHAIN_BORROWER_GAS = 4_206_530_247_632
STAGE6_FUTURE_APPROVE = 3_718_635_856_792
STAGE6_FUTURE_REPAY = 5_668_635_856_792
STAGE6_FUTURE_TOTAL = 9_387_271_713_584
STAGE6_FUTURE_HEADROOM = 40_612_728_286_416
STAGE6_TERMS_ORDER = [
    "borrower", "lender", "collateralVault", "collateralChainId", "lotId",
    "collateralAmount", "market", "debtor", "policy", "cap",
    "autonomousRepayment", "maxHealth", "borrowerNonce", "lenderNonce",
    "consentDeadline", "drawDeadline", "maturity", "grace", "ltvBps",
]
STAGE6_ATTESTATION_ORDER = [
    "sourceChainId", "sourceVault", "destinationChainId", "destinationVerifier",
    "destinationManager", "sourceBlockNumber", "sourceBlockHash", "sourceTxHash",
    "sourceLogIndex", "agreementId", "lotId", "borrower", "collateralAmount",
    "termsHash", "signerEpoch", "policyVersion", "expiresAt",
]
STAGE6_LOT_RULE = 'keccak256(abi.encode("LOT_V1",1301,collateralVault,agreementId))'
STAGE6_TERMS_HASH_RULE = "keccak256(abi.encode(TERMS_TYPEHASH, terms with lotId normalized to zero))"
STAGE6_DIGEST_RULE = "keccak256(0x1901 || liveDomainSeparator || termsHash)"
STAGE6_TERMS = {
    "borrower": STAGE6_BORROWER,
    "lender": STAGE6_LENDER,
    "collateralVault": STAGE6_COLLATERAL,
    "collateralChainId": 1301,
    "lotId": "zero while signing; submitted " + STAGE6_LOT_RULE,
    "collateralAmount": 1_000_000_000_000_000,
    "market": STAGE6_MARKET,
    "debtor": STAGE6_BORROWER,
    "policy": "0x0000000000000000000000000000000000000000000000000000000000000001",
    "cap": 300_000_000,
    "autonomousRepayment": 200_000_000,
    "maxHealth": "1100000000000000000",
    "borrowerNonce": "fresh unused live manager borrower nonce",
    "lenderNonce": "fresh unused live manager lender nonce",
    "consentDeadline": "fresh uint64 anchor+21600",
    "drawDeadline": "fresh uint64 anchor+86400",
    "maturity": "fresh uint64 drawDeadline+31536000",
    "grace": 86_400,
    "ltvBps": 5000,
}
STAGE6_ATTESTATION = {
    "sourceChainId": 1301,
    "sourceVault": STAGE6_COLLATERAL,
    "destinationChainId": 84532,
    "destinationVerifier": STAGE6_VERIFIER,
    "destinationManager": STAGE6_MANAGER,
    "sourceBlockNumber": "finalized live Unichain block number",
    "sourceBlockHash": "canonical live Unichain block hash",
    "sourceTxHash": "live Unichain lock receipt transaction hash",
    "sourceLogIndex": "live CollateralLocked log index",
    "agreementId": "live agreementId from register",
    "lotId": "live Unichain positionId and submitted terms lotId",
    "borrower": STAGE6_BORROWER,
    "collateralAmount": 1_000_000_000_000_000,
    "termsHash": "fresh " + STAGE6_TERMS_HASH_RULE,
    "signerEpoch": "live verifier signerEpoch",
    "policyVersion": 1,
    "expiresAt": "fresh uint64 now+1800 at most",
}
STAGE6_SEQ_KEYS_COMMON = {
    "order", "network", "chainId", "from", "action", "to", "contract",
    "signature", "arguments", "valueWei", "planningCeilingWei",
    "precondition", "expectedState", "receiptCheck",
}
STAGE6_SEQ_KEYS_EXTRA = {
    11: {"permanent"},
    14: {"expectedReservationWei"},
    15: {"stage"},
    16: {"stage", "expectedHealth", "expectedIsDistressed"},
}
STAGE6_SEQUENCE_FINGERPRINT = [
    (1, "base", 84532, "covenant-testnet", "nativeFunding", STAGE6_LENDER, None, None, {"recipient": STAGE6_LENDER}, 160_000_000_000_000, STAGE6_CEILINGS[0]),
    (2, "base", 84532, "covenant-testnet", "nativeFunding", STAGE6_BORROWER, None, None, {"recipient": STAGE6_BORROWER}, 50_000_000_000_000, STAGE6_CEILINGS[1]),
    (3, "unichain", 1301, "covenant-testnet", "nativeFunding", STAGE6_BORROWER, None, None, {"recipient": STAGE6_BORROWER}, 1_050_000_000_000_000, STAGE6_CEILINGS[2]),
    (4, "base", 84532, "covenant-testnet", "mint", None, STAGE6_TOKEN, "mint(address,uint256)", {"to": STAGE6_LENDER, "amount": 1_000_000_000}, 0, STAGE6_CEILINGS[3]),
    (5, "base", 84532, "covenant-testnet", "mint", None, STAGE6_TOKEN, "mint(address,uint256)", {"to": STAGE6_BORROWER, "amount": 200_027_398}, 0, STAGE6_CEILINGS[4]),
    (6, "base", 84532, "lender", "approve", None, STAGE6_TOKEN, "approve(address,uint256)", {"spender": STAGE6_VAULT, "amount": 1_000_000_000}, 0, STAGE6_CEILINGS[5]),
    (7, "base", 84532, "lender", "deposit", None, STAGE6_VAULT, "deposit(uint256)", {"amount": 1_000_000_000}, 0, STAGE6_CEILINGS[6]),
    (8, "base", 84532, "lender", "register", None, STAGE6_MANAGER,
     "register((address,address,address,uint256,bytes32,uint256,address,address,bytes32,uint256,uint256,uint256,uint256,uint256,uint64,uint64,uint64,uint64,uint16),bytes,bytes)",
     {"terms": STAGE6_TERMS, "termsFieldOrder": STAGE6_TERMS_ORDER,
      "borrowerSignature": "fresh EIP-712 v3 signature over " + STAGE6_DIGEST_RULE,
      "lenderSignature": "fresh EIP-712 v3 signature over " + STAGE6_DIGEST_RULE}, 0, STAGE6_CEILINGS[7]),
    (9, "base", 84532, "lender", "setCommitment", None, STAGE6_VAULT, "setCommitment(bytes32,uint256)",
     {"agreementId": "live agreementId from register", "amount": 300_000_000}, 0, STAGE6_CEILINGS[8]),
    (10, "unichain", 1301, "covenant-testnet", "bind", None, STAGE6_COLLATERAL, "bind(bytes32,address,uint256)",
     {"agreementId": "live agreementId from register", "borrower": STAGE6_BORROWER, "amount": 1_000_000_000_000_000}, 0, STAGE6_CEILINGS[9]),
    (11, "unichain", 1301, "borrower", "lock", None, STAGE6_COLLATERAL, "lock(bytes32)",
     {"agreementId": "live agreementId from register"}, 1_000_000_000_000_000, STAGE6_CEILINGS[10]),
    (12, "base", 84532, "covenant-testnet", "acceptLock", None, STAGE6_VERIFIER,
     "acceptLock((uint256,address,uint256,address,address,uint256,bytes32,bytes32,uint256,bytes32,bytes32,address,uint256,bytes32,uint64,uint64,uint64),bytes[])",
     {"attestation": STAGE6_ATTESTATION, "attestationFieldOrder": STAGE6_ATTESTATION_ORDER,
      "signatures": "three distinct fresh EIP-712 signatures after finalized source evidence; no pre-signing"}, 0, STAGE6_CEILINGS[11]),
    (13, "base", 84532, "covenant-testnet", "oracleUpdate", None, STAGE6_ORACLE, "update(uint256)",
     {"valuePerEther": 1_000_000_000_000}, 0, STAGE6_CEILINGS[12]),
    (14, "base", 84532, "covenant-testnet", "activate", None, STAGE6_MANAGER, "activate(bytes32)",
     {"agreementId": "live agreementId from register"}, 0, STAGE6_CEILINGS[13]),
    (15, "base", 84532, "covenant-testnet", "marketSetPosition", None, STAGE6_MARKET, "setPosition(address,uint256,uint256)",
     {"borrower": STAGE6_BORROWER, "debt": 800_000_000, "collateral": 1_000_000_000}, 0, STAGE6_CEILINGS[14]),
    (16, "base", 84532, "covenant-testnet", "marketSetPosition", None, STAGE6_MARKET, "setPosition(address,uint256,uint256)",
     {"borrower": STAGE6_BORROWER, "debt": 800_000_000, "collateral": 840_000_000}, 0, STAGE6_CEILINGS[15]),
]
STAGE6_SCOPE = {
    "actions": ["nativeFunding", "mint", "approve", "deposit", "register",
                "setCommitment", "bind", "lock", "acceptLock", "oracleUpdate",
                "activate", "marketSetPosition"],
    "participantFundingWei": 1_260_000_000_000_000,
    "providerReserveWei": 0,
    "tokenIssuance": True,
    "agreementRegistration": True,
    "collateralLock": True,
    "marketConfiguration": True,
    "agreementActivation": True,
    "riskSignal": False,
    "callback": False,
    "managerExecution": False,
    "principalDraw": False,
    "repayment": False,
    "collateralRelease": False,
    "providerFunding": False,
    "debtSettlement": False,
}
STAGE6_SNAPSHOT_CHECKS = {
    "base": (84532, 65083570, 29_578_409_046_814_170, 22, 22, 6_000_000),
    "unichain": (1301, 69086162, 9_915_062_365_238_172, 5, 5, 1_500_000),
    "lasna": (5318007, 9520228, 2_858_943_234_415_605_033, 10, 10, 100_000_000_000),
}
STAGE6_RUNTIME_HASHES = {
    "DemoToken": {
        "address": STAGE6_TOKEN, "chainId": 84532, "codeBytes": 1643,
        "codeHash": "0xc07a8af57b1ab30f5903e1348b2712f035d2cf3e18fbe808252d5cf0f1f09ba9",
    },
    "CreditLiquidityVault": {
        "address": STAGE6_VAULT, "chainId": 84532, "codeBytes": 7127,
        "codeHash": "0x6ff13cdb7d603060ccd21c0d75de1ea7e01636a1cbb6cb39dc96876bf64cffc4",
    },
    "TestnetCreditManager": {
        "address": STAGE6_MANAGER, "chainId": 84532, "codeBytes": 18185,
        "codeHash": "0xb15816636f880a02935e8cf806b624778646d67346a77c233a86d9e39f2eedb0",
    },
    "CollateralAttestationVerifier": {
        "address": STAGE6_VERIFIER, "chainId": 84532, "codeBytes": 8238,
        "codeHash": "0x2177b31f48a4094a183d4415517188e5694580226f50bcdebe7305024ba1d375",
    },
    "DemoOracle": {
        "address": STAGE6_ORACLE, "chainId": 84532, "codeBytes": 676,
        "codeHash": "0x6c06c05b4b117a146140b74ef9678100653172d7b8546606ee9a5a31d429e52e",
    },
    "DemoMarket": {
        "address": STAGE6_MARKET, "chainId": 84532, "codeBytes": 1357,
        "codeHash": "0x8eedb99eb7ed89d9b77469ab149c4a8ca8dd671df541801aa9c13454b50eb836",
    },
    "DemoAdapter": {
        "address": STAGE6_ADAPTER, "chainId": 84532, "codeBytes": 1237,
        "codeHash": "0x8159ae3bf694d3d99ede273b53938e0487eb304d7a030731adfab87c5f454998",
    },
    "CollateralVault": {
        "address": STAGE6_COLLATERAL, "chainId": 1301, "codeBytes": 1783,
        "codeHash": "0x5403b0445d1270d125ae86c25f4a6ca4daefd9ff1169a559e1aeb20c10f943c0",
    },
}
STAGE6_SOURCE_HASHES = {
    "src/CreditManagerCore.sol": "22696a34c266623791dacf98b0da1041e9dfab0012766d7608eba18a3dae6ad1",
    "src/LiquidityVault.sol": "7e2671f1f5b3e7105c96e4a651398ab45d8bb0ffcc40a5dc51c5c81a229dad62",
    "src/demo/CollateralAttestationVerifier.sol": "99be322fe41272f60edfe5dff62f2e628e51360007c40c4282f9cf927198b55d",
    "src/demo/DemoOracle.sol": "3e0e82a74352ab583ebe369d8c6f2420bdacdbfc01946fb6ecc9556cb04da0be",
    "src/demo/DemoMarket.sol": "42c766df82399cd14a54a7c88994e0b03fa78bec39c1c81778ef068c9bfacb00",
}
STAGE6_FINAL_BOUNDARY = {
    "lifetimePrincipalCreatedZero": True,
    "noDraw": True,
    "noRepayment": True,
    "noRiskSignal": True,
    "noCallback": True,
    "noManagerExecution": True,
    "collateralStillLocked": True,
}
STAGE6_TOP_LEVEL_KEYS = {
    "stageId", "status", "milestoneVerdict", "authorized", "commandsIncluded",
    "prerequisite", "purpose", "explicitlyExcludedActions", "stage5PrerequisiteState",
    "bindings", "snapshot", "accountRequirements", "authorizationRequest",
    "staticParameters", "dynamicValues", "feeModel", "interest", "sourceHashes",
    "simulationEvidence", "signerSpecificSimulationRequirements", "requiredSignatures",
    "scope", "sequence", "planningCeilings", "expectedClosingBalancesAtCeiling",
    "repaymentFundingHorizon", "sequentialReceiptVerification", "requiredFreshChecks",
    "stopConditions", "verification", "authorization", "evidence", "recoveryControl",
}
STAGE6_AUTH_KEYS = {
    "approved", "consumed", "evidence", "scope", "sequence", "ceilings",
    "subAllocations", "closingBalances", "authorizationRequest",
}
STAGE6_AMENDMENT_REF_KEYS = {
    "artifact", "amendmentId", "status", "applied", "consumed", "appliesToOrders",
}
STAGE6_AMENDMENT_KEYS = {
    "stageId", "artifactType", "amendmentId", "status", "authorized", "consumed",
    "revision", "approvalEvidence", "document", "request", "originalAuthorization",
    "operationalManifest", "previousAmendments", "appliesToOrders",
    "noAdditionalTransactions", "setupOnly", "originalCeilingsPreserved",
    "completedActualExpenditureWei", "feePolicy", "originalGasLimits",
    "order7GasLimitBasis", "remainingGasLimitPolicy", "revisedIndividualCeilingsWei",
    "revisedAggregateCeilingsWei", "revisedParticipantSubAllocationsWei",
    "revisedClosingBalancesAtCeilingWei", "correctedFinalFixture",
    "attestationAbiReconciliation", "freshValidationRequirements",
}
STAGE6_COMPLETED_RECEIPTS = [
    "0xf3ecdef6cc6010dd386facb55eaf76df98f363f0a57fe14a537eda9ba634ce13",
    "0x4665dc46c1bf9afec474fab987b787c1dbfcc00484f59a3c4cb6c195d8ec7b7f",
    "0x85f47f4101a1eae20205328c1f1f19c4e17ddb5781f6cc3274ac79981b52bd7c",
    "0x71f6c43b12bcc19f5610b6ace84f20d022d6e2d1111c8133587cb03f4b6d1d54",
    "0xc46c071a8ad82d5725169032f63b70ce10a6844c5c4904f130873bec57e3dba2",
    "0x90a852eb25a8755673ccd9aa4dac50860bb6359bce1560e56a7f97ca832f2f43",
]
STAGE6_AMENDED_COMPLETED_ACTUAL = {
    "baseRootSigner": 212_126_679_658_676,
    "unichainRootSigner": 1_050_352_097_967_117,
    "combinedRoot": 1_262_478_777_625_793,
    "lender": 1_841_552_377_139,
}
STAGE6_AMENDED_FEE_POLICY = {
    "baseExecutionGasPriceCapWei": 15_000_000,
    "unichainExecutionGasPriceCapWei": 1_500_000,
    "l1FeeMultiplier": 4,
    "operatorFeeWei": 0,
    "freshSignerSpecificEstimateSupersedesPlanning": True,
    "neverReduceGasLimitToPassCeiling": True,
}
STAGE6_AMENDED_ORDER7_GAS = {
    "originalPlanningGasLimit": 100_000,
    "freshSignerSpecificEstimate": 134_979,
    "authorizedGasLimit": 175_000,
    "headroomBasis": "175000 gas = 134979 exact fresh estimate + 40021 gas; 29.65% headroom, above a 25% safety margin",
    "neverReducedBelowEstimate": True,
}
STAGE6_AMENDED_REMAINING_GAS_POLICY = (
    "Fresh signer-specific estimates supersede planning limits for orders 8-16; "
    "use safe headroom and never reduce a gas limit merely to pass an expenditure ceiling."
)
STAGE6_AMENDED_CEILINGS = {
    "7": 12_000_000_000_000,
    "8": 35_000_000_000_000,
    "9": 12_000_000_000_000,
    "10": 17_000_000_000_000,
    "11": 1_040_000_000_000_000,
    "12": 31_000_000_000_000,
    "13": 12_000_000_000_000,
    "14": 14_000_000_000_000,
    "15": 12_000_000_000_000,
    "16": 12_000_000_000_000,
}
STAGE6_AMENDED_AGGREGATES = {
    "baseRootSigner": 293_126_679_658_676,
    "unichainRootSigner": 1_067_352_097_967_117,
    "lasnaRootSigner": 0,
    "combinedRoot": 1_360_478_777_625_793,
}
STAGE6_AMENDED_SUB_ALLOCATIONS = {
    "lenderTotalOrders6To9": 60_841_552_377_139,
    "lenderRemainingOrders7To9": 59_000_000_000_000,
    "unichainBorrowerTotal": 1_040_000_000_000_000,
    "permanentCollateralValue": 1_000_000_000_000_000,
    "unichainBorrowerFeeAllowance": 40_000_000_000_000,
    "additionalParticipantFunding": False,
    "notAddedToRootAgain": True,
}
STAGE6_AMENDED_CURRENT_BALANCES = {
    "baseRootSigner": 29_366_282_367_155_494,
    "unichainRootSigner": 8_864_710_267_271_055,
    "lasnaRootSigner": 2_858_943_234_415_605_033,
    "baseLender": 158_158_447_622_861,
    "baseBorrower": 50_000_000_000_000,
    "unichainBorrower": 1_050_000_000_000_000,
}
STAGE6_AMENDED_CLOSING_BALANCES = {
    "baseRootSigner": 29_285_282_367_155_494,
    "unichainRootSigner": 8_847_710_267_271_055,
    "lasnaRootSigner": 2_858_943_234_415_605_033,
    "baseLender": 99_158_447_622_861,
    "baseBorrower": 50_000_000_000_000,
    "unichainBorrower": 10_000_000_000_000,
}
STAGE6_CORRECTED_FINAL_FIXTURE = {
    "externalMockMarketDebt": 800_000_000,
    "covenantOutstandingPrincipal": 0,
    "marketHealth": "1050000000000000000",
    "marketDistressed": True,
    "statementCorrection": (
        "Corrected from an earlier draft that stated market debt 0; after order 16 the "
        "external mock market debt is 800000000 while Covenant outstanding principal remains 0."
    ),
}
STAGE6_ATTESTATION_TYPES = [
    "uint256", "address", "uint256", "address", "address", "uint256",
    "bytes32", "bytes32", "uint256", "bytes32", "bytes32", "address",
    "uint256", "bytes32", "uint64", "uint64", "uint64",
]
STAGE6_AMENDED_FRESH_REQUIREMENTS = [
    "Refresh live balances, nonces, allowance, token balance, runtime bindings and Stage 5 state.",
    "Perform fresh signer-specific simulation and exact unsigned-transaction L1 quote.",
    "Reconcile projected expenditure against individual, aggregate and participant ceilings.",
    "Verify prior receipt, exact action, chain, signer, target, arguments and value.",
    "Stop on failed simulation, unresolved receipt, nonce drift, binding drift, fee violation or unexpected state change.",
]


def stage6_norm(value):
    if isinstance(value, str) and re.fullmatch(r"0x[0-9a-fA-F]+", value):
        return value.lower()
    if isinstance(value, dict):
        return {k: stage6_norm(v) for k, v in value.items()}
    if isinstance(value, list):
        return [stage6_norm(v) for v in value]
    if isinstance(value, tuple):
        return tuple(stage6_norm(v) for v in value)
    return value


def stage6_exact(value, expected, label):
    if stage6_norm(value) != stage6_norm(expected):
        fail("stage6: " + label + " mismatch")


def stage6_flag(value, expected, label):
    if type(value) is not bool or value is not expected:
        fail("stage6: invalid " + label)


def validate_stage6_amendment(m, amendment, mode):
    """Offline additive ceiling amendment gate; it never changes operational state."""
    if amendment is None:
        fail("stage6: expenditure amendment missing")
    if set(amendment) != STAGE6_AMENDMENT_KEYS:
        fail("stage6: unrecognized expenditure amendment field")
    ref = m.get("expenditureAmendment")
    if not isinstance(ref, dict) or set(ref) != STAGE6_AMENDMENT_REF_KEYS:
        fail("stage6: operational amendment reference schema mismatch")
    expected_consumed = mode == "verify"
    expected_artifact_status = "authorized-consumed" if expected_consumed else "authorized-active-not-consumed"
    expected_ref_status = "applied-consumed" if expected_consumed else "applied-active"
    stage6_exact(ref, {
        "artifact": "deployments/m4e2.stage6.expenditure.amendment.json",
        "amendmentId": "M4E2-STAGE6-EXPENDITURE-20261130",
        "status": expected_ref_status,
        "applied": True,
        "consumed": expected_consumed,
        "appliesToOrders": list(range(7, 17)),
    }, "operational amendment reference")
    stage6_exact(amendment["stageId"], "stage6", "amendment stage")
    stage6_exact(amendment["artifactType"], "stage6-expenditure-amendment", "amendment artifact type")
    stage6_exact(amendment["amendmentId"], "M4E2-STAGE6-EXPENDITURE-20261130", "amendment ID")
    stage6_exact(amendment["status"], expected_artifact_status, "amendment status")
    stage6_flag(amendment["authorized"], True, "amendment authorization")
    stage6_flag(amendment["consumed"], expected_consumed, "amendment consumption")
    if type(amendment["revision"]) is not int or amendment["revision"] != 1:
        fail("stage6: only amendment revision 1 is authorized")
    approval = amendment["approvalEvidence"]
    if not isinstance(approval, str) or not approval.strip():
        fail("stage6: amendment approval evidence missing")
    flat = re.sub(r"[^a-z0-9]", "", approval.lower())
    if "stage6" not in flat or "setup" not in flat or "stage5" in flat or "stage4" in flat:
        fail("stage6: amendment approval must be Stage 6 setup-only and not reused")
    stage6_exact(amendment["originalAuthorization"], {
        "manifest": "deployments/m4e2.stage6.pending.json",
        "document": "docs/M4E2_STAGE6_SETUP_AUTHORIZATION_REQUEST.md",
        "preserved": True,
        "completedOrders": [1, 2, 3, 4, 5, 6],
        "nextOrder": 7,
    }, "preserved original authorization")
    stage6_exact(amendment["operationalManifest"], "deployments/m4e2.stage6.pending.json", "operational manifest")
    stage6_exact(amendment["request"], "docs/M4E2_STAGE6_EXPENDITURE_AMENDMENT_REQUEST.md", "amendment request")
    stage6_exact(amendment["document"], "docs/M4E2_STAGE6_EXPENDITURE_AMENDMENT.md", "amendment document")
    stage6_exact(amendment["previousAmendments"], [], "previous amendments")
    stage6_exact(amendment["appliesToOrders"], list(range(7, 17)), "amended orders")
    stage6_flag(amendment["noAdditionalTransactions"], True, "no additional transactions")
    stage6_flag(amendment["setupOnly"], True, "setup-only amendment")
    stage6_flag(amendment["originalCeilingsPreserved"], True, "original ceiling preservation")
    for path in ("docs/M4E2_STAGE6_SETUP_AUTHORIZATION_REQUEST.md", amendment["document"],
                 amendment["request"], ref["artifact"]):
        if not (ROOT / path).is_file():
            fail("stage6: amendment evidence file missing: " + path)
    evidence = m.get("evidence")
    if not isinstance(evidence, list) or any(path not in evidence for path in (
            "docs/M4E2_STAGE6_EXPENDITURE_AMENDMENT_REQUEST.md",
            "docs/M4E2_STAGE6_EXPENDITURE_AMENDMENT.md",
            ref["artifact"])):
        fail("stage6: operational manifest must record amendment evidence")

    stage6_exact(amendment["completedActualExpenditureWei"], STAGE6_AMENDED_COMPLETED_ACTUAL, "completed actual expenditure")
    stage6_exact(amendment["feePolicy"], STAGE6_AMENDED_FEE_POLICY, "preserved fee policy")
    stage6_exact(amendment["originalGasLimits"], m["feeModel"]["gasLimits"], "original gas-limit record")
    stage6_exact(amendment["order7GasLimitBasis"], STAGE6_AMENDED_ORDER7_GAS, "order 7 gas-limit basis")
    gas_basis = amendment["order7GasLimitBasis"]
    if (uint(gas_basis["authorizedGasLimit"], "order 7 gas limit")
            < uint(gas_basis["freshSignerSpecificEstimate"], "order 7 fresh estimate")):
        fail("stage6: order 7 gas limit cannot be below fresh supported estimate")
    if 4 * uint(gas_basis["authorizedGasLimit"], "order 7 gas limit") < 5 * uint(gas_basis["freshSignerSpecificEstimate"], "order 7 fresh estimate"):
        fail("stage6: order 7 gas limit lacks required safety headroom")
    stage6_exact(amendment["remainingGasLimitPolicy"], STAGE6_AMENDED_REMAINING_GAS_POLICY, "remaining gas-limit policy")

    ceilings = amendment["revisedIndividualCeilingsWei"]
    if set(ceilings) != {str(i) for i in range(7, 17)}:
        fail("stage6: amended individual ceiling set mismatch")
    stage6_exact(ceilings, STAGE6_AMENDED_CEILINGS, "amended individual ceilings")
    aggregates = amendment["revisedAggregateCeilingsWei"]
    stage6_exact(aggregates, STAGE6_AMENDED_AGGREGATES, "amended aggregate ceilings")
    actual = amendment["completedActualExpenditureWei"]
    base_future = sum(uint(ceilings[str(i)], "Base ceiling " + str(i)) for i in (12, 13, 14, 15, 16))
    unichain_future = uint(ceilings["10"], "Unichain ceiling 10")
    lender_future = sum(uint(ceilings[str(i)], "lender ceiling " + str(i)) for i in (7, 8, 9))
    if uint(aggregates["baseRootSigner"], "Base root ceiling") != uint(actual["baseRootSigner"], "actual Base") + base_future:
        fail("stage6: amended Base root aggregate does not reconcile")
    if uint(aggregates["unichainRootSigner"], "Unichain root ceiling") != uint(actual["unichainRootSigner"], "actual Unichain") + unichain_future:
        fail("stage6: amended Unichain root aggregate does not reconcile")
    if uint(aggregates["combinedRoot"], "combined root ceiling") != uint(aggregates["baseRootSigner"], "Base root ceiling") + uint(aggregates["unichainRootSigner"], "Unichain root ceiling"):
        fail("stage6: amended combined root aggregate does not reconcile")
    if uint(aggregates["lasnaRootSigner"], "Lasna root ceiling") != 0:
        fail("stage6: Lasna remains zero-ceiling")

    sub = amendment["revisedParticipantSubAllocationsWei"]
    stage6_exact(sub, STAGE6_AMENDED_SUB_ALLOCATIONS, "amended participant sub-allocations")
    if uint(sub["lenderTotalOrders6To9"], "lender total") != uint(actual["lender"], "actual lender") + lender_future:
        fail("stage6: amended lender sub-allocation does not reconcile")
    if uint(sub["lenderRemainingOrders7To9"], "lender remaining") != lender_future:
        fail("stage6: amended lender remaining sub-allocation does not reconcile")
    if uint(sub["unichainBorrowerTotal"], "borrower total") != uint(sub["permanentCollateralValue"], "permanent collateral") + uint(sub["unichainBorrowerFeeAllowance"], "borrower fee allowance"):
        fail("stage6: amended borrower sub-allocation does not reconcile")

    closing = amendment["revisedClosingBalancesAtCeilingWei"]
    stage6_exact(closing, STAGE6_AMENDED_CLOSING_BALANCES, "amended closing balances")
    current = STAGE6_AMENDED_CURRENT_BALANCES
    if uint(closing["baseRootSigner"], "Base closing") != uint(current["baseRootSigner"], "Base current") - base_future:
        fail("stage6: amended Base closing balance does not reconcile")
    if uint(closing["unichainRootSigner"], "Unichain closing") != uint(current["unichainRootSigner"], "Unichain current") - unichain_future:
        fail("stage6: amended Unichain closing balance does not reconcile")
    if uint(closing["baseLender"], "lender closing") != uint(current["baseLender"], "lender current") - lender_future:
        fail("stage6: amended lender closing balance does not reconcile")
    if uint(closing["unichainBorrower"], "borrower closing") != uint(current["unichainBorrower"], "borrower current") - uint(sub["unichainBorrowerTotal"], "borrower total"):
        fail("stage6: amended borrower closing balance does not reconcile")
    stage6_exact(amendment["correctedFinalFixture"], STAGE6_CORRECTED_FINAL_FIXTURE, "corrected final fixture")
    stage6_exact(amendment["freshValidationRequirements"], STAGE6_AMENDED_FRESH_REQUIREMENTS, "fresh validation requirements")

    abi = amendment["attestationAbiReconciliation"]
    if not isinstance(abi, dict) or not (ROOT / abi.get("abiSource", "")).is_file():
        fail("stage6: reviewed ABI evidence for acceptance attestation missing")
    entries = load_public(ROOT / abi["abiSource"])["abi"]
    functions = [entry for entry in entries if entry.get("type") == "function" and entry.get("name") == "acceptLock"]
    if len(functions) != 1 or len(functions[0].get("inputs", [])) != 2:
        fail("stage6: acceptLock ABI entry ambiguous")
    components = functions[0]["inputs"][0].get("components", [])
    names = [component.get("name") for component in components]
    types = [component.get("type") for component in components]
    if names != STAGE6_ATTESTATION_ORDER or types != STAGE6_ATTESTATION_TYPES:
        fail("stage6: deployed acceptLock tuple is not the reviewed form")
    if functions[0]["inputs"][1].get("type") != "bytes[]":
        fail("stage6: deployed acceptLock signatures argument is not bytes[]")
    canonical = "acceptLock((" + ",".join(types) + "),bytes[])"
    selector = cast("sig", canonical).lower()
    stage6_exact(abi, {
        "abiSource": "out/CollateralAttestationVerifier.sol/CollateralAttestationVerifier.json",
        "functionName": "acceptLock",
        "canonicalSignature": canonical,
        "selector": selector,
        "fieldOrder": names,
        "fieldTypes": types,
        "signaturesType": "bytes[]",
        "tupleArity": 17,
        "argumentOrder": ["CollateralLockAttestationV1 a", "bytes[] signatures"],
        "encoding": "standard ABI encoding of a dynamic 17-field struct followed by a dynamic bytes[] array",
        "matchesManifestSequence": True,
        "implementationChanged": False,
        "mustResolveBeforeOrder": 11,
    }, "acceptLock ABI reconciliation")
    if m["sequence"][11]["signature"] != canonical or m["sequence"][11]["arguments"]["attestationFieldOrder"] != names:
        fail("stage6: manifest acceptance action disagrees with reviewed ABI")


def validate_stage6(m, stage5, trace, broadcast=False, verify=False, amendment=None):
    """Offline Stage 6 setup gate. It never builds, signs, broadcasts or proves a live transaction."""
    if broadcast and verify:
        fail("stage6: broadcast and completed-record verification are mutually exclusive")
    mode = "verify" if verify else "broadcast" if broadcast else "plan"
    if m.get("stageId") != "stage6":
        fail("stage6: wrong stage")
    if m.get("status") == STAGE6_STATUS["verify"] and mode != "verify":
        fail("stage6: closed Stage 6 authorization cannot authorize further transactions")
    if m.get("status") != STAGE6_STATUS[mode]:
        fail(f"stage6: {mode} requires status {STAGE6_STATUS[mode]}")
    has_amendment_ref = "expenditureAmendment" in m
    has_recovery_control = "recoveryControl" in m
    allowed_top_level = STAGE6_TOP_LEVEL_KEYS - {"recoveryControl"}
    allowed_top_level |= {"recoveryControl"} if has_recovery_control else set()
    allowed_top_level |= {"expenditureAmendment"} if has_amendment_ref else set()
    if set(m) != allowed_top_level:
        fail("stage6: unrecognized configuration field")
    if has_amendment_ref and m["expenditureAmendment"] is None:
        fail("stage6: null expenditure amendment reference")
    if has_amendment_ref and mode == "plan":
        fail("stage6: preparation record cannot carry an applied expenditure amendment")
    if not has_amendment_ref and amendment is not None:
        fail("stage6: amendment supplied without an operational reference")
    if has_amendment_ref and amendment is None:
        amendment = load_public(ROOT / m["expenditureAmendment"]["artifact"])
    if has_amendment_ref:
        if not isinstance(amendment, dict) or m["expenditureAmendment"].get("amendmentId") != amendment.get("amendmentId"):
            fail("stage6: amendment reference and artifact disagree")
        validate_stage6_amendment(m, amendment, mode)
    if m.get("milestoneVerdict") is not None or m.get("commandsIncluded") is not False:
        fail("stage6: milestone and command fields must remain unset")
    stage6_flag(m.get("authorized"), mode != "plan", "authorized")
    if m.get("prerequisite") != "deployments/m4e2.stage5.verified.json":
        fail("stage6: prerequisite evidence mismatch")
    if (
        stage5.get("stageId") != "stage5"
        or stage5.get("status") != "stage5-verified-financial-route-configured"
        or stage5.get("milestoneVerdict") != "M4-E.2 STAGE 5 VERIFIED — FINANCIAL REACTIVE ROUTE OPERATIONAL"
        or stage5.get("authorization", {}).get("consumed") is not True
        or stage5.get("authorization", {}).get("approved") is not True
        or stage5.get("stage6Status") != "not authorized by Stage 5; preparation only"
        or address(stage5.get("signer"), "Stage 5 signer") != STAGE6_SIGNER
    ):
        fail("stage6: verified closed Stage 5 prerequisite missing")
    stage5_auth = stage5["authorization"]
    if stage5_auth.get("callbackGas") != 1_000_000 or stage5_auth.get("reserves") != STAGE6_STAGE5_STATE_RESERVES:
        fail("stage6: Stage 5 callback gas or reserves do not match closeout")
    stage5_tx_hashes = [
        "0x10f01ebc16798fb7d536233ac1eddfd498969a12d0f22e5a6f9f2867b2fa1969",
        "0x0a401a4c71dfb571e962f2e7efd447edc3c79d2a1c7d9e94b9b7e802ab9d12d3",
        "0x1154a793be472ffd0d89b5c6c851ce05f579d254f7c03b6a446264133fb81397",
    ]
    stage5_txs = stage5.get("transactions")
    if not isinstance(stage5_txs, list) or len(stage5_txs) != 3:
        fail("stage6: Stage 5 closeout receipts missing")
    for i, (item, expected_hash) in enumerate(zip(stage5_txs, stage5_tx_hashes), 1):
        if (
            not isinstance(item, dict)
            or item.get("order") != i
            or item.get("status") != "0x1"
            or item.get("hash", "").lower() != expected_hash
            or uint(item.get("totalExpenditureWei"), "Stage 5 expenditure") > uint(item.get("perTransactionCeilingWei"), "Stage 5 ceiling")
        ):
            fail("stage6: Stage 5 closeout receipt " + str(i) + " altered")
    verified = stage5.get("verifiedState", {})
    if (
        verified.get("reactive", {}).get("active") is not True
        or verified.get("reactive", {}).get("callbackGas") != 1_000_000
        or address(verified.get("reactive", {}).get("registry"), "Stage 5 registry") != "0xddac9a747cbd7108709ca23445d3af175eedf5e8"
        or address(verified.get("reactive", {}).get("manager"), "Stage 5 manager") != STAGE6_MANAGER
        or address(verified.get("reactive", {}).get("receiver"), "Stage 5 receiver") != "0x857b0cc84742b24458fa7632fc70af7c478e54ae"
        or verified.get("subscription", {}).get("matches") != 1
        or verified.get("subscription", {}).get("active") is not True
        or verified.get("subscription", {}).get("callbackGas") != 1_000_000
        or verified.get("providers", {}).get("lasna", {}).get("reserveWei") != 750_000_000_000_000_000
        or verified.get("providers", {}).get("base", {}).get("reserveWei") != 120_000_000_000_000
        or verified.get("providers", {}).get("lasna", {}).get("debtWei") != 0
        or verified.get("providers", {}).get("base", {}).get("debtWei") != 0
    ):
        fail("stage6: Stage 5 route closeout state altered")
    financial = verified.get("financialState", {})
    if (
        financial.get("lifetimePrincipalCreatedWei") != 0
        or financial.get("demoLifetimeLimitWei") != 300_000_000
        or financial.get("demoTokenTotalSupplyWei") != 0
        or financial.get("baseVaultTotalFreeWei") != 0
        or financial.get("baseVaultTotalReservedWei") != 0
        or financial.get("collateralTotalLockedWei") != 0
        or financial.get("marketBorrowerDebtWei") != 0
    ):
        fail("stage6: Stage 5 financial closeout state altered")
    events = stage5.get("eventChecks", {})
    if (
        events.get("lasna", {}).get("financialSignalObserved") != 0
        or events.get("lasna", {}).get("financialCallbackRequested") != 0
        or events.get("base", {}).get("riskSignaled") != 0
        or events.get("base", {}).get("agreementRegistered") != 0
        or events.get("base", {}).get("agreementActivated") != 0
        or events.get("base", {}).get("drawExecuted") != 0
        or events.get("base", {}).get("riskObserved") != 0
        or events.get("unichain", {}).get("collateralLocked") != 0
    ):
        fail("stage6: Stage 5 event closeout changed")
    stage6_exact(m["stage5PrerequisiteState"], STAGE6_STAGE5_STATE, "Stage 5 prerequisite state")
    stage6_exact(m["bindings"], STAGE6_BINDINGS, "bindings")
    for key in ("signer", "lender", "borrower", "demoToken", "baseVault", "manager",
                "attestationVerifier", "collateralVault", "oracle", "market", "adapter"):
        address(m["bindings"][key], "binding " + key)
    if [address(v, "attestor") for v in m["bindings"]["attestors"]] != STAGE6_ATTESTORS:
        fail("stage6: attestor set mismatch")
    if m["bindings"]["attestationThreshold"] != 3:
        fail("stage6: attestation threshold mismatch")

    snap = m["snapshot"]
    if set(snap) != {"observedAtUTC", "base", "unichain", "lasna", "baseState", "lasnaState", "unichainState", "runtimeHashes", "calldataAndL1", "estimates"}:
        fail("stage6: snapshot schema mismatch")
    if snap["observedAtUTC"] != "2026-11-29T07:49:42Z":
        fail("stage6: stale observation timestamp")
    for key, (chain_id, block, balance, latest, pending, price) in STAGE6_SNAPSHOT_CHECKS.items():
        s = snap[key]
        if s["chainId"] != chain_id or uint(s["block"], "block") != block or uint(s["gasPriceWei"], "gas price") != price:
            fail("stage6: " + key + " chain, block or gas price drift")
        signer = s["signer"]
        if (uint(signer["balanceWei"], "signer balance") != balance
                or signer["nonceLatest"] != latest or signer["noncePending"] != pending
                or signer["nonceLatest"] != signer["noncePending"]):
            fail("stage6: " + key + " signer balance or nonce drift")
        if address(signer["address"], "snapshot signer") != STAGE6_SIGNER:
            fail("stage6: snapshot signer mismatch")
        for party in ("lender", "borrower"):
            p = s[party]
            if uint(p["balanceWei"], party + " balance") != 0 or p["nonceLatest"] != 0 or p["noncePending"] != 0:
                fail("stage6: unexpected " + party + " funding or nonce before authorization")
    stage6_exact(snap["runtimeHashes"], STAGE6_RUNTIME_HASHES, "observed runtime hashes")
    if snap["baseState"]["managerTermsTypeHash"].lower() != "0x669c38bed1ae421d32d2b337fb86ee03fb2ce82f79fedaf8c20d96b007d63523":
        fail("stage6: deployed terms type hash mismatch")
    if snap["baseState"]["managerInterestDenominator"] != 630_720_000 or snap["baseState"]["managerMaxPriceAge"] != 3600:
        fail("stage6: deployed interest or price-age constants mismatch")
    if snap["baseState"]["vaultTotalReserved"] != 0 or snap["baseState"]["managerLifetimePrincipalCreated"] != 0:
        fail("stage6: Stage 6 prerequisite financial state changed")
    if snap["lasnaState"]["reactiveActive"] is not True or snap["lasnaState"]["callbackGas"] != 1_000_000:
        fail("stage6: Stage 5 route state changed")
    if snap["unichainState"]["collateralTotalLocked"] != 0:
        fail("stage6: collateral already locked")
    l1 = snap["calldataAndL1"]
    if set(l1) != {str(i) for i in range(1, 17)} | {"future-approve", "future-repay"}:
        fail("stage6: L1 quote inventory mismatch")
    for i in range(1, 17):
        if uint(l1[str(i)]["l1FeeWei"], "L1 fee") <= 0:
            fail("stage6: missing L1 fee quote")

    static = m["staticParameters"]
    if set(static) != {"networks", "contracts", "participants", "demoValues", "termsConstants", "attestationConstants"}:
        fail("stage6: static parameter schema mismatch")
    stage6_exact(static["networks"], {"base": 84532, "unichain": 1301, "lasna": 5318007}, "networks")
    stage6_exact(static["contracts"], {
        "demoToken": STAGE6_TOKEN, "liquidityVault": STAGE6_VAULT, "manager": STAGE6_MANAGER,
        "attestationVerifier": STAGE6_VERIFIER, "collateralVault": STAGE6_COLLATERAL,
        "oracle": STAGE6_ORACLE, "market": STAGE6_MARKET, "adapter": STAGE6_ADAPTER,
    }, "contract bindings")
    stage6_exact(static["participants"], {"lender": STAGE6_LENDER, "borrower": STAGE6_BORROWER}, "participants")
    if static["demoValues"]["borrowerMint"] != 200_027_398 or static["demoValues"]["interestDenominator"] != 630_720_000:
        fail("stage6: demo mint or interest denominator changed")
    tc = static["termsConstants"]
    if tc["termsFieldOrder"] != STAGE6_TERMS_ORDER or tc["termsTypeHash"].lower() != "0x669c38bed1ae421d32d2b337fb86ee03fb2ce82f79fedaf8c20d96b007d63523":
        fail("stage6: Terms field order or type hash changed")
    if tc["signingLotId"] != "zero" or STAGE6_LOT_RULE not in tc["submittedLotIdRule"]:
        fail("stage6: lot derivation changed")
    if (tc["domainStruct"] != "EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"
            or tc["domainName"] != "Covenant" or tc["domainVersion"] != "3"
            or tc["domainChainId"] != 84532 or address(tc["domainVerifyingContract"], "domain contract") != STAGE6_MANAGER
            or tc["domainSeparator"].lower() != "0x6ef70a07c22811c1c5fee3f4762dc1031418a2b18776fb8b0d7c060579eb10f8"):
        fail("stage6: EIP-712 domain evidence changed")
    if "AGREEMENT_V1" not in tc["agreementIdRule"] or "termsHash" not in tc["signatureDigestRule"]:
        fail("stage6: derived ID or digest rule changed")
    dp = tc["deadlinePolicy"]
    if (dp["anchor"] != "fresh live Base block timestamp" or dp["consentDeadline"] != "anchor+21600"
            or dp["drawDeadline"] != "anchor+86400" or dp["maturity"] != "drawDeadline+31536000"
            or dp["grace"] != 86_400 or dp["evidenceExpiresAt"] != "now+1800 at most"
            or dp["maxPriceAgeSeconds"] != 3600):
        fail("stage6: relative deadline policy changed")
    ac = static["attestationConstants"]
    if (ac["threshold"] != 3 or ac["signerCount"] != 4 or ac["maximumValiditySeconds"] != 1800
            or ac["preSigningPermitted"] is not False or ac["attestationTypeHash"].lower() != "0x6ebb10ba7003ed61c79060a32ca548ea1414859a3922d0adf075ccf2e036b9bf"):
        fail("stage6: attestation policy changed")
    stage6_exact(m["dynamicValues"]["fabricatedDynamicValuesPermitted"], False, "dynamic-value fabrication gate")
    if STAGE6_DIGEST_RULE not in m["dynamicValues"]["signatureDigest"]:
        fail("stage6: dynamic digest rule changed")

    fee = m["feeModel"]
    if set(fee) != {"base", "unichain", "gasLimits", "observedL1FeeWei", "futureRepayL1FeeWei", "futureApproveL1FeeWei", "formula", "operatorFeeObservedZero", "gasPriceCapsDoNotCapL1Fees"}:
        fail("stage6: fee model schema mismatch")
    if (fee["base"]["maxExecutionGasPriceWei"] != 15_000_000 or fee["unichain"]["maxExecutionGasPriceWei"] != 1_500_000
            or fee["base"]["l1FeeMultiplier"] != 4 or fee["unichain"]["l1FeeMultiplier"] != 4
            or fee["base"]["operatorFeeWei"] != 0 or fee["unichain"]["operatorFeeWei"] != 0
            or fee["operatorFeeObservedZero"] is not True or fee["gasPriceCapsDoNotCapL1Fees"] is not True):
        fail("stage6: reviewed fee model changed")
    expected_gas = {1: 21_000, 2: 21_000, 3: 21_000, 4: 100_000, 5: 100_000,
                    6: 70_000, 7: 100_000, 8: 500_000, 9: 100_000, 10: 100_000,
                    11: 120_000, 12: 400_000, 13: 100_000, 14: 200_000,
                    15: 100_000, 16: 100_000}
    if {int(k): v for k, v in fee["gasLimits"].items()} != expected_gas:
        fail("stage6: gas limit assumptions changed")
    if {int(k): uint(v, "fee model L1 fee") for k, v in fee["observedL1FeeWei"].items()} != {int(k): uint(v["l1FeeWei"], "snapshot L1 fee") for k, v in l1.items() if k.isdigit()}:
        fail("stage6: L1 fee reconciliation mismatch")
    interest = m["interest"]
    if (interest["denominator"] != 630_720_000 or interest["wholeInterest"] != 27_397
            or interest["remainder"] != 164_160_000 or interest["carryUnits"] != 1
            or interest["roundedInterest"] != 27_398 or interest["oneDayPayoff"] != 200_027_398
            or interest["repaymentHorizonSeconds"] != 86_400 or interest["principalCreationInSetup"] != 0):
        fail("stage6: deployed interest arithmetic changed")
    stage6_exact(m["sourceHashes"], STAGE6_SOURCE_HASHES, "reviewed source hashes")
    sim = m["simulationEvidence"]
    if (sim.get("test") != "testStage6FullSetupSequence()" or sim.get("trace") != "deployments/m4e2.stage6.setup-simulation-trace.txt"
            or sim.get("pass") is not True or sim.get("offlineLocal") is not True
            or sim.get("notLiveNetworkProof") is not True or sim.get("stepsValidated") != 16):
        fail("stage6: local simulation evidence missing")
    if "[PASS] testStage6FullSetupSequence()" not in trace:
        fail("stage6: passing local simulation trace missing")

    stage6_exact(m["scope"], STAGE6_SCOPE, "scope")
    seq = m["sequence"]
    if not isinstance(seq, list) or len(seq) != 16:
        fail("stage6: exactly 16 ordered transactions required")
    for i, (item, want) in enumerate(zip(seq, STAGE6_SEQUENCE_FINGERPRINT), 1):
        if not isinstance(item, dict):
            fail("stage6: malformed transaction entry")
        expected_keys = STAGE6_SEQ_KEYS_COMMON | STAGE6_SEQ_KEYS_EXTRA.get(i, set())
        if set(item) != expected_keys:
            fail("stage6: unrecognized field in transaction " + str(i))
        got = (
            item["order"], item["network"], item["chainId"], item["from"], item["action"],
            address(item["to"], "transaction " + str(i) + " to") if item["to"] else None,
            address(item["contract"], "transaction " + str(i) + " contract") if item["contract"] else None,
            item["signature"], item["arguments"],
            uint(item["valueWei"], "transaction " + str(i) + " value"),
            uint(item["planningCeilingWei"], "transaction " + str(i) + " ceiling"),
        )
        stage6_exact(got, want, "transaction " + str(i))
        if not isinstance(item["precondition"], str) or not item["precondition"].strip() or not isinstance(item["receiptCheck"], str) or not item["receiptCheck"].strip():
            fail("stage6: transaction " + str(i) + " verification evidence missing")
    if seq[11]["action"] != "acceptLock" or seq[12]["action"] != "oracleUpdate" or seq[13]["action"] != "activate":
        fail("stage6: finalized evidence and fresh oracle must precede activation")
    if seq[8]["action"] != "setCommitment" or seq[8]["arguments"]["amount"] != 300_000_000:
        fail("stage6: commitment consent step changed")
    if seq[10].get("permanent") is not True or seq[10]["arguments"].get("agreementId") != "live agreementId from register":
        fail("stage6: permanent lock evidence missing")
    if seq[13].get("expectedReservationWei") != 300_000_000 or "setCommitment" in seq[13]["precondition"]:
        fail("stage6: reservation timing evidence missing")
    if seq[15].get("expectedIsDistressed") is not True or seq[15].get("expectedHealth") != "1050000000000000000":
        fail("stage6: final distressed boundary changed")
    if seq[7]["arguments"]["termsFieldOrder"] != STAGE6_TERMS_ORDER:
        fail("stage6: signed Terms field order changed")

    ceilings = m["planningCeilings"]
    expected_ceilings = {
        "baseSignerWei": STAGE6_BASE_OUTLAY, "unichainSignerWei": STAGE6_UNICHAIN_OUTLAY,
        "lasnaSignerWei": 0, "rootSignerTotalWei": STAGE6_ROOT_TOTAL,
        "crossChainEthEquivalentWei": STAGE6_ROOT_TOTAL,
        "perTransactionWei": STAGE6_CEILINGS,
        "participantSubAllocationsWei": {
            "baseLenderFromStep1": 160_000_000_000_000,
            "baseLenderGasCeilings": STAGE6_LENDER_GAS,
            "baseLenderRetainedNativeWei": 160_000_000_000_000 - STAGE6_LENDER_GAS,
            "baseBorrowerRetainedFromStep2": 50_000_000_000_000,
            "unichainBorrowerFromStep3": 1_050_000_000_000_000,
            "unichainPermanentLock": 1_000_000_000_000_000,
            "unichainBorrowerGasCeiling": STAGE6_UNICHAIN_BORROWER_GAS,
            "unichainBorrowerRetainedNativeWei": 1_050_000_000_000_000 - 1_000_000_000_000_000 - STAGE6_UNICHAIN_BORROWER_GAS,
            "notAddedToRootAgain": True,
        },
        "doubleCountCorrection": ceilings["doubleCountCorrection"],
        "permanentCollateralLockWei": 1_000_000_000_000_000,
        "futureProviderChargesIncluded": False,
        "stage5ReservesCountedAgain": False,
        "approvalStatus": "planning-only-not-approved",
    }
    if set(ceilings) != set(expected_ceilings):
        fail("stage6: expenditure ceiling schema mismatch")
    for key in set(expected_ceilings) - {"doubleCountCorrection"}:
        stage6_exact(ceilings[key], expected_ceilings[key], "ceiling " + key)
    if not str(STAGE6_ROOT_TOTAL) in ceilings["doubleCountCorrection"]:
        fail("stage6: stale aggregate explanation")
    if sum(ceilings["perTransactionWei"][i - 1] for i in (1, 2, 4, 5, 12, 13, 14, 15, 16)) != STAGE6_BASE_OUTLAY:
        fail("stage6: Base ceiling aggregate mismatch")
    if sum(ceilings["perTransactionWei"][i - 1] for i in (3, 10)) != STAGE6_UNICHAIN_OUTLAY:
        fail("stage6: Unichain ceiling aggregate mismatch")

    expected_balances = {
        "basis": ceilings,
        "baseSignerWei": "29322659230822762",
        "unichainSignerWei": "8856961052114228",
        "lasnaSignerWei": "2858943234415605033",
        "baseLenderNativeWei": "133060381485760",
        "baseLenderDemoToken": "0",
        "baseBorrowerNativeWei": "50000000000000",
        "baseBorrowerDemoToken": "200027398",
        "unichainBorrowerNativeWei": "45793469752368",
        "permanentCollateralLockedWei": "1000000000000000",
        "lifetimePrincipalCreated": "0",
    }
    if set(m["expectedClosingBalancesAtCeiling"]) != set(expected_balances):
        fail("stage6: closing balance schema mismatch")
    for key in set(expected_balances) - {"basis"}:
        stage6_exact(m["expectedClosingBalancesAtCeiling"][key], expected_balances[key], "closing balance " + key)
    horizon = m["repaymentFundingHorizon"]
    if (horizon["authorized"] is not False or horizon["approveCeilingWei"] != STAGE6_FUTURE_APPROVE
            or horizon["repayCeilingWei"] != STAGE6_FUTURE_REPAY
            or horizon["totalRequiredWei"] != STAGE6_FUTURE_TOTAL
            or horizon["headroomWei"] != STAGE6_FUTURE_HEADROOM
            or horizon["excludedFromStage6RootTotal"] is not True
            or horizon["noRepaymentInSetup"] is not True
            or "debtPreview" not in horizon["basis"]):
        fail("stage6: unapproved repayment horizon evidence changed")

    v = m["verification"]
    if set(v) != {"mode", "freshEvidence", "receipts", "stepChecks", "nextOrder", "finalStateVerified", "finalBoundaryChecks"}:
        fail("stage6: verification schema mismatch")
    if v["mode"] != mode:
        fail("stage6: verification mode mismatch")
    fe = v["freshEvidence"]
    if set(fe) != {"observedAtUTC", "stage5Evidence", "stage5StateReconciled", "runtimeHashes", "bindingChecks", "observedGasEstimates", "allRpcAccessReadOnly", "liveMutationAttempted"}:
        fail("stage6: fresh evidence schema mismatch")
    if (fe["observedAtUTC"] != "2026-11-29T07:49:42Z" or fe["stage5Evidence"] != "deployments/m4e2.stage5.verified.json"
            or fe["stage5StateReconciled"] is not True or fe["allRpcAccessReadOnly"] is not True
            or fe["liveMutationAttempted"] is not False):
        fail("stage6: refreshed read-only evidence missing")
    stage6_exact(fe["runtimeHashes"], STAGE6_RUNTIME_HASHES, "fresh runtime hash evidence")
    stage6_exact(fe["bindingChecks"], {
        "tokenAuthority": STAGE6_SIGNER, "vaultAsset": STAGE6_TOKEN, "vaultManager": STAGE6_MANAGER,
        "vaultConsumer": STAGE6_MANAGER, "managerVault": STAGE6_VAULT, "managerAsset": STAGE6_TOKEN,
        "managerVerifier": STAGE6_VERIFIER, "managerOracle": STAGE6_ORACLE, "managerAdapter": STAGE6_ADAPTER,
        "managerInterestDenominator": 630_720_000,
        "managerTermsTypeHash": "0x669c38bed1ae421d32d2b337fb86ee03fb2ce82f79fedaf8c20d96b007d63523",
        "managerMaxPriceAge": 3600, "verifierSourceVault": STAGE6_COLLATERAL,
        "verifierManager": STAGE6_MANAGER, "verifierEpoch": 1, "verifierPolicy": 1,
        "verifierPaused": False, "verifierMaxValidity": 1800,
        "oracleOperator": STAGE6_SIGNER, "marketOperator": STAGE6_SIGNER,
        "collateralBinder": STAGE6_SIGNER,
    }, "fresh binding checks")
    receipts = v["receipts"]
    steps = v["stepChecks"]
    if not isinstance(receipts, list) or len(receipts) != 16 or not isinstance(steps, list) or len(steps) != 16:
        fail("stage6: sequential receipt evidence incomplete")
    if any(not (r is None or re.fullmatch(r"0x[0-9a-fA-F]{64}", r)) for r in receipts):
        fail("stage6: malformed receipt hash")
    if any(type(s) is not bool for s in steps):
        fail("stage6: malformed step check")
    count = 0
    for i in range(16):
        if receipts[i] is None:
            if any(receipts[j] is not None for j in range(i + 1, 16)):
                fail("stage6: receipt recorded before prerequisite receipt")
            break
        count += 1
    if amendment is not None:
        stage6_exact(receipts[:6], STAGE6_COMPLETED_RECEIPTS, "completed receipt prefix")
        if count < 6:
            fail("stage6: expenditure amendment cannot reopen completed orders")
    next_order = uint(v["nextOrder"], "next order")
    if next_order != count + 1:
        fail("stage6: only the next authorized transaction may pass the sequential gate")
    for i in range(16):
        if steps[i] is not (receipts[i] is not None):
            fail("stage6: step verification state disagrees with receipts")
    if mode == "plan":
        if count != 0 or v["finalStateVerified"] is not False:
            fail("stage6: preparation record cannot carry execution evidence")
    elif mode == "broadcast":
        if count >= 16 or v["finalStateVerified"] is not False:
            fail("stage6: broadcast record cannot carry completed evidence; use closed-record verification")
    else:
        if count != 16 or next_order != 17 or v["finalStateVerified"] is not True:
            fail("stage6: completed verification evidence incomplete")
    stage6_exact(v["finalBoundaryChecks"], STAGE6_FINAL_BOUNDARY, "final boundary checks")

    a = m["authorization"]
    if set(a) != STAGE6_AUTH_KEYS:
        fail("stage6: authorization schema mismatch")
    expected_consumed = mode == "verify"
    stage6_flag(a["approved"], True if mode != "plan" else False, "authorization approved")
    stage6_flag(a["consumed"], expected_consumed, "authorization consumed")
    if mode == "plan":
        if any(a[key] is not None for key in ("evidence", "scope", "sequence", "ceilings", "subAllocations", "closingBalances", "authorizationRequest")):
            fail("stage6: unapproved authorization cannot carry configuration evidence")
    else:
        evidence = a["evidence"]
        if not isinstance(evidence, str) or not evidence.strip():
            fail("stage6: Stage 6-specific setup authorization evidence required")
        flat = re.sub(r"[^a-z0-9]", "", evidence.lower())
        if "stage6" not in flat or "setup" not in flat or "stage5" in flat or "stage4" in flat:
            fail("stage6: authorization must be Stage 6 setup-only, not reused Stage 4 or Stage 5 approval")
        if mode == "verify" and ("closed" not in flat or "consumed" not in flat):
            fail("stage6: completed authorization record must state closure")
        stage6_exact(a["scope"], m["scope"], "authorized scope")
        stage6_exact(a["sequence"], m["sequence"], "authorized sequence")
        stage6_exact(a["ceilings"], m["planningCeilings"], "authorized ceilings")
        stage6_exact(a["subAllocations"], m["planningCeilings"]["participantSubAllocationsWei"], "authorized sub-allocations")
        stage6_exact(a["closingBalances"], m["expectedClosingBalancesAtCeiling"], "authorized closing balances")
        if a["authorizationRequest"] != "docs/M4E2_STAGE6_SETUP_AUTHORIZATION_REQUEST.md":
            fail("stage6: authorization request reference mismatch")

    if mode == "verify":
        detail = "completed verification record accepted; authorization is consumed and closed"
    elif mode == "broadcast":
        detail = "setup-only authorization accepted for next-order release; no broadcast is performed"
    else:
        detail = "preparation accepted; no setup transaction is authorized"
    print("Stage 6 offline " + detail + ". Live state, source finality, signatures, receipts and financial execution remain separate gates.")


RECOVERY_COMPLETED_RECEIPTS = [
    "0xf3ecdef6cc6010dd386facb55eaf76df98f363f0a57fe14a537eda9ba634ce13",
    "0x4665dc46c1bf9afec474fab987b787c1dbfcc00484f59a3c4cb6c195d8ec7b7f",
    "0x85f47f4101a1eae20205328c1f1f19c4e17ddb5781f6cc3274ac79981b52bd7c",
    "0x71f6c43b12bcc19f5610b6ace84f20d022d6e2d1111c8133587cb03f4b6d1d54",
    "0xc46c071a8ad82d5725169032f63b70ce10a6844c5c4904f130873bec57e3dba2",
    "0x90a852eb25a8755673ccd9aa4dac50860bb6359bce1560e56a7f97ca832f2f43",
    "0x809ae81361be2484e4fafce44128815650622a76818af89444e64d51d7a1d888",
    "0x3bb50fc12ce7d34e60d652b40144d67de8c40aaa0b63749543325d3bf5dd3dc1",
    "0x1586314451117401ff07800eb2d7dbd925a1dcc54ac9bee35805551421f2a8ba",
    "0xd32f5a2cdbc5148b6978d19c8324ebd8af3f02b086ec8c7453dc231953598216",
    "0x4d8e3bf4d4b128ca4aa8d01acce8268938dfe9e26a74cdef61b2763be475af45",
]


def validate_recovery_deadlines(now_timestamp, consent_deadline, draw_deadline, action):
    now_ = uint(now_timestamp, "live recovery timestamp")
    consent = uint(consent_deadline, "recovery consent deadline")
    draw = uint(draw_deadline, "recovery draw deadline")
    if action == "register":
        if consent - now_ < 4 * 60 * 60 or draw - now_ < 6 * 24 * 60 * 60:
            fail("recovery: insufficient consent or draw window before registration")
    elif action == "lock":
        if draw - now_ < 72 * 60 * 60:
            fail("recovery: less than 72 hours remain before irreversible collateral lock")
    elif action in ("attest", "activate"):
        if draw <= now_:
            fail("recovery: draw deadline passed before " + action)
    else:
        fail("recovery: unsupported deadline gate")


def validate_stage6_recovery(m, mode, order4_preparation=None, order4_typed=None):
    """Validate a recovery plan without producing transactions or signatures."""
    if mode not in ("plan", "broadcast", "verify", "preattest-oracle", "preattest-healthy", "preattest-signing", "additional-oracle"):
        fail("recovery: unsupported mode")
    if m.get("stageId") != "stage6-recovery":
        fail("recovery: wrong stage")
    if m.get("status") not in (
        "stage6-recovery-preparation-only-operator-approval-required",
        "stage6-recovery-authorized-preflight-held",
        "stage6-recovery-authorized-preflight-passed",
    ):
        fail("recovery: wrong or closed preparation status")
    if m.get("commandsIncluded") is not False:
        fail("recovery: the manifest must remain command-free")
    if mode == "plan":
        if (
            m.get("status") != "stage6-recovery-preparation-only-operator-approval-required"
            or m.get("authorized") is not False
        ):
            fail("recovery: preparation mode must remain unauthorized")
    elif m.get("status") not in (
        "stage6-recovery-authorized-preflight-held",
        "stage6-recovery-authorized-preflight-passed",
    ):
        fail("recovery: authorized recovery mode requires an explicit held or passed preflight status")
    if mode == "plan" and m.get("milestoneVerdict") is not None:
        fail("recovery: preparation cannot claim a verified milestone")
    if mode == "broadcast":
        expected_milestone = (
            "M4-E.2 STAGE 6 RECOVERY TRANSACTION "
            + str(m["verification"].get("nextOrder"))
            + " READY FOR OPERATOR EXECUTION"
        )
        if m.get("milestoneVerdict") != expected_milestone:
            fail("recovery: ready milestone mismatch")
    expected_keys = {
        "stageId", "status", "milestoneVerdict", "authorized", "commandsIncluded",
        "recoveryId", "verdict", "purpose", "blockedLegacyAuthorization",
        "preservedArtifacts", "liveSnapshot", "originalAgreement", "replacementTerms",
        "deadlineSafety", "transactions", "feePolicy", "expenditure", "expectedFinalState",
        "stage5Preservation", "verification", "authorization", "stopConditions",
    }
    if set(m) != expected_keys:
        fail("recovery: unrecognized manifest field")
    ready_verdicts = tuple(
        "M4-E.2 STAGE 6 RECOVERY TRANSACTION "
        + str(order)
        + " READY FOR OPERATOR EXECUTION"
        for order in range(1, 13)
    )
    if m["verdict"] not in (
        "M4-E.2 STAGE 6 REPLACEMENT AGREEMENT RECOVERY PACKAGE VERIFIED — OPERATOR APPROVAL REQUIRED",
        "M4-E.2 STAGE 6 RECOVERY EXECUTION HELD",
        *ready_verdicts,
    ):
        fail("recovery: required verdict mismatch")
    if len(m["transactions"]) != 12:
        fail("recovery: exactly twelve replacement actions required")

    legacy = load_public(ROOT / m["blockedLegacyAuthorization"]["manifest"])
    if (
        legacy.get("status") != "stage6-formally-blocked-superseded-by-recovery"
        or legacy.get("authorized") is not False
        or legacy.get("commandsIncluded") is not False
        or legacy.get("recoveryControl", {}).get("recoveryId") != m["recoveryId"]
        or len(legacy.get("sequence", [])) != 16
        or legacy.get("verification", {}).get("receipts", [])[:11] != RECOVERY_COMPLETED_RECEIPTS
        or any(legacy.get("verification", {}).get("receipts", [])[11:])
        or not legacy.get("authorization", {}).get("approved")
    ):
        fail("recovery: original Stage 6 authorization is not blocked or historical record changed")
    if m["blockedLegacyAuthorization"].get("status") != legacy["status"]:
        fail("recovery: legacy block reference mismatch")

    amendment = load_public(ROOT / "deployments/m4e2.stage6.expenditure.amendment.json")
    if (
        amendment.get("amendmentId") != "M4E2-STAGE6-EXPENDITURE-20261130"
        or amendment.get("authorized") is not True
        or amendment.get("consumed") is not False
        or amendment.get("status") != "authorized-active-not-consumed"
    ):
        fail("recovery: original expenditure amendment history was not preserved")

    preserved = m["preservedArtifacts"]
    expected_preserved = {
        "originalStage6Manifest": "deployments/m4e2.stage6.pending.json",
        "originalExpenditureAuthorization": "deployments/m4e2.stage6.expenditure.amendment.json",
        "completedReceipts": [f"deployments/m4e2.stage6.tx{i}.reconciliation.json" for i in range(1, 12)],
        "originalSigningTerms": "deployments/m4e2.stage6.tx8.signing.terms.json",
        "originalCollateralEvidence": "deployments/m4e2.stage6.tx11.reconciliation.json",
        "unexecutedOriginalOrders": [12, 13, 14, 15, 16],
        "unexecutedOrdersRemainUnreceipted": True,
    }
    stage6_exact(preserved, expected_preserved, "preserved original Stage 6 artifacts")
    for i, expected_hash in enumerate(RECOVERY_COMPLETED_RECEIPTS, 1):
        receipt = load_public(ROOT / f"deployments/m4e2.stage6.tx{i}.reconciliation.json").get("receipt", {})
        if receipt.get("transactionHash", "").lower() != expected_hash:
            fail("recovery: completed receipt " + str(i) + " changed")

    if m["stage5Preservation"].get("artifact") != "deployments/m4e2.stage5.verified.json":
        fail("recovery: Stage 5 evidence reference mismatch")
    stage5 = load_public(ROOT / m["stage5Preservation"]["artifact"])
    stage1 = load_public(ROOT / "deployments/m4e2.stage1.verified.json")
    stage2 = load_public(ROOT / "deployments/m4e2.stage2.verified.json")
    stage3a = load_public(ROOT / "deployments/m4e2.stage3a.verified.json")
    stage3b = load_public(ROOT / "deployments/m4e2.stage3b.verified.json")
    stage4 = load_public(ROOT / "deployments/m4e2.stage4.verified.json")
    if (
        stage5.get("status") != "stage5-verified-financial-route-configured"
        or stage5.get("authorization", {}).get("consumed") is not True
        or stage5.get("verifiedState", {}).get("reactive", {}).get("active") is not True
        or stage5.get("verifiedState", {}).get("subscription", {}).get("matches") != 1
        or m["stage5Preservation"].get("noRecoveryActionsTouchStage5") is not True
    ):
        fail("recovery: Stage 5 preserved state or route evidence mismatch")
    runtime = m["liveSnapshot"]["runtimeAndBindingEvidence"]
    expected_runtime = {
        "BaseManager": (stage3b["conditionalAddresses"]["manager"], stage3b["factoryDeployment"]["runtimeHashes"]["manager"]),
        "BaseLiquidityVault": (stage3b["conditionalAddresses"]["liquidityVault"], stage3b["factoryDeployment"]["runtimeHashes"]["vault"]),
        "BaseTestnetCreditFactory": (stage3b["conditionalAddresses"]["nestedFactory"], stage3b["factoryDeployment"]["runtimeHashes"]["factory"]),
        "BaseDemoDeploymentFactory": (stage3b["conditionalAddresses"]["outerFactoryNonce18"], stage3b["factoryDeployment"]["runtimeHashes"]["outer"]),
        "BaseDemoToken": (stage1["tokenPreflight"]["predictedAddress"], stage1["tokenPreflight"]["runtimeBytecodeHash"]),
        "UnichainCollateralVault": (stage2["predictedAddress"], stage2["expectedRuntimeHashWithBinderAndChainImmutables"]),
        "BaseVerifier": (stage3b["verifierDeployment"]["address"], stage3b["verifierDeployment"]["runtimeHash"]),
        "BaseOracle": (stage1["oracle"]["predictedAddress"], stage1["oracle"]["runtimeHashWithOperatorImmutable"]),
        "BaseMarket": (stage3a["marketReceipt"]["contractAddress"], stage3a["marketReceipt"]["runtimeHash"]),
        "BaseAdapter": (stage3b["adapterDeployment"]["address"], stage3b["adapterDeployment"]["runtimeHash"]),
        "BaseRiskSignalRegistry": (stage4["registry"]["address"], stage4["registry"]["runtimeHash"]),
        "BaseFinancialCallbackReceiver": (stage4["receiver"]["address"], stage4["receiver"]["runtimeHash"]),
        "LasnaFinancialReactive": (stage4["reactive"]["address"], stage4["reactive"]["runtimeHash"]),
    }
    for name, (expected_address, expected_hash) in expected_runtime.items():
        evidence = runtime.get(name)
        if (
            not isinstance(evidence, dict)
            or address(evidence.get("address"), "runtime evidence " + name) != expected_address.lower()
            or evidence.get("runtimeHash", "").lower() != expected_hash.lower()
        ):
            fail("recovery: runtime hash/address differs from authoritative deployment evidence for " + name)
    if (
        address(runtime["BaseCallbackProxy"]["address"], "Stage 5 provider proxy")
        != address(stage5["bindings"]["baseProxy"], "Stage 5 provider proxy")
        or address(runtime["liveBindingChecks"]["reactiveRegistry"], "Reactive registry")
        != address(stage5["bindings"]["registry"], "Stage 5 registry")
        or address(runtime["liveBindingChecks"]["reactiveManager"], "Reactive manager")
        != address(stage5["bindings"]["manager"], "Stage 5 manager")
        or address(runtime["liveBindingChecks"]["reactiveReceiver"], "Reactive receiver")
        != address(stage5["bindings"]["receiver"], "Stage 5 receiver")
        or address(runtime["liveBindingChecks"]["reactiveOperator"], "Reactive operator")
        != address(stage4["reactive"]["operator"], "Stage 4 Reactive operator")
        or runtime["liveBindingChecks"]["reactiveActive"] is not True
        or runtime["liveBindingChecks"]["reactiveCallbackGas"] != stage5["verifiedState"]["reactive"]["callbackGas"]
        or address(runtime["liveBindingChecks"]["registryMarket"], "registry market")
        != address(stage4["registry"]["market"], "Stage 4 registry market")
        or runtime["liveBindingChecks"]["registryManager"] != stage5["bindings"]["manager"]
        or runtime["liveBindingChecks"]["receiverManager"] != stage5["bindings"]["manager"]
        or runtime["liveBindingChecks"]["receiverRegistry"] != stage5["bindings"]["registry"]
        or not re.fullmatch(r"0x[0-9a-fA-F]{64}", stage5["verifiedState"]["providers"]["base"]["implementationSlot"])
        or ("0x" + stage5["verifiedState"]["providers"]["base"]["implementationSlot"][-40:]).lower()
        != address(stage1["tokenPreflight"]["providerImplementation"], "Stage 1 Base provider implementation")
    ):
        fail("recovery: Stage 5 live bindings differ from authoritative deployment evidence")

    original = m["originalAgreement"]
    if (
        original.get("agreementId") != "0x4d42b6ea113f77cfea4520a01b7cc0481c9ee542bbaaa4c2efd67ad7cd4a8239"
        or original.get("lotId") != "0x22d29754c9f9436249f3b38f4f1029ccba79283f5745b090db839b3510a1b6c3"
        or original.get("stateAtSnapshot") != "Draft"
        or original.get("drawDeadlinePassedAtSnapshot") is not True
        or original.get("lenderCommitmentWei") != 300_000_000
        or original.get("reservedWei") != 0
        or original.get("collateralPermanentlyLockedWei") != 1_000_000_000_000_000
    ):
        fail("recovery: original agreement state mismatch")

    terms = m["replacementTerms"]
    if terms.get("absoluteDeadlinesIncluded") is not False or terms.get("liveSignaturesIncluded") is not False:
        fail("recovery: absolute deadlines or live signatures must not be included")
    if (
        terms.get("borrowerNonce") != 1 or terms.get("lenderNonce") != 1
        or terms.get("consentDeadlineRule") != "fresh Base signing anchor + 21600"
        or terms.get("drawDeadlineRule") != "fresh Base signing anchor + 604800"
        or terms.get("maturityRule") != "drawDeadline + 31536000"
        or terms.get("maximumTermSeconds") != 31_536_000
        or terms.get("termSeconds") != 31_536_000
        or terms.get("relationships") != {
            "consentDeadline >= registration block.timestamp": True,
            "drawDeadline > registration block.timestamp": True,
            "maturity > drawDeadline": True,
            "maturity - drawDeadline <= MAX_TERM": True,
        }
    ):
        fail("recovery: deadline terms do not match implementation")

    expected_order = [
        ("base", "expireUnused(bytes32)"),
        ("base", "setCommitment(bytes32,uint256)"),
        ("unichain", "native transfer"),
        ("base", "register((address,address,address,uint256,bytes32,uint256,address,address,bytes32,uint256,uint256,uint256,uint256,uint256,uint64,uint64,uint64,uint64,uint16),bytes,bytes)"),
        ("base", "setCommitment(bytes32,uint256)"),
        ("unichain", "bind(bytes32,address,uint256)"),
        ("unichain", "lock(bytes32)"),
        ("base", "acceptLock((uint256,address,uint256,address,address,uint256,bytes32,bytes32,uint256,bytes32,bytes32,address,uint256,bytes32,uint64,uint64,uint64),bytes[])"),
        ("base", "update(uint256)"),
        ("base", "activate(bytes32)"),
        ("base", "setPosition(address,uint256,uint256)"),
        ("base", "setPosition(address,uint256,uint256)"),
    ]
    for i, (item, expected) in enumerate(zip(m["transactions"], expected_order), 1):
        if item.get("order") != i or (item.get("chain"), item.get("signature")) != expected:
            fail("recovery: transaction order or function mismatch at " + str(i))
        if item.get("operatorFeeWei") != 0 or item.get("l1FeeMultiplier") != 4:
            fail("recovery: fee allowance or operator fee mismatch at " + str(i))
        for field in ("gasLimit", "executionGasPriceCapWei", "l1FeeUpperBoundWei",
                      "individualCeilingWei", "valueWei"):
            uint(item.get(field), "recovery transaction " + str(i) + " " + field)
        if item["individualCeilingWei"] < (
            item["valueWei"] + item["gasLimit"] * item["executionGasPriceCapWei"]
            + 4 * item["l1FeeUpperBoundWei"]
        ):
            fail("recovery: individual ceiling does not cover execution and 4x L1 at " + str(i))

    deadline_safety = m["deadlineSafety"]
    if (
        deadline_safety.get("minimumConsentRemainingAtRegistrationSeconds") < 4 * 3600
        or deadline_safety.get("minimumDrawRemainingAtRegistrationSeconds") < 6 * 86400
        or deadline_safety.get("minimumDrawRemainingAtLockSeconds") < 72 * 3600
        or deadline_safety.get("recheckAtAttestation") is not True
        or deadline_safety.get("recheckAtActivation") is not True
        or deadline_safety.get("stopIfInsufficient") is not True
    ):
        fail("recovery: deadline safety policy weakened")

    expenditure = m["expenditure"]
    root = expenditure["additionalRootExpenditureCeilingWei"]
    allocations = expenditure["participantSubAllocationsWei"]
    if (
        allocations.get("rootOrders") != [3, 6, 8, 9, 10, 11, 12]
        or allocations.get("lenderOrders") != [2, 4, 5]
        or allocations.get("borrowerOrders") != [7]
    ):
        fail("recovery: corrected root/lender/borrower expenditure classification mismatch")
    approved_amendment = expenditure.get("authorizedAmendment")
    expected_amendment_ceilings = {
        str(item["order"]): item["individualCeilingWei"]
        for item in m["transactions"][1:]
    }
    renewal_amendment = expenditure.get("collateralRenewalAuthorizedAmendment")
    renewal_allowance = 0
    if renewal_amendment is not None:
        if renewal_amendment != {
            "status": "operator-approved-conditional",
            "approvalEvidence": "User explicitly authorized one collateral attestation renewal conditional on source verification and exact preflight.",
            "maxTransactions": 1,
            "individualCeilingWei": 80_000_000_000_000,
            "previousBaseRootCeilingWei": 255_000_000_000_000,
            "revisedBaseRootCeilingWei": 335_000_000_000_000,
            "previousRootAggregateWei": 1_303_000_000_000_000,
            "revisedRootAggregateWei": 1_383_000_000_000_000,
        }:
            fail("recovery: collateral renewal amendment differs from operator authorization")
        renewal_allowance = 80_000_000_000_000
    renewal_final = expenditure.get("collateralRenewalFinalAuthorizedAmendment")
    if renewal_final is not None:
        if renewal_amendment is None or renewal_final != {
            "status": "operator-approved-conditional",
            "approvalEvidence": "User explicitly authorized the final single-renewal expenditure amendment.",
            "maxTransactions": 1,
            "previousIndividualCeilingWei": 80_000_000_000_000,
            "revisedIndividualCeilingWei": 200_000_000_000_000,
            "additionalAuthorizationWei": 120_000_000_000_000,
            "previousBaseRootCeilingWei": 385_000_000_000_000,
            "revisedBaseRootCeilingWei": 505_000_000_000_000,
            "previousRootAggregateWei": 1_433_000_000_000_000,
            "revisedRootAggregateWei": 1_553_000_000_000_000,
        }:
            fail("recovery: final renewal amendment differs from operator authorization")
        renewal_allowance += 120_000_000_000_000
    coordinated = expenditure.get("coordinatedFinancialAuthorizedAmendment")
    coordinated_allowance = 0
    if coordinated is not None:
        if renewal_amendment is None or coordinated != {
            "status": "operator-approved-conditional",
            "approvalEvidence": "User explicitly authorized one oracle refresh and one risk signal, conditional on source qualification and preflight.",
            "oracleRefreshMaxTransactions": 1,
            "oraclePrice": 1_000_000_000_000,
            "oracleIndividualCeilingWei": 25_000_000_000_000,
            "signalMaxTransactions": 1,
            "signalIndividualCeilingWei": 25_000_000_000_000,
            "previousBaseRootCeilingWei": 335_000_000_000_000,
            "revisedBaseRootCeilingWei": 385_000_000_000_000,
            "previousRootAggregateWei": 1_383_000_000_000_000,
            "revisedRootAggregateWei": 1_433_000_000_000_000,
        }:
            fail("recovery: coordinated financial amendment differs from operator authorization")
        coordinated_allowance = 50_000_000_000_000
    if renewal_final is not None and coordinated is None:
        fail("recovery: final renewal amendment requires coordinated authorization")
    additional_oracle = expenditure.get("additionalOracleAuthorizedAmendment")
    additional_oracle_allowance = 0
    if additional_oracle is not None:
        if renewal_final is None or coordinated is None or additional_oracle != {
            "status": "operator-approved-conditional",
            "approvalEvidence": "User explicitly authorized one additional oracle refresh at the unchanged price.",
            "maxTransactions": 1,
            "price": 1_000_000_000_000,
            "individualCeilingWei": 25_000_000_000_000,
            "previousBaseRootCeilingWei": 505_000_000_000_000,
            "revisedBaseRootCeilingWei": 530_000_000_000_000,
            "previousRootAggregateWei": 1_553_000_000_000_000,
            "revisedRootAggregateWei": 1_578_000_000_000_000,
        }:
            fail("recovery: additional oracle amendment differs from operator authorization")
        additional_oracle_allowance = 25_000_000_000_000
    order8_amendment = expenditure.get("order8AuthorizedAmendment")
    if order8_amendment is not None:
        if order8_amendment != {
            "status": "operator-approved",
            "approvalEvidence": "User explicitly authorized recovery order 8 expenditure amendment in conversation.",
            "order": 8,
            "previousIndividualCeilingWei": 26_000_000_000_000,
            "revisedIndividualCeilingWei": 150_000_000_000_000,
            "additionalAuthorizationWei": 124_000_000_000_000,
            "previousBaseRootCeilingWei": 131_000_000_000_000,
            "revisedBaseRootCeilingWei": 255_000_000_000_000,
            "previousRootAggregateWei": 1_179_000_000_000_000,
            "revisedRootAggregateWei": 1_303_000_000_000_000,
        }:
            fail("recovery: order 8 amendment differs from explicit operator authorization")
        if (m["transactions"][7]["individualCeilingWei"] != 150_000_000_000_000
            or expenditure["baseRootCeilingWei"] != 255_000_000_000_000 + renewal_allowance + coordinated_allowance + additional_oracle_allowance
            or root != 1_303_000_000_000_000 + renewal_allowance + coordinated_allowance + additional_oracle_allowance):
            fail("recovery: order 8 amendment expenditure totals mismatch")
        expected_amendment_ceilings["8"] = 26_000_000_000_000
    if (
        not isinstance(approved_amendment, dict)
        or approved_amendment.get("amendmentId") != "M4E2-STAGE6-RECOVERY-EXPENDITURE-20261202"
        or approved_amendment.get("status") != "operator-approved"
        or approved_amendment.get("appliesToOrders") != list(range(2, 13))
        or approved_amendment.get("individualCeilingsWei") != expected_amendment_ceilings
        or approved_amendment.get("baseRootCeilingWei") != 131_000_000_000_000
        or approved_amendment.get("unichainRootCeilingWei") != 1_048_000_000_000_000
        or approved_amendment.get("rootAggregateWei") != 1_179_000_000_000_000
        or approved_amendment.get("lenderCeilingWei") != 77_000_000_000_000
        or approved_amendment.get("borrowerCeilingWei") != 1_024_000_000_000_000
        or approved_amendment.get("lasnaCeilingWei") != 0
        or not isinstance(approved_amendment.get("approvalEvidence"), str)
        or not approved_amendment["approvalEvidence"].strip()
    ):
        fail("recovery: approved expenditure amendment does not match the authorized ceilings")
    if root != expenditure["baseRootCeilingWei"] + expenditure["unichainRootCeilingWei"]:
        fail("recovery: root aggregate does not reconcile")
    explicit_root_orders = allocations["rootOrders"]
    if root != renewal_allowance + coordinated_allowance + additional_oracle_allowance + sum(t["individualCeilingWei"] for t in m["transactions"]
                   if t["order"] in explicit_root_orders and t["signerRole"] == "root"):
        fail("recovery: remaining root transaction ceilings do not sum to root aggregate")
    if root != renewal_allowance + coordinated_allowance + additional_oracle_allowance + sum(m["transactions"][i - 1]["individualCeilingWei"] for i in explicit_root_orders):
        fail("recovery: explicit root-order allocation does not reconcile")
    if expenditure["baseRootCeilingWei"] != renewal_allowance + coordinated_allowance + additional_oracle_allowance + sum(
        m["transactions"][i - 1]["individualCeilingWei"]
        for i in explicit_root_orders
        if m["transactions"][i - 1]["chain"] == "base"
    ):
        fail("recovery: Base root-order allocation mismatch")
    if expenditure["unichainRootCeilingWei"] != sum(
        m["transactions"][i - 1]["individualCeilingWei"]
        for i in explicit_root_orders
        if m["transactions"][i - 1]["chain"] == "unichain"
    ):
        fail("recovery: Unichain root-order allocation mismatch")
    if allocations["baseLenderOrders2_4_5"] != sum(
        m["transactions"][i - 1]["individualCeilingWei"]
        for i in allocations["lenderOrders"]
    ):
        fail("recovery: lender participant allocation mismatch")
    if allocations["unichainBorrowerLockAndFeeCeiling"] != sum(
        m["transactions"][i - 1]["individualCeilingWei"]
        for i in allocations["borrowerOrders"]
    ):
        fail("recovery: borrower participant allocation mismatch")
    if expenditure["participantSubAllocationsWei"].get("participantTransfersAddedToRootAgain") is not False:
        fail("recovery: participant funding is double-counted")
    if expenditure["historicalAggregateExternalAndFeesWei"] != (
        expenditure["historicalRootExpenditureWei"]
        + expenditure["historicalLenderFeeExpenditureWei"]
        + expenditure["historicalBorrowerFeeExpenditureWei"]
    ):
        fail("recovery: historical expenditure aggregate mismatch")
    if expenditure["historicalGrossTransactionsIncludingPermanentCollateralWei"] != (
        expenditure["historicalAggregateExternalAndFeesWei"]
        + expenditure["originalPermanentCollateralWei"]
    ):
        fail("recovery: historical gross transaction cash flow mismatch")

    verification = m["verification"]
    receipts = verification.get("receipts")
    if not isinstance(receipts, list) or len(receipts) != 12:
        fail("recovery: twelve sequential receipt gates are required")
    count = 0
    for i, receipt in enumerate(receipts):
        if receipt is None:
            if any(later is not None for later in receipts[i + 1:]):
                fail("recovery: a receipt is recorded before its predecessor")
            break
        if (
            not isinstance(receipt, dict)
            or receipt.get("order") != i + 1
            or not re.fullmatch(r"0x[0-9a-fA-F]{64}", receipt.get("transactionHash", ""))
            or receipt.get("status") != "0x1"
        ):
            fail("recovery: malformed or unsuccessful receipt at " + str(i + 1))
        count += 1
    if verification.get("nextOrder") != count + 1:
        fail("recovery: next action is not the first unreceipted transaction")
    if mode == "plan" and (count != 0 or verification.get("finalStateVerified") is not False):
        fail("recovery: preparation cannot contain execution or final-state evidence")
    if mode == "verify" and (count != 12 or verification.get("finalStateVerified") is not True):
        fail("recovery: full sequential receipt record is incomplete")

    authorization = m["authorization"]
    if mode == "plan":
        if authorization.get("authorized") is not False or authorization.get("approvalEvidence") is not None:
            fail("recovery: plan must remain unauthorized")
    elif mode == "broadcast":
        if authorization.get("authorized") is not True or not authorization.get("approvalEvidence"):
            fail("recovery: recovery broadcast is not authorized")
        if authorization.get("preflightStatus") != "passed":
            fail("recovery: mandatory preflight has not passed; execution is held")
        if count >= 12:
            fail("recovery: all actions are already receipted; use recovery-verify")
        if verification.get("nextOrder") == 2:
            order2_preflight = authorization.get("order2Preflight")
            stage6_exact(order2_preflight, {
                "readOnly": True,
                "signatureOrBroadcastGenerated": False,
                "observedAtUTC": "2026-12-02T13:33:44Z",
                "chainId": 84532,
                "signer": "0x7345d4b839b6567525268dc89d12301eb86ef6f6",
                "latestNonce": 4,
                "pendingNonce": 4,
                "originalCommitmentWei": 300_000_000,
                "lenderFreeLiquidityWei": 1_000_000_000,
                "lenderReservedLiquidityWei": 0,
                "currentBalancesWei": {
                    "baseRootSigner": 29_365_938_410_266_513,
                    "unichainRootSigner": 8_864_606_648_770_920,
                    "baseLender": 152_612_506_566_067,
                    "unichainBorrower": 49_790_025_499_885,
                },
                "simulationEstimateGas": 56_383,
                "simulationEthCallSucceeded": True,
                "gasLimit": 80_000,
                "maxPriorityFeePerGasWei": 1_000_000,
                "maxFeePerGasWei": 15_000_000,
                "operatorFeeWei": 0,
                "feeBlockNumber": 66_482_297,
                "feeBlockHash": "0x8f3e4131cae13f06536b26558462fb2b010a76e25c4685b0dbd6ca58543f61ae",
                "feeBlockTimestamp": 1_796_218_328,
                "independentL1FeeQuotes": [
                    {"rpc": "https://base-sepolia-rpc.publicnode.com", "wei": 437_250_222_339},
                    {"rpc": "https://sepolia.base.org", "wei": 437_250_222_339},
                ],
                "unsignedRlp": "0x02f86e83014a3404830f424083e4e1c0830138809487b3e5ca30c3ccdd6182539ffff004dba47f386580b844b98289b34d42b6ea113f77cfea4520a01b7cc0481c9ee542bbaaa4c2efd67ad7cd4a82390000000000000000000000000000000000000000000000000000000000000000c0",
                "calldata": "0xb98289b34d42b6ea113f77cfea4520a01b7cc0481c9ee542bbaaa4c2efd67ad7cd4a82390000000000000000000000000000000000000000000000000000000000000000",
                "projectedExpenditureWithFourTimesL1AndTwentyPercentHeadroomWei": 3_538_801_067_228,
                "approvedIndividualCeilingWei": 25_000_000_000_000,
            }, "order 2 fresh preflight")
            quoted_l1 = max(quote["wei"] for quote in order2_preflight["independentL1FeeQuotes"])
            raw_expenditure = (
                order2_preflight["gasLimit"] * order2_preflight["maxFeePerGasWei"]
                + 4 * quoted_l1
                + order2_preflight["operatorFeeWei"]
            )
            projected = (raw_expenditure * 6 + 4) // 5
            if (
                projected != order2_preflight["projectedExpenditureWithFourTimesL1AndTwentyPercentHeadroomWei"]
                or projected > m["transactions"][1]["individualCeilingWei"]
            ):
                fail("recovery: order 2 expenditure exceeds its authorized ceiling")
        elif verification.get("nextOrder") == 3:
            order3_preflight = authorization.get("order3Preflight")
            stage6_exact(order3_preflight, {
                "readOnly": True,
                "signatureOrBroadcastGenerated": False,
                "chainId": 1301,
                "signer": "0xb108b6f40e5aefdc8475b053be4248c53ef07b0f",
                "target": "0x18cd37c55cdc0f4e948aaaefc68b23f4a327a295",
                "method": "native transfer",
                "nonceLatest": 7,
                "noncePending": 7,
                "valueWei": 1_000_000_000_000_000,
                "gasEstimate": 21_000,
                "gasLimit": 30_000,
                "maxPriorityFeePerGasWei": 1_000_000,
                "maxFeePerGasWei": 3_000_000,
                "operatorFeeWei": 0,
                "senderBalanceWei": 8_864_606_648_770_920,
                "recipientBalanceWei": 49_790_025_499_885,
                "feeBlockNumber": 69_367_238,
                "feeBlockHash": "0x00572d3421f32501943014e0faafa1666372e2e4671d616907745f4f636952ae",
                "feeBlockTimestamp": 1_796_219_666,
                "independentL1FeeQuotes": [
                    {"rpc": "https://sepolia.unichain.org", "wei": 596_384_941_615},
                    {"rpc": "https://unichain-sepolia-rpc.publicnode.com", "wei": 596_384_941_615},
                ],
                "unsignedRlp": "0x02ee82051507830f4240832dc6c08275309418cd37c55cdc0f4e948aaaefc68b23f4a327a29587038d7ea4c6800080c0",
                "projectedExpenditureWithFourTimesL1AndTwentyPercentHeadroomWei": 1_002_970_647_719_752,
                "approvedIndividualCeilingWei": 1_024_000_000_000_000,
            }, "order 3 fresh preflight")
            tx3 = m["transactions"][2]
            if (
                tx3["chainId"] != order3_preflight["chainId"]
                or address(tx3["signer"], "order 3 signer") != address(order3_preflight["signer"], "order 3 preflight signer")
                or address(tx3["target"], "order 3 target") != address(order3_preflight["target"], "order 3 preflight target")
                or tx3["valueWei"] != order3_preflight["valueWei"]
                or tx3["gasLimit"] != order3_preflight["gasLimit"]
                or tx3["executionGasPriceCapWei"] != order3_preflight["maxFeePerGasWei"]
                or tx3["l1FeeUpperBoundWei"] != max(q["wei"] for q in order3_preflight["independentL1FeeQuotes"])
                or tx3["individualCeilingWei"] != order3_preflight["approvedIndividualCeilingWei"]
                or order3_preflight["senderBalanceWei"] < order3_preflight["valueWei"]
            ):
                fail("recovery: order 3 transaction does not match its fresh authorized preflight")
            l1_fee = max(q["wei"] for q in order3_preflight["independentL1FeeQuotes"])
            raw_expenditure = (
                order3_preflight["gasLimit"] * order3_preflight["maxFeePerGasWei"]
                + 4 * l1_fee
                + order3_preflight["operatorFeeWei"]
            )
            projected = order3_preflight["valueWei"] + (raw_expenditure * 6 + 4) // 5
            if (
                projected != order3_preflight["projectedExpenditureWithFourTimesL1AndTwentyPercentHeadroomWei"]
                or projected > tx3["individualCeilingWei"]
                or order3_preflight["senderBalanceWei"] < projected
            ):
                fail("recovery: order 3 expenditure or balance exceeds its authorized ceiling")
        if verification.get("nextOrder") == 4:
            p = authorization.get("order4Preflight")
            if not isinstance(p, dict):
                fail("recovery: order 4 preflight missing")
            required_true = ("readOnly", "signaturesVerifiedLocally", "typedDataVerifiedLocally", "normalizedLotZero", "submittedLotDerived", "borrowerNonceUnused", "lenderNonceUnused", "agreementAbsent", "lotUnbound", "sourcePositionEmpty", "localForkSucceeded")
            if any(p.get(k) is not True for k in required_true) or p.get("signatureFilesTransmitted") is not False:
                fail("recovery: order 4 signature, state or simulation evidence missing")
            tx4 = m["transactions"][3]
            if p.get("chainId") != 84532 or address(p.get("signer"), "order 4 signer") != address(tx4["signer"], "authorized lender") or address(p.get("target"), "order 4 target") != address(tx4["target"], "authorized manager"):
                fail("recovery: order 4 chain, signer or target mismatch")
            if p.get("lenderNonceLatest") != p.get("lenderNoncePending") or p.get("lenderNonceLatest") != 5:
                fail("recovery: order 4 lender nonce mismatch")
            if p.get("gasLimit") != tx4["gasLimit"] or p.get("maxFeePerGasWei") != tx4["executionGasPriceCapWei"] or p.get("maxPriorityFeePerGasWei") != 1_000_000 or p.get("calldataBytes") != 932 or p.get("unsignedEip1559Bytes") != 979:
                fail("recovery: order 4 transaction shape mismatch")
            if uint(p.get("localForkMeasuredGas"), "fork gas") + uint(p.get("intrinsicGas"), "intrinsic gas") > p["gasLimit"] or p.get("localForkCallGasCap") != 600_000:
                fail("recovery: order 4 gas simulation exceeds limit")
            preparation = order4_preparation if order4_preparation is not None else load_public(ROOT / "deployments/m4e2.stage6.recovery.tx4.signing-preparation.json")
            typed = order4_typed if order4_typed is not None else load_public(ROOT / "deployments/m4e2.stage6.recovery.tx4.typed-data.json")
            if any(p.get(k) != preparation.get(k) for k in ("agreementId", "termsHash", "lotId", "digest")) or typed["message"].get("lotId") != "0x" + "00" * 32:
                fail("recovery: order 4 typed data or identifier mismatch")
            domain = typed.get("domain", {})
            message = typed.get("message", {})
            terms = m["replacementTerms"]
            if domain != {"name": "Covenant", "version": "3", "chainId": 84532, "verifyingContract": "0xF3EB9c4bDD0cB5B538c8B9ccb6b81A7898798E81"} or typed.get("primaryType") != "Terms":
                fail("recovery: order 4 EIP-712 domain mismatch")
            for field in ("borrower", "lender", "collateralVault", "market", "debtor", "policy"):
                if str(message.get(field, "")).lower() != str(terms[field]).lower():
                    fail("recovery: order 4 signed party or policy mismatch")
            for field, source in (("collateralChainId", "collateralChainId"), ("collateralAmount", "collateralAmountWei"), ("cap", "commitmentCap"), ("autonomousRepayment", "autonomousRepayment"), ("maxHealth", "maxHealth"), ("borrowerNonce", "borrowerNonce"), ("lenderNonce", "lenderNonce"), ("grace", "graceSeconds"), ("ltvBps", "ltvBps")):
                if int(message.get(field, -1)) != int(terms[source]):
                    fail("recovery: order 4 signed financial term mismatch")
            if message.get("consentDeadline") != preparation.get("consentDeadline") or message.get("drawDeadline") != preparation.get("drawDeadline") or message.get("maturity") != preparation.get("maturity") or message["maturity"] - message["drawDeadline"] != 31_536_000:
                fail("recovery: order 4 signed deadline mismatch")
            if p.get("baseTimestamp") != verification.get("liveWindowCheck", {}).get("latestBaseTimestamp") or p.get("localForkBlock") != p.get("baseBlock") or not re.fullmatch(r"0x[0-9a-fA-F]{64}", p.get("baseBlockHash", "")):
                fail("recovery: order 4 block or time evidence mismatch")
            if p.get("independentRpc") != "https://base-sepolia.gateway.tenderly.co" or p.get("independentL1UpperBoundWei") != p.get("l1UpperBoundWei"):
                fail("recovery: order 4 independent L1 quote mismatch")
            fee = (6 * (p["gasLimit"] * p["maxFeePerGasWei"] + 4 * uint(p.get("l1UpperBoundWei"), "L1 bound") + uint(p.get("operatorFeeWei"), "operator fee")) + 4) // 5
            if fee != p.get("projectedFeeWei") or p.get("approvedIndividualCeilingWei") != tx4["individualCeilingWei"] or fee > tx4["individualCeilingWei"] or fee > uint(p.get("lenderAllowanceRemainingWei"), "lender allowance") or fee > uint(p.get("lenderBalanceWei"), "lender balance") or p["lenderAllowanceRemainingWei"] != expenditure["remainingAfterOrder3"]["baseLenderWei"]:
                fail("recovery: order 4 fee or lender allowance invalid")
        if verification.get("nextOrder") == 8:
            p = authorization.get("order8Preflight")
            if not isinstance(p, dict) or any(p.get(k) is not True for k in ("signaturesVerifiedLocally", "distinctAuthorizedSigners", "sourceFinalityReconciled", "localForkSucceeded", "independentFeeQuotesMatch", "verifierReady")):
                fail("recovery: order 8 finality, signatures or simulation missing")
            if p.get("chainId") != 84532 or p.get("nonceLatest") != p.get("noncePending") or p.get("nonceLatest") != 27 or p.get("gasLimit") != 550_000 or p.get("maxFeePerGasWei") != 15_000_000:
                fail("recovery: order 8 transaction parameters mismatch")
            if not (0 < p.get("expiresAt", 0) - p.get("baseTimestamp", 0) <= 1800) or p.get("localForkBlock") != p.get("baseBlock"):
                fail("recovery: order 8 attestation expiry or fork block mismatch")
            fee = (6 * (p["gasLimit"] * p["maxFeePerGasWei"] + 4 * uint(p.get("l1UpperBoundWei"), "order 8 L1 upper bound") + uint(p.get("operatorFeeWei"), "order 8 operator fee")) + 4) // 5
            if fee != p.get("projectedExpenditureWei") or fee > m["transactions"][7]["individualCeilingWei"] or fee > p.get("rootBalanceWei", 0) or fee > expenditure["baseRootCeilingWei"]:
                fail("recovery: order 8 expenditure exceeds authorization")
            if not re.fullmatch(r"[0-9a-f]{64}", p.get("calldataSha256", "")) or p.get("exactUnsignedBytes") != 1139:
                fail("recovery: order 8 calldata or unsigned transaction evidence missing")
        if verification.get("nextOrder") == 9:
            p = authorization.get("order9Preflight")
            if not isinstance(p, dict) or any(p.get(k) is not True for k in ("acceptedEvidenceVerified", "agreementDraft", "oracleRuntimeVerified", "oracleOperatorVerified", "simulationSucceeded", "independentFeeQuotesMatch")):
                fail("recovery: order 9 evidence or oracle simulation missing")
            if p.get("price") != 1_000_000_000_000 or p.get("chainId") != 84532 or p.get("nonceLatest") != p.get("noncePending") or p.get("nonceLatest") != 28 or p.get("gasLimit") != 90_000 or p.get("maxFeePerGasWei") != 15_000_000:
                fail("recovery: order 9 price or transaction parameters mismatch")
            fee = (6 * (p["gasLimit"] * p["maxFeePerGasWei"] + 4 * uint(p.get("l1UpperBoundWei"), "order 9 L1 upper bound") + uint(p.get("operatorFeeWei"), "order 9 operator fee")) + 4) // 5
            if fee != p.get("projectedExpenditureWei") or fee > m["transactions"][8]["individualCeilingWei"] or fee > p.get("rootBalanceWei", 0) or fee > p.get("remainingBaseRootWei", 0):
                fail("recovery: order 9 expenditure exceeds authorization")
        window = verification.get("liveWindowCheck")
        action = {4: "register", 7: "lock", 8: "attest", 10: "activate"}.get(count + 1)
        if action:
            if not isinstance(window, dict):
                fail("recovery: fresh deadline window check required before " + action)
            validate_recovery_deadlines(
                window.get("latestBaseTimestamp"),
                window.get("consentDeadline"),
                window.get("drawDeadline"),
                action,
            )
    elif mode == "preattest-oracle":
        auth = authorization.get("preAttestationSetup")
        p = auth.get("oraclePreflight") if isinstance(auth, dict) else None
        if authorization.get("authorized") is not True or not authorization.get("approvalEvidence") or count != 9 or verification.get("nextOrder") != 10:
            fail("recovery: pre-attestation oracle requires authorized first nine receipts")
        if not isinstance(auth, dict) or auth.get("operatorAvailabilityConfirmed") is not True or auth.get("attestorsAvailable") != 3 or auth.get("singleTrustDomainAcknowledged") is not True or auth.get("timingRiskAccepted") is not True or auth.get("reorderAuthorized") is not True:
            fail("recovery: revised ordering and timing authorization missing")
        if auth.get("oracleReceipt") is not None or auth.get("healthyReceipt") is not None:
            fail("recovery: pre-attestation transaction already recorded")
        if not isinstance(p, dict) or any(p.get(k) is not True for k in ("readOnly", "sourceFinalityReconciled", "oracleRuntimeVerified", "oracleOperatorVerified", "draftAgreement", "simulationSucceeded", "independentFeeQuotesMatch", "providerBindingsVerified", "noPrematureSignalCallbackOrDraw")):
            fail("recovery: pre-attestation oracle state or simulation missing")
        if p.get("chainId") != 84532 or p.get("signer", "").lower() != "0xb108b6f40e5aefdc8475b053be4248c53ef07b0f" or p.get("target", "").lower() != "0xebc6b76b9ca1da2934d89e43bd72ef0ba9258680" or p.get("price") != 1_000_000_000_000 or p.get("valueWei") != 0:
            fail("recovery: pre-attestation oracle target or price mismatch")
        if p.get("calldata") != "0x82ab890a000000000000000000000000000000000000000000000000000000e8d4a51000" or not isinstance(p.get("baseTimestamp"), int) or not isinstance(p.get("oracleUpdatedAt"), int) or p["baseTimestamp"] - p["oracleUpdatedAt"] <= 3600 or p.get("drawDeadline", 0) <= p["baseTimestamp"]:
            fail("recovery: oracle calldata, stale valuation or agreement deadline mismatch")
        if p.get("nonceLatest") != p.get("noncePending") or p.get("nonceLatest") != 29 or p.get("gasLimit") != 90_000 or p.get("maxFeePerGasWei") != 15_000_000 or p.get("maxPriorityFeePerGasWei") != 1_000_000 or p.get("estimateGas", 90_001) > 90_000:
            fail("recovery: pre-attestation oracle nonce or gas mismatch")
        if p.get("lasnaDebtWei") != 0 or p.get("baseDebtWei") != 0 or p.get("lasnaReserveWei", 0) < 300_000_000_000_000_000 or p.get("baseReserveWei", 0) < 100_000_000_000_000 or p.get("rootBalanceWei", 0) < 330_000_000_000_000:
            fail("recovery: pre-attestation provider debt, reserves or balance insufficient")
        fee = (6 * (90_000 * 15_000_000 + 4 * uint(p.get("l1UpperBoundWei"), "pre-attestation oracle L1") + uint(p.get("operatorFeeWei"), "pre-attestation oracle operator fee")) + 4) // 5
        if fee != p.get("projectedExpenditureWei") or fee > 25_000_000_000_000 or fee > p.get("remainingBaseRootWei", 0):
            fail("recovery: pre-attestation oracle exceeds approved ceiling")
        source = auth.get("sourceQualification")
        if not isinstance(source, dict) or source.get("operatorReportedBothProvidersPassed") is not True or source.get("archiveProvider") != "Alchemy" or source.get("lockBlock") != 69_446_849 or source.get("finalizedBlock") < 69_446_849 or source.get("canonicalHash") != "0xcb4951baf648f58caee51f17eb9a4c1ee63a9cf42a7b10312f632449c8bcaf8e" or source.get("lockTransaction") != "0x339304681bc6b71dd36d4cc3d7ffb1b340ce85705930e6f27f9670f22fb5dcec" or source.get("agreementId") != "0xeb989f85b80f2e0edf99d8535d8df2ad0a670711422c8182ef0b2d626bd6c4be" or source.get("lotId") != "0x200d9563d336eab4253d1ff05e11e08dfadb70d62760b7b106f1fba84a8b8c1d" or source.get("amountWei") != 1_000_000_000_000_000 or source.get("logIndex") != 0:
            fail("recovery: pre-attestation source finality evidence incomplete")
    elif mode == "preattest-healthy":
        auth = authorization.get("preAttestationSetup")
        p = auth.get("healthyPreflight") if isinstance(auth, dict) else None
        r = auth.get("oracleReceipt") if isinstance(auth, dict) else None
        if authorization.get("authorized") is not True or not authorization.get("approvalEvidence") or count != 9 or verification.get("nextOrder") != 10:
            fail("recovery: pre-attestation healthy setup requires authorized first nine receipts")
        if not isinstance(auth, dict) or auth.get("reorderAuthorized") is not True or auth.get("operatorAvailabilityConfirmed") is not True or auth.get("attestorsAvailable") != 3 or auth.get("timingRiskAccepted") is not True or auth.get("healthyReceipt") is not None:
            fail("recovery: pre-attestation healthy ordering not authorized or already executed")
        source = auth.get("sourceQualification")
        if not isinstance(source, dict) or source.get("operatorReportedBothProvidersPassed") is not True or source.get("archiveProvider") != "Alchemy" or source.get("lockBlock") != 69_446_849 or source.get("finalizedBlock", 0) < 69_446_849 or source.get("canonicalHash") != "0xcb4951baf648f58caee51f17eb9a4c1ee63a9cf42a7b10312f632449c8bcaf8e" or source.get("agreementId") != "0xeb989f85b80f2e0edf99d8535d8df2ad0a670711422c8182ef0b2d626bd6c4be" or source.get("lotId") != "0x200d9563d336eab4253d1ff05e11e08dfadb70d62760b7b106f1fba84a8b8c1d" or source.get("amountWei") != 1_000_000_000_000_000:
            fail("recovery: healthy setup source finality evidence incomplete")
        if not isinstance(r, dict) or not re.fullmatch(r"0x[0-9a-fA-F]{64}", r.get("transactionHash", "")) or r.get("status") != "0x1" or r.get("chainId") != 84532 or r.get("nonce") != 29 or r.get("from", "").lower() != "0xb108b6f40e5aefdc8475b053be4248c53ef07b0f" or r.get("to", "").lower() != "0xebc6b76b9ca1da2934d89e43bd72ef0ba9258680" or r.get("oracleValue") != 1_000_000_000_000 or r.get("actualExpenditureWei", 25_000_000_000_001) > 25_000_000_000_000:
            fail("recovery: pre-attestation oracle receipt missing or mismatched")
        if not isinstance(p, dict) or any(p.get(k) is not True for k in ("readOnly", "sourceFinalityReconciled", "marketRuntimeVerified", "marketOperatorVerified", "draftAgreement", "simulationSucceeded", "independentFeeQuotesMatch", "noPrematureSignalCallbackOrDraw")):
            fail("recovery: pre-attestation healthy state or simulation missing")
        if p.get("chainId") != 84532 or p.get("signer", "").lower() != "0xb108b6f40e5aefdc8475b053be4248c53ef07b0f" or p.get("target", "").lower() != "0x2e1df1c633972b4c8e2d9148484f592a5b48e244" or p.get("borrower", "").lower() != "0x18cd37c55cdc0f4e948aaaefc68b23f4a327a295" or p.get("debt") != 800_000_000 or p.get("collateral") != 1_000_000_000 or p.get("valueWei") != 0:
            fail("recovery: pre-attestation healthy parameters mismatch")
        if p.get("calldata") != "0x6d8ae74100000000000000000000000018cd37c55cdc0f4e948aaaefc68b23f4a327a295000000000000000000000000000000000000000000000000000000002faf0800000000000000000000000000000000000000000000000000000000003b9aca00" or p.get("nonceLatest") != p.get("noncePending") or p.get("nonceLatest") != 30 or p.get("gasLimit") != 90_000 or p.get("maxFeePerGasWei") != 15_000_000 or p.get("maxPriorityFeePerGasWei") != 1_000_000 or p.get("estimateGas", 90_001) > 90_000:
            fail("recovery: pre-attestation healthy calldata, nonce or gas mismatch")
        if not isinstance(p.get("baseTimestamp"), int) or not isinstance(p.get("oracleUpdatedAt"), int) or not 0 <= p["baseTimestamp"] - p["oracleUpdatedAt"] <= 3600 or p.get("drawDeadline", 0) <= p["baseTimestamp"]:
            fail("recovery: pre-attestation healthy oracle or draw deadline invalid")
        if p.get("lasnaDebtWei") != 0 or p.get("baseDebtWei") != 0 or p.get("lasnaReserveWei", 0) < 300_000_000_000_000_000 or p.get("baseReserveWei", 0) < 100_000_000_000_000:
            fail("recovery: pre-attestation healthy provider debt or reserve invalid")
        fee = (6 * (90_000 * 15_000_000 + 4 * uint(p.get("l1UpperBoundWei"), "healthy L1") + uint(p.get("operatorFeeWei"), "healthy operator fee")) + 4) // 5
        if fee != p.get("projectedExpenditureWei") or fee > 25_000_000_000_000 or fee > p.get("remainingBaseRootWei", 0) or fee > p.get("rootBalanceWei", 0):
            fail("recovery: pre-attestation healthy expenditure exceeds authorization")
    elif mode == "preattest-signing":
        auth = authorization.get("preAttestationSetup")
        p = authorization.get("renewalSigningReadiness")
        if authorization.get("authorized") is not True or not authorization.get("approvalEvidence") or count != 9 or verification.get("nextOrder") != 10:
            fail("recovery: signing readiness requires authorized first nine receipts")
        if not isinstance(auth, dict) or auth.get("reorderAuthorized") is not True or auth.get("operatorAvailabilityConfirmed") is not True or auth.get("attestorsAvailable") != 3 or auth.get("timingRiskAccepted") is not True or auth.get("singleTrustDomainAcknowledged") is not True:
            fail("recovery: signing coordination or timing authorization missing")
        source = auth.get("sourceQualification")
        if not isinstance(source, dict) or source.get("operatorReportedBothProvidersPassed") is not True or source.get("archiveProvider") != "Alchemy" or source.get("lockBlock") != 69_446_849 or source.get("finalizedBlock", 0) < 69_446_849 or source.get("canonicalHash") != "0xcb4951baf648f58caee51f17eb9a4c1ee63a9cf42a7b10312f632449c8bcaf8e" or source.get("agreementId") != "0xeb989f85b80f2e0edf99d8535d8df2ad0a670711422c8182ef0b2d626bd6c4be" or source.get("lotId") != "0x200d9563d336eab4253d1ff05e11e08dfadb70d62760b7b106f1fba84a8b8c1d":
            fail("recovery: signing source finality evidence incomplete")
        r1, r2 = auth.get("oracleReceipt"), auth.get("healthyReceipt")
        if not isinstance(r1, dict) or r1.get("transactionHash") != "0x1772fbf0d072b6167d46d83422901056fb4c47bc6ebfa27762a89930fabe6273" or r1.get("chainId") != 84532 or r1.get("status") != "0x1" or r1.get("nonce") != 29 or r1.get("oracleValue") != 1_000_000_000_000 or r1.get("actualExpenditureWei", 25_000_000_000_001) > 25_000_000_000_000:
            fail("recovery: confirmed oracle setup missing")
        if not isinstance(r2, dict) or r2.get("transactionHash") != "0x5aec020ee0774717acfea7b49ca080d85e16ab7fa8a93772a85e2c19d8296b23" or r2.get("chainId") != 84532 or r2.get("status") != "0x1" or r2.get("nonce") != 30 or r2.get("debt") != 800_000_000 or r2.get("collateral") != 1_000_000_000 or r2.get("actualExpenditureWei", 25_000_000_000_001) > 25_000_000_000_000:
            fail("recovery: confirmed healthy setup missing")
        if not isinstance(p, dict) or any(p.get(k) is not True for k in ("sourceFinalityReconciled", "verifierAndCommitteeVerified", "draftAgreement", "healthyPositionVerified", "noPrematureSignalCallbackOrDraw", "uniqueFinancialSubscription", "syntheticPostSetupForkPassed", "operatorAcceptedUnverifiedLiveTiming")):
            fail("recovery: signing source, timing or financial state gate incomplete")
        if p.get("rootNonceLatest") != 31 or p.get("rootNoncePending") != 31 or p.get("rootBalanceWei", 0) < 280_000_000_000_000 or p.get("remainingBaseRootWei", 0) < 280_000_000_000_000:
            fail("recovery: signing root nonce or remaining balance insufficient")
        if p.get("baseReserveWei", 0) < 100_000_000_000_000 or p.get("lasnaReserveWei", 0) < 300_000_000_000_000_000 or p.get("baseDebtWei") != 0 or p.get("lasnaDebtWei") != 0:
            fail("recovery: signing provider reserve or debt gate failed")
        if p.get("free") != 1_000_000_000 or p.get("reserved") != 0 or p.get("principal") != 0 or p.get("marketDebt") != 800_000_000 or p.get("marketCollateral") != 1_000_000_000 or p.get("generation") != 0 or p.get("observed") != 0:
            fail("recovery: signing accounting or risk state mismatch")
        if not isinstance(p.get("baseTimestamp"), int) or not isinstance(p.get("oracleUpdatedAt"), int) or not 0 <= p["baseTimestamp"] - p["oracleUpdatedAt"] <= 1800 or p.get("drawDeadline", 0) - p["baseTimestamp"] < 1800 or p.get("signalGasLimit") != 250_000:
            fail("recovery: signing oracle or draw timing window insufficient")
        expected = [("renewal", 31, 550_000, 200_000_000_000_000), ("activate", 32, 300_000, 30_000_000_000_000), ("distressed", 33, 90_000, 25_000_000_000_000), ("signal", 34, 250_000, 25_000_000_000_000)]
        plan = p.get("remainingFeePlan")
        if not isinstance(plan, list) or len(plan) != len(expected): fail("recovery: signing fee plan missing")
        for item, (name, nonce, gas, limit) in zip(plan, expected):
            fee = (6 * (gas * 15_000_000 + 4 * uint(item.get("l1UpperBoundWei"), "signing L1 upper bound") + uint(item.get("operatorFeeWei"), "signing operator fee")) + 4) // 5
            if item.get("name") != name or item.get("nonceAssumption") != nonce or item.get("gasLimit") != gas or item.get("ceilingWei") != limit or item.get("projectedWei") != fee or fee > limit or item.get("withinCeiling") is not True:
                fail("recovery: signing remaining transaction exceeds approved scope")
    elif mode == "additional-oracle":
        action = authorization.get("additionalOracleRefresh")
        p = action.get("preflight") if isinstance(action, dict) else None
        session = authorization.get("streamlinedFinalPreparation")
        if authorization.get("authorized") is not True or not authorization.get("approvalEvidence") or count != 9 or verification.get("nextOrder") != 10:
            fail("recovery: additional oracle requires the authorized nine-receipt prefix")
        if not isinstance(action, dict) or action.get("status") != "preflight-ready" or action.get("receipt") is not None or action.get("price") != 1_000_000_000_000 or action.get("individualCeilingWei") != 25_000_000_000_000:
            fail("recovery: additional oracle not authorized, already used or mismatched")
        if not isinstance(session, dict) or any(session.get(k) is not True for k in ("operatorAndAttestorsReady", "sourceQualificationFresh", "distinctProvidersConfirmed", "generatorReviewed", "timingPolicyApproved", "feeDisclosureApproved", "noLiveAttestationGenerated")):
            fail("recovery: streamlined session preparation incomplete")
        source = session.get("sourceEvidence")
        if not isinstance(source, dict) or source.get("archiveProvider") != "Alchemy" or source.get("bothProvidersPassed") is not True or source.get("lockBlock") != 69_446_849 or source.get("finalizedBlock", 0) < 69_446_849 or source.get("canonicalHash") != "0xcb4951baf648f58caee51f17eb9a4c1ee63a9cf42a7b10312f632449c8bcaf8e" or source.get("transactionHash") != "0x339304681bc6b71dd36d4cc3d7ffb1b340ce85705930e6f27f9670f22fb5dcec" or source.get("lotId") != "0x200d9563d336eab4253d1ff05e11e08dfadb70d62760b7b106f1fba84a8b8c1d" or source.get("amountWei") != 1_000_000_000_000_000:
            fail("recovery: additional oracle source evidence mismatch")
        if not isinstance(p, dict) or any(p.get(k) is not True for k in ("readOnly", "simulationSucceeded", "independentFeeQuotesMatch", "oracleRuntimeVerified", "oracleOperatorVerified", "agreementDraft", "healthyPositionVerified", "noPrematureSignalCallbackOrDraw", "providerStateVerified", "financialSubscriptionVerified")):
            fail("recovery: additional oracle preflight evidence missing")
        if p.get("chainId") != 84532 or p.get("signer", "").lower() != "0xb108b6f40e5aefdc8475b053be4248c53ef07b0f" or p.get("target", "").lower() != "0xebc6b76b9ca1da2934d89e43bd72ef0ba9258680" or p.get("price") != 1_000_000_000_000 or p.get("valueWei") != 0:
            fail("recovery: additional oracle target or price mismatch")
        if p.get("calldata") != "0x82ab890a000000000000000000000000000000000000000000000000000000e8d4a51000" or p.get("nonceLatest") != 31 or p.get("noncePending") != 31 or p.get("gasLimit") != 90_000 or p.get("maxFeePerGasWei") != 15_000_000 or p.get("maxPriorityFeePerGasWei") != 1_000_000 or p.get("estimateGas", 90_001) > 90_000:
            fail("recovery: additional oracle calldata, nonce or gas mismatch")
        if not isinstance(p.get("baseTimestamp"), int) or not isinstance(p.get("oracleUpdatedAt"), int) or p["baseTimestamp"] - p["oracleUpdatedAt"] <= 3600 or p.get("drawDeadline", 0) <= p["baseTimestamp"]:
            fail("recovery: additional oracle stale-price or draw window gate failed")
        if p.get("baseDebtWei") != 0 or p.get("lasnaDebtWei") != 0 or p.get("baseReserveWei", 0) < 100_000_000_000_000 or p.get("lasnaReserveWei", 0) < 300_000_000_000_000_000:
            fail("recovery: additional oracle provider reserves or debt invalid")
        fee = (6 * (90_000 * 15_000_000 + 4 * uint(p.get("l1UpperBoundWei"), "additional oracle L1") + uint(p.get("operatorFeeWei"), "additional oracle operator fee")) + 4) // 5
        if fee != p.get("projectedExpenditureWei") or fee > 25_000_000_000_000 or fee > p.get("rootBalanceWei", 0) or p.get("rootBalanceWei", 0) < 305_000_000_000_000 or p.get("remainingBaseRootWei", 0) < 305_000_000_000_000:
            fail("recovery: additional oracle expenditure or remaining balance invalid")
    elif mode == "verify" and count != 12:
        fail("recovery: incomplete recovery receipt sequence")

    print("Stage 6 recovery " + mode + " validation passed; this validator does not sign, build or broadcast transactions.")


STAGE6_STAGE5_STATE_RESERVES = {
    "lasnaReserveWei": 750_000_000_000_000_000,
    "baseReserveWei": 120_000_000_000_000,
}


def main():
    modes = ("plan", "wired", "stage3a", "stage3b-plan", "stage3b-broadcast", "stage4-plan", "stage4-broadcast", "stage5-plan", "stage5-broadcast", "stage5-verify", "stage6-plan", "stage6-broadcast", "stage6-verify", "recovery-plan", "recovery-broadcast", "recovery-verify", "recovery-preattest-oracle", "recovery-preattest-healthy", "recovery-preattest-signing", "recovery-additional-oracle")
    if len(sys.argv) != 3 or sys.argv[2] not in modes:
        fail("usage: check_m4_manifest.py MANIFEST " + "|".join(modes))
    with open(sys.argv[1], encoding="utf-8") as stream:
        m = json.load(stream)
    scan(m)
    if sys.argv[2] == "stage3a":
        run_stage3a(m)
        return
    if sys.argv[2] in ("stage4-plan", "stage4-broadcast"):
        artifacts={n:load_public(ROOT / "out" / (n + ".sol") / (n + ".json")) for n in STAGE4_HASHES}
        trace=(ROOT / "deployments/m4e2.stage4.base-fork-trace.txt").read_text(encoding="utf-8")
        validate_stage4(m,load_public(ROOT / "deployments/m4e2.stage3b.verified.json"),artifacts,trace,sys.argv[2] == "stage4-broadcast")
        return
    if sys.argv[2] in ("stage3b-plan", "stage3b-broadcast"):
        run_stage3b(m, sys.argv[2] == "stage3b-broadcast")
        return
    if sys.argv[2] in ("stage5-plan", "stage5-broadcast", "stage5-verify"):
        validate_stage5(
            m,
            load_public(ROOT / "deployments/m4e2.stage4.verified.json"),
            broadcast=sys.argv[2] == "stage5-broadcast",
            verify=sys.argv[2] == "stage5-verify",
        )
        return
    if sys.argv[2] in ("stage6-plan", "stage6-broadcast", "stage6-verify"):
        amendment = None
        if "expenditureAmendment" in m:
            amendment = load_public(ROOT / m["expenditureAmendment"]["artifact"])
        validate_stage6(
            m,
            load_public(ROOT / "deployments/m4e2.stage5.verified.json"),
            (ROOT / "deployments/m4e2.stage6.setup-simulation-trace.txt").read_text(encoding="utf-8"),
            broadcast=sys.argv[2] == "stage6-broadcast",
            verify=sys.argv[2] == "stage6-verify",
            amendment=amendment,
        )
        return
    if sys.argv[2] in ("recovery-plan", "recovery-broadcast", "recovery-verify", "recovery-preattest-oracle", "recovery-preattest-healthy", "recovery-preattest-signing", "recovery-additional-oracle"):
        validate_stage6_recovery(m, sys.argv[2].removeprefix("recovery-"))
        return
    n, roles = m["networks"], m["roles"]
    for chain, chain_id, rpc in (("unichain", 1301, "https://sepolia.unichain.org"), ("base", 84532, "https://sepolia.base.org"), ("lasna", 5318007, "https://lasna-rpc.rnk.dev/")):
        if n[chain]["chainId"] != chain_id or n[chain]["rpc"] != rpc:
            fail(f"{chain}: unexpected chain or public RPC")
    if address(n["base"]["callbackProxy"], "callback proxy") != "0x476f44b11f5c942c58f4c8e3d0300e5710743585" or address(n["lasna"]["system"], "system") != "0x8888888888888888888888888888888888888888":
        fail("unexpected provider addresses")
    for name in ("deployer", "lender", "borrower", "callbackFundingAuthority", "tokenAuthority", "marketOperator", "oracleOperator", "reactiveOperator", "governance", "emergencyAuthority"):
        address(roles[name], name)
    address(n["unichain"]["binder"], "binder")
    signers = [address(v, "attestor") for v in roles["attestors"]]
    if len(signers) != 4 or len(set(signers)) != 4:
        fail("four unique attestors required")
    gov = m["governance"]
    if gov["threshold"] != 3 or gov["validitySeconds"] != 1800 or gov["rotationDelaySeconds"] != 86400 or not gov["approvedFinalityPolicy"]:
        fail("attestation policy unresolved or inconsistent")
    if not isinstance(gov["approvedFinalityPolicy"], str) or not gov["approvedFinalityPolicy"].strip():
        fail("approved finality policy reference required")
    route = m["financialRoute"]
    if route["originChainId"] != 84532 or route["destinationChainId"] != 84532 or not isinstance(route["callbackGas"], int) or not 1_000_000 <= route["callbackGas"] <= 3_000_000:
        fail("financial route or callback gas invalid")
    if route.get("callbackGasStatus") != "approved":
        fail("callback gas not approved")
    for name in ("financialReactiveReserveWei", "financialReceiverReserveWei"):
        value = m["funding"][name]
        if isinstance(value, bool) or not isinstance(value, int) or value <= 0:
            fail(f"{name}: approved positive integer reserve required")
    ceilings = m["funding"]["financialCeilings"]
    if not isinstance(ceilings, dict):
        fail("financial expenditure ceilings unresolved")
    for name in ("baseWei", "unichainWei", "lasnaWei"):
        if isinstance(ceilings.get(name), bool) or not isinstance(ceilings.get(name), int) or ceilings[name] <= 0:
            fail(f"{name}: positive integer ceiling required")
    for name in ("ceilingLasnaLreact", "ceilingBaseEth", "ceilingUnichainEth"):
        value = m["funding"]["m1bTransport"].get(name)
        try:
            amount = Decimal(str(value))
            if not amount.is_finite() or amount <= 0:
                fail(f"{name}: positive transport ceiling required")
        except InvalidOperation:
            fail(f"{name}: positive transport ceiling required")
    if m.get("status") != "approved-for-deployment":
        fail("manifest is not approved for deployment")
    approvals = m["approvals"]
    approval_evidence = m["approvalEvidence"]
    for name in ("rolesAndCustody", "finalityPolicy", "governanceAndIncidentResponse", "demoDependencies", "callbackGasAndReserves", "networkExpenditureCeilings", "permanentCollateralLock", "m1bLiveTransportEvidence", "broadcastAuthorized"):
        if approvals.get(name) is not True or not isinstance(approval_evidence.get(name), str) or not approval_evidence[name].strip():
            fail(f"{name}: explicit approval and evidence reference required")
    for name in ("unichainToBase", "baseToUnichain", "baseToBase"):
        evidence = m["m1bRouteEvidence"].get(name)
        if not isinstance(evidence, str) or not evidence.strip():
            fail(f"{name}: live transport evidence reference required")
    if sys.argv[2] == "wired":
        for chain, fields in (("unichain", ("collateralVault",)), ("base", ("demoAsset", "oracle", "market", "adapter", "attestationVerifier", "demoFactory", "nestedFactory", "manager", "liquidityVault", "signalRegistry", "financialReceiver")), ("lasna", ("financialReactive",))):
            for field in fields:
                address(n[chain][field], f"{chain}.{field}")
        for field, chain, entry in (("registry", "base", "signalRegistry"), ("manager", "base", "manager"), ("receiver", "base", "financialReceiver"), ("reactive", "lasna", "financialReactive")):
            if address(route[field], field) != address(n[chain][entry], entry):
                fail(f"route {field} does not match network deployment")
    print("Configuration structure accepted; verify approval authenticity, receipts, bytecode and on-chain bindings independently.")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, TypeError, OSError, json.JSONDecodeError) as error:
        print(f"Configuration rejected: {error}", file=sys.stderr)
        sys.exit(1)
