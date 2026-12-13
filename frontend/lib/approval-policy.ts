import { decodeFunctionData, encodeFunctionData, isAddress, parseAbi, zeroAddress, type AbiFunction, type Address, type Hex } from 'viem';
import { DemoToken } from './abis/live.ts';
import { financial } from './financial-deployment.ts';
import { chains } from './chains.ts';

export const localApprovalOrigin = 'http://127.0.0.1:3266';
export const demoTokenCodeHash = '0xc07a8af57b1ab30f5903e1348b2712f035d2cf3e18fbe808252d5cf0f1f09ba9';
export const maxApproval = 10_000_000n;
export const lenderFixtureId = ('0x' + 'e2'.repeat(32)) as Hex;
export const lenderVaultAbi = parseAbi([
  'function deposit(uint256 amount)', 'function withdraw(uint256 amount)',
  'function setCommitment(bytes32 agreementId,uint256 amount)',
  'function reservationId(bytes32 agreementId) view returns (bytes32)',
  'function reservations(bytes32 id) view returns (address lender,bytes32 agreementId,uint256 amount,uint8 state)',
  'event LiquidityDeposited(address indexed lender,uint256 amount)',
  'event LiquidityWithdrawn(address indexed lender,uint256 amount)',
  'event CommitmentSet(address indexed lender,bytes32 indexed agreementId,uint256 amount)',
]);
export const approvalSelector = '0x095ea7b3';

export const mockApproval = {
  account: '0x1111111111111111111111111111111111111111',
  token: '0x4444444444444444444444444444444444444444',
  spender: '0x2222222222222222222222222222222222222222',
  deployment: ('0x' + '7a'.repeat(32)) as Hex,
} as const;

export type ApprovalEnvironment = 'local' | 'mocked';
export type ApprovalContext = {
  environment: ApprovalEnvironment;
  deployment: Hex;
  account: Address;
  token: Address;
  spender: Address;
  chainId: number;
  lenderFixture?: boolean;
  anchor?: { block: Hex; hash: Hex; vaultCodeHash: Hex };
};
export type LenderOperation = 'approve' | 'deposit' | 'setCommitment' | 'withdraw';
export const lenderOperations = ['approve', 'deposit', 'setCommitment', 'withdraw'] as const;
export const operationLabel = { approve: 'Approve allowance', deposit: 'Deposit liquidity', setCommitment: 'Set fixture commitment', withdraw: 'Withdraw free liquidity' } as const;
export type ApprovalIntent = { requestId: string; amount: string; operation?: LenderOperation };
export type LenderState = Record<'balance' | 'vaultBalance' | 'allowance' | 'free' | 'reserved' | 'totalFree' | 'totalReserved' | 'commitment', string> & { reservation: number };
export type ApprovalTransaction = { from: Address; to: Address; data: Hex; value: '0x0' };
export type ApprovalDraft = ApprovalIntent & {
  context: ApprovalContext;
  transaction: ApprovalTransaction;
  allowance: string;
  state?: LenderState;
};
export type ApprovalReceipt =
  | { status: 'pending' }
  | { status: 'reverted'; block: string }
  | { status: 'confirmed'; block: string; allowance: string; state?: LenderState }
  | { status: 'reconciling'; block: string }
  | { status: 'unexpected'; message: string; block: string }
  | { status: 'unknown'; message: string };

export const sameHex = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
export const validHash = (value: unknown): value is Hex =>
  typeof value === 'string' && /^0x[0-9a-f]{64}$/i.test(value) && !/^0x0{64}$/i.test(value);

const historical = new Set(Object.values(financial).flatMap(chain =>
  Object.values(chain).flatMap(value => typeof value === 'string' && isAddress(value, { strict: false }) ? [value.toLowerCase()] : [])
));

export function approvalAmount(amount: string) {
  if (!/^[1-9][0-9]{0,7}$/.test(amount) || BigInt(amount) > maxApproval) throw new Error('Enter a positive approval up to 10 cMOCK.');
  return BigInt(amount);
}

export function validateIntent(intent: ApprovalIntent) {
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(intent.requestId)) throw new Error('Invalid preparation request.');
  const operation = intent.operation ?? 'approve';
  if (!lenderOperations.includes(operation)) throw new Error('Unsupported lender operation.');
  if (operation === 'approve') return approvalAmount(intent.amount);
  if (!/^(0|[1-9][0-9]{0,77})$/.test(intent.amount)) throw new Error('Enter a whole amount in cMOCK base units.');
  const amount = BigInt(intent.amount);
  if (amount >= 1n << 256n || (!amount && operation !== 'setCommitment')) throw new Error('Amount is outside the supported range.');
  return amount;
}

