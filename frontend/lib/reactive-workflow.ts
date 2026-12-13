import { createPublicClient, decodeEventLog, decodeFunctionData, encodeFunctionData, http, keccak256, type Address, type Hex } from 'viem';
import { baseSepolia } from 'viem/chains';
import { localEndpoints } from './financial-environment.ts';
import { sameHex, validHash } from './approval-policy.ts';
import type { AgreementContext } from './agreement-authorization.ts';

const registryAbi = [
  { type: 'function', name: 'signal', stateMutability: 'nonpayable', inputs: [{ name: 'agreementId', type: 'bytes32' }], outputs: [{ name: 'generation', type: 'uint64' }] },
  { type: 'function', name: 'latestGeneration', stateMutability: 'view', inputs: [{ name: 'id', type: 'bytes32' }], outputs: [{ type: 'uint64' }] },
  { type: 'function', name: 'outstanding', stateMutability: 'view', inputs: [{ name: 'id', type: 'bytes32' }], outputs: [{ type: 'bool' }] },
  { type: 'event', name: 'RiskSignaled', anonymous: false, inputs: [
    { indexed: true, name: 'agreementId', type: 'bytes32' }, { indexed: true, name: 'generation', type: 'uint64' }, { indexed: true, name: 'manager', type: 'address' },
  ] },
] as const;

type Environment = 'local' | 'mocked';
type Preflight = { chainId: number; blockNumber: string; from: Address; to: Address; data: Hex; value: string; blockers: string[] };
export type RiskDraft = Preflight & { agreementId: Hex; kind: 'risk' };
export type RiskResult = { status: 'pending' | 'reconciling' | 'signaled' | 'unexpected' | 'reverted'; block?: string; hash?: Hex; generation?: string; message?: string };

function localRpc(method: string, params: readonly unknown[] = []) {
  if (window.location.origin !== 'http://127.0.0.1:3266') throw new Error('Use the dedicated local fixture origin.');
  return fetch(localEndpoints.base, { method: 'POST', redirect: 'error', credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(10000),
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })
    .then(async response => { const body = await response.json(); if (!response.ok || body.error || body.id !== 1) throw new Error('The local fixture rejected the RPC request.'); return body.result; });
}

function mockedWallet() {
  if (window.location.origin !== 'http://localhost:3265' && window.location.origin !== 'http://127.0.0.1:3265') throw new Error('Mocked workflow requires the loopback browser harness.');
  const wallet = (window as Window & { covenantMockWallet?: { request: (args: { method: string; params?: readonly unknown[] }) => Promise<unknown> } }).covenantMockWallet;
  if (!wallet) throw new Error('The mocked wallet fixture is unavailable.');
  return wallet;
}

async function readPreflight(id: Hex, account: Address) {
  const response = await fetch('/api/financial?' + new URLSearchParams({ query: 'prepareRiskSignal', id, account }), { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(12000) });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? 'Risk signal preflight failed.');
  return body.data as Preflight;
}

export async function prepareRiskSignal(id: Hex, account: Address, context: AgreementContext, environment: Environment) {
  if (environment !== 'local' && environment !== 'mocked') throw new Error('Risk reporting is disabled in historical mode.');
  if (!context.reporter || !sameHex(context.reporter, account) || !context.registry) throw new Error('Select the authorized local risk reporter.');
  const draft = await readPreflight(id, account);
  if (draft.chainId !== 84532 || draft.blockers.length) throw new Error(draft.blockers.join(' ') || 'Risk signal preflight is not executable.');
  const decoded = decodeFunctionData({ abi: registryAbi, data: draft.data });
  if (decoded.functionName !== 'signal' || !sameHex(decoded.args[0], id) || !sameHex(draft.to, context.registry) || !sameHex(draft.from, account)) {
    throw new Error('Risk signal calldata is not bound to the authorized reporter and registry.');
  }
  return { ...draft, agreementId: id, kind: 'risk' as const };
}

