import {
  createPublicClient, decodeEventLog, decodeFunctionData, http, keccak256, zeroHash,
  type Address, type Hex,
} from 'viem';
import { baseSepolia, unichainSepolia } from 'viem/chains';
import { CollateralVault, TestnetCreditManager } from './abis/live.ts';
import { localEndpoints } from './financial-environment.ts';
import { sameHex, validHash } from './approval-policy.ts';
import type { AgreementContext } from './agreement-authorization.ts';

type Wallet = { request: (args: { method: string; params?: readonly unknown[] }) => Promise<unknown> };
type Environment = 'local' | 'mocked';
type Preflight = { chainId: number; blockNumber: string; from: Address; to: Address; data: Hex; value: string; blockers: string[] };
type Draft = Preflight & { agreementId: Hex; kind: 'collateral' | 'activation'; amount?: string; lotId?: Hex };
type WorkflowResult = { status: 'pending' | 'reconciling' | 'reverted' | 'unexpected' | 'locked' | 'activated'; block?: string; hash?: Hex; message?: string };

const mockWallet = (): Wallet => {
  if (!['http://localhost:3265', 'http://127.0.0.1:3265'].includes(window.location.origin)) throw new Error('Mocked workflow requires the loopback browser harness.');
  const wallet = (window as Window & { covenantMockWallet?: Wallet }).covenantMockWallet;
  if (!wallet) throw new Error('The mocked wallet fixture is unavailable.');
  return wallet;
};

function localRpc(endpoint: string, method: string, params: readonly unknown[] = []) {
  if (window.location.origin !== 'http://127.0.0.1:3266') throw new Error('Use the dedicated local fixture origin.');
  return fetch(endpoint, { method: 'POST', redirect: 'error', credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(10000),
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })
    .then(async response => { const body = await response.json(); if (!response.ok || body.error || body.id !== 1) throw new Error('The local fixture rejected the RPC request.'); return body.result; });
}

function txFromDraft(draft: Preflight) {
  return { from: draft.from, to: draft.to, data: draft.data, value: `0x${BigInt(draft.value).toString(16)}` as Hex };
}

async function contextCheck(context: AgreementContext, chain: 'base' | 'unichain') {
  if (context.environment !== 'local') return;
  const endpoint = localEndpoints[chain];
  const expected = chain === 'base' ? 84532 : 1301;
  const chainId = Number(await localRpc(endpoint, 'eth_chainId'));
  const version = await localRpc(endpoint, 'web3_clientVersion');
  if (chainId !== expected || typeof version !== 'string' || !version.startsWith('anvil/')) throw new Error('The local workflow is not on the verified Anvil chain.');
  if (chain === 'unichain') {
    const anchor = context.collateralAnchor;
    if (!anchor || !/^0x[1-9a-f][0-9a-f]*$/i.test(anchor.block) || !validHash(anchor.hash) || !validHash(anchor.vaultCodeHash)) throw new Error('The local collateral deployment anchor is missing.');
    const [block, code] = await Promise.all([localRpc(endpoint, 'eth_getBlockByNumber', [anchor.block, false]), localRpc(endpoint, 'eth_getCode', [context.collateralVault, 'latest'])]);
    if (!block?.hash || !sameHex(block.hash, anchor.hash) || typeof code !== 'string' || !sameHex(keccak256(code as Hex), anchor.vaultCodeHash)) throw new Error('The local collateral deployment identity changed.');
  } else {
    const code = await localRpc(endpoint, 'eth_getCode', [context.manager, 'latest']);
    if (typeof code !== 'string' || !sameHex(keccak256(code as Hex), context.managerCodeHash)) throw new Error('The local manager deployment identity changed.');
  }
}

async function readPreflight(query: string, params: Record<string, string>) {
  const response = await fetch('/api/financial?' + new URLSearchParams({ query, ...params }), { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(12000) });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? 'The workflow preflight failed.');
  return body.data as Preflight;
}

