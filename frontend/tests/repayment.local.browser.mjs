import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';

const id = process.argv[2] ?? JSON.parse(await readFile('/tmp/covenant-e2e3-registration.json', 'utf8')).id;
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
async function wait(expression) { for (let i = 240; i--; ) { if (await evaluate(expression)) return; await delay(100); } throw new Error('Wait failed: ' + expression + '\n' + await evaluate('document.body.innerText')); }
const button = label => `[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)})`;
const click = label => evaluate(`${button(label)}?.click()`);
await cdp('Page.enable');
await cdp('Emulation.setDeviceMetricsOverride', { width: Number(process.env.COVENANT_TEST_WIDTH || 375), height: 900, deviceScaleFactor: 1, mobile: false });
const url = origin + '/dashboard/agreements?mode=live&run=' + Date.now();
await cdp('Page.navigate', { url });
await wait(`location.href === ${JSON.stringify(url)} && document.readyState === 'complete' && !!${button('Connect wallet')}`);
await click('Connect wallet');
await wait('document.body.innerText.includes("Disposable local fixture account.")');
await evaluate(`(() => { const i=document.querySelector('input[name="id"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,${JSON.stringify(id)}); i.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await click('Read on-chain state');
await wait(`document.body.innerText.includes(${JSON.stringify(id)}) && document.body.innerText.includes('Borrower repayment and closure')`);
await click('Switch to fixture borrower');
await wait('document.querySelector(".wallet-account")?.title.toLowerCase() === "0x90f79bf6eb2c4f870365e785982e1f101e93b906" && !!document.querySelector("input[name=repaymentAmount]")');
const quote = await evaluate('document.querySelector("input[name=repaymentAmount]")?.value');
assert.match(quote, /^[1-9][0-9]*$/);
await evaluate(`(() => { const i=document.querySelector('input[name="paymentNonce"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'1'); i.dispatchEvent(new Event('input',{bubbles:true})); })()`);
await click('Prepare unsigned repayment');
await wait('document.body.innerText.includes("Request repayment consent") || document.body.innerText.includes("Exact borrower approval required")');
if (await evaluate('document.body.innerText.includes("Exact borrower approval required")')) {
  await click('Approve exact repayment amount');
  await wait('document.body.innerText.includes("Approval confirmed") || document.body.innerText.includes("Request repayment consent")');
}
await click('Request repayment consent');
await wait('document.body.innerText.includes("State") && document.body.innerText.includes("Closed") || document.body.innerText.includes("Repayment financially reconciled") || document.body.innerText.includes("Repayment reconciled; agreement closed")');
const api = await (await fetch(origin + '/api/financial?' + new URLSearchParams({ query: 'agreement', id, account: '0x90f79bf6eb2c4f870365e785982e1f101e93b906' }))).json();
assert.equal(api.data.state, 3);
assert.equal(api.data.principal, '0');
assert.equal(api.data.interest, '0');
assert.equal(api.data.totalPayable, '0');
await writeFile('/tmp/covenant-e2e6-repayment.json', JSON.stringify({ id, quote, prompts, state: api.data }, null, 2) + '\n');
console.log(JSON.stringify({ id, quote, prompts, closed: api.data.state === 3, principal: api.data.principal, interest: api.data.interest }, null, 2));
ws.close();
