import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';

const origin = 'http://localhost:3265';
const id = '0x' + '12'.repeat(32);
function fixture() {
const id = '0x' + '12'.repeat(32);
const borrower = '0x1111111111111111111111111111111111111111';
const lender = '0x2222222222222222222222222222222222222222';
const token = '0x3333333333333333333333333333333333333333';
const vault = '0x4444444444444444444444444444444444444444';
const manager = '0x5555555555555555555555555555555555555555';
const authorization = { environment: 'mocked', chainId: 84532, deployment: '0x' + 'aa'.repeat(32), account: borrower, borrower, lender, token, spender: vault, manager, managerCodeHash: '0x' + 'bb'.repeat(32), borrowerFixture: true };
const terms = { borrower, lender, collateralVault: '0x6666666666666666666666666666666666666666', collateralChainId: '1301', lotId: '0x' + '77'.repeat(32), collateralAmount: '1000000000000000', market: '0x8888888888888888888888888888888888888888', debtor: borrower, policy: '0x' + '00'.repeat(31) + '01', cap: '2000000', autonomousRepayment: '1000000', maxHealth: '1100000000000000000', borrowerNonce: '17', lenderNonce: '29', consentDeadline: '1780003611', drawDeadline: '1780007211', maturity: '1780010811', grace: '3600', ltvBps: 5000 };
const state = { allowance: '0', approved: false, repaid: false, broadcasts: 0 };
const events = {};
const originalFetch = window.fetch.bind(window);
const wallet = {
  on(name, listener) { (events[name] ??= []).push(listener); },
  removeListener(name, listener) { events[name] = (events[name] ?? []).filter(item => item !== listener); },
  async request({ method }) {
    if (method === 'eth_accounts' || method === 'eth_requestAccounts') return [borrower];
    if (method === 'eth_chainId') return '0x14a34';
    if (method === 'covenant_simulateRepaymentApprovalCall') return true;
    if (method === 'covenant_simulateRepaymentApproval') { state.approved = true; state.allowance = '200000100'; if (window.__covenantRepaymentFixture) window.__covenantRepaymentFixture.quote.allowance = state.allowance; return '0x' + 'ab'.repeat(32); }
    if (method === 'covenant_repaymentApprovalReceipt') return { status: 'confirmed', block: '101', allowance: state.allowance };
    if (method === 'covenant_simulateRepaymentCall') return true;
    if (method === 'covenant_simulateRepayment') { state.repaid = true; state.allowance = '0'; return '0x' + 'cd'.repeat(32); }
    if (method === 'covenant_repaymentReceipt') return { status: 'confirmed', block: '102', interestPaid: '100', principalPaid: '200000000', closed: true, after: { principal: '0', interest: '0', totalPayable: '0' } };
    if (method === 'eth_sendTransaction') { state.broadcasts++; throw new Error('Mocked mode must not broadcast external transactions.'); }
    throw new Error('Unexpected mocked wallet method: ' + method);
  },
};
window.covenantMockWallet = wallet;
window.fetch = (input, init) => {
  const url = new URL(typeof input === 'string' ? input : input.url, location.origin);
  if (url.origin !== location.origin || url.pathname !== '/api/financial') return originalFetch(input, init);
  const agreement = { exists: true, id, terms, state: state.repaid ? 3 : 4, reservationId: '0x' + '56'.repeat(32), blockNumber: state.repaid ? '102' : '100', principal: state.repaid ? '0' : '200000000', interest: state.repaid ? '0' : '100', totalPayable: state.repaid ? '0' : '200000100', allowance: state.allowance, walletBalance: state.repaid ? '999799900' : '1000000000', simulatedDebt: '600000000', distressed: true, attested: true, generation: '1', outstanding: false, timestamp: '1780000000', valuation: '4000000', updatedAt: '1780000000', priceFresh: true, activationReady: false, commitment: '0', lenderFree: state.repaid ? '1000000100' : '800000000', lenderReserved: '0', lifetimeCapacity: '100000000', authorization };
  const query = url.searchParams.get('query');
  if (query === 'agreement') return Promise.resolve(Response.json({ data: agreement }));
  return Promise.resolve(Response.json({ error: 'Unsupported mock query' }, { status: 400 }));
};
window.mockRepaymentState = state;
}

const tabs = await (await fetch('http://127.0.0.1:9290/json')).json();
const ws = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl); let sequence = 0; const pending = new Map();
ws.addEventListener('message', ({ data }) => { const entry = JSON.parse(data); const request = pending.get(entry.id); if (!request) return; pending.delete(entry.id); if (entry.error) request.reject(new Error(entry.error.message)); else request.resolve(entry.result); });
await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }); });
function cdp(method, params = {}) { const id = ++sequence; return new Promise((resolve, reject) => { pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); }); }
async function evaluate(expression) { const result = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); assert(!result.exceptionDetails, result.exceptionDetails?.exception?.description); return result.result.value; }
async function wait(expression) { for (let i = 180; i--; ) { if (await evaluate(expression)) return; await delay(100); } throw new Error(await evaluate('document.body?.innerText ?? "document unavailable"')); }
const button = label => `[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)})`;
const click = label => evaluate(`${button(label)}?.click()`);
await cdp('Page.enable'); await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `(${fixture.toString()})()` }); await cdp('Emulation.setDeviceMetricsOverride', { width: Number(process.env.COVENANT_TEST_WIDTH || 375), height: 900, deviceScaleFactor: 1, mobile: false });
const url = origin + '/dashboard/agreements?mode=live&run=' + Date.now(); await cdp('Page.navigate', { url }); await wait(`!!document.querySelector('input[name="id"]') && [...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Read on-chain state') && Object.keys(document.querySelector('button') || {}).some(key => key.includes('reactProps'))`); await delay(250);
await evaluate(`(() => { const i=document.querySelector('input[name="id"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,${JSON.stringify(id)}); i.dispatchEvent(new Event('input',{bubbles:true})); })()`); await click('Read on-chain state'); await wait('document.body?.innerText?.includes("Borrower repayment and closure")');
await click('Prepare unsigned repayment'); await wait('document.body?.innerText?.includes("Exact borrower approval required")'); await click('Approve exact repayment amount'); await wait('document.body?.innerText?.includes("Approval confirmed")'); await click('Request repayment consent'); await wait('document.body?.innerText?.includes("State") && document.body?.innerText?.includes("Closed")');
assert.equal(await evaluate('window.mockRepaymentState.broadcasts'), 0); assert.equal(await evaluate('window.mockRepaymentState.repaid'), true); assert.match(await evaluate('document.body.innerText'), /Collateral remains locked/); console.log('Mocked borrower approval, repayment, closure, reconciliation and no-broadcast evidence journey passed.'); ws.close();