export async function prepareCollateralLock(id: Hex, account: Address, environment: Environment) {
  if (environment !== 'local' && environment !== 'mocked') throw new Error('Collateral locking is disabled in historical mode.');
  const draft = await readPreflight('prepareCollateral', { id, account });
  if (draft.chainId !== 1301 || draft.blockers.length || draft.value === '0') throw new Error(draft.blockers.join(' ') || 'Collateral lock preflight is not executable.');
  const decoded = decodeFunctionData({ abi: CollateralVault, data: draft.data });
  if (decoded.functionName !== 'lock' || !sameHex(decoded.args[0], id) || !sameHex(draft.from, account)) throw new Error('Collateral lock calldata is not bound to the borrower and agreement.');
  return { ...draft, agreementId: id, kind: 'collateral' as const } as Draft;
}

export async function prepareActivation(id: Hex, account: Address, environment: Environment) {
  if (environment !== 'local' && environment !== 'mocked') throw new Error('Agreement activation is disabled in historical mode.');
  const draft = await readPreflight('prepareActivation', { id, account });
  if (draft.chainId !== 84532 || draft.blockers.length) throw new Error(draft.blockers.join(' ') || 'Activation preflight is not executable.');
  const decoded = decodeFunctionData({ abi: TestnetCreditManager, data: draft.data });
  if (decoded.functionName !== 'activate' || !sameHex(decoded.args[0], id) || !sameHex(draft.from, account)) throw new Error('Activation calldata is not bound to the selected account and agreement.');
  return { ...draft, agreementId: id, kind: 'activation' as const } as Draft;
}

async function send(draft: Draft, context: AgreementContext, method: 'covenant_simulateCollateralLock' | 'covenant_simulateActivation', current: () => boolean, awaiting: () => void) {
  const chain = draft.kind === 'collateral' ? 'unichain' : 'base';
  await contextCheck(context, chain);
  if (!current()) throw new Error('The workflow draft was invalidated.');
  const wallet = context.environment === 'mocked' ? mockWallet() : null;
  if (wallet) {
    if (await wallet.request({ method: method === 'covenant_simulateCollateralLock' ? 'covenant_simulateCollateralLockCall' : 'covenant_simulateActivationCall', params: [draft] }) !== true) throw new Error('Workflow simulation failed.');
  } else {
    const tx = txFromDraft(draft);
    await localRpc(localEndpoints[chain], 'eth_call', [{ ...tx, value: tx.value }, 'latest']);
    await localRpc(localEndpoints[chain], 'eth_estimateGas', [{ ...tx, value: tx.value }]);
  }
  awaiting();
  if (context.environment === 'local' && !window.confirm(`Local ${chain === 'unichain' ? 'Unichain' : 'Base'} fixture wallet\n\nAuthorize ${draft.kind === 'collateral' ? 'collateral lock' : 'agreement activation'} for ${draft.agreementId}?\nFrom: ${draft.from}\nTo: ${draft.to}\nValue: ${draft.value}`)) throw new Error('Wallet approval was declined.');
  if (!current()) throw new Error('The workflow draft was invalidated.');
  const tx = txFromDraft(draft);
  const hash = wallet ? await wallet.request({ method, params: [draft] }) : await localRpc(localEndpoints[chain], 'eth_sendTransaction', [tx]);
  if (typeof hash !== 'string' || !validHash(hash)) throw new Error('The workflow wallet returned an invalid transaction hash.');
  return { hash: hash as Hex, transaction: tx };
}

export async function submitCollateralLock(draft: Draft, context: AgreementContext, current: () => boolean, awaiting: () => void) {
  if (draft.kind !== 'collateral') throw new Error('Expected a collateral lock draft.');
  return send(draft, context, 'covenant_simulateCollateralLock', current, awaiting);
}

export async function submitActivation(draft: Draft, context: AgreementContext, current: () => boolean, awaiting: () => void) {
  if (draft.kind !== 'activation') throw new Error('Expected an activation draft.');
  return send(draft, context, 'covenant_simulateActivation', current, awaiting);
}

