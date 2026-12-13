import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encodeAbiParameters, encodeEventTopics, parseAbi, type Hex, type TransactionReceipt } from 'viem';
import { GET } from '../app/api/financial/approval/route.ts';
import { approvalTransaction, mockApproval, validateApprovalDraft, validHash, type ApprovalContext, type ApprovalDraft } from '../lib/approval-policy.ts';
import { reconcileApproval } from '../lib/local-approval.ts';
import { financial } from '../lib/financial-deployment.ts';

const blockHash = ('0x' + 'bc'.repeat(32)) as Hex;
const hash = ('0x' + 'ab'.repeat(32)) as Hex;
const context: ApprovalContext = {
  ...mockApproval, environment: 'local', chainId: 84532,
  anchor: { block: '0x8', hash: blockHash, vaultCodeHash: hash },
};
const intent = { requestId: '842d8403-3220-456d-aec9-266be6aa1a00', amount: '1000000' };
const draft: ApprovalDraft = { ...intent, context, transaction: approvalTransaction(context, intent), allowance: '0' };

test('only valid local or deterministic mocked approval contexts are accepted', () => {
  assert.equal(validateApprovalDraft(draft, context, intent).to, context.token);
  for (const patch of [
    { environment: 'historical' }, { chainId: 1 }, { anchor: undefined }, { deployment: '0x0' },
    { token: financial.base.token }, { spender: financial.base.vault },
    { token: context.spender }, { environment: 'mocked', account: financial.base.vault },
  ]) assert.throws(() => approvalTransaction({ ...context, ...patch } as ApprovalContext, intent));
  assert.equal(approvalTransaction({ ...mockApproval, environment: 'mocked', chainId: 84532 }, intent).from, mockApproval.account);
});

test('altered transaction bytes, destination, sender, value, spender and amount fail', () => {
  for (const transaction of [
    { ...draft.transaction, to: '0x3333333333333333333333333333333333333333' },
    { ...draft.transaction, from: context.spender },
    { ...draft.transaction, value: '0x1' },
    { ...draft.transaction, data: '0xdeadbeef' + draft.transaction.data.slice(10) },
    { ...draft.transaction, data: draft.transaction.data + '00' },
    { ...draft.transaction, data: approvalTransaction({ ...context, spender: '0x3333333333333333333333333333333333333333' }, intent).data },
    { ...draft.transaction, data: approvalTransaction(context, { ...intent, amount: '1' }).data },
  ]) assert.throws(() => validateApprovalDraft({ ...draft, transaction } as ApprovalDraft, context, intent));
  for (const amount of ['0', '10000001', '1e6', '-2', '00', '1.5', '1 ', '0xffff']) {
    assert.throws(() => approvalTransaction(context, { ...intent, amount }));
  }
});

test('deployment, chain, wallet and preparation changes invalidate an approval', () => {
  for (const next of [
    { ...context, deployment: hash },
    { ...context, account: '0x3333333333333333333333333333333333333333' as const },
    { ...context, chainId: 1301 },
    { ...context, anchor: { ...context.anchor!, hash } },
  ]) assert.throws(() => validateApprovalDraft(draft, next, intent));
  assert.throws(() => validateApprovalDraft(draft, context, { ...intent, requestId: '942d8403-3220-456d-aec9-266be6aa1a00' }));
});

test('confirmation requires matching transaction, Approval event and independent allowance', () => {
  const abi = parseAbi(['event Approval(address indexed owner, address indexed spender, uint256 amount)']);
  const topics = encodeEventTopics({ abi, eventName: 'Approval', args: { owner: context.account, spender: context.spender } });
  const receipt = {
    status: 'success', blockNumber: 9n, blockHash, transactionHash: hash, from: context.account, to: context.token,
    logs: [{ address: context.token, topics, data: encodeAbiParameters([{ type: 'uint256' }], [1000000n]) }],
  } as TransactionReceipt;
  const tx = { hash, blockHash, chainId: 84532, to: context.token, from: context.account, input: draft.transaction.data, value: 0n };
  assert.deepEqual(reconcileApproval(draft, receipt, tx, 1000000n), { status: 'confirmed', block: '9', allowance: '1000000' });
  assert.equal(reconcileApproval(draft, { ...receipt, logs: [] }, tx, 1000000n).status, 'unknown');
  assert.equal(reconcileApproval(draft, receipt, tx, 0n).status, 'unknown');
  assert.equal(reconcileApproval(draft, receipt, { ...tx, to: context.spender }, 1000000n).status, 'unknown');
  assert.equal(reconcileApproval(draft, receipt, { ...tx, chainId: 1 }, 1000000n).status, 'unknown');
  assert.equal(reconcileApproval(draft, { ...receipt, status: 'reverted' }, tx, 0n).status, 'reverted');
  assert(validHash(hash));
  assert(!validHash('0x' + '00'.repeat(32)));
});

test('approval API rejects historical, mocked and missing local configuration without RPC', async t => {
  const original = process.env;
  t.after(() => { process.env = original; });
  const fetch = t.mock.method(globalThis, 'fetch', async () => { throw new Error('Unexpected RPC'); });
  for (const environment of ['historical', 'mocked', 'local', 'invalid']) {
    process.env = { ...original, COVENANT_FINANCIAL_ENV: environment };
    delete process.env.COVENANT_LOCAL_MANIFEST;
    const response = await GET(new Request('http://127.0.0.1:3266/api/financial/approval?op=prepare'));
    assert.equal(response.ok, false);
  }
  assert.equal(fetch.mock.callCount(), 0);
});
