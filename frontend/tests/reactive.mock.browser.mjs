import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { encodeFunctionData } from 'viem';

const origin = 'http://localhost:3265';
const id = '0x' + '12'.repeat(32);
const borrower = '0x1111111111111111111111111111111111111111';
const reporter = '0x2222222222222222222222222222222222222222';
const registry = '0x3333333333333333333333333333333333333333';
const manager = '0x4444444444444444444444444444444444444444';
const terms = { borrower, lender: '0x5555555555555555555555555555555555555555', collateralVault: '0x6666666666666666666666666666666666666666', collateralChainId: '1301', lotId: '0x' + '77'.repeat(32), collateralAmount: '1000000000000000', market: '0x8888888888888888888888888888888888888888', debtor: borrower, policy: '0x' + '00'.repeat(31) + '01', cap: '2000000', autonomousRepayment: '1000000', maxHealth: '1100000000000000000', borrowerNonce: '17', lenderNonce: '29', consentDeadline: '1780003611', drawDeadline: '1780007211', maturity: '1780010811', grace: '3600', ltvBps: 5000 };
const authorization = { environment: 'mocked', chainId: 84532, deployment: '0x' + '11'.repeat(32), manager, managerCodeHash: '0x' + '22'.repeat(32), borrower, lender: terms.lender, market: terms.market, collateralVault: terms.collateralVault, registry, reactive: '0x9999999999999999999999999999999999999999', receiver: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', reporter, account: borrower, token: '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', spender: '0xcccccccccccccccccccccccccccccccccccccccc' };
const signalAbi = [{ type: 'function', name: 'signal', stateMutability: 'nonpayable', inputs: [{ name: 'agreementId', type: 'bytes32' }], outputs: [{ name: 'generation', type: 'uint64' }] }];
const signalData = encodeFunctionData({ abi: signalAbi, functionName: 'signal', args: [id] });

function fixture() {
  const id = '0x' + '12'.repeat(32);
  const borrower = '0x1111111111111111111111111111111111111111';
  const reporter = '0x2222222222222222222222222222222222222222';
  const registry = '0x3333333333333333333333333333333333333333';
  const manager = '0x4444444444444444444444444444444444444444';
  const terms = { borrower, lender: '0x5555555555555555555555555555555555555555', collateralVault: '0x6666666666666666666666666666666666666666', collateralChainId: '1301', lotId: '0x' + '77'.repeat(32), collateralAmount: '1000000000000000', market: '0x8888888888888888888888888888888888888888', debtor: borrower, policy: '0x' + '00'.repeat(31) + '01', cap: '2000000', autonomousRepayment: '1000000', maxHealth: '1100000000000000000', borrowerNonce: '17', lenderNonce: '29', consentDeadline: '1780003611', drawDeadline: '1780007211', maturity: '1780010811', grace: '3600', ltvBps: 5000 };
  const authorization = { environment: 'mocked', chainId: 84532, deployment: '0x' + '11'.repeat(32), manager, managerCodeHash: '0x' + '22'.repeat(32), borrower, lender: terms.lender, market: terms.market, collateralVault: terms.collateralVault, registry, reactive: '0x9999999999999999999999999999999999999999', receiver: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', reporter, account: borrower, token: '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', spender: '0xcccccccccccccccccccccccccccccccccccccccc' };
  const state = { role: 'borrower', distressed: false, signaled: false };
  const events = {};
  const wallet = {
    on(name, listener) { (events[name] ??= []).push(listener); },
    removeListener(name, listener) { events[name] = (events[name] ?? []).filter(item => item !== listener); },
    async request({ method }) {
      if (method === 'eth_accounts' || method === 'eth_requestAccounts') return [state.role === 'reporter' ? reporter : borrower];
      if (method === 'eth_chainId') return '0x14a34';
      if (method === 'covenant_simulateRiskSignalCall') return true;
      if (method === 'covenant_simulateRiskSignal') { state.signaled = true; return '0x' + 'ab'.repeat(32); }
      if (method === 'covenant_riskSignalReceipt') return { status: 'signaled', block: '17', generation: '1' };
      throw new Error('Unexpected mocked wallet method: ' + method);
    },
  };
  window.covenantMockWallet = wallet;
  window.mockRole = role => { state.role = role; for (const listener of events.accountsChanged ?? []) listener([role === 'reporter' ? reporter : borrower]); };
  window.mockDistress = () => { state.distressed = true; };
  const original = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = new URL(typeof input === 'string' ? input : input.url, location.origin);
    if (url.origin !== location.origin || url.pathname !== '/api/financial') return original(input, init);
    const query = url.searchParams.get('query');
    const agreement = { exists: true, id, terms, state: 2, reservationId: '0x' + '56'.repeat(32), blockNumber: '16', principal: '0', interest: '0', totalPayable: '0', allowance: null, simulatedDebt: '800000000', distressed: state.distressed, attested: true, generation: state.signaled ? '1' : '0', outstanding: state.signaled, timestamp: '1780000000', valuation: '4000000', updatedAt: '1780000000', priceFresh: true, activationReady: false, commitment: '0', lenderFree: '2000000', lifetimeCapacity: '300000000', authorization };
    if (query === 'agreement') return Response.json({ data: agreement });
    if (query === 'prepareRiskSignal') return Response.json({ data: { chainId: 84532, blockNumber: '16', from: reporter, to: registry, data: window.mockSignalData, value: '0', blockers: state.distressed && !state.signaled ? [] : ['The simulated market is not in a qualifying distressed state.'], agreementId: id, kind: 'risk' } });
    return Response.json({ error: 'Unsupported mock query' }, { status: 400 });
  };
}

const tabs = await (await fetch('http://127.0.0.1:9290/json')).json();
const ws = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl); let sequence = 0; const pending = new Map();
ws.addEventListener('message', ({ data }) => { const entry = JSON.parse(data); const request = pending.get(entry.id); if (!request) return; pending.delete(entry.id); if (entry.error) request.reject(new Error(entry.error.message)); else request.resolve(entry.result); });
await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }); });
function cdp(method, params = {}) { const id = ++sequence; return new Promise((resolve, reject) => { pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); }); }
async function evaluate(expression) { const result = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); assert(!result.exceptionDetails, result.exceptionDetails?.exception?.description); return result.result.value; }
async function wait(expression) { for (let i = 120; i--; ) { if (await evaluate(expression)) return; await delay(100); } throw new Error(await evaluate('document.body.innerText')); }
const button = label => `[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)})`;
const click = label => evaluate(`${button(label)}?.click()`);
await cdp('Page.enable'); await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `window.mockSignalData=${JSON.stringify(signalData)};(${fixture.toString()})()` });
const url = origin + '/dashboard/agreements?mode=live&run=' + Date.now(); await cdp('Page.navigate', { url }); await wait(`!!${button('Connect wallet')}`); await click('Connect wallet'); await wait('document.body.innerText.includes("Mocked fixtures")');
await evaluate(`(() => { const i=document.querySelector('input[name="id"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,${JSON.stringify(id)}); i.dispatchEvent(new Event('input',{bubbles:true})); })()`); await click('Read on-chain state'); await wait(`document.body.innerText.includes(${JSON.stringify(id)})`);
assert.equal(await evaluate(`${button('Report qualifying risk')}?.disabled === true`), true);
await evaluate('window.mockRole("reporter")'); await wait(`document.querySelector('.wallet-account')?.title === ${JSON.stringify(reporter)}`); await evaluate('window.mockDistress()'); await click('Read on-chain state'); await wait(`![...document.querySelectorAll('button')].find(b=>b.textContent.trim()==="Report qualifying risk")?.disabled`); await click('Report qualifying risk'); await wait('document.body.innerText.includes("Risk signal confirmed at generation 1")');
console.log('Mocked Reactive risk reporting and execution evidence journey passed.'); ws.close();
