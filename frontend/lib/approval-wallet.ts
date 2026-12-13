import { keccak256, type Hex } from 'viem';
import { localEndpoints } from './financial-environment.ts';
import {
  demoTokenCodeHash, lenderFixtureId, operationLabel, localApprovalOrigin, sameHex, validHash, validateApprovalDraft,
  type ApprovalContext, type ApprovalDraft, type ApprovalIntent, type ApprovalReceipt, type LenderState,
} from './approval-policy.ts';

export class ApprovalRejected extends Error {}
export class SubmissionUnknown extends Error {}

type MockWallet = { request: (args: { method: string; params?: readonly unknown[] }) => Promise<unknown> };

function mockWallet() {
  if (window.location.origin !== 'http://localhost:3265' && window.location.origin !== 'http://127.0.0.1:3265') {
    throw new Error('Mocked approval requires the loopback browser harness.');
  }
  const wallet = (window as Window & { covenantMockWallet?: MockWallet }).covenantMockWallet;
  if (!wallet) throw new Error('The mocked wallet fixture is unavailable.');
  return wallet;
}

async function rpc(method: string, params: readonly unknown[] = []) {
  if (window.location.origin !== localApprovalOrigin) throw new Error('Use the dedicated loopback app to connect the local wallet.');
  const response = await fetch(localEndpoints.base, {
    method: 'POST', redirect: 'error', credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(10000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  const body = await response.json();
  if (!response.ok || body.error || body.id !== 1 || !Object.hasOwn(body, 'result')) {
    throw new Error('The disposable wallet rejected the RPC request.');
  }
  return body.result as unknown;
}

export async function connectedLocalAccount(account: string) {
  const [accounts, chain, version] = await Promise.all([rpc('eth_accounts'), rpc('eth_chainId'), rpc('web3_clientVersion')]);
  if (chain !== '0x14a34' || typeof version !== 'string' || !version.startsWith('anvil/') ||
      !Array.isArray(accounts) || !accounts.some(value => typeof value === 'string' && sameHex(value, account))) {
    throw new Error('The disposable Base wallet cannot verify this account and chain.');
  }
  return account;
}

export async function approvalRequest(
  op: 'prepare' | 'simulate' | 'receipt', account: string, intent: ApprovalIntent, deployment?: Hex, hash?: Hex,
) {
  const query = new URLSearchParams({ op, account, requestId: intent.requestId, amount: intent.amount });
  if (intent.operation) query.set('operation', intent.operation);
  if (deployment) query.set('deployment', deployment);
  if (hash) query.set('hash', hash);
  const response = await fetch('/api/financial/approval?' + query, {
    cache: 'no-store', signal: AbortSignal.timeout(12000), redirect: 'error',
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? 'Approval preflight failed.');
  return body.data as unknown;
}

export async function readLenderState(account: string, signal: AbortSignal) {
  const response = await fetch('/api/financial/approval?' + new URLSearchParams({ op: 'state', account }), { cache: 'no-store', signal });
  if (!response.ok) return undefined;
  const { data } = await response.json();
  return typeof data?.free === 'string' ? data as LenderState : undefined;
}

export async function approvalReceipt(draft: ApprovalDraft, hash: Hex) {
  return await approvalRequest('receipt', draft.context.account, draft, draft.context.deployment, hash) as ApprovalReceipt;
}

async function verifyWalletContext(context: ApprovalContext) {
  if (context.environment === 'mocked') {
    const wallet = mockWallet();
    const [accounts, chain] = await Promise.all([
      wallet.request({ method: 'eth_accounts' }), wallet.request({ method: 'eth_chainId' }),
    ]);
    if (chain !== '0x14a34' || !Array.isArray(accounts) || typeof accounts[0] !== 'string' ||
        !sameHex(accounts[0], context.account)) throw new Error('The mocked account or network changed.');
    return wallet;
  }
  if (context.environment !== 'local' || !context.anchor) throw new Error('Approval execution is unavailable.');
  await connectedLocalAccount(context.account);
  const [block, code, vaultCode] = await Promise.all([
    rpc('eth_getBlockByNumber', [context.anchor.block, false]) as Promise<{ hash?: string } | null>,
    rpc('eth_getCode', [context.token, 'latest']),
    rpc('eth_getCode', [context.spender, 'latest']),
  ]);
  if (!block?.hash || !sameHex(block.hash, context.anchor.hash) ||
      typeof code !== 'string' || keccak256(code as Hex) !== demoTokenCodeHash ||
      typeof vaultCode !== 'string' || !sameHex(keccak256(vaultCode as Hex), context.anchor.vaultCodeHash)) {
    throw new Error('The wallet RPC deployment or token does not match the simulated fixture.');
  }
  return null;
}

export async function requestApproval(
  draft: ApprovalDraft, context: ApprovalContext, intent: ApprovalIntent, isCurrent: () => boolean,
  awaitingApproval: () => void,
) {
  const transaction = validateApprovalDraft(draft, context, intent);
  await verifyWalletContext(context);
  if (!isCurrent()) throw new Error('Approval draft was invalidated before authorization.');
  awaitingApproval();
  const operation = intent.operation ?? 'approve';
  if (context.environment === 'local' && !window.confirm(
    `Local Base fixture wallet\n\n${operationLabel[operation]} for ${intent.amount} cMOCK base units?\nToken: ${context.token}\nVault: ${context.spender}${operation === 'setCommitment' ? `\nFixture ID: ${lenderFixtureId}` : ''}\nAccount: ${context.account}\nNative value: 0`,
  )) throw new ApprovalRejected('Wallet approval was declined.');
  const wallet = await verifyWalletContext(context);
  if (!isCurrent()) throw new Error('Approval draft was invalidated before submission.');
  try {
    const hash = wallet
      ? await wallet.request({ method: 'covenant_simulateApproval', params: [transaction] })
      : await rpc('eth_sendTransaction', [transaction]);
    if (!validHash(hash)) throw new Error('Invalid transaction hash.');
    return hash;
  } catch (error) {
    if ((error as { code?: number } | null)?.code === 4001) throw new ApprovalRejected('Wallet approval was declined.');
    throw new SubmissionUnknown('Submission status is unknown. Check the original account activity before attempting another approval.');
  }
}
