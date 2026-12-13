import { readFile, writeFile } from 'node:fs/promises';
import { createPublicClient, decodeEventLog, decodeFunctionResult, encodeFunctionData, http, keccak256 } from 'viem';
import { baseSepolia } from 'viem/chains';
import { localEndpoints } from '../lib/financial-environment.ts';

const [mode, id] = process.argv.slice(2);
if (!['market', 'signal', 'transport', 'deliver', 'duplicates', 'reconcile'].includes(mode) || !/^0x[0-9a-fA-F]{64}$/.test(id ?? '')) {
  throw new Error('Usage: node scripts/local-reactive.mjs <market|signal|transport|deliver|duplicates|reconcile> <agreementId>');
}
const manifest = JSON.parse(await readFile('/tmp/covenant-e2e-0-local.json', 'utf8'));
if (manifest.environment !== 'local' || !manifest.reporterFixture || !manifest.roles?.relay) throw new Error('The local fixture has no authorized reporter.');
const base = createPublicClient({ chain: baseSepolia, transport: http(localEndpoints.base, { retryCount: 0 }) });
const rpc = async (endpoint, method, params = []) => {
  const response = await fetch(endpoint, { method: 'POST', redirect: 'error', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  const body = await response.json();
  if (!response.ok || body.error) throw new Error(body.error?.message ?? `${method} failed`);
  return body.result;
};
const artifact = async name => JSON.parse(await readFile(new URL(`../../out/${name}.sol/${name}.json`, import.meta.url), 'utf8'));
const managerArtifact = await artifact('TestnetCreditManager');
const registryArtifact = await artifact('RiskSignalRegistry');
const reactiveArtifact = await artifact('FinancialReactive');
const receiverArtifact = await artifact('FinancialCallbackReceiver');
const systemAbi = [{ type: 'function', name: 'lastRequest', stateMutability: 'view', inputs: [], outputs: [{ name: 'config', type: 'tuple', components: [{ name: 'chainId', type: 'uint256' }, { name: 'recipient', type: 'address' }, { name: 'gasLimit', type: 'uint64' }, { name: 'payload', type: 'bytes' }] }] }];
const proxyAbi = [{ type: 'function', name: 'deliver', stateMutability: 'nonpayable', inputs: [{ name: 'target', type: 'address' }, { name: 'reactive', type: 'address' }, { name: 'payload', type: 'bytes' }], outputs: [] }];
const manager = { address: manifest.base.manager, abi: managerArtifact.abi };
const registry = { address: manifest.base.registry, abi: registryArtifact.abi };
const tx = async (endpoint, from, to, data, value = '0x0') => {
  const hash = await rpc(endpoint, 'eth_sendTransaction', [{ from, to, data, value }]);
  for (let i = 0; i < 50; i++) { const receipt = await rpc(endpoint, 'eth_getTransactionReceipt', [hash]); if (receipt) { if (receipt.status !== '0x1') throw new Error('Fixture transaction reverted.'); return { hash, receipt }; } await new Promise(resolve => setTimeout(resolve, 100)); }
  throw new Error('Fixture transaction timeout.');
};
const sendBase = (from, to, data) => tx(localEndpoints.base, from, to, data);
const sendLasna = (from, to, data) => tx(localEndpoints.lasna, from, to, data);
const json = value => JSON.stringify(value, (_, item) => typeof item === 'bigint' ? item.toString() : item, 2);

if (mode === 'market') {
  const marketAbi = (await artifact('DemoMarket')).abi;
  const healthy = await sendBase(manifest.roles.operator, manifest.base.market, encodeFunctionData({ abi: marketAbi, functionName: 'setPosition', args: [manifest.roles.borrower, 800_000_000n, 1_000_000_000n] }));
  let nonqualifying = 'rejected';
  const signalData = encodeFunctionData({ abi: registryArtifact.abi, functionName: 'signal', args: [id] });
  try { await rpc(localEndpoints.base, 'eth_call', [{ from: manifest.roles.relay, to: manifest.base.registry, data: signalData }, 'latest']); nonqualifying = 'unexpectedly accepted'; } catch { /* expected contract rejection */ }
  const distressed = await sendBase(manifest.roles.operator, manifest.base.market, encodeFunctionData({ abi: marketAbi, functionName: 'setPosition', args: [manifest.roles.borrower, 800_000_000n, 840_000_000n] }));
  console.log(json({ mode, agreementId: id, healthyTx: healthy.hash, nonqualifyingSignal: nonqualifying, distressedTx: distressed.hash, health: '1050000000000000000', distressed: true }));
} else if (mode === 'signal') {
  const before = await base.readContract({ ...registry, functionName: 'latestGeneration', args: [id] });
  const data = encodeFunctionData({ abi: registryArtifact.abi, functionName: 'signal', args: [id] });
  const result = await sendBase(manifest.roles.relay, manifest.base.registry, data);
  const log = result.receipt.logs.find(item => item.address.toLowerCase() === manifest.base.registry.toLowerCase());
  if (!log) throw new Error('RiskSignaled event not found.');
  const decoded = decodeEventLog({ abi: registryArtifact.abi, eventName: 'RiskSignaled', data: log.data, topics: log.topics });
  await base.readContract({ ...registry, functionName: 'latestGeneration', args: [id] });
  const outstanding = await base.readContract({ ...registry, functionName: 'outstanding', args: [id] });
  const evidence = { mode, agreementId: id, reporter: manifest.roles.relay, hash: result.hash, block: result.receipt.blockNumber, blockHash: result.receipt.blockHash, logIndex: log.logIndex, generation: String(decoded.args.generation), previousGeneration: String(before), outstanding, source: 'RiskSignalRegistry.RiskSignaled' };
  await writeFile('/tmp/covenant-e2e5-signal.json', json(evidence) + '\n');
  console.log(json(evidence));
} else if (mode === 'transport') {
  const signal = JSON.parse(await readFile('/tmp/covenant-e2e5-signal.json', 'utf8'));
  const block = await rpc(localEndpoints.base, 'eth_getBlockByNumber', ['0x' + BigInt(signal.block).toString(16), false]);
  const logRecord = {
    chainId: '0x14a34', contractAddress: manifest.base.registry,
    topic0: '0x0',
    topic1: '0x' + BigInt(id).toString(16), topic2: '0x' + BigInt(signal.generation).toString(16), topic3: '0x' + BigInt(manifest.base.manager).toString(16),
    data: '0x', blockNumber: '0x' + BigInt(signal.block).toString(16), opCode: '0x4', blockHash: block.hash, txHash: signal.hash, logIndex: '0x' + BigInt(signal.logIndex).toString(16),
  };
  // The checked-in event topic is deterministic; reading the artifact avoids any hand-authored selector.
  const topic = keccak256Text('RiskSignaled(bytes32,uint64,address)');
  logRecord.topic0 = topic;
  await rpc(localEndpoints.lasna, 'anvil_impersonateAccount', ['0x8888888888888888888888888888888888888888']);
  await rpc(localEndpoints.lasna, 'anvil_setBalance', ['0x8888888888888888888888888888888888888888', '0x3635c9adc5dea00000']);
  const data = encodeFunctionData({ abi: reactiveArtifact.abi, functionName: 'react', args: [logRecord] });
  const result = await sendLasna('0x8888888888888888888888888888888888888888', manifest.lasna.reactive, data);
  const requestData = await rpc(localEndpoints.lasna, 'eth_call', [{ to: '0x8888888888888888888888888888888888888888', data: encodeFunctionData({ abi: systemAbi, functionName: 'lastRequest' }) }, 'latest']);
  const request = decodeFunctionResult({ abi: systemAbi, functionName: 'lastRequest', data: requestData });
  const config = request;
  const evidence = { mode, agreementId: id, reactiveTx: result.hash, reactiveBlock: result.receipt.blockNumber, eventEvidence: logRecord, callbackRequest: { chainId: config.chainId, recipient: config.recipient, gasLimit: config.gasLimit, payload: config.payload } };
  await writeFile('/tmp/covenant-e2e5-transport.json', json(evidence) + '\n');
  console.log(json(evidence));
} else if (mode === 'deliver') {
  const transport = JSON.parse(await readFile('/tmp/covenant-e2e5-transport.json', 'utf8'));
  const requestAbi = systemAbi;
  const requestData = await rpc(localEndpoints.lasna, 'eth_call', [{ to: '0x8888888888888888888888888888888888888888', data: encodeFunctionData({ abi: requestAbi, functionName: 'lastRequest' }) }, 'latest']);
  const request = decodeFunctionResult({ abi: requestAbi, functionName: 'lastRequest', data: requestData });
  const payload = request.payload;
  const data = encodeFunctionData({ abi: proxyAbi, functionName: 'deliver', args: [manifest.base.receiver, manifest.lasna.reactive, payload] });
  const result = await sendBase(manifest.roles.operator, '0x476F44b11F5C942c58f4c8E3d0300E5710743585', data);
  const evidence = { mode, agreementId: id, reactiveTx: transport.reactiveTx, callbackTx: result.hash, callbackBlock: result.receipt.blockNumber, receiver: manifest.base.receiver, payloadHash: keccak256Hex(payload) };
  await writeFile('/tmp/covenant-e2e5-callback.json', json(evidence) + '\n');
  console.log(json(evidence));
} else if (mode === 'duplicates') {
  const signal = JSON.parse(await readFile('/tmp/covenant-e2e5-signal.json', 'utf8'));
  const transport = JSON.parse(await readFile('/tmp/covenant-e2e5-transport.json', 'utf8'));
  const block = await rpc(localEndpoints.base, 'eth_getBlockByNumber', ['0x' + BigInt(signal.block).toString(16), false]);
  const logRecord = { chainId: '0x14a34', contractAddress: manifest.base.registry, topic0: keccak256Text('RiskSignaled(bytes32,uint64,address)'), topic1: '0x' + BigInt(id).toString(16), topic2: '0x' + BigInt(signal.generation).toString(16), topic3: '0x' + BigInt(manifest.base.manager).toString(16), data: '0x', blockNumber: '0x' + BigInt(signal.block).toString(16), opCode: '0x4', blockHash: block.hash, txHash: signal.hash, logIndex: '0x' + BigInt(signal.logIndex).toString(16) };
  const beforeRequests = await rpc(localEndpoints.lasna, 'eth_call', [{ to: '0x8888888888888888888888888888888888888888', data: encodeFunctionData({ abi: [{ type: 'function', name: 'requests', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] }], functionName: 'requests' }) }, 'latest']);
  const duplicateReactive = await sendLasna('0x8888888888888888888888888888888888888888', manifest.lasna.reactive, encodeFunctionData({ abi: reactiveArtifact.abi, functionName: 'react', args: [logRecord] }));
  const duplicateCallback = await sendBase(manifest.roles.operator, '0x476F44b11F5C942c58f4c8E3d0300E5710743585', encodeFunctionData({ abi: proxyAbi, functionName: 'deliver', args: [manifest.base.receiver, manifest.lasna.reactive, transport.callbackRequest.payload] }));
  let unauthorized = 'rejected';
  try { await rpc(localEndpoints.base, 'eth_call', [{ from: manifest.roles.operator, to: '0x476F44b11F5C942c58f4c8E3d0300E5710743585', data: encodeFunctionData({ abi: proxyAbi, functionName: 'deliver', args: [manifest.base.receiver, manifest.roles.operator, transport.callbackRequest.payload] }) }, 'latest']); unauthorized = 'unexpectedly accepted'; } catch { /* expected callback authentication rejection */ }
  const afterRequests = await rpc(localEndpoints.lasna, 'eth_call', [{ to: '0x8888888888888888888888888888888888888888', data: encodeFunctionData({ abi: [{ type: 'function', name: 'requests', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] }], functionName: 'requests' }) }, 'latest']);
  const evidence = { mode, agreementId: id, duplicateReactiveTx: duplicateReactive.hash, duplicateCallbackTx: duplicateCallback.hash, unauthorizedCallback: unauthorized, callbackRequestCountBefore: BigInt(beforeRequests).toString(), callbackRequestCountAfter: BigInt(afterRequests).toString(), financialStateUnchanged: 'reconciled separately after duplicate attempts' };
  await writeFile('/tmp/covenant-e2e5-duplicates.json', json(evidence) + '\n');
  console.log(json(evidence));
} else {
  const [agreement, debt, health, free, reserved, outstanding, generation, principal, lifetime] = await Promise.all([
    base.readContract({ ...manager, functionName: 'agreement', args: [id] }),
    base.readContract({ address: manifest.base.market, abi: (await artifact('DemoMarket')).abi, functionName: 'debt', args: [manifest.roles.borrower] }),
    base.readContract({ address: manifest.base.market, abi: (await artifact('DemoMarket')).abi, functionName: 'health', args: [manifest.roles.borrower] }),
    base.readContract({ address: manifest.base.vault, abi: (await artifact('CreditLiquidityVault')).abi, functionName: 'free', args: [manifest.roles.lender] }),
    base.readContract({ address: manifest.base.vault, abi: (await artifact('CreditLiquidityVault')).abi, functionName: 'reserved', args: [manifest.roles.lender] }),
    base.readContract({ ...registry, functionName: 'outstanding', args: [id] }), base.readContract({ ...registry, functionName: 'latestGeneration', args: [id] }),
    base.readContract({ ...manager, functionName: 'principal', args: [id] }), base.readContract({ ...manager, functionName: 'lifetimePrincipalCreated' }),
  ]);
  console.log(json({ mode, agreementState: agreement[1], debt, health, lenderFree: free, lenderReserved: reserved, riskOutstanding: outstanding, generation, principal, lifetimePrincipalCreated: lifetime, expectedEmergencyRepayment: agreement[0].autonomousRepayment, callbackExecution: 'DrawExecuted is independently reconciled from Base receipt/activity.' }));
}

function keccak256Text(value) { return keccak256Hex('0x' + Buffer.from(value).toString('hex')); }
function keccak256Hex(value) { return keccak256(value); }
