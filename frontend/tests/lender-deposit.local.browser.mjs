import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { createPublicClient, http, parseAbi } from 'viem';
import { baseSepolia } from 'viem/chains';
import { localEndpoints } from '../lib/financial-environment.ts';

const origin = 'http://127.0.0.1:3266';
const lender = '0x15d34aaf54267db7d7c367839aaf71a00a2c6a65';
const amount = '3000000';
const manifest = JSON.parse(await (await import('node:fs/promises')).readFile('/tmp/covenant-e2e-0-local.json', 'utf8'));
const client = createPublicClient({ chain: baseSepolia, transport: http(localEndpoints.base, { retryCount: 0 }) });
const token = { address: manifest.base.token, abi: parseAbi(['function allowance(address,address) view returns(uint256)', 'function balanceOf(address) view returns(uint256)']) };
const vault = { address: manifest.base.vault, abi: parseAbi(['function free(address) view returns(uint256)', 'function totalFree() view returns(uint256)']) };
const before = {
  wallet: await client.readContract({ ...token, functionName: 'balanceOf', args: [lender] }),
  allowance: await client.readContract({ ...token, functionName: 'allowance', args: [lender, vault.address] }),
  free: await client.readContract({ ...vault, functionName: 'free', args: [lender] }),
  totalFree: await client.readContract({ ...vault, functionName: 'totalFree' }),
};
assert.equal(before.wallet, 10000000n);
assert.equal(before.allowance, 0n);
assert.equal(before.free, 0n);

const tabs = await (await fetch('http://127.0.0.1:9290/json')).json();
const ws = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl);
let seq = 0; const pending = new Map();
ws.addEventListener('message', ({ data }) => { const entry = JSON.parse(data); if (entry.method === 'Page.javascriptDialogOpening') void cdp('Page.handleJavaScriptDialog', { accept: true }); const request = pending.get(entry.id); if (!request) return; pending.delete(entry.id); if (entry.error) request.reject(new Error(entry.error.message)); else request.resolve(entry.result); });
await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }); });
function cdp(method, params = {}) { const id = ++seq; return new Promise((resolve, reject) => { pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); }); }
async function evaluate(expression) { const result = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); assert(!result.exceptionDetails, result.exceptionDetails?.exception?.description); return result.result.value; }
async function wait(expression) { for (let i = 180; i--; ) { if (await evaluate(expression)) return; await delay(100); } throw new Error(await evaluate('document.body?.innerText ?? "document unavailable"')); }
const button = label => `[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)})`;
const click = label => evaluate(`${button(label)}?.click()`);
async function fillAction(action) { await evaluate(`(() => { const s=document.querySelector('select[name=action]'); s.value=${JSON.stringify(action)}; s.dispatchEvent(new Event('change',{bubbles:true})); const i=document.querySelector('input[name=amount]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,${JSON.stringify(amount)}); i.dispatchEvent(new Event('input',{bubbles:true})); })()`); }
async function execute(action) {
  await fillAction(action);
  await click('Check unsigned draft');
  await wait(`!!${button('Request wallet approval')} && !${button('Request wallet approval')}.disabled`);
  await delay(250);
  await click('Request wallet approval');
  await wait('document.body.innerText.includes("Confirmed. Financial outcome verified")');
  return evaluate("document.querySelector('.live-envelope code')?.textContent");
}
await cdp('Page.enable');
await cdp('Page.navigate', { url: origin + '/dashboard/liquidity?mode=live&full=' + Date.now() });
await wait(`!!${button('Check unsigned draft')} && Object.keys(document.querySelector('button') || {}).some(key => key.includes('reactProps'))`);
if (await evaluate(`!!${button('Connect wallet')}`)) { await click('Connect wallet'); await wait('document.body.innerText.includes("Disposable local fixture account.")'); }
const approvalHash = await execute('approve');
const depositHash = await execute('deposit');
const after = {
  wallet: await client.readContract({ ...token, functionName: 'balanceOf', args: [lender] }),
  allowance: await client.readContract({ ...token, functionName: 'allowance', args: [lender, vault.address] }),
  free: await client.readContract({ ...vault, functionName: 'free', args: [lender] }),
  totalFree: await client.readContract({ ...vault, functionName: 'totalFree' }),
};
assert.equal(after.wallet, 7000000n);
assert.equal(after.allowance, 0n);
assert.equal(after.free, 3000000n);
assert.equal(after.totalFree, 3000000n);
console.log(JSON.stringify({ before, after, approvalHash, depositHash }, (_, value) => typeof value === 'bigint' ? value.toString() : value, 2));
ws.close();
