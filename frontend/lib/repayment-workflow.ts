import {
  createPublicClient, decodeEventLog, encodeAbiParameters, encodeFunctionData, http, keccak256, parseAbi, type Address, type Hex,
} from 'viem';
import { baseSepolia } from 'viem/chains';
import { localEndpoints } from './financial-environment.ts';
import { sameHex, validHash } from './approval-policy.ts';
import { DemoToken } from './abis/live.ts';

const managerWriteAbi = parseAbi(['function repay(bytes32 id,uint256 amount,uint256 paymentNonce)']);
const managerReadAbi = parseAbi([
  'function agreement(bytes32 id) view returns ((address borrower,address lender,address collateralVault,uint256 collateralChainId,bytes32 lotId,uint256 collateralAmount,address market,address debtor,bytes32 policy,uint256 cap,uint256 autonomousRepayment,uint256 maxHealth,uint256 borrowerNonce,uint256 lenderNonce,uint64 consentDeadline,uint64 drawDeadline,uint64 maturity,uint64 grace,uint16 ltvBps) terms,uint8 state,bytes32 reservationId)',
  'function debtPreview(bytes32 id) view returns (uint256 principal,uint256 interest,uint256 totalPayable)',
  'function principal(bytes32 id) view returns (uint256)',
  'function accruedInterest(bytes32 id) view returns (uint256)',
  'function totalInterestAccrued(bytes32 id) view returns (uint256)',
  'function totalInterestPaid(bytes32 id) view returns (uint256)',
  'function totalPrincipalPaid(bytes32 id) view returns (uint256)',
]);
const vaultReadAbi = parseAbi([
  'function free(address lender) view returns (uint256)', 'function reserved(address lender) view returns (uint256)',
  'function repaymentUsed(bytes32 paymentId) view returns (bool)',
]);
const repaymentEvents = parseAbi([
  'event DebtRepaid(bytes32 indexed agreementId,bytes32 indexed paymentId,address indexed payer,uint256 interestPaid,uint256 principalPaid)',
  'event AgreementClosed(bytes32 indexed agreementId)',
  'event InterestAccrued(bytes32 indexed agreementId,uint256 amount,uint256 remainder)',
]);
const vaultEvents = parseAbi([
  'event RepaymentCredited(bytes32 indexed reservationId,bytes32 indexed paymentId,address indexed lender,address payer,uint256 amount)',
]);
const approvalEvent = parseAbi(['event Approval(address indexed owner,address indexed spender,uint256 amount)']);

export type RepaymentContext = {
  environment: 'local' | 'mocked';
  chainId: number;
  account: Address;
  borrower: Address;
  lender: Address;
  token: Address;
  spender: Address;
  manager: Address;
  deployment: Hex;
  managerCodeHash?: Hex;
  anchor?: { block: Hex; hash: Hex; vaultCodeHash: Hex };
  borrowerFixture?: boolean;
};

export type RepaymentQuote = {
  blockNumber: string;
  principal: string;
  interest: string;
  totalPayable: string;
  borrowerBalance: string;
  allowance: string;
  lenderFree: string;
  lenderReserved: string;
  vaultBalance?: string;
  reservationId: Hex;
  state: number;
  timestamp?: string;
};

export type RepaymentDraft = {
  id: Hex;
  amount: string;
  nonce: string;
  context: RepaymentContext;
  quote: RepaymentQuote;
  paymentId: Hex;
  transaction: { from: Address; to: Address; data: Hex; value: '0x0' };
  approval: { from: Address; to: Address; data: Hex; value: '0x0' };
};

export type RepaymentReceipt =
  | { status: 'pending' }
  | { status: 'reverted'; block: string; message?: string }
  | { status: 'confirmed'; block: string; interestPaid: string; principalPaid: string; closed: boolean; after: RepaymentQuote }
  | { status: 'unexpected' | 'unknown'; block?: string; message: string };

type MockWallet = { request: (args: { method: string; params?: readonly unknown[] }) => Promise<unknown> };

function mockWallet() {
  const wallet = (window as Window & { covenantMockWallet?: MockWallet }).covenantMockWallet;
  if (!wallet) throw new Error('The mocked wallet fixture is unavailable.');
  return wallet;
}

function client() {
  return createPublicClient({ chain: baseSepolia, transport: http(localEndpoints.base, { timeout: 7500, retryCount: 0, fetchOptions: { redirect: 'error' } }) });
}

