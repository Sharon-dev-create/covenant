import assert from 'node:assert/strict';
import { test } from 'node:test';
import { callbackOutcome, classifyReceipt, describeFinancialEvent } from '../lib/financial-activity.ts';

test('only a manager draw event is labeled successful financial execution', () => {
  assert.equal(describeFinancialEvent('RiskSignaled'), 'Risk event detected');
  assert.equal(describeFinancialEvent('FinancialSignalObserved'), 'Reactive observation');
  assert.equal(describeFinancialEvent('FinancialCallbackRequested', { attempt: 1 }), 'Callback requested');
  assert.equal(describeFinancialEvent('FinancialCallbackRequested', { attempt: 2 }), 'Callback retry requested');
  assert.equal(describeFinancialEvent('Disposition', { outcome: 1 }), 'Callback delivered · executed disposition');
  assert.equal(describeFinancialEvent('DrawExecuted'), 'Successful financial execution');
});

test('missing, duplicate and terminal records stay distinct', () => {
  assert.equal(callbackOutcome(0), 'No disposition recorded');
  assert.equal(callbackOutcome(3), 'Risk recovered');
  assert.equal(callbackOutcome(7), 'Stale signal');
  assert.equal(callbackOutcome(99), 'Unrecognized outcome');
  assert.equal(describeFinancialEvent('Disposition', { outcome: 3 }), 'Callback delivered · terminal disposition');
  assert.equal(describeFinancialEvent('Duplicate'), 'Duplicate callback delivery');
  assert.equal(describeFinancialEvent('FinancialSignalDuplicate'), 'Duplicate source observation');
});

test('a receipt distinguishes mined delivery, draw, duplicate and incomplete correlation', () => {
  const outer = { receipt: 'success', draws: 0, dispositions: 0, duplicates: 0 } as const;
  assert.match(classifyReceipt(outer), /no Covenant execution evidence/);
  assert.match(classifyReceipt({ ...outer, dispositions: 1 }), /Callback delivered/);
  assert.match(classifyReceipt({ ...outer, duplicates: 1 }), /Duplicate/);
  assert.match(classifyReceipt({ ...outer, draws: 1, dispositions: 1 }), /Successful financial execution/);
  assert.match(classifyReceipt({ ...outer, receipt: 'reverted' }), /correlation incomplete/);
  const attempt = { triggerId: 'fixture-trigger', requestExists: true, receiverRecordAbsent: true };
  assert.match(classifyReceipt({ ...outer, receipt: 'reverted', verifiedFailedAttempt: attempt }), /Correlated temporary/);
  assert.match(classifyReceipt({ ...outer, receipt: 'reverted', verifiedFailedAttempt: { ...attempt, receiverRecordAbsent: false } }), /correlation incomplete/);
});