async function mockReceipt(method: string, hash: Hex, id: Hex) {
  return await mockWallet().request({ method, params: [hash, id] }) as WorkflowResult;
}

export async function collateralReceipt(draft: Draft, context: AgreementContext, hash: Hex, transaction: { from: Address; to: Address; data: Hex; value: Hex }): Promise<WorkflowResult> {
  if (context.environment === 'mocked') return mockReceipt('covenant_collateralReceipt', hash, draft.agreementId);
  await contextCheck(context, 'unichain');
  const client = createPublicClient({ chain: unichainSepolia, transport: http(localEndpoints.unichain, { retryCount: 0, timeout: 5000 }) });
  const observed = await client.getTransactionReceipt({ hash }).catch(() => null);
  if (!observed) return { status: 'pending', hash };
  const tx = await client.getTransaction({ hash });
  const block = String(observed.blockNumber);
  if (!sameHex(tx.from, transaction.from) || !sameHex(tx.to ?? zeroHash, transaction.to) || tx.input !== transaction.data || tx.value !== BigInt(transaction.value) || observed.status === 'reverted') return { status: observed.status === 'reverted' ? 'reverted' : 'unexpected', block, hash };
  const log = observed.logs.find(item => sameHex(item.address, context.collateralVault));
  const decoded = log ? (() => { try { return decodeEventLog({ abi: CollateralVault, eventName: 'CollateralLocked', data: log.data, topics: log.topics }); } catch { return undefined; } })() : undefined;
  if (!decoded || !sameHex(decoded.args.agreementId, draft.agreementId) || !sameHex(decoded.args.borrower, transaction.from)) return { status: 'unexpected', block, hash };
  const lot = await client.readContract({ address: context.collateralVault, abi: CollateralVault, functionName: 'positionId', args: [draft.agreementId] });
  const [owner, agreementId, amount, state] = await client.readContract({ address: context.collateralVault, abi: CollateralVault, functionName: 'positions', args: [lot] });
  return state === 1 && sameHex(owner, transaction.from) && sameHex(agreementId, draft.agreementId) && amount === BigInt(decoded.args.amount) ? { status: 'locked', block, hash } : { status: 'unexpected', block, hash };
}

export async function activationReceipt(draft: Draft, context: AgreementContext, hash: Hex, transaction: { from: Address; to: Address; data: Hex; value: Hex }): Promise<WorkflowResult> {
  if (context.environment === 'mocked') return mockReceipt('covenant_activationReceipt', hash, draft.agreementId);
  await contextCheck(context, 'base');
  const client = createPublicClient({ chain: baseSepolia, transport: http(localEndpoints.base, { retryCount: 0, timeout: 5000 }) });
  const observed = await client.getTransactionReceipt({ hash }).catch(() => null);
  if (!observed) return { status: 'pending', hash };
  const tx = await client.getTransaction({ hash });
  const block = String(observed.blockNumber);
  if (!sameHex(tx.from, transaction.from) || !sameHex(tx.to ?? zeroHash, transaction.to) || tx.input !== transaction.data || tx.value !== 0n || observed.status === 'reverted') return { status: observed.status === 'reverted' ? 'reverted' : 'unexpected', block, hash };
  const log = observed.logs.find(item => sameHex(item.address, context.manager));
  const decoded = log ? (() => { try { return decodeEventLog({ abi: TestnetCreditManager, eventName: 'AgreementActivated', data: log.data, topics: log.topics }); } catch { return undefined; } })() : undefined;
  if (!decoded || !sameHex(decoded.args.agreementId, draft.agreementId) || decoded.args.reservationId === zeroHash) return { status: 'unexpected', block, hash };
  const [, state, reservation] = await client.readContract({ address: context.manager, abi: TestnetCreditManager, functionName: 'agreement', args: [draft.agreementId] });
  return state === 2 && sameHex(reservation, decoded.args.reservationId) ? { status: 'activated', block, hash } : { status: 'unexpected', block, hash };
}

export type { Draft as WorkflowDraft, WorkflowResult };