async function rpc(method: string, params: readonly unknown[] = []) {
  const response = await fetch(localEndpoints.base, {
    method: 'POST', redirect: 'error', credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(10000),
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  const body = await response.json();
  if (!response.ok || body.error || body.id !== 1 || !Object.hasOwn(body, 'result')) throw new Error('The disposable wallet rejected the RPC request.');
  return body.result as unknown;
}

function exactPaymentId(context: RepaymentContext, id: Hex, nonce: bigint) {
  return keccak256(encodeAbiParameters(
    [{ type: 'string' }, { type: 'uint256' }, { type: 'address' }, { type: 'bytes32' }, { type: 'address' }, { type: 'uint256' }],
    ['REPAYMENT_V1', BigInt(context.chainId), context.manager, id, context.account, nonce],
  ));
}

function amount(value: string) {
  if (!/^(0|[1-9][0-9]{0,77})$/.test(value)) throw new Error('Repayment amount must be an integer in cMOCK base units.');
  const parsed = BigInt(value);
  if (parsed === 0n || parsed >= (1n << 256n)) throw new Error('Repayment amount must be positive and fit uint256.');
  return parsed;
}

function nonce(value: string) {
  if (!/^(0|[1-9][0-9]{0,77})$/.test(value)) throw new Error('Payment nonce must be an integer.');
  return BigInt(value);
}

export function buildRepaymentDraft(context: RepaymentContext, quote: RepaymentQuote, id: Hex, amountText: string, nonceText: string): RepaymentDraft {
  const amountValue = amount(amountText);
  const nonceValue = nonce(nonceText);
  if (quote.state !== 4 && quote.state !== 5) throw new Error('Repayment requires Drawn or Defaulted agreement state.');
  if (amountValue > BigInt(quote.totalPayable)) throw new Error('Repayment exceeds the current total payable.');
  if (BigInt(quote.borrowerBalance) < amountValue) throw new Error('Insufficient borrower cMOCK balance.');
  if (BigInt(quote.allowance) < amountValue) {
    // The draft is still useful: the UI must perform a separate exact approval first.
  }
  const idHash = exactPaymentId(context, id, nonceValue);
  const transaction = { from: context.account, to: context.manager, data: encodeFunctionData({ abi: managerWriteAbi, functionName: 'repay', args: [id, amountValue, nonceValue] }), value: '0x0' as const };
  const approval = { from: context.account, to: context.token, data: encodeFunctionData({ abi: DemoToken, functionName: 'approve', args: [context.spender, amountValue] }), value: '0x0' as const };
  return { id, amount: amountText, nonce: nonceText, context, quote, paymentId: idHash, transaction, approval };
}

export async function fetchRepaymentDraft(id: Hex, account: Address, amountText: string, nonceText: string, context: RepaymentContext): Promise<RepaymentDraft> {
  if (context.environment === 'mocked') {
    const data = (window as Window & { __covenantRepaymentFixture?: { quote: RepaymentQuote } }).__covenantRepaymentFixture;
    if (!data) throw new Error('The mocked repayment fixture is unavailable.');
    return buildRepaymentDraft({ ...context, account }, { ...data.quote, allowance: data.quote.allowance }, id, amountText, nonceText);
  }
  const params = new URLSearchParams({ query: 'prepareRepayment', id, account, amount: amountText, nonce: nonceText });
  const response = await fetch('/api/financial?' + params, { cache: 'no-store', signal: AbortSignal.timeout(12000), redirect: 'error' });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? 'Repayment preflight failed.');
  const value = body.data as { from: Address; to: Address; data: Hex; value: string; blockers: string[]; blockNumber: string; principal: string; interest: string; totalPayable: string; borrowerBalance: string; allowance: string; lenderFree: string; lenderReserved: string; vaultBalance: string; reservationId: Hex; state: number; timestamp: string };
  const blockers = value.blockers.filter(blocker => blocker !== 'Exact borrower approval required before repayment simulation.');
  if (blockers.some(blocker => !blocker.includes('simulation failed') && !blocker.includes('repayment simulation'))) throw new Error(blockers.join(' '));
  const quote: RepaymentQuote = { blockNumber: value.blockNumber, principal: value.principal, interest: value.interest, totalPayable: value.totalPayable, borrowerBalance: value.borrowerBalance, allowance: value.allowance, lenderFree: value.lenderFree, lenderReserved: value.lenderReserved, vaultBalance: value.vaultBalance, reservationId: value.reservationId, state: value.state, timestamp: value.timestamp };
  return buildRepaymentDraft(context, quote, id, amountText, nonceText);
}

async function verifyLocalContext(context: RepaymentContext) {
  if (context.environment !== 'local' || !context.anchor || !context.managerCodeHash || !context.borrowerFixture) throw new Error('A verified local borrower repayment context is required.');
  const [chainId, version, accounts, block, tokenCode, vaultCode, managerCode] = await Promise.all([
    rpc('eth_chainId'), rpc('web3_clientVersion'), rpc('eth_accounts'), rpc('eth_getBlockByNumber', [context.anchor.block, false]),
    rpc('eth_getCode', [context.token, 'latest']), rpc('eth_getCode', [context.spender, 'latest']), rpc('eth_getCode', [context.manager, 'latest']),
  ]) as [string, string, string[], { hash?: string } | null, string, string, string];
  if (chainId !== '0x14a34' || !version.startsWith('anvil/') || !accounts.some(value => sameHex(value, context.account)) ||
      !block?.hash || !sameHex(block.hash, context.anchor.hash) || !validHash(context.anchor.vaultCodeHash) ||
      !tokenCode || !vaultCode || !managerCode || keccak256(tokenCode as Hex) !== '0xc07a8af57b1ab30f5903e1348b2712f035d2cf3e18fbe808252d5cf0f1f09ba9' ||
      keccak256(vaultCode as Hex) !== context.anchor.vaultCodeHash || keccak256(managerCode as Hex) !== context.managerCodeHash) {
    throw new Error('The local wallet, node or repayment deployment does not match the verified fixture.');
  }
  return client();
}

async function ensureWallet(context: RepaymentContext) {
  if (context.environment === 'mocked') {
    const wallet = mockWallet();
    const [accounts, chain] = await Promise.all([wallet.request({ method: 'eth_accounts' }), wallet.request({ method: 'eth_chainId' })]);
    if (chain !== '0x14a34' || !Array.isArray(accounts) || typeof accounts[0] !== 'string' || !sameHex(accounts[0], context.account)) throw new Error('The borrower account or network changed.');
    return wallet;
  }
  await verifyLocalContext(context);
  return null;
}

export async function simulateApproval(draft: RepaymentDraft) {
  const wallet = await ensureWallet(draft.context);
  if (wallet) {
    if (await wallet.request({ method: 'covenant_simulateRepaymentApprovalCall', params: [draft.approval] }) !== true) throw new Error('Repayment approval simulation failed.');
    return;
  }
  await rpc('eth_call', [draft.approval, 'latest']);
  await rpc('eth_estimateGas', [draft.approval]);
}

export async function simulateRepayment(draft: RepaymentDraft) {
  const wallet = await ensureWallet(draft.context);
  if (wallet) {
    if (await wallet.request({ method: 'covenant_simulateRepaymentCall', params: [draft.transaction] }) !== true) throw new Error('Repayment simulation failed.');
    return;
  }
  await rpc('eth_call', [draft.transaction, 'latest']);
  await rpc('eth_estimateGas', [draft.transaction]);
}

export async function submitApproval(draft: RepaymentDraft, consent: boolean) {
  const wallet = await ensureWallet(draft.context);
  if (draft.context.environment === 'local' && !consent) throw new Error('Repayment approval was declined.');
  try {
    const hash = wallet ? await wallet.request({ method: 'covenant_simulateRepaymentApproval', params: [draft.approval] }) : await rpc('eth_sendTransaction', [draft.approval]);
    if (!validHash(hash)) throw new Error('Invalid approval transaction hash.');
    return hash as Hex;
  } catch (error) {
    if ((error as { code?: number } | null)?.code === 4001) throw new Error('Repayment approval was declined.');
    throw new Error('Approval submission status is unknown. Inspect the original transaction before retrying.');
  }
}

export type ApprovalVerification =
  | { status: 'pending' }
  | { status: 'reverted'; block: string }
  | { status: 'confirmed'; block: string; allowance: string }
  | { status: 'unexpected' | 'unknown'; block?: string; message: string };

export async function approvalReceipt(draft: RepaymentDraft, hash: Hex): Promise<ApprovalVerification> {
  if (draft.context.environment === 'mocked') return await mockWallet().request({ method: 'covenant_repaymentApprovalReceipt', params: [hash, draft.amount] }) as ApprovalVerification;
  const rpcClient = await verifyLocalContext(draft.context);
  try {
    const [receipt, tx] = await Promise.all([rpcClient.getTransactionReceipt({ hash }), rpcClient.getTransaction({ hash })]);
    if (!tx.to || !sameHex(tx.to, draft.approval.to) || !sameHex(tx.from, draft.approval.from) || tx.input !== draft.approval.data || tx.value !== 0n || !receipt.to || !sameHex(receipt.to, draft.approval.to)) {
      return { status: 'unexpected', block: receipt.blockNumber.toString(), message: 'The mined approval does not match the prepared exact allowance.' };
    }
    if (receipt.status === 'reverted') return { status: 'reverted', block: receipt.blockNumber.toString() };
    const events = receipt.logs.flatMap(log => {
      if (!sameHex(log.address, draft.context.token)) return [];
      try { return [decodeEventLog({ abi: approvalEvent, eventName: 'Approval', data: log.data, topics: log.topics })]; } catch { return []; }
    });
    const allowance = await rpcClient.readContract({ address: draft.context.token, abi: DemoToken, functionName: 'allowance', args: [draft.context.account, draft.context.spender] });
    if (events.length !== 1 || !sameHex(events[0].args.owner, draft.context.account) || !sameHex(events[0].args.spender, draft.context.spender) || events[0].args.amount !== BigInt(draft.amount) || allowance !== BigInt(draft.amount)) {
      return { status: 'unexpected', block: receipt.blockNumber.toString(), message: 'The exact Approval event and independent allowance read did not match.' };
    }
    return { status: 'confirmed', block: receipt.blockNumber.toString(), allowance: String(allowance) };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Approval receipt verification failed.';
    if (message.includes('could not be found') || message.includes('not found')) return { status: 'pending' };
    return { status: 'unknown', message };
  }
}

export async function submitRepayment(draft: RepaymentDraft, consent: boolean) {
  const wallet = await ensureWallet(draft.context);
  if (draft.context.environment === 'local' && !consent) throw new Error('Repayment was declined.');
  try {
    const hash = wallet ? await wallet.request({ method: 'covenant_simulateRepayment', params: [draft.transaction] }) : await rpc('eth_sendTransaction', [draft.transaction]);
    if (!validHash(hash)) throw new Error('Invalid repayment transaction hash.');
    return hash as Hex;
  } catch (error) {
    if ((error as { code?: number } | null)?.code === 4001) throw new Error('Repayment was declined.');
    throw new Error('Repayment submission status is unknown. Inspect the original transaction before retrying.');
  }
}

export async function repaymentReceipt(draft: RepaymentDraft, hash: Hex): Promise<RepaymentReceipt> {
  if (draft.context.environment === 'mocked') return await mockWallet().request({ method: 'covenant_repaymentReceipt', params: [hash, draft.id, draft.amount] }) as RepaymentReceipt;
  const rpcClient = await verifyLocalContext(draft.context);
  try {
    const receipt = await rpcClient.getTransactionReceipt({ hash });
    const [tx, block] = await Promise.all([rpcClient.getTransaction({ hash }), rpcClient.getBlock({ blockNumber: receipt.blockNumber })]);
    if (!tx.to || !sameHex(tx.to, draft.transaction.to) || !sameHex(tx.from, draft.transaction.from) || tx.input !== draft.transaction.data || tx.value !== 0n || receipt.to === null || !sameHex(receipt.to, draft.transaction.to) || block.hash !== receipt.blockHash) {
      return { status: 'unexpected', block: receipt.blockNumber.toString(), message: 'The mined transaction does not match the prepared repayment.' };
    }
    if (receipt.status === 'reverted') return { status: 'reverted', block: receipt.blockNumber.toString() };
    const debtLogs = receipt.logs.filter(log => sameHex(log.address, draft.context.manager)).flatMap(log => {
      try { return [decodeEventLog({ abi: repaymentEvents, data: log.data, topics: log.topics })]; } catch { return []; }
    });
    const vaultLogs = receipt.logs.filter(log => sameHex(log.address, draft.context.spender)).flatMap(log => {
      try { return [decodeEventLog({ abi: vaultEvents, data: log.data, topics: log.topics })]; } catch { return []; }
    });
    const repaid = debtLogs.find(log => log.eventName === 'DebtRepaid');
    const credited = vaultLogs.find(log => log.eventName === 'RepaymentCredited');
    if (!repaid || !credited || !sameHex(repaid.args.agreementId, draft.id) || !sameHex(repaid.args.paymentId, draft.paymentId) || !sameHex(repaid.args.payer, draft.context.account) || !sameHex(credited.args.reservationId, draft.quote.reservationId) || !sameHex(credited.args.paymentId, draft.paymentId) || !sameHex(credited.args.lender, draft.context.lender) || !sameHex(credited.args.payer, draft.context.account) || credited.args.amount !== BigInt(draft.amount) || repaid.args.interestPaid + repaid.args.principalPaid !== BigInt(draft.amount)) {
      return { status: 'unexpected', block: receipt.blockNumber.toString(), message: 'DebtRepaid and RepaymentCredited evidence did not match the prepared repayment.' };
    }
    const beforeBlock = receipt.blockNumber - 1n;
    const [before, after] = await Promise.all([readSnapshot(rpcClient, draft, beforeBlock), readSnapshot(rpcClient, draft, receipt.blockNumber)]);
    const principalPaid = repaid.args.principalPaid;
    const interestPaid = repaid.args.interestPaid;
    const expectedAllowance = before.allowance === ((1n << 256n) - 1n) ? before.allowance : before.allowance - BigInt(draft.amount);
    const accounting = after.borrowerBalance === before.borrowerBalance - BigInt(draft.amount) && after.vaultBalance === before.vaultBalance + BigInt(draft.amount) && after.lenderFree === before.lenderFree + BigInt(draft.amount) && after.lenderReserved === before.lenderReserved && after.principal === before.principal - principalPaid && after.totalInterestPaid === before.totalInterestPaid + interestPaid && after.totalPrincipalPaid === before.totalPrincipalPaid + principalPaid && after.allowance === expectedAllowance;
    const closed = after.state === 3;
    const stateValid = closed === (after.principal === 0n && after.interest === 0n) && after.totalPayable === after.principal + after.interest + (after.totalPayable > after.principal + after.interest ? 1n : 0n);
    if (!accounting || !stateValid) return { status: 'unexpected', block: receipt.blockNumber.toString(), message: 'Receipt succeeded but independent repayment accounting did not reconcile.' };
    return { status: 'confirmed', block: receipt.blockNumber.toString(), interestPaid: String(interestPaid), principalPaid: String(principalPaid), closed, after: { ...draft.quote, blockNumber: receipt.blockNumber.toString(), principal: String(after.principal), interest: String(after.interest), totalPayable: String(after.totalPayable), borrowerBalance: String(after.borrowerBalance), allowance: String(after.allowance), lenderFree: String(after.lenderFree), lenderReserved: String(after.lenderReserved), state: after.state } };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Repayment receipt verification failed.';
    if (message.includes('could not be found') || message.includes('not found')) return { status: 'pending' };
    return { status: 'unknown', message };
  }
}

async function readSnapshot(rpcClient: ReturnType<typeof client>, draft: RepaymentDraft, blockNumber: bigint) {
  const [preview, principal, accrued, totalAccrued, totalInterestPaid, totalPrincipalPaid, borrowerBalance, vaultBalance, allowance, lenderFree, lenderReserved, agreement] = await Promise.all([
    rpcClient.readContract({ address: draft.context.manager, abi: managerReadAbi, functionName: 'debtPreview', args: [draft.id], blockNumber }),
    rpcClient.readContract({ address: draft.context.manager, abi: managerReadAbi, functionName: 'principal', args: [draft.id], blockNumber }),
    rpcClient.readContract({ address: draft.context.manager, abi: managerReadAbi, functionName: 'accruedInterest', args: [draft.id], blockNumber }),
    rpcClient.readContract({ address: draft.context.manager, abi: managerReadAbi, functionName: 'totalInterestAccrued', args: [draft.id], blockNumber }),
    rpcClient.readContract({ address: draft.context.manager, abi: managerReadAbi, functionName: 'totalInterestPaid', args: [draft.id], blockNumber }),
    rpcClient.readContract({ address: draft.context.manager, abi: managerReadAbi, functionName: 'totalPrincipalPaid', args: [draft.id], blockNumber }),
    rpcClient.readContract({ address: draft.context.token, abi: DemoToken, functionName: 'balanceOf', args: [draft.context.account], blockNumber }),
    rpcClient.readContract({ address: draft.context.token, abi: DemoToken, functionName: 'balanceOf', args: [draft.context.spender], blockNumber }),
    rpcClient.readContract({ address: draft.context.token, abi: DemoToken, functionName: 'allowance', args: [draft.context.account, draft.context.spender], blockNumber }),
    rpcClient.readContract({ address: draft.context.spender, abi: vaultReadAbi, functionName: 'free', args: [draft.context.lender], blockNumber }),
    rpcClient.readContract({ address: draft.context.spender, abi: vaultReadAbi, functionName: 'reserved', args: [draft.context.lender], blockNumber }),
    rpcClient.readContract({ address: draft.context.manager, abi: managerReadAbi, functionName: 'agreement', args: [draft.id], blockNumber }),
  ]);
  return { principal, interest: preview[1], totalPayable: preview[2], accrued, totalAccrued, totalInterestPaid, totalPrincipalPaid, borrowerBalance, vaultBalance, allowance, lenderFree, lenderReserved, state: agreement[1] as number };
}
