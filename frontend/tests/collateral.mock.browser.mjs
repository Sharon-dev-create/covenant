import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { encodeFunctionData } from 'viem';
import { CollateralVault, TestnetCreditManager } from '../lib/abis/live.ts';

const origin = 'http://localhost:3265';
const id = '0x' + '12'.repeat(32);
const borrower = '0x1111111111111111111111111111111111111111';
const lender = '0x2222222222222222222222222222222222222222';
const manager = '0x3333333333333333333333333333333333333333';
const vault = '0x4444444444444444444444444444444444444444';
const terms = { borrower, lender, collateralVault: vault, collateralChainId: '1301', lotId: '0x' + '34'.repeat(32), collateralAmount: '1000000000000000', market: '0x5555555555555555555555555555555555555555', debtor: borrower, policy: '0x' + '00'.repeat(31) + '01', cap: '2000000', autonomousRepayment: '1000000', maxHealth: '1100000000000000000', borrowerNonce: '17', lenderNonce: '29', consentDeadline: '1780003611', drawDeadline: '1780007211', maturity: '1780010811', grace: '3600', ltvBps: 5000 };
const authorization = { environment: 'mocked', chainId: 84532, deployment: '0x' + '11'.repeat(32), manager, managerCodeHash: '0x' + '22'.repeat(32), borrower, lender, market: terms.market, collateralVault: vault, account: borrower, token: '0x6666666666666666666666666666666666666666', spender: '0x7777777777777777777777777777777777777777' };
const lockData = encodeFunctionData({ abi: CollateralVault, functionName: 'lock', args: [id] });
const activationData = encodeFunctionData({ abi: TestnetCreditManager, functionName: 'activate', args: [id] });
const state = { role: 'borrower', chain: '0x14a34', locked: false, attested: false, active: false, scenario: '', sends: 0 };
const agreement = () => ({ exists: true, id, terms, state: state.active ? 2 : 1, reservationId: state.active ? '0x' + '56'.repeat(32) : '0x' + '00'.repeat(32), blockNumber: '12', principal: '0', interest: '0', totalPayable: '0', allowance: '0', simulatedDebt: '0', distressed: false, attested: state.attested, generation: '0', outstanding: false, timestamp: '1780000000', valuation: '4000000', updatedAt: '1780000000', priceFresh: true, activationReady: state.attested && !state.active, commitment: '2000000', lenderFree: state.active ? '0' : '3000000', lifetimeCapacity: '300000000', authorization });

function fixture() {
  const id = '0x' + '12'.repeat(32); const borrower = '0x1111111111111111111111111111111111111111'; const lender = '0x2222222222222222222222222222222222222222'; const manager = '0x3333333333333333333333333333333333333333'; const vault = '0x4444444444444444444444444444444444444444';
  const terms = { borrower, lender, collateralVault: vault, collateralChainId: '1301', lotId: '0x' + '34'.repeat(32), collateralAmount: '1000000000000000', market: '0x5555555555555555555555555555555555555555', debtor: borrower, policy: '0x' + '00'.repeat(31) + '01', cap: '2000000', autonomousRepayment: '1000000', maxHealth: '1100000000000000000', borrowerNonce: '17', lenderNonce: '29', consentDeadline: '1780003611', drawDeadline: '1780007211', maturity: '1780010811', grace: '3600', ltvBps: 5000 };
  const authorization = { environment: 'mocked', chainId: 84532, deployment: '0x' + '11'.repeat(32), manager, managerCodeHash: '0x' + '22'.repeat(32), borrower, lender, market: terms.market, collateralVault: vault, account: borrower, token: '0x6666666666666666666666666666666666666666', spender: '0x7777777777777777777777777777777777777777' };
  const lockData = '0x01670ba9' + id.slice(2).padStart(64, '0'); const activationData = '0x59db6e85' + id.slice(2).padStart(64, '0');
  const state = { role: 'borrower', chain: '0x14a34', locked: false, attested: false, active: false, scenario: '', sends: 0 };
  const events = {};
  const wallet = {
    on(name, listener) { (events[name] ??= []).push(listener); }, removeListener(name, listener) { events[name] = (events[name] ?? []).filter(item => item !== listener); },
    async request({ method, params }) {
      if (method === 'eth_accounts' || method === 'eth_requestAccounts') return [state.role === 'borrower' ? borrower : lender];
      if (method === 'eth_chainId') return state.chain;
      if (method === 'wallet_switchEthereumChain') { state.chain = params[0].chainId; for (const listener of events.chainChanged ?? []) listener(state.chain); return null; }
      if (method === 'covenant_simulateCollateralLockCall' || method === 'covenant_simulateActivationCall') return state.scenario !== 'simulation';
      if (method === 'covenant_simulateCollateralLock') { state.sends++; state.locked = true; state.attested = true; return '0x' + 'ab'.repeat(32); }
      if (method === 'covenant_simulateActivation') { state.sends++; state.active = true; return '0x' + 'cd'.repeat(32); }
      if (method === 'covenant_collateralReceipt') return { status: state.locked ? 'locked' : 'pending', block: '13' };
      if (method === 'covenant_activationReceipt') return { status: state.active ? 'activated' : 'pending', block: '14' };
      throw new Error('Unexpected mocked wallet method: ' + method);
    },
  };
  const agreement = () => ({ exists: true, id, terms, state: state.active ? 2 : 1, reservationId: state.active ? '0x' + '56'.repeat(32) : '0x' + '00'.repeat(32), blockNumber: '12', principal: '0', interest: '0', totalPayable: '0', allowance: '0', simulatedDebt: '0', distressed: false, attested: state.attested, generation: '0', outstanding: false, timestamp: '1780000000', valuation: '4000000', updatedAt: '1780000000', priceFresh: true, activationReady: state.attested && !state.active, commitment: '2000000', lenderFree: state.active ? '0' : '3000000', lifetimeCapacity: '300000000', authorization });
  window.covenantMockWallet = wallet;
  window.mockRole = role => { state.role = role; for (const listener of events.accountsChanged ?? []) listener([role === 'borrower' ? borrower : lender]); };
  const original = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = new URL(typeof input === 'string' ? input : input.url, location.origin);
    if (url.origin !== location.origin || url.pathname !== '/api/financial') return original(input, init);
    const query = url.searchParams.get('query');
    if (query === 'agreement') return Response.json({ data: agreement() });
    if (query === 'collateral') return Response.json({ totalLocked: state.locked ? terms.collateralAmount : '0', blockNumber: '13', position: { lot: terms.lotId, boundBorrower: borrower, boundAmount: terms.collateralAmount, borrower: state.locked ? borrower : '0x0000000000000000000000000000000000000000', agreementId: state.locked ? id : '0x' + '00'.repeat(32), amount: state.locked ? terms.collateralAmount : '0', state: state.locked ? 1 : 0 } });
    if (query === 'prepareCollateral') return Response.json({ data: { chainId: 1301, blockNumber: '13', from: borrower, to: vault, data: lockData, value: terms.collateralAmount, blockers: [], agreementId: id, kind: 'collateral' } });
    if (query === 'prepareActivation') return Response.json({ data: { chainId: 84532, blockNumber: '13', from: lender, to: manager, data: activationData, value: '0', blockers: [], agreementId: id, kind: 'activation' } });
    return Response.json({ error: 'Unsupported mock query' }, { status: 400 });
  };
}

