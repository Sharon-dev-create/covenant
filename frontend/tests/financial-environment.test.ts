import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import * as api from '../app/api/financial/route.ts';
import { chains } from '../lib/chains.ts';
import { financial } from '../lib/financial-deployment.ts';
import { createFinancialQueries } from '../lib/financial-reads.ts';
import { loadFinancialConfiguration, localEndpoints } from '../lib/financial-environment.ts';

const address = (index: number) => '0x' + index.toString(16).padStart(40, '0');
const manifest = () => ({
  environment: 'local', account: address(100),
  base: {
    chainId: chains.base.id, rpc: localEndpoints.base,
    token: address(1), market: address(2), oracle: address(3), manager: address(4),
    vault: address(5), verifier: address(6), registry: address(7), receiver: address(8),
    deploymentBlock: '4', registryBlock: '5', receiverBlock: '6',
  },
  unichain: { chainId: chains.unichain.id, rpc: localEndpoints.unichain, vault: address(9), deploymentBlock: '1' },
  lasna: { chainId: chains.lasna.id, rpc: localEndpoints.lasna, reactive: address(10), deploymentBlock: '1' },
});
const local = (value: unknown = manifest()) => loadFinancialConfiguration({
  COVENANT_FINANCIAL_ENV: 'local', COVENANT_LOCAL_MANIFEST: JSON.stringify(value),
});

test('historical deployment remains pinned and the financial API has no write route', () => {
  const original = JSON.stringify(financial, (_, value) => typeof value === 'bigint' ? String(value) : value);
  assert.equal(createHash('sha256').update(original).digest('hex'), '43b63070f77a3c10566fa084ef6e072b8b3821d37204e615271c1bc048db11ee');
  assert.deepEqual(loadFinancialConfiguration({}), { environment: 'historical', deployment: financial });
  assert.deepEqual(Object.keys(api).sort(), ['GET', 'dynamic']);
});

test('local and mocked configuration must be selected explicitly and reject historical RPC overrides', () => {
  assert.throws(() => loadFinancialConfiguration({ COVENANT_FINANCIAL_ENV: 'live' }), /Unknown/);
  assert.throws(() => loadFinancialConfiguration({ COVENANT_FINANCIAL_ENV: 'local' }), /requires a valid/);
  assert.throws(() => loadFinancialConfiguration({ COVENANT_LOCAL_MANIFEST: '{}' }), /explicit local/);
  for (const environment of ['mocked', 'local']) {
    assert.throws(() => loadFinancialConfiguration({
      COVENANT_FINANCIAL_ENV: environment, COVENANT_BASE_RPC_URL: financial.base.rpc,
    }), /forbidden/);
  }
  assert.throws(() => loadFinancialConfiguration({ COVENANT_BASE_RPC_URL: localEndpoints.base }), /reserved/);
});

test('local configuration rejects bad chain IDs, noncanonical endpoints and incomplete fields', () => {
  const value = manifest();
  assert.equal(local(value).environment, 'local');
  assert.throws(() => local({ ...value, lasna: { ...value.lasna, chainId: 1 } }), /chain ID/);
  for (const rpc of ['https://public.example', 'http://127.0.0.1:18545/', 'http://localhost:18545', 'http://127.0.0.1:18545@public.example']) {
    assert.throws(() => local({ ...value, base: { ...value.base, rpc } }), /RPC endpoint/);
  }
  assert.throws(() => local({ ...value, base: { ...value.base, deploymentBlock: '0' } }), /deployment block/);
  assert.throws(() => local({ ...value, base: { ...value.base, token: undefined } }), /address/);
});

test('local configuration rejects zero, malformed, duplicate and any historical addresses', () => {
  const value = manifest();
  for (const token of [address(0), '0x123', value.base.manager, financial.lasna.reactive.toLowerCase()]) {
    assert.throws(() => local({ ...value, base: { ...value.base, token } }), /address/);
  }
});

test('local collateral anchors are optional for reads but validated when supplied', () => {
  const value = { ...manifest(), collateralAnchor: { block: '0x1', hash: '0x' + 'a'.repeat(64), vaultCodeHash: '0x' + 'b'.repeat(64) } };
  const loaded = local(value);
  assert.equal(loaded.environment, 'local');
  assert.equal(loaded.collateralAnchor?.block, '0x1');
  for (const anchor of [
    { ...value, collateralAnchor: { ...value.collateralAnchor, block: '0x0' } },
    { ...value, collateralAnchor: { ...value.collateralAnchor, hash: '0x1234' } },
    { ...value, collateralAnchor: { ...value.collateralAnchor, vaultCodeHash: '0x1234' } },
  ]) assert.throws(() => local(anchor), /collateral anchor/);
});

test('mocked API and missing local configuration fail closed without RPC calls', async context => {
  const rpc = context.mock.method(globalThis, 'fetch', async () => { throw new Error('Unexpected RPC request'); });
  const env = { ...process.env };
  delete env.COVENANT_LOCAL_MANIFEST;
  delete env.COVENANT_BASE_RPC_URL;
  delete env.COVENANT_UNICHAIN_RPC_URL;
  delete env.COVENANT_LASNA_RPC_URL;
  const original = process.env;
  context.after(() => { process.env = original; });
  // Keep mode selection server-side even when a request tries to override it.
  for (const mode of ['mocked', 'local']) {
    process.env = { ...env, COVENANT_FINANCIAL_ENV: mode };
    const response = await api.GET(new Request('http://localhost/api/financial?query=cash&environment=historical'));
    assert.equal(response.status, 503);
    assert.equal('data' in await response.json(), false);
  }
  assert.equal(rpc.mock.callCount(), 0);
});

test('wrong chain or non-Anvil local RPC fails before contract calls', async context => {
  const config = local();
  assert(config.environment === 'local');
  let wrongChain = true;
  context.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    assert.equal(request.url, localEndpoints.base + '/');
    assert.equal(request.redirect, 'error');
    const { id, method } = await request.json();
    const responses = {
      eth_chainId: wrongChain ? '0x1' : '0x14a34', eth_blockNumber: '0x6', web3_clientVersion: 'Public client',
    };
    assert(Object.hasOwn(responses, method), `Unexpected RPC method: ${method}`);
    return Response.json({ jsonrpc: '2.0', id, result: responses[method as keyof typeof responses] });
  });
  const queries = createFinancialQueries(config);
  await assert.rejects(queries.cash(new URLSearchParams()), /Wrong RPC chain/);
  wrongChain = false;
  await assert.rejects(queries.cash(new URLSearchParams()), /not Anvil/);
});

test('historical RPC outage exposes an error and never returns fixture balances', async context => {
  const original = process.env;
  process.env = { ...original, COVENANT_FINANCIAL_ENV: 'historical' };
  delete process.env.COVENANT_LOCAL_MANIFEST;
  context.after(() => { process.env = original; });
  context.mock.method(globalThis, 'fetch', async () => { throw new Error('Synthetic RPC outage'); });
  const response = await api.GET(new Request('http://localhost/api/financial?query=cash&environment=mocked'));
  assert.equal(response.headers.get('X-Covenant-Environment'), 'historical');
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'Live testnet RPC read failed. Retry or check the RPC configuration.' });
});
