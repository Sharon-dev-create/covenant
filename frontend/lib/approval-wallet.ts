import { baseSepolia } from 'viem/chains';
import { CreditLiquidityVault, TestnetCreditManager } from './abis/live.ts';
import { observeReceipt } from './receipt-observation.ts';
import { registrationTransaction, validateAgreement, type AgreementContext, type AgreementDraft, type Party, type Signatures } from './agreement-authorization.ts';
import { deriveAgreement, verifyAgreementSignature, walletAgreementPayload } from './financial-signing.ts';
import { createPublicClient, decodeEventLog, decodeFunctionResult, http, keccak256, zeroHash, type Address, type Hex } from 'viem';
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
  return sendFixtureTransaction(wallet, 'covenant_simulateApproval', transaction);
}

async function sendFixtureTransaction(wallet: MockWallet | null, mockMethod: 'covenant_simulateApproval' | 'covenant_simulateRegistration',
  transaction: { from: Address; to: Address; data: Hex; value: '0x0' }) {
  try {
    const hash = wallet
      ? await wallet.request({ method: mockMethod, params: [transaction] })
      : await rpc('eth_sendTransaction', [transaction]);
    if (!validHash(hash)) throw new Error('Invalid transaction hash.');
    return hash;
  } catch (error) {
    if ((error as { code?: number } | null)?.code === 4001) throw new ApprovalRejected('Wallet approval was declined.');
    throw new SubmissionUnknown('Submission status is unknown. Check the original account activity before attempting another transaction.');
  }
}

async function agreementWallet(context: AgreementContext, account: Address) {
  const wallet = await verifyWalletContext({ ...context, account });
  if (context.environment === 'local') {
    const code = await rpc('eth_getCode', [context.manager, 'latest']);
    if (typeof code !== 'string' || !sameHex(keccak256(code as Hex), context.managerCodeHash)) {
      throw new Error('The local manager code is not the verified agreement deployment.');
    }
  }
  return wallet;
}

export async function authorizeAgreement(draft: AgreementDraft, role: Party, account: Address,
  environment: ApprovalContext['environment'], current: () => boolean, fresh: () => Promise<void>) {
  const { context, canonical } = validateAgreement(draft, environment);
  if (!sameHex(account, context[role])) throw new Error('Select the expected ' + role + ' wallet.');
  await agreementWallet(context, account);
  if (!current()) throw new Error('Agreement authorization was invalidated.');
  if (environment === 'local' && !window.confirm(
    `Local Base fixture wallet\n\nAuthorize the displayed terms as ${role}?\nAccount: ${account}\nManager: ${context.manager}\nDigest: ${draft.digest}`,
  )) throw new ApprovalRejected('Wallet authorization was declined.');
  const wallet = await agreementWallet(context, account);
  if (!current()) throw new Error('Agreement authorization was invalidated.');
  await fresh();
  if (!current()) throw new Error('Agreement authorization was invalidated.');
  const payload = walletAgreementPayload(canonical.typedData);
  let signature;
  try {
    signature = wallet
      ? await wallet.request({ method: 'covenant_simulateTypedAuthorization', params: [account, payload] })
      : await rpc('eth_signTypedData_v4', [account, payload]);
  } catch (error) {
    if ((error as { code?: number } | null)?.code === 4001) throw new ApprovalRejected('Wallet authorization was declined.');
    throw error;
  }
  if (typeof signature !== 'string') throw new Error('Wallet returned an invalid signature.');
  await verifyAgreementSignature(canonical.digest, signature as Hex, context[role]);
  if (!current()) throw new Error('Agreement authorization was invalidated.');
  return signature as Hex;
}

export async function submitAgreement(draft: AgreementDraft, signatures: Signatures, account: Address,
  environment: ApprovalContext['environment'], current: () => boolean, awaiting: () => void,
) {
  const { context } = validateAgreement(draft, environment);
  const transaction = await registrationTransaction(draft, signatures, account, environment);
  const wallet = await agreementWallet(context, account);
  if (!current()) throw new Error('Registration draft was invalidated.');
  if (wallet) {
    if (await wallet.request({ method: 'covenant_simulateRegistrationCall', params: [transaction, draft.id] }) !== true) {
      throw new Error('Registration simulation failed.');
    }
  } else {
    const data = await rpc('eth_call', [transaction, 'latest']);
    if (typeof data !== 'string' || decodeFunctionResult({ abi: TestnetCreditManager, functionName: 'register', data: data as Hex }) !== draft.id) {
      throw new Error('Registration simulation returned another agreement ID.');
    }
    await rpc('eth_estimateGas', [transaction]);
  }
  if (!current()) throw new Error('Registration draft was invalidated.');
  awaiting();
  if (environment === 'local' && !window.confirm(
    `Local Base fixture wallet\n\nSubmit registration for ${draft.id}?\nManager: ${context.manager}\nSender: ${account}\nNative value: 0`,
  )) throw new ApprovalRejected('Registration transaction was declined.');
  await agreementWallet(context, account);
  if (!current()) throw new Error('Registration draft was invalidated.');
  if (!wallet) await rpc('eth_call', [transaction, 'latest']);
  if (!current()) throw new Error('Registration draft was invalidated.');
  return { hash: await sendFixtureTransaction(wallet, 'covenant_simulateRegistration', transaction), transaction };
}

