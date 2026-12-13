import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { createPublicClient, decodeEventLog, decodeFunctionData, http, recoverAddress, zeroHash } from 'viem';
import { baseSepolia } from 'viem/chains';
import { CreditLiquidityVault, TestnetCreditManager } from '../lib/abis/live.ts';
import { localApprovalOrigin } from '../lib/approval-policy.ts';
import { loadFinancialConfiguration, localEndpoints } from '../lib/financial-environment.ts';
import { deriveAgreement } from '../lib/financial-signing.ts';

const mode = process.argv[2] ?? 'local';
const origin = mode === 'mocked' ? 'http://localhost:3265' : mode === 'historical' ? 'http://127.0.0.1:3267' : localApprovalOrigin;
const probe = await fetch(origin + '/api/financial?query=invalid');
assert.equal(probe.headers.get('X-Covenant-Environment'), mode);
const tabs = await (await fetch('http://127.0.0.1:9290/json')).json();
const ws = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve, { once: true });
  ws.addEventListener('error', reject, { once: true });
});
let sequence = 0;
let navigation = 0;
let fixtureScript;
const pending = new Map();
const prompts = [];
ws.addEventListener('message', ({ data }) => {
  const entry = JSON.parse(data);
  if (entry.method === 'Page.javascriptDialogOpening') {
    prompts.push(entry.params.message);
    void cdp('Page.handleJavaScriptDialog', { accept: mode === 'local' && entry.params.type === 'confirm' && entry.params.message.startsWith('Local Base fixture wallet') });
  }
  if (!pending.has(entry.id)) return;
  const { resolve, reject } = pending.get(entry.id);
  pending.delete(entry.id);
  if (entry.error) reject(new Error(entry.error.message));
  else resolve(entry.result);
});
function cdp(method, params = {}) {
  const id = ++sequence;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const result = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  assert(!result.exceptionDetails, result.exceptionDetails?.exception?.description);
  return result.result.value;
}
async function wait(expression) {
  for (let attempt = 0; attempt < 140; attempt++) {
    const value = await evaluate(expression);
    if (value) return value;
    await delay(100);
  }
  throw new Error('Wait failed: ' + expression + '\n' + await evaluate('document.body.innerText'));
}
const button = label => `[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)})`;
const click = label => evaluate(`${button(label)}?.click()`);
const text = value => wait(`document.body.innerText.includes(${JSON.stringify(value)})`);
const disabled = label => evaluate(`${button(label)}.disabled`);
async function page() {
  const url = origin + '/dashboard/agreements/create?mode=live&run=' + ++navigation;
  await cdp('Page.navigate', { url });
  await wait(`location.href === ${JSON.stringify(url)} && document.readyState === 'complete' && !!${button('Validate and prepare typed data')}`);
}
async function fill(fields) {
  await evaluate(`(() => {
    for (const [name, value] of Object.entries(${JSON.stringify(fields)})) {
      const input = document.querySelector('input[name="'+name+'"]');
      if (!input) continue;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input, value);
      input.dispatchEvent(new Event('input', {bubbles:true}));
    }
  })()`);
}
const wire = data => JSON.stringify(data, (_, field) => typeof field === 'bigint' ? String(field) : field, 2);

