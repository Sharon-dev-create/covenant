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


def validate_stage5(m, stage4, broadcast=False):
    """Offline Stage 5 operational preparation; scope is exactly three fixed transactions."""
    if m.get("stageId") != "stage5" or m.get("status") not in (
        "stage5-preparation-pending-authorization", "stage5-authorized-pending-broadcast"
    ):
        fail("stage5: wrong, closed or invented stage")
    if broadcast and m["status"] != "stage5-authorized-pending-broadcast":
        fail("stage5: broadcast requires an authorized Stage 5 record")
    if not broadcast and m["status"] != "stage5-preparation-pending-authorization":
        fail("stage5: preparation requires an unapproved Stage 5 record")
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
    if type(a["approved"]) is not bool or a["consumed"] is not False:
        fail("stage5: invalid or consumed Stage 5 authorization")
    if a["approved"] and (not isinstance(a["evidence"], str) or not a["evidence"].strip()):
        fail("stage5: Stage 5-specific authorization evidence required")
    if a["approved"] and "stage4" in re.sub(r"[^a-z0-9]", "", a["evidence"].lower()):
        fail("stage5: closed Stage 4 authorization cannot authorize Stage 5")
    if a["approved"] and (a["callbackGas"] != gas or a["reserves"] != reserves or a["ceilings"] != ceilings or a["sequence"] != seq):
        fail("stage5: authorization does not match the exact reviewed configuration")
    if not a["approved"] and any(a[key] is not None for key in ("evidence", "callbackGas", "reserves", "ceilings", "sequence")):
        fail("stage5: unapproved authorization cannot carry configuration evidence")
    if broadcast:
        if a["approved"] is not True:
            fail("stage5: missing Stage 5 broadcast authorization")
        if c["callbackGasStatus"] != "approved" or a["callbackGas"] != gas:
            fail("stage5: unapproved callback gas")
        if a["reserves"] != reserves or a["ceilings"] != ceilings or a["sequence"] != seq:
            fail("stage5: unapproved reserves, ceilings or sequence")
        if not v["reservesVerifiedBeforeConfigure"] or any(r is None for r in v["reserveReceipts"]):
            fail("stage5: configuration before required reserve verification")
        if v["configurationReceipt"] is None:
            if v["subscriptionVerified"] or v["postConfigurationStateVerified"]:
                fail("stage5: post-configuration outcome cannot be claimed before its receipt")
        elif not v["subscriptionVerified"] or not v["postConfigurationStateVerified"]:
            fail("stage5: configuration outcome verification incomplete")
    if broadcast:
        detail = "authorization record accepted; no broadcast is performed by this validator"
    elif a["approved"]:
        detail = "scoped funding authorization accepted; configure remains gated on verified reserve receipts"
    else:
        detail = "preparation accepted; candidate parameters are unapproved"
    print("Stage 5 offline " + detail + ". Live delivery, source finality and financial execution remain separate gates.")


def main():
    if len(sys.argv) != 3 or sys.argv[2] not in ("plan", "wired", "stage3a", "stage3b-plan", "stage3b-broadcast", "stage4-plan", "stage4-broadcast", "stage5-plan", "stage5-broadcast"):
        fail("usage: check_m4_manifest.py MANIFEST plan|wired|stage3a|stage3b-plan|stage3b-broadcast|stage4-plan|stage4-broadcast|stage5-plan|stage5-broadcast")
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
    if sys.argv[2] in ("stage5-plan", "stage5-broadcast"):
        validate_stage5(m, load_public(ROOT / "deployments/m4e2.stage4.verified.json"), sys.argv[2] == "stage5-broadcast")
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