export function approvalTransaction(context: ApprovalContext, intent: ApprovalIntent): ApprovalTransaction {
  const amount = validateIntent(intent);
  if ((context.environment !== 'local' && context.environment !== 'mocked') ||
      context.chainId !== chains.base.id || !validHash(context.deployment)) throw new Error('Unapproved execution context.');
  for (const address of [context.account, context.token, context.spender]) {
    if (!isAddress(address, { strict: false }) || sameHex(address, zeroAddress) || historical.has(address.toLowerCase())) {
      throw new Error('Unapproved or historical approval address.');
    }
  }
  if (sameHex(context.token, context.spender) || sameHex(context.account, context.token) || sameHex(context.account, context.spender)) {
    throw new Error('Approval addresses must be distinct.');
  }
  if (context.environment === 'mocked') {
    for (const field of ['account', 'token', 'spender', 'deployment'] as const) {
      if (!sameHex(context[field], mockApproval[field])) throw new Error('Unapproved mocked fixture.');
    }
  } else if (!context.anchor || !validHash(context.anchor.hash) || !validHash(context.anchor.vaultCodeHash) || !/^0x[1-9a-f][0-9a-f]*$/i.test(context.anchor.block)) {
    throw new Error('Local execution requires a deployment anchor.');
  }
  const operation = intent.operation ?? 'approve';
  if (operation !== 'approve') {
    if (context.lenderFixture !== true) throw new Error('A verified lender fixture is required.');
    const data = operation === 'setCommitment'
      ? encodeFunctionData({ abi: lenderVaultAbi, functionName: operation, args: [lenderFixtureId, amount] })
      : encodeFunctionData({ abi: lenderVaultAbi, functionName: operation, args: [amount] });
    return { from: context.account, to: context.spender, data, value: '0x0' };
  }
  return {
    from: context.account, to: context.token,
    data: encodeFunctionData({ abi: DemoToken, functionName: 'approve', args: [context.spender, amount] }),
    value: '0x0',
  };
}

export function validateApprovalDraft(draft: ApprovalDraft, context: ApprovalContext, intent: ApprovalIntent) {
  const expected = approvalTransaction(context, intent);
  if (draft.context.environment !== context.environment || draft.context.chainId !== context.chainId ||
      !sameHex(draft.context.deployment, context.deployment) || draft.requestId !== intent.requestId ||
      draft.amount !== intent.amount || (draft.operation ?? 'approve') !== (intent.operation ?? 'approve') ||
      draft.context.lenderFixture !== context.lenderFixture || !sameHex(draft.context.account, context.account) ||
      !sameHex(draft.context.token, context.token) || !sameHex(draft.context.spender, context.spender) ||
      draft.context.anchor?.block !== context.anchor?.block || draft.context.anchor?.hash !== context.anchor?.hash ||
      draft.context.anchor?.vaultCodeHash !== context.anchor?.vaultCodeHash) {
    throw new Error('Approval draft was invalidated by a context or request change.');
  }
  const tx = draft.transaction;
  if (!sameHex(tx.from, expected.from) || !sameHex(tx.to, expected.to) || tx.value !== '0x0' ||
      tx.data.slice(0, 10) !== expected.data.slice(0, 10)) throw new Error('Approval sender, destination, value or selector is invalid.');
  const operation = intent.operation ?? 'approve';
  if (operation !== 'approve') {
    const decoded = decodeFunctionData({ abi: lenderVaultAbi.filter(item => item.type === 'function') as AbiFunction[], data: tx.data });
    if (decoded.functionName !== operation || !sameHex(tx.data, expected.data)) {
      throw new Error('Modified lender calldata.');
    }
    return expected;
  }
  const decoded = decodeFunctionData({ abi: DemoToken, data: tx.data });
  if (decoded.functionName !== 'approve' || !sameHex(decoded.args[0], context.spender) ||
      decoded.args[1] !== approvalAmount(intent.amount) || !sameHex(tx.data, expected.data)) {
    throw new Error('Approval spender, amount or calldata is invalid.');
  }
  return expected;
}