async function local() {
  const configuration = loadFinancialConfiguration({ COVENANT_FINANCIAL_ENV: 'local',
    COVENANT_LOCAL_MANIFEST: await readFile('/tmp/covenant-e2e-0-local.json', 'utf8') });
  assert.equal(configuration.environment, 'local');
  const roles = configuration.agreementFixture;
  assert(roles);
  const { deployment } = configuration;
  const client = createPublicClient({ chain: baseSepolia, transport: http(localEndpoints.base, { retryCount: 0, fetchOptions: { redirect: 'error' } }) });
  const manager = { address: deployment.base.manager, abi: TestnetCreditManager };
  const vault = { address: deployment.base.vault, abi: CreditLiquidityVault };
  const agreement = id => client.readContract({ ...manager, functionName: 'agreement', args: [id] });
  const nonce = (role, value) => client.readContract({ ...manager, functionName: role === 'borrower' ? 'usedBorrowerNonce' : 'usedLenderNonce', args: [roles[role], BigInt(value)] });
  const accounting = id => Promise.all([
    client.readContract({ ...vault, functionName: 'free', args: [roles.lender] }),
    client.readContract({ ...vault, functionName: 'reserved', args: [roles.lender] }),
    client.readContract({ ...vault, functionName: 'commitments', args: [roles.lender, id] }),
  ]);
  const baseline = await client.getBlock();
  if (process.env.COVENANT_VERIFY_RESET === '1') {
    const report = JSON.parse(await readFile('/tmp/covenant-e2e3-registration.json','utf8'));
    assert.equal(String(baseline.number), report.initialBlock);
    assert.equal((await agreement(report.id))[1], 0);
    assert.equal(await nonce('borrower', report.fields.borrowerNonce), false);
    assert.equal(await nonce('lender', report.fields.lenderNonce), false);
    assert.deepEqual((await accounting(report.id)).map(String), report.accounting);
    await assert.rejects(client.getTransactionReceipt({ hash: report.hash }), { name: 'TransactionReceiptNotFoundError' });
    console.log('Reset verified: Absent agreement, unused role nonces, original ledger and absent receipt.');
    return;
  }
  const fields = {
    borrower: roles.borrower, lender: roles.lender, collateralAmount: '1000000000000000', cap: '2000000',
    autonomousRepayment: '1000000', maxHealth: '1100000000000000000', borrowerNonce: '17', lenderNonce: '29',
    consentDeadline: String(baseline.timestamp + 3600n), drawDeadline: String(baseline.timestamp + 7200n),
    maturity: String(baseline.timestamp + 10800n), grace: '3600', ltvBps: '5000',
  };
  await page();
  await click('Connect wallet');
  await text('Disposable local fixture account.');
  await fill(fields);
  await click('Validate and prepare typed data');
  await wait(`!${button('Sign as lender')}?.disabled`);
  const path = origin + '/api/financial?' + new URLSearchParams({ query: 'signingDraft', ...fields });
  const response = await fetch(path);
  assert.equal(response.status, 200);
  const draft = (await response.json()).data;
  assert.equal((await agreement(draft.id))[1], 0);
  const initial = await accounting(draft.id);
  assert.deepEqual(initial, [3000000n, 0n, 0n]);
  assert.equal(await nonce('borrower', fields.borrowerNonce), false);
  assert.equal(await nonce('lender', fields.lenderNonce), false);
  assert.equal(await disabled('Sign as borrower'), true);
  await click('Sign as lender');
  await text('Lender: verified');
  assert.equal(await disabled('Submit registration'), true);
  await click('Switch to fixture borrower');
  await wait(`!${button('Sign as borrower')}.disabled`);
  await text('Lender: verified');
  await click('Sign as borrower');
  await text('Fully authorized. Registration ready.');
  assert.equal((await agreement(draft.id))[1], 0);
  await evaluate(`(() => { const b = ${button('Submit registration')}; b.click(); b.click(); })()`);
  await text('Registered and verified. Agreement state: Draft.');
  const hash = await evaluate("[...document.querySelectorAll('.live-envelope code')].at(-1).textContent");
  const receipt = await client.getTransactionReceipt({ hash });
  const mined = await client.getTransaction({ hash });
  assert.equal(receipt.status, 'success');
  const event = decodeEventLog({ abi: TestnetCreditManager, eventName: 'AgreementRegistered', ...receipt.logs[0] });
  assert.equal(event.args.agreementId, draft.id);
  const { functionName, args } = decodeFunctionData({ abi: TestnetCreditManager, data: mined.input });
  assert.equal(functionName, 'register');
  const [terms, borrowerSignature, lenderSignature] = args;
  const canonical = deriveAgreement(terms, 84532, deployment.base.manager);
  assert.equal(canonical.digest, draft.digest);
  const recover = signature => recoverAddress({ hash: draft.digest, signature });
  const [borrower, lender] = await Promise.all([recover(borrowerSignature), recover(lenderSignature)]);
  assert.equal(borrower.toLowerCase(), roles.borrower.toLowerCase());
  assert.equal(lender.toLowerCase(), roles.lender.toLowerCase());
  const [stored, state, reservation] = await agreement(draft.id);
  assert.deepEqual(stored, terms);
  assert.equal(state, 1);
  assert.equal(reservation, zeroHash);
  assert.equal(await nonce('borrower', fields.borrowerNonce), true);
  assert.equal(await nonce('lender', fields.lenderNonce), true);
  assert.deepEqual(await accounting(draft.id), initial);
  assert.equal((await fetch(path)).status, 400);
  await assert.rejects(client.call({ account: mined.from, to: mined.to, data: mined.input }));
  assert.equal(await disabled('Submit registration'), true);
  assert.equal(await client.getBlockNumber(), receipt.blockNumber);
  assert.equal(prompts.length, 3);
  const report = { initialBlock: String(baseline.number), fields, terms, digest: draft.digest, id: draft.id, lotId: draft.lotId, hash,
    block: receipt.blockNumber, blockHash: receipt.blockHash, event: event.args, borrower, lender, accounting: initial.map(String), state, reservation };
  await writeFile('/tmp/covenant-e2e3-registration.json', wire(report) + '\n');
  console.log(wire(report));
}

