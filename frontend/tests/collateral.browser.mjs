import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';

const id = process.argv[2] ?? JSON.parse(await readFile('/tmp/covenant-e2e3-registration.json', 'utf8')).id;
const phase = process.argv[3] ?? 'lock';
const origin = 'http://127.0.0.1:3266';
const probe = await fetch(origin + '/api/financial?query=invalid');
assert.equal(probe.headers.get('X-Covenant-Environment'), 'local');
const tabs = await (await fetch('http://127.0.0.1:9290/json')).json();
const ws = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }); });
let sequence = 0;
const pending = new Map();
const prompts = [];
ws.addEventListener('message', ({ data }) => {
  const entry = JSON.parse(data);
  if (entry.method === 'Page.javascriptDialogOpening') {
    prompts.push(entry.params.message);
    void cdp('Page.handleJavaScriptDialog', { accept: true });
  }
  const request = pending.get(entry.id);
  if (!request) return;
  pending.delete(entry.id);
  if (entry.error) request.reject(new Error(entry.error.message)); else request.resolve(entry.result);
});
function cdp(method, params = {}) { const requestId = ++sequence; return new Promise((resolve, reject) => { pending.set(requestId, { resolve, reject }); ws.send(JSON.stringify({ id: requestId, method, params })); }); }
async function evaluate(expression) { const result = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); assert(!result.exceptionDetails, result.exceptionDetails?.exception?.description); return result.result.value; }
async function wait(expression) { for (let i = 0; i < 160; i++) { if (await evaluate(expression)) return; await delay(100); } throw new Error('Wait failed: ' + expression + '\n' + await evaluate('document.body.innerText')); }
const button = label => `[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)})`;
const click = label => evaluate(`${button(label)}?.click()`);
async function selectNetwork(name) { await evaluate(`(() => { const s = document.querySelector('select[aria-label="Wallet network"]'); s.value=${JSON.stringify(name)}; s.dispatchEvent(new Event('change',{bubbles:true})); })()`); }
async function selectId() { await evaluate(`(() => { const i=document.querySelector('input[name="id"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,${JSON.stringify(id)}); i.dispatchEvent(new Event('input',{bubbles:true})); })()`); await click('Read on-chain state'); await wait(`document.body.innerText.includes(${JSON.stringify(id)})`); }

await cdp('Page.enable');
await cdp('Emulation.setDeviceMetricsOverride', { width: Number(process.env.COVENANT_TEST_WIDTH || 375), height: 900, deviceScaleFactor: 1, mobile: false });
const url = origin + '/dashboard/agreements?mode=live&run=' + Date.now();
const liquidityUrl = origin + '/dashboard/liquidity?mode=live&run=' + Date.now();
await cdp('Page.navigate', { url });
await wait(`location.href === ${JSON.stringify(url)} && document.readyState === 'complete' && !!${button('Connect wallet')}`);
await click('Connect wallet');
await wait('document.body.innerText.includes("Disposable local fixture account.")');
if (phase === 'commitment') {
  await cdp('Page.navigate', { url: liquidityUrl });
  await wait(`location.href === ${JSON.stringify(liquidityUrl)} && document.readyState === 'complete' && !!${button('Check unsigned draft')} && Object.keys(document.querySelector('button') || {}).some(key => key.includes('reactProps'))`);
  await click('Connect wallet'); await wait('document.body.innerText.includes("Disposable local fixture account.")');
  await evaluate(`(() => { const s=document.querySelector('select[name="action"]'); s.value='setCommitment'; s.dispatchEvent(new Event('change',{bubbles:true})); const i=document.querySelector('input[name="amount"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'2000000'); i.dispatchEvent(new Event('input',{bubbles:true})); })()`);
  await click('Check unsigned draft'); await wait(`![...document.querySelectorAll('button')].find(b=>b.textContent.trim()==="Request wallet approval")?.disabled`); await delay(250); await click('Request wallet approval'); await wait('document.body.innerText.includes("Confirmed. Financial outcome verified")');
  console.log(JSON.stringify({ phase, id, prompts }, null, 2)); ws.close();
} else {
await selectId();
if (phase === 'lock') {
  await click('Switch to fixture borrower'); await wait('document.querySelector(".wallet-account")?.title.toLowerCase() === "0x90f79bf6eb2c4f870365e785982e1f101e93b906"');
  await selectNetwork('unichain'); await wait('document.querySelector("select[aria-label=\\"Wallet network\\"]").value === "unichain"');
  await wait(`![...document.querySelectorAll('button')].find(b=>b.textContent.trim()==="Lock collateral")?.disabled`);
  await click('Lock collateral'); await wait('document.body.innerText.includes("Collateral lock confirmed and independently reconciled.")');
  const hash = await evaluate("[...document.querySelectorAll('.live-envelope code')].at(-1).textContent");
  await writeFile('/tmp/covenant-e2e4-lock.json', JSON.stringify({ id, hash, prompts }, null, 2) + '\n');
  console.log(JSON.stringify({ phase, id, hash, prompts }, null, 2));
} else {
  await click('Switch to fixture lender'); await wait('document.querySelector(".wallet-account")?.title.toLowerCase() === "0x15d34aaf54267db7d7c367839aaf71a00a2c6a65"');
  await selectNetwork('base'); await wait('document.querySelector("select[aria-label=\\"Wallet network\\"]").value === "base"');
  await wait(`![...document.querySelectorAll('button')].find(b=>b.textContent.trim()==="Activate agreement")?.disabled`);
  await click('Activate agreement'); await wait('document.body.innerText.includes("Agreement activated and lender reservation reconciled.")');
  const hash = await evaluate("[...document.querySelectorAll('.live-envelope code')].at(-1).textContent");
  await writeFile('/tmp/covenant-e2e4-activation.json', JSON.stringify({ id, hash, prompts }, null, 2) + '\n');
  console.log(JSON.stringify({ phase, id, hash, prompts }, null, 2));
}
}
ws.close();