const tabs = await (await fetch('http://127.0.0.1:9290/json')).json();
const ws = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl); let seq = 0; const pending = new Map();
ws.addEventListener('message', ({ data }) => { const entry = JSON.parse(data); const req = pending.get(entry.id); if (!req) return; pending.delete(entry.id); entry.error ? req.reject(new Error(entry.error.message)) : req.resolve(entry.result); });
await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }); });
function cdp(method, params = {}) { const id = ++seq; return new Promise((resolve, reject) => { pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); }); }
async function evaluate(expression) { const result = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); assert(!result.exceptionDetails, result.exceptionDetails?.exception?.description); return result.result.value; }
async function wait(expression) { for (let i = 100; i--; ) { if (await evaluate(expression)) return; await delay(100); } throw new Error(await evaluate('document.body.innerText')); }
const button = label => `[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)})`;
const click = label => evaluate(`${button(label)}?.click()`);
await cdp('Page.enable'); await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `(${fixture.toString()})()` });
const url = origin + '/dashboard/agreements?mode=live&run=' + Date.now(); await cdp('Page.navigate', { url }); await wait(`!!${button('Connect wallet')}`); await click('Connect wallet'); await wait('document.body.innerText.includes("Mocked fixtures")');
await evaluate(`(() => { const i=document.querySelector('input[name="id"]'); if(i){Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,${JSON.stringify(id)});i.dispatchEvent(new Event('input',{bubbles:true}));} })()`); await click('Read on-chain state'); await wait(`document.body.innerText.includes(${JSON.stringify(id)})`);
await evaluate(`window.mockRole('lender')`); await wait('document.querySelector(".wallet-account")?.title === "0x2222222222222222222222222222222222222222"'); assert.equal(await evaluate(`${button('Activate agreement')}?.disabled === true`), true);
await evaluate("window.mockRole('borrower')"); await wait('document.querySelector(".wallet-account")?.title === "0x1111111111111111111111111111111111111111"'); await evaluate(`(() => { const s=document.querySelector('select[aria-label="Wallet network"]'); s.value='unichain'; s.dispatchEvent(new Event('change',{bubbles:true})); })()`); await wait(`![...document.querySelectorAll('button')].find(b=>b.textContent.trim()==="Lock collateral")?.disabled`); await click('Lock collateral'); await wait('document.body.innerText.includes("Collateral lock confirmed and independently reconciled.")');
await evaluate(`window.mockRole('lender')`); await wait('document.querySelector(".wallet-account")?.title === "0x2222222222222222222222222222222222222222"'); await click('Read on-chain state'); await wait(`document.body.innerText.includes("accepted by the deployed verifier")`); await evaluate(`(() => { const s=document.querySelector('select[aria-label="Wallet network"]'); s.value='base'; s.dispatchEvent(new Event('change',{bubbles:true})); })()`); await wait(`![...document.querySelectorAll('button')].find(b=>b.textContent.trim()==="Activate agreement")?.disabled`); await click('Activate agreement'); await wait('document.body.innerText.includes("Agreement activated and lender reservation reconciled.")');
console.log('Mocked collateral lock, attestation transition and activation passed.'); ws.close();