function fixture({ draft, signatures }, mode) {
  let role = 'lender';
  let chain = '0x14a34';
  const events = {};
  const state = {
    sends: 0, signs: 0, polls: 0, scenario: '',
    role(next) { role = next; for (const listener of events.accountsChanged ?? []) listener([draft.authorization[role] ?? '0x8888888888888888888888888888888888888888']); },
    chain(next) { chain = next; for (const listener of events.chainChanged ?? []) listener(chain); },
  };
  window.agreementFixture = state;
  const wallet = {
    on(name, listener) { (events[name] ??= []).push(listener); },
    removeListener(name, listener) { events[name] = (events[name] ?? []).filter(item => item !== listener); },
    async request({ method, params }) {
      if (method === 'eth_accounts' || method === 'eth_requestAccounts') return [draft.authorization[role]];
      if (method === 'eth_chainId') return chain;
      if (mode !== 'mocked') throw new Error('Historical wallet write attempted: ' + method);
      if (method === 'covenant_simulateTypedAuthorization') {
        state.signs++;
        if (state.scenario === 'rejectSignature') throw Object.assign(new Error('Rejected'), {code:4001});
        if (state.scenario === 'slowSignature') await new Promise(resolve => setTimeout(resolve, 650));
        if (state.scenario === 'badSignature') return signatures[role === 'lender' ? 'borrower' : 'lender'];
        if (params[0].toLowerCase() !== draft.authorization[role].toLowerCase()) throw new Error('Wrong selected signer');
        const payload = JSON.parse(params[1]);
        if (payload.domain.verifyingContract.toLowerCase() !== draft.authorization.manager.toLowerCase() ||
            Object.keys(payload.message).some(key => String(payload.message[key]).toLowerCase() !== String(draft.typedData.message[key]).toLowerCase())) throw new Error('Wrong typed terms');
        return signatures[role];
      }
      if (method === 'covenant_simulateRegistrationCall') return state.scenario !== 'simulation';
      if (method === 'covenant_simulateRegistration') {
        state.sends++;
        if (state.scenario === 'rejectTransaction') throw Object.assign(new Error('Rejected'), {code:4001});
        return '0x' + 'be'.repeat(32);
      }
      if (method === 'covenant_registrationReceipt') {
        state.polls++;
        if (params[1] !== draft.id) throw new Error('Wrong original agreement.');
        if (state.polls === 1) return { status:'pending' };
        if (state.polls < 4 && state.scenario === 'transient') return { status:'reconciling' };
        return { status:state.scenario === 'revert' ? 'reverted' : state.scenario === 'unexpected' ? 'unexpected' : 'registered', block:'12' };
      }
      throw new Error('Unexpected external wallet method.');
    },
  };
  if (mode === 'mocked') window.covenantMockWallet = wallet;
  else window.ethereum = wallet;
  const original = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = new URL(typeof input === 'string' ? input : input.url, location.origin);
    if (url.origin !== location.origin) throw new Error('External calls are unavailable in the fixture.');
    if (url.pathname !== '/api/financial') return original(input, init);
    if (state.scenario === 'expired') return Response.json({error:'Authorization expired.'},{status:400});
    return Response.json({data:mode === 'mocked' ? draft : { ...draft, authorization:undefined }});
  };
}

