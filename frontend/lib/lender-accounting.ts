import { decodeEventLog, type TransactionReceipt } from 'viem';
import { lenderFixtureId, lenderVaultAbi, sameHex, type ApprovalDraft, type ApprovalIntent, type LenderState } from './approval-policy.ts';

export function requireLenderEligibility(intent: ApprovalIntent, state: LenderState) {
  const amount = BigInt(intent.amount);
  switch (intent.operation) {
    case 'deposit':
      if (amount > BigInt(state.balance)) throw new Error('Insufficient wallet cMOCK balance.');
      if (amount > BigInt(state.allowance)) throw new Error('Insufficient allowance. Use Approve vault allowance as a separate action.');
      break;
    case 'withdraw':
      if (amount > BigInt(state.free)) throw new Error('Withdrawal exceeds free vault liquidity. Reserved liquidity is unavailable.');
      break;
    case 'setCommitment':
      if (state.reservation !== 0) throw new Error('The fixture ID already has a reservation record. Commitment changes are blocked.');
      break;
  }
}

export function verifyLenderAccounting(draft: ApprovalDraft, receipt: TransactionReceipt, before: LenderState, after: LenderState) {
  const amount = BigInt(draft.amount);
  const expected = { ...before };
  if (draft.operation === 'setCommitment') {
    expected.commitment = draft.amount;
  } else {
    const delta = draft.operation === 'deposit' ? amount : -amount;
    expected.balance = (BigInt(before.balance) - delta).toString();
    for (const field of ['vaultBalance', 'free', 'totalFree'] as const) expected[field] = (BigInt(before[field]) + delta).toString();
    if (draft.operation === 'deposit' && BigInt(before.allowance) !== (1n << 256n) - 1n) {
      expected.allowance = (BigInt(before.allowance) - amount).toString();
    }
  }
  const eventName = draft.operation === 'deposit' ? 'LiquidityDeposited' :
    draft.operation === 'withdraw' ? 'LiquidityWithdrawn' : 'CommitmentSet';
  const events = receipt.logs.flatMap(log => {
    if (!sameHex(log.address, draft.context.spender)) return [];
    try {
      return [decodeEventLog({ abi: lenderVaultAbi, eventName, data: log.data, topics: log.topics })];
    } catch {
      return [];
    }
  });
  const event = events[0];
  return events.length === 1 && event.eventName === eventName &&
    sameHex(event.args.lender, draft.context.account) && event.args.amount === amount &&
    (event.eventName !== 'CommitmentSet' || sameHex(event.args.agreementId, lenderFixtureId)) &&
    Object.keys(expected).every(key => expected[key as keyof LenderState] === after[key as keyof LenderState]);
}
