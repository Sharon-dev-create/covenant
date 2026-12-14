import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeFunctionData, encodeAbiParameters, keccak256, type Hex } from 'viem';
import { buildRepaymentDraft } from '../lib/repayment-workflow.ts';

const id = ('0x' + '12'.repeat(32)) as Hex;
const context = {
  environment: 'mocked' as const, chainId: 84532, account: '0x1111111111111111111111111111111111111111' as const,
  borrower: '0x1111111111111111111111111111111111111111' as const, lender: '0x2222222222222222222222222222222222222222' as const,
  token: '0x3333333333333333333333333333333333333333' as const, spender: '0x4444444444444444444444444444444444444444' as const,
  manager: '0x5555555555555555555555555555555555555555' as const, deployment: ('0x' + 'aa'.repeat(32)) as Hex,
};
const quote = { blockNumber: '100', principal: '200000000', interest: '100', totalPayable: '200000100', borrowerBalance: '300000000', allowance: '0', lenderFree: '800000000', lenderReserved: '0', reservationId: ('0x' + '66'.repeat(32)) as Hex, state: 4 };

test('repayment quote uses six-decimal integer units and exact repay calldata', () => {
  const draft = buildRepaymentDraft(context, quote, id, '200000100', '9');
  const decoded = decodeFunctionData({ abi: [{ type: 'function', name: 'repay', stateMutability: 'nonpayable', inputs: [{ name: 'id', type: 'bytes32' }, { name: 'amount', type: 'uint256' }, { name: 'paymentNonce', type: 'uint256' }], outputs: [] }], data: draft.transaction.data });
  assert.equal(decoded.functionName, 'repay');
  assert.deepEqual(decoded.args, [id, 200000100n, 9n]);
  assert.equal(draft.approval.to, context.token);
  assert.equal(draft.transaction.to, context.manager);
  assert.equal(draft.transaction.value, '0x0');
  assert.equal(draft.paymentId, keccak256(encodeAbiParameters(
    [{ type: 'string' }, { type: 'uint256' }, { type: 'address' }, { type: 'bytes32' }, { type: 'address' }, { type: 'uint256' }],
    ['REPAYMENT_V1', 84532n, context.manager, id, context.account, 9n],
  )));
});

test('repayment rejects unsupported states, overpayment and insufficient balance', () => {
  assert.throws(() => buildRepaymentDraft(context, { ...quote, state: 2 }, id, '1', '1'), /Drawn or Defaulted/);
  assert.throws(() => buildRepaymentDraft(context, quote, id, '200000101', '1'), /exceeds/);
  assert.throws(() => buildRepaymentDraft(context, { ...quote, borrowerBalance: '1' }, id, '2', '1'), /Insufficient borrower/);
});

test('partial repayment remains open and does not invent a closure operation', () => {
  const draft = buildRepaymentDraft(context, quote, id, '100', '1');
  assert.equal(draft.amount, '100');
  assert.equal(draft.transaction.to, context.manager);
});