async function simulated() {
  const data = JSON.parse(await readFile(new URL('fixtures/agreement-mock.json', import.meta.url), 'utf8'));
  fixtureScript = (await cdp('Page.addScriptToEvaluateOnNewDocument', { source:`(${fixture})(${JSON.stringify(data)}, ${JSON.stringify(mode)})` })).identifier;
  const edit = async () => fill({cap:'2000001'});
  const select = role => evaluate("window.agreementFixture.role(" + JSON.stringify(role) + ")");
  const scenario = name => evaluate("window.agreementFixture.scenario = " + JSON.stringify(name));
  async function prepare() {
    await page();
    await wait("!!window.agreementFixture && !document.body.innerText.includes('Connect wallet')");
    await fill(data.draft.typedData.message);
    await click('Validate and prepare typed data');
    await text(data.draft.digest);
  }
  async function sign(role) {
    await select(role);
    await wait(`${button('Sign as '+role)} && !${button('Sign as '+role)}.disabled`);
    await click('Sign as '+role);
    await text(role === 'borrower' ? 'Borrower: verified' : 'Lender: verified');
  }
  if (mode === 'historical') {
    await prepare();
    for (const name of ['Sign as lender', 'Sign as borrower', 'Submit registration']) {
      assert(await disabled(name)); await click(name);
    }
    assert.equal(await evaluate('window.agreementFixture.signs + window.agreementFixture.sends'), 0);
    console.log('Historical signing and broadcasting stayed disabled.');
    return;
  }
  await prepare();
  await select('intruder'); assert(await disabled('Sign as lender')); assert(await disabled('Sign as borrower'));
  await select('lender');
  await evaluate("window.agreementFixture.chain('0x515')"); assert(await disabled('Sign as lender'));
  await evaluate("window.agreementFixture.chain('0x14a34')");
  await scenario('rejectSignature'); await click('Sign as lender'); await text('Wallet authorization was declined.');
  await scenario('badSignature'); await click('Sign as lender'); await text('Signatures must match'); assert(await disabled('Submit registration'));
  await scenario('expired'); await click('Sign as lender'); await text('Authorization expired.');
  await scenario('slowSignature'); await click('Sign as lender');
  await wait('window.agreementFixture.signs >= 3'); await edit(); await delay(750);
  assert(await disabled('Submit registration')); assert(await disabled('Sign as lender'));
  await prepare(); await sign('lender'); assert(await disabled('Submit registration')); await edit(); assert(await disabled('Submit registration'));
  await prepare(); await sign('borrower'); await sign('lender'); await text('Fully authorized');
  await edit(); assert(await disabled('Submit registration'));
  for (const [name, expected] of [
    ['simulation','Registration simulation failed.'], ['rejectTransaction','Wallet approval was declined.'],
    ['revert','Registration reverted on-chain.'], ['unexpected','Unexpected registration outcome.'],
    ['transient','Registered and verified. Agreement state: Draft.'],
  ]) {
    await prepare(); await sign('lender'); await sign('borrower'); await scenario(name);
    await evaluate(`(() => {const b = ${button('Submit registration')}; b.click(); b.click();})()`);
    if (name === 'transient') {
      await text('Registration pending confirmation.');
      await select('lender');
      await text('Outcome verification pending.');
    }
    await text(expected);
    assert.equal(await evaluate('window.agreementFixture.sends'), name === 'simulation' ? 0 : 1);
  }
  assert.equal(prompts.length,0);
  console.log('Mocked bilateral authorization journeys passed at width ' + (process.env.COVENANT_TEST_WIDTH || '375'));
}

try {
  await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: Number(process.env.COVENANT_TEST_WIDTH || 375), height: 900, deviceScaleFactor: 1, mobile: false });
  if (mode === 'local') await local();
  else await simulated();
} finally {
  if (fixtureScript) await cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier: fixtureScript });
  ws.close();
}
