import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encodeAbiParameters, encodeEventTopics, type TransactionReceipt } from 'viem';
import { approvalTransaction, lenderFixtureId, lenderVaultAbi, mockApproval, validateApprovalDraft, type ApprovalContext, type ApprovalDraft, type ApprovalIntent, type LenderState } from '../lib/approval-policy.ts';
import { requireLenderEligibility, verifyLenderAccounting } from '../lib/lender-accounting.ts';

const state: LenderState = { balance: '10', vaultBalance: '6', allowance: '5', free: '4', reserved: '2', totalFree: '4', totalReserved: '2', commitment: '7', reservation: 0 };
const context: ApprovalContext = { ...mockApproval, environment: 'mocked', chainId: 84532, lenderFixture: true };
const intent = (operation: ApprovalIntent['operation'], amount = '3'): ApprovalIntent => ({ operation, amount, requestId: '842d8403-3220-456d-aec9-266be6aa1a00' });

test('lender calls are bound to exact vault, operation, fixture ID and calldata', () => {
  for (const operation of ['deposit', 'withdraw', 'setCommitment'] as const) {
    const request = intent(operation);
    const transaction = approvalTransaction(context, request);
    const draft: ApprovalDraft = { ...request, context, transaction, allowance: '5' };
    assert.equal(validateApprovalDraft(draft, context, request).to, context.spender);
    assert.throws(() => approvalTransaction({ ...context, lenderFixture: false }, request));
    assert.throws(() => validateApprovalDraft({ ...draft, transaction: {...transaction, data: approvalTransaction(context, intent('approve')).data } }, context, request));
    assert.throws(() => validateApprovalDraft({ ...draft, transaction: {...transaction, data: transaction.data + '00' } } as ApprovalDraft, context, request));
  }
});

test('deposits require current balance and allowance and integer six-decimal base units', () => {
  assert.doesNotThrow(() => requireLenderEligibility(intent('deposit'), state));
  assert.throws(() => requireLenderEligibility(intent('deposit', '11'), state), /balance/);
  assert.throws(() => requireLenderEligibility(intent('deposit', '6'), state), /allowance/);
  for (const invalid of ['0', '-1', '1.0000001', '1e6', (1n << 256n).toString()]) {
    assert.throws(() => approvalTransaction(context, intent('deposit', invalid)));
  }
});

test('only free liquidity can be withdrawn and a reservation record blocks changes to commitments', () => {
  assert.throws(() => requireLenderEligibility(intent('withdraw', '5'), state), /free/);
  assert.doesNotThrow(() => requireLenderEligibility(intent('withdraw', '4'), state));
  for (const reservation of [1, 2, 3]) assert.throws(() => requireLenderEligibility(intent('setCommitment'), { ...state, reservation }), /reservation/);
  assert.doesNotThrow(() => approvalTransaction(context, intent('setCommitment', '0')));
  assert.doesNotThrow(() => requireLenderEligibility(intent('setCommitment', '99'), state));
});

test('successful lender receipts still require matching event and independent accounting', () => {
  const cases = [
    ['deposit', 'LiquidityDeposited', { ...state, balance: '7', allowance: '2', vaultBalance: '9', free: '7', totalFree: '7' }],
    ['withdraw', 'LiquidityWithdrawn', { ...state, balance: '13', vaultBalance: '3', free: '1', totalFree: '1' }],
    ['setCommitment', 'CommitmentSet', { ...state, commitment: '3' }],
  ] as const;
  for (const [op, eventName, after] of cases) {
    const request = intent(op);
    const draft = { ...request, context, transaction: approvalTransaction(context, request), allowance: '5' };
    const topics = encodeEventTopics({ abi: lenderVaultAbi, eventName, args: { lender: context.account, ...(op === 'setCommitment' ? { agreementId: lenderFixtureId } : {}) } });
    const receipt = { logs: [{ address: context.spender, topics, data: encodeAbiParameters([{ type: 'uint256' }], [3n]) }] } as TransactionReceipt;
    assert(verifyLenderAccounting(draft, receipt, state, after));
    assert(!verifyLenderAccounting(draft, receipt, state, { ...after, reserved: '3' }));
    assert(!verifyLenderAccounting(draft, { ...receipt, logs: [] }, state, after));
  }
});