async function contextCheck(context: AgreementContext) {
  if (context.environment !== 'local' || !context.registry || !context.reactive || !context.receiver || !context.reporter) throw new Error('The local reactive execution context is incomplete.');
  const [chainId, version, code] = await Promise.all([
    localRpc('eth_chainId'), localRpc('web3_clientVersion'), localRpc('eth_getCode', [context.registry, 'latest']),
  ]);
  if (Number(chainId) !== 84532 || typeof version !== 'string' || !version.startsWith('anvil/') || typeof code !== 'string' || code === '0x' || !validHash(keccak256(code as Hex))) {
    throw new Error('The local risk registry deployment identity could not be verified.');
  }
}

export async function submitRiskSignal(draft: RiskDraft, context: AgreementContext, current: () => boolean, awaiting: () => void) {
  if (context.environment === 'mocked') {
    const wallet = mockedWallet();
    if (await wallet.request({ method: 'covenant_simulateRiskSignalCall', params: [draft] }) !== true) throw new Error('Risk signal simulation failed.');
    awaiting();
    const hash = await wallet.request({ method: 'covenant_simulateRiskSignal', params: [draft] });
    if (typeof hash !== 'string' || !validHash(hash)) throw new Error('The mocked reporter returned an invalid transaction hash.');
    return { hash: hash as Hex, transaction: { from: draft.from, to: draft.to, data: draft.data, value: '0x0' as Hex } };
  }
  await contextCheck(context);
  if (!current()) throw new Error('The risk signal draft was invalidated.');
  const tx = { from: draft.from, to: draft.to, data: draft.data, value: '0x0' as Hex };
  await localRpc('eth_call', [tx, 'latest']);
  await localRpc('eth_estimateGas', [tx]);
  if (!window.confirm(`Local Base fixture wallet\n\nAuthorize risk signal for ${draft.agreementId}?\nReporter: ${draft.from}\nRegistry: ${draft.to}`)) throw new Error('Reporter approval was declined.');
  if (!current()) throw new Error('The risk signal draft was invalidated.');
  awaiting();
  const hash = await localRpc('eth_sendTransaction', [tx]);
  if (typeof hash !== 'string' || !validHash(hash)) throw new Error('The local reporter returned an invalid transaction hash.');
  return { hash: hash as Hex, transaction: tx };
}

export async function riskSignalReceipt(draft: RiskDraft, context: AgreementContext, hash: Hex, transaction: { from: Address; to: Address; data: Hex; value: Hex }): Promise<RiskResult> {
  if (context.environment === 'mocked') return await mockedWallet().request({ method: 'covenant_riskSignalReceipt', params: [hash, draft.agreementId] }) as RiskResult;
  await contextCheck(context);
  const client = createPublicClient({ chain: baseSepolia, transport: http(localEndpoints.base, { retryCount: 0, timeout: 5000 }) });
  const receipt = await client.getTransactionReceipt({ hash }).catch(() => null);
  if (!receipt) return { status: 'pending', hash };
  const tx = await client.getTransaction({ hash });
  const block = String(receipt.blockNumber);
  if (!sameHex(tx.from, transaction.from) || !sameHex(tx.to ?? '0x0000000000000000000000000000000000000000', transaction.to) || tx.input !== transaction.data || tx.value !== 0n || receipt.status === 'reverted') {
    return { status: receipt.status === 'reverted' ? 'reverted' : 'unexpected', block, hash };
  }
  const log = receipt.logs.find(item => sameHex(item.address, context.registry!));
  if (!log) return { status: 'unexpected', block, hash };
  let decoded;
  try { decoded = decodeEventLog({ abi: registryAbi, eventName: 'RiskSignaled', data: log.data, topics: log.topics }); } catch { return { status: 'unexpected', block, hash }; }
  if (!sameHex(decoded.args.agreementId, draft.agreementId) || !sameHex(decoded.args.manager, context.manager)) return { status: 'unexpected', block, hash };
  const [generation, outstanding] = await Promise.all([
    client.readContract({ address: context.registry!, abi: registryAbi, functionName: 'latestGeneration', args: [draft.agreementId] }),
    client.readContract({ address: context.registry!, abi: registryAbi, functionName: 'outstanding', args: [draft.agreementId] }),
  ]);
  return outstanding && generation === decoded.args.generation ? { status: 'signaled', block, hash, generation: String(generation) } : { status: 'unexpected', block, hash };
}

export { registryAbi };