export type RegistrationResult =
  | { status: 'pending' | 'reconciling' }
  | { status: 'reverted' | 'unexpected' | 'registered'; block: string };

export async function registrationReceipt(draft: AgreementDraft, hash: Hex, transaction: Awaited<ReturnType<typeof registrationTransaction>>): Promise<RegistrationResult> {
  if (!validHash(hash)) throw new Error('Invalid registration hash.');
  const environment = draft.authorization?.environment;
  if (!environment) throw new Error('No registration deployment.');
  const { context, terms } = validateAgreement(draft, environment);
  if (context.environment === 'mocked') {
    return await mockWallet().request({ method: 'covenant_registrationReceipt', params: [hash, draft.id] }) as RegistrationResult;
  }
  // Use the original sender and fixed endpoint, independent of the currently selected wallet.
  await agreementWallet(context, transaction.from);
  const client = createPublicClient({ chain: baseSepolia, transport: http(localEndpoints.base, { retryCount: 0, timeout: 5000, fetchOptions: { redirect: 'error' } }) });
  const observed = await observeReceipt(client, hash);
  if (!observed.receipt) return { status: 'pending' };
  const receipt = observed.receipt;
  const number = receipt.blockNumber;
  const block = String(number);
  try {
    const [tx, mined] = await Promise.all([client.getTransaction({ hash }), client.getBlock({ blockNumber: number })]);
    const txChainId = (tx as { chainId?: number }).chainId;
    if (!sameHex(receipt.transactionHash, hash) || tx.blockHash !== receipt.blockHash || mined.hash !== receipt.blockHash ||
        mined.transactions.length !== 1 || (txChainId !== undefined && txChainId !== context.chainId) ||
        !tx.to || !receipt.to || !sameHex(tx.to, transaction.to) || !sameHex(receipt.to, transaction.to) ||
        !sameHex(tx.from, transaction.from) || !sameHex(receipt.from, transaction.from) || tx.input !== transaction.data || tx.value !== 0n) {
      return { status: 'unexpected', block };
    }
    if (receipt.status === 'reverted') return { status: 'reverted', block };
    const events = receipt.logs.flatMap(log => {
      if (!sameHex(log.address, context.manager)) return [];
      try {
        return [decodeEventLog({ abi: TestnetCreditManager, eventName: 'AgreementRegistered', data: log.data, topics: log.topics })];
      } catch {
        return [];
      }
    });
    const log = events[0]?.args;
    const manager = { address: context.manager, abi: TestnetCreditManager, blockNumber: number } as const;
    const vault = { address: context.spender, abi: CreditLiquidityVault } as const;
    const [agreement, borrowerNonce, lenderNonce, previousBorrowerNonce, previousLenderNonce, balances] = await Promise.all([
      client.readContract({ ...manager, functionName: 'agreement', args: [draft.id] }),
      client.readContract({ ...manager, functionName: 'usedBorrowerNonce', args: [terms.borrower, terms.borrowerNonce] }),
      client.readContract({ ...manager, functionName: 'usedLenderNonce', args: [terms.lender, terms.lenderNonce] }),
      client.readContract({ ...manager, blockNumber: number - 1n, functionName: 'usedBorrowerNonce', args: [terms.borrower, terms.borrowerNonce] }),
      client.readContract({ ...manager, blockNumber: number - 1n, functionName: 'usedLenderNonce', args: [terms.lender, terms.lenderNonce] }),
      Promise.all([number - 1n, number].map(blockNumber => Promise.all([
        client.readContract({ ...vault, blockNumber, functionName: 'free', args: [terms.lender] }),
        client.readContract({ ...vault, blockNumber, functionName: 'reserved', args: [terms.lender] }),
        client.readContract({ ...vault, blockNumber, functionName: 'commitments', args: [terms.lender, draft.id] }),
      ]))),
    ]);
    const [stored, state, reservation] = agreement;
    return { status: events.length === 1 && log && sameHex(log.agreementId, draft.id) && sameHex(log.borrower, terms.borrower) &&
      sameHex(log.lender, terms.lender) && state === 1 && reservation === zeroHash && stored.lotId === draft.lotId &&
      deriveAgreement(stored, 84532, context.manager).digest === draft.digest && borrowerNonce && lenderNonce &&
      !previousBorrowerNonce && !previousLenderNonce && balances[0].every((value, index) => value === balances[1][index])
      ? 'registered' : 'unexpected', block };
  } catch {
    return { status: 'reconciling' };
  }
}
