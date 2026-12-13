import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { createPublicClient, decodeEventLog, http, parseAbi } from 'viem';
import { baseSepolia } from 'viem/chains';
import { localApprovalOrigin, mockApproval, approvalTransaction, lenderVaultAbi, lenderFixtureId } from '../lib/approval-policy.ts';
import { localEndpoints, loadFinancialConfiguration } from '../lib/financial-environment.ts';

const journey = process.argv[2];
const lenderJourney = journey === 'lender';
const lenderMock = journey === 'lender-mocked';
const mode = lenderJourney ? 'local' : lenderMock ? 'mocked' : journey;
assert(['mocked', 'local', 'historical'].includes(mode));
const origin = { mocked: 'http://localhost:3265', local: localApprovalOrigin, historical: 'http://127.0.0.1:3267' }[mode];
const probe = await fetch(origin + '/api/financial?query=invalid');
assert.equal(probe.headers.get('X-Covenant-Environment'), mode);
const tabs = await (await fetch('http://127.0.0.1:9290/json')).json();
const ws = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve, { once: true });
  ws.addEventListener('error', reject, { once: true });
});

let sequence = 0;
const pending = new Map();
let consentDialogs = 0;
let declineLocalConsent = true;
let navigation = 0;
let fixtureScript;
ws.addEventListener('message', ({ data }) => {
  const entry = JSON.parse(data);
  if (entry.method === 'Page.javascriptDialogOpening') {
    consentDialogs++;
    const accept = mode === 'local' && entry.params.type === 'confirm' &&
      entry.params.message.startsWith('Local Base fixture wallet') && !declineLocalConsent;
    void cdp('Page.handleJavaScriptDialog', { accept });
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
  for (let attempt = 0; attempt < 120; attempt++) {
    const result = await evaluate(expression);
    if (result) return result;
    await delay(100);
  }
  throw new Error('Wait failed: ' + expression + '\n' + await evaluate('document.body.innerText'));
}
const button = label => `[...document.querySelectorAll('button')].find(button => button.textContent.trim() === ${JSON.stringify(label)})`;
const click = label => evaluate(`${button(label)}?.click()`);
const status = text => wait(`[...document.querySelectorAll('.live-envelope [role="status"]')].some(p => p.textContent.includes(${JSON.stringify(text)}))`);
async function setAmount(value) {
  await evaluate(`(() => {
    const input = document.querySelector('input[name=amount]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(value)});
    input.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
}
const syntheticHash = '0x' + 'ab'.repeat(32);
const context = { ...mockApproval, environment: 'mocked', chainId: 84532, ...(lenderMock ? { lenderFixture: true } : {}) };
const fixtureTransaction = approvalTransaction(context, { requestId: '842d8403-3220-456d-aec9-266be6aa1a00', amount: '1000000' });

const operations = {};
if (lenderMock) {
  for (const operation of ['approve', 'deposit', 'withdraw', 'setCommitment']) {
    for (const amount of ['1000000', '2000000', '3000000', '5000000', '11000000']) {
      if (operation === 'approve' && amount === '11000000') continue;
      operations[operation + ':' + amount] = approvalTransaction(context, { operation, amount, requestId: '842d8403-3220-456d-aec9-266be6aa1a00' });
    }
  }
}

function fixture(context, transaction, hash, mode, operations) {
  if (location.pathname !== '/dashboard/liquidity') return;
  let account = context.account;
  let chainId = '0x14a34';
  const listeners = {};
  const current = {
    requests: 0, polls: 0, allowance: '0', scenario: 'success',
    setAccount(value) { account = value; for (const callback of listeners.accountsChanged ?? []) callback(value ? [value] : []); },
    setChain(value) { chainId = value; for (const callback of listeners.chainChanged ?? []) callback(value); },
  };
  const state = { balance: '10000000', vaultBalance: '0', allowance: '0', free: '0', reserved: '0',
    commitment: '0', totalFree: '0', totalReserved: '0', reservation: 0 };
  current.state = state;
  let prepared = { operation: 'approve', amount: '1000000', transaction };
  function operationError(operation, amount) {
    if (!operations[operation + ':' + amount]) return 'Invalid fixture amount.';
    if (operation === 'deposit' && Number(state.balance) < Number(amount)) return 'Insufficient wallet cMOCK balance.';
    if (operation === 'deposit' && Number(state.allowance) < Number(amount)) return 'Insufficient allowance.';
    if (operation === 'withdraw' && Number(state.free) < Number(amount)) return 'Withdrawal exceeds free vault liquidity.';
    if (operation === 'setCommitment' && state.reservation) return 'The fixture already has a reservation record.';
    return null;
  }
  function apply() {
    const { operation, amount } = prepared;
    if (operation === 'approve') state.allowance = amount;
    else if (operation === 'setCommitment') state.commitment = amount;
    else {
      const delta = Number(amount) * (operation === 'deposit' ? 1 : -1);
      state.balance = String(Number(state.balance) - delta);
      for (const key of ['vaultBalance', 'free', 'totalFree']) state[key] = String(Number(state[key]) + delta);
      if (operation === 'deposit') state.allowance = String(Number(state.allowance) - delta);
    }
  }
  window.approvalFixture = current;
  const wallet = {
    on(name, callback) { (listeners[name] ??= []).push(callback); },
    removeListener(name, callback) { listeners[name] = (listeners[name] ?? []).filter(item => item !== callback); },
    async request({ method, params }) {
      if (method === 'eth_accounts' || method === 'eth_requestAccounts') return account ? [account] : [];
      if (method === 'eth_chainId') return chainId;
      if (method === 'wallet_switchEthereumChain') { current.setChain(params[0].chainId); return null; }
      if (!['covenant_simulateApproval', 'eth_sendTransaction'].includes(method)) throw new Error('Unexpected wallet method');
      current.requests++;
      if (mode !== 'mocked' || method !== 'covenant_simulateApproval') throw new Error('Financial broadcast requested by a fixture');
      if (JSON.stringify(params[0]) !== JSON.stringify(context.lenderFixture ? prepared.transaction : transaction)) throw new Error('Unexpected transaction');
      if (current.scenario === 'reject') throw Object.assign(new Error('Declined'), { code: 4001 });
      if (current.scenario === 'ambiguous') throw new Error('Provider timeout');
      if (current.scenario === 'invalidHash') return '0x12';
      if (current.scenario === 'hold') await new Promise(resolve => setTimeout(resolve, 500));
      if (context.lenderFixture) {
        current.polls = 0;
        if (current.scenario !== 'revert') apply();
      }
      current.allowance = current.scenario === 'revert' || current.scenario === 'mismatch' ? '0' : '1000000';
      return hash;
    },
  };
  if (mode === 'mocked') window.covenantMockWallet = wallet;
  else window.ethereum = wallet;
  const originalFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = new URL(typeof input === 'string' ? input : input.url, location.origin);
    if (url.origin !== location.origin) throw new Error('External network request blocked by browser fixture');
    const params = url.searchParams;
    if (url.pathname === '/api/financial/approval') {
      if (mode !== 'mocked') throw new Error('Approval endpoint was requested in historical mode');
      const op = params.get('op');
      if (context.lenderFixture && op === 'state') return Response.json({ data: state });
      if (context.lenderFixture && op !== 'receipt') {
        const operation = params.get('operation') ?? 'approve';
        const amount = params.get('amount');
        const error = operationError(operation, amount);
        if (error) return Response.json({ error }, {status:422});
        prepared = { operation, amount, transaction: operations[operation + ':' + amount] };
      }
      if (op === 'simulate' && current.scenario === 'simulation') return Response.json({ error: 'Synthetic simulation failure' }, { status: 422 });
      if (op === 'simulate' && current.scenario === 'slowSimulation') await new Promise(resolve => setTimeout(resolve, 500));
      if (op === 'prepare' && current.scenario === 'slowPrepare') await new Promise(resolve => setTimeout(resolve, 500));
      if (op === 'receipt') {
        current.polls++;
        if (params.get('account') !== context.account || params.get('hash') !== hash || params.get('deployment') !== context.deployment) {
          throw new Error('Receipt tracking lost its original context');
        }
        if (current.scenario === 'transient' && current.polls === 2) return Response.json({data:{status:'reconciling',block:'9'}});
        if (current.polls < 4) return Response.json({ data: { status: 'pending' } });
        const data = current.scenario === 'revert' ? { status: 'reverted', block: '9' }
          : current.scenario === 'mismatch' ? { status: 'unknown', message: 'Allowance mismatch' }
          : { status: 'confirmed', block: '9', allowance: context.lenderFixture ? state.allowance : current.allowance, ...(context.lenderFixture && prepared.operation !== 'approve' ? {state} : {}) };
        return Response.json({ data });
      }
      return Response.json({ data: {
        requestId: params.get('requestId'), amount: params.get('amount'), allowance: context.lenderFixture ? state.allowance : '0',
        transaction: context.lenderFixture ? prepared.transaction : transaction,
        ...(context.lenderFixture ? { operation: prepared.operation, state } : {}),
        context: current.scenario === 'invalidEnv' ? { ...context, environment: 'historical' } : context,
      } });
    }
    if (url.pathname !== '/api/financial') return originalFetch(input, init);
    const data = params.get('query') === 'prepareLiquidity'
      ? { ...(context.lenderFixture ? operations[params.get('action') + ':' + params.get('amount')] : transaction), value: '0', chainId: 84532, blockNumber: '8', blockers: [] }
      : { blockNumber: '8', free: '0', reserved: '0', lender: null };
    return Response.json({ data });
  };
}

async function page(scenario) {
  const url = origin + '/dashboard/liquidity?mode=live&browserCheck=' + ++navigation;
  await cdp('Page.navigate', { url });
  await wait(`location.href === ${JSON.stringify(url)} && document.readyState === 'complete' && ${button('Check unsigned draft')} && (!${button('Connect wallet')} || ${JSON.stringify(mode)} === 'local')`);
  if (scenario) await evaluate(`window.approvalFixture.scenario = ${JSON.stringify(scenario)}`);
}
async function draft(operation = 'approve', amount = '1000000') {
  await evaluate(`(() => { const action = document.querySelector('select[name=action]'); action.value = ${JSON.stringify(operation)}; action.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await setAmount(amount);
  await click('Check unsigned draft');
}
async function ready(operation, amount) {
  await draft(operation, amount);
  await wait(`!${button('Request wallet approval')}?.disabled && !!${button('Request wallet approval')}`);
}
const sendCount = () => evaluate('window.approvalFixture.requests');
const outcomes = [];
async function scenario(name, check) {
  await page(name);
  await check();
  outcomes.push(name);
}

try {
  await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', {width:Number(process.env.COVENANT_TEST_WIDTH || 375),height:900,deviceScaleFactor:1,mobile:false});
  if (mode === 'mocked' || mode === 'historical') {
    fixtureScript = (await cdp('Page.addScriptToEvaluateOnNewDocument', {
      source: `(${fixture})(${JSON.stringify(context)}, ${JSON.stringify(fixtureTransaction)}, ${JSON.stringify(syntheticHash)}, ${JSON.stringify(mode)}, ${JSON.stringify(operations)})`,
    })).identifier;
  }
  if (mode === 'historical') {
    await page();
    await draft();
    await wait('document.body.innerText.includes("Inspect unsigned transaction draft")');
    assert.equal(await evaluate(`!!${button('Request wallet approval')}`), false);
    assert.equal(await sendCount(), 0);
    console.log('Historical mode prepared an unsigned draft and made zero wallet transaction requests.');
  } else if (lenderMock) {
    async function execute(operation, amount) {
      await ready(operation, amount);
      await click('Request wallet approval');
      await status('Financial outcome verified');
    }
    await scenario('fundedJourney', async () => {
      await draft('deposit', '3000000'); await status('Insufficient allowance');
      await draft('deposit', '11000000'); await status('Insufficient wallet cMOCK balance');
      assert.equal(await sendCount(), 0);
      await execute('approve', '5000000');
      await execute('deposit', '3000000');
      await execute('deposit', '1000000');
      await execute('setCommitment', '2000000');
      await evaluate('window.approvalFixture.state.reservation = 1');
      await draft('setCommitment', '1000000'); await status('already has a reservation record');
      await evaluate('window.approvalFixture.state.reservation = 0');
      await draft('withdraw', '5000000'); await status('Withdrawal exceeds free vault liquidity');
      await execute('withdraw', '1000000');
      assert.equal(await sendCount(), 5);
      assert.equal(await evaluate('window.approvalFixture.state.free'), '3000000');
    });
    for (const [name, expected] of [['reject', 'Rejected by wallet'], ['revert', 'Reverted on-chain'], ['simulation', 'Synthetic simulation failure']]) {
      await scenario(name, async () => {
        await evaluate("window.approvalFixture.state.allowance = '5000000'");
        await ready('deposit','1000000'); await click('Request wallet approval'); await status(expected);
        assert.equal(await evaluate('window.approvalFixture.state.free'), '0');
      });
    }
    await scenario('slowPrepare', async () => {
      await evaluate("window.approvalFixture.state.allowance = '5000000'");
      await draft('deposit','1000000'); await status('Preparing approval');
      await evaluate("window.approvalFixture.setChain('0x515')");
      await status('Approval draft invalidated'); assert.equal(await sendCount(), 0);
    });
    await scenario('transient', async () => {
      await evaluate("window.approvalFixture.state.allowance = '5000000'");
      await ready('deposit','1000000');
      await evaluate(`(() => { const target = ${button('Request wallet approval')}; target.click(); target.click(); })()`);
      await status('Pending confirmation');
      await evaluate("window.approvalFixture.setAccount('0x5555555555555555555555555555555555555555')");
      await status('Financial outcome verification pending');
      await status('Financial outcome verified');
      assert.equal(await sendCount(), 1);
    });
    assert.equal(consentDialogs, 0);
    console.log(JSON.stringify({ lenderMockedJourneys: outcomes, width: Number(process.env.COVENANT_TEST_WIDTH || 375) }));
  } else if (mode === 'mocked') {
    await scenario('success', async () => {
      await ready(); await click('Request wallet approval');
      await status('Pending confirmation'); await status('Verified allowance: 1000000');
      assert.equal(await sendCount(), 1);
    });
    for (const [name, label, count] of [
      ['reject', 'Rejected by wallet', 1], ['simulation', 'Synthetic simulation failure', 0],
      ['revert', 'Reverted on-chain', 1], ['mismatch', 'Allowance mismatch', 1],
      ['ambiguous', 'Submission status is unknown', 1], ['invalidHash', 'Submission status is unknown', 1],
    ]) await scenario(name, async () => {
      await ready(); await click('Request wallet approval'); await status(label);
      await draft(); assert.equal(await sendCount(), count);
    });
    await scenario('invalidEnv', async () => {
      await draft(); await status('does not match the selected wallet'); assert.equal(await sendCount(), 0);
    });
    await scenario('unsupportedChain', async () => {
      await evaluate("window.approvalFixture.setChain('0x1')");
      await wait(`${button('Check unsigned draft')}.disabled`);
      assert.equal(await sendCount(), 0);
    });
    for (const change of ["setAccount('0x5555555555555555555555555555555555555555')", "setChain('0x515')"]) {
      await scenario('slowSimulation', async () => {
        await ready(); await click('Request wallet approval'); await status('Simulating approval');
        await evaluate('window.approvalFixture.' + change);
        await status('Approval draft invalidated'); assert.equal(await sendCount(), 0);
      });
    }
    await scenario('slowPrepare', async () => {
      await draft(); await status('Preparing approval'); await setAmount('2'); await status('Approval draft invalidated');
      await delay(600); assert.equal(await evaluate(`!!${button('Request wallet approval')}`), false);
      assert.equal(await sendCount(), 0);
    });
    await scenario('hold', async () => {
      await ready();
      await evaluate(`(() => {const target = ${button('Request wallet approval')}; target.click(); target.click()})()`);
      await status('Awaiting wallet approval');
      await status('Pending confirmation');
      await evaluate("window.approvalFixture.setAccount('0x5555555555555555555555555555555555555555');window.approvalFixture.setChain('0x515')");
      await status('Verified allowance: 1000000'); assert.equal(await sendCount(), 1);
    });
    assert.equal(consentDialogs, 0);
    console.log(JSON.stringify({ mockedScenarios: outcomes.length, outcomes }));
  } else {
    const configuration = loadFinancialConfiguration({
      COVENANT_FINANCIAL_ENV: 'local',
      COVENANT_LOCAL_MANIFEST: await readFile('/tmp/covenant-e2e-0-local.json', 'utf8'),
    });
    assert.equal(configuration.environment, 'local');
    const { account, deployment } = configuration;
    assert.equal(Boolean(configuration.lenderFixture), lenderJourney);
    const base = createPublicClient({ chain: baseSepolia, transport: http(localEndpoints.base, { retryCount: 0, fetchOptions: { redirect: 'error' } }) });
    const abi = parseAbi([
      'function allowance(address,address) view returns (uint256)',
      'event Approval(address indexed owner,address indexed spender,uint256 amount)',
    ]);
    const read = () => base.readContract({ address: deployment.base.token, abi, functionName: 'allowance', args: [account, deployment.base.vault] });
    assert.equal(await read(), 0n);
    if (lenderJourney) {
      const tokenAbi = parseAbi(['function balanceOf(address) view returns (uint256)']);
      const vaultAbi = parseAbi([
        'function free(address) view returns (uint256)', 'function reserved(address) view returns (uint256)',
        'function totalFree() view returns (uint256)', 'function totalReserved() view returns (uint256)',
        'function commitments(address,bytes32) view returns (uint256)',
      ]);
      async function state() {
        const token = { address: deployment.base.token, abi: tokenAbi };
        const vault = { address: deployment.base.vault, abi: vaultAbi };
        const [balance, vaultBalance, allowance, free, reserved, totalFree, totalReserved, commitment] = await Promise.all([
          base.readContract({ ...token, functionName: 'balanceOf', args: [account] }),
          base.readContract({ ...token, functionName: 'balanceOf', args: [deployment.base.vault] }), read(),
          base.readContract({ ...vault, functionName: 'free', args: [account] }),
          base.readContract({ ...vault, functionName: 'reserved', args: [account] }),
          base.readContract({ ...vault, functionName: 'totalFree' }), base.readContract({ ...vault, functionName: 'totalReserved' }),
          base.readContract({ ...vault, functionName: 'commitments', args: [account, lenderFixtureId] }),
        ]);
        return { balance, vaultBalance, allowance, free, reserved, totalFree, totalReserved, commitment };
      }
      const initial = await state();
      assert.deepEqual(initial, { balance: 10000000n, vaultBalance: 0n, allowance: 0n, free: 0n, reserved: 0n, totalFree: 0n, totalReserved: 0n, commitment: 0n });
      if (process.env.COVENANT_VERIFY_RESET === '1') {
        const saved = JSON.parse(await readFile('/tmp/covenant-e2e2-lender.json', 'utf8'));
        for (const entry of saved.operations) await assert.rejects(base.getTransactionReceipt({ hash: entry.hash }), {name:'TransactionReceiptNotFoundError'});
        assert.equal(String(await base.getBlockNumber()), saved.initialBlock);
        console.log('Reset verified: original balances, allowance, commitments and block restored. Four receipts absent.');
      } else {
        const initialBlock = String(await base.getBlockNumber());
        const operations = [];
        await page();
        await click('Connect wallet');
        await wait(`!${button('Check unsigned draft')}.disabled`);
        await draft('deposit', '3000000');
        await status('Insufficient allowance');
        assert.equal(consentDialogs, 0);
        declineLocalConsent = false;
        const cases = [
          ['approve', '5000000', 'Approval', { ...initial, allowance: 5000000n }],
          ['deposit', '3000000', 'LiquidityDeposited', { ...initial, balance: 7000000n, vaultBalance: 3000000n, free: 3000000n, totalFree: 3000000n, allowance: 2000000n }],
          ['setCommitment', '2000000', 'CommitmentSet', { ...initial, balance: 7000000n, vaultBalance: 3000000n, free: 3000000n, totalFree: 3000000n, allowance: 2000000n, commitment: 2000000n }],
          ['withdraw', '1000000', 'LiquidityWithdrawn', { ...initial, balance: 8000000n, vaultBalance: 2000000n, free: 2000000n, totalFree: 2000000n, allowance: 2000000n, commitment: 2000000n }],
        ];
        for (const [operation, amount, eventName, expected] of cases) {
          if (operation === 'withdraw') {
            const before = await state();
            await draft('withdraw', '4000000'); await status('Withdrawal exceeds free vault liquidity');
            assert.equal(consentDialogs, 3);
            assert.deepEqual(await state(), before);
          }
          await ready(operation, amount); await click('Request wallet approval'); await status('Financial outcome verified');
          const hash = await evaluate("document.querySelector('.live-envelope code').textContent");
          const receipt = await base.getTransactionReceipt({ hash });
          assert.equal(receipt.status, 'success');
          const log = receipt.logs.find(log => log.address.toLowerCase() === (operation === 'approve' ? deployment.base.token : deployment.base.vault).toLowerCase());
          const event = decodeEventLog({ abi: operation === 'approve' ? abi : lenderVaultAbi, eventName, data: log.data, topics: log.topics });
          assert.equal(event.eventName, eventName);
          const after = await state();
          assert.deepEqual(after, expected);
          operations.push({ operation, hash, block: receipt.blockNumber, event, after });
        }
        assert.equal(consentDialogs, 4);
        const json = JSON.stringify({ initialBlock, initial, operations }, (_, value) => typeof value === 'bigint' ? value.toString() : value, 2);
        await writeFile('/tmp/covenant-e2e2-lender.json', json + '\n');
        console.log(json);
      }
      process.exitCode = 0;
    } else {
    await page();
    await click('Connect wallet');
    await wait(`!${button('Check unsigned draft')}.disabled`);
    await ready();
    await click('Request wallet approval');
    await status('Rejected by wallet');
    assert.equal(await read(), 0n);
    declineLocalConsent = false;
    await ready();
    await click('Request wallet approval');
    await status('Verified allowance: 1000000');
    const hash = await evaluate("document.querySelector('.live-envelope code').textContent");
    const receipt = await base.getTransactionReceipt({ hash });
    const tx = await base.getTransaction({ hash });
    assert.equal(receipt.status, 'success');
    assert.equal(tx.from.toLowerCase(), account.toLowerCase());
    assert.equal(tx.to.toLowerCase(), deployment.base.token.toLowerCase());
    assert.equal(tx.value, 0n);
    const event = decodeEventLog({ abi, data: receipt.logs[0].data, topics: receipt.logs[0].topics });
    assert.equal(event.eventName, 'Approval');
    assert.equal(event.args.owner.toLowerCase(), account.toLowerCase());
    assert.equal(event.args.spender.toLowerCase(), deployment.base.vault.toLowerCase());
    assert.equal(event.args.amount, 1000000n);
    assert.equal(await read(), 1000000n);
    assert.equal(consentDialogs, 2);
    const report = {
      hash, receipt: { status: receipt.status, block: receipt.blockNumber, blockHash: receipt.blockHash },
      from: tx.from, token: tx.to, calldata: tx.input, value: tx.value, event: event.args,
      allowanceBefore: 0n, allowanceAfter: await read(),
    };
    const json = JSON.stringify(report, (_, value) => typeof value === 'bigint' ? value.toString() : value, 2);
    await writeFile('/tmp/covenant-e2e1-approval.json', json + '\n');
    console.log(json);
    }
  }
} finally {
  if (fixtureScript) await cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier: fixtureScript });
  ws.close();
}
