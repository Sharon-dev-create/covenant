import assert from 'node:assert/strict';
import { test } from 'node:test';
import { callbackOutcome, describeFinancialEvent } from '../lib/financial-activity.ts';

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
