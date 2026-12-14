import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rename, rmdir, unlink, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { createInterface } from 'node:readline';
import { setTimeout as delay } from 'node:timers/promises';
import { encodeDeployData, encodeFunctionData, getContractAddress, keccak256, toHex } from 'viem';
import { localApprovalOrigin } from '../lib/approval-policy.ts';
import { chains } from '../lib/chains.ts';
import { loadFinancialConfiguration, localEndpoints } from '../lib/financial-environment.ts';

const mode = process.argv[2];
const fullFixture = process.argv[3] === 'full';
const agreementFixture = process.argv[3] === 'agreement' || fullFixture;
const lenderFixture = process.argv[3] === 'lender' || agreementFixture;
if (!['verify', 'start'].includes(mode)) throw new Error('Specify start or verify.');
const manifestPath = '/tmp/covenant-e2e-0-local.json';
const genesisTimestamp = 1780000000;
const keys = Object.keys(localEndpoints);
const children = [];
const system = '0x8888888888888888888888888888888888888888';
const proxy = '0x476F44b11F5C942c58f4c8E3d0300E5710743585';

function stop() {
  for (const child of children) child.kill('SIGTERM');
}

async function assertPortFree(key) {
  const port = Number(new URL(localEndpoints[key]).port);
  await new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen({ host: '127.0.0.1', port, exclusive: true }, () => server.close(resolve));
  });
}

async function rpc(key, method, params = []) {
  if (!Object.hasOwn(localEndpoints, key)) throw new Error('Unknown local RPC target.');
  const response = await fetch(localEndpoints[key], {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(2500),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  const message = await response.json();
  if (!response.ok || message.error || !Object.hasOwn(message, 'result')) throw new Error(`${key}: ${method} failed`);
  return message.result;
}

async function identity(key, fresh = false) {
  const [id, version, genesis, head] = await Promise.all([
    rpc(key, 'eth_chainId'), rpc(key, 'web3_clientVersion'),
    rpc(key, 'eth_getBlockByNumber', ['0x0', false]), rpc(key, 'eth_blockNumber'),
  ]);
  if (Number(id) !== chains[key].id || !version.startsWith('anvil/') ||
      Number(genesis.timestamp) !== genesisTimestamp ||
      (fresh && head !== '0x0')) throw new Error(`${key}: unexpected local node identity`);
}

async function launch(key) {
  const endpoint = new URL(localEndpoints[key]);
  const child = spawn('anvil', [
    '--host', endpoint.hostname, '--port', endpoint.port, '--chain-id', String(chains[key].id),
    '--allow-origin', localApprovalOrigin, '--accounts', '10', '--timestamp', String(genesisTimestamp), '--quiet',
  ], { env: { PATH: process.env.PATH }, stdio: ['ignore', 'ignore', 'inherit'] });
  children.push(child);
  let failure;
  child.once('error', error => { failure = error; });
  for (let attempt = 0; attempt < 40; attempt++) {
    if (failure) throw failure;
    if (child.exitCode !== null || child.signalCode !== null) throw new Error(`${key}: Anvil exited`);
    try {
      await identity(key, true);
      return;
    } catch (error) {
      if (!(error instanceof TypeError)) throw error;
      await delay(100);
    }
  }
  throw new Error(`${key}: Anvil startup timed out`);
}

async function artifact(name, source = name + '.sol') {
  return JSON.parse(await readFile(new URL(`../../out/${source}/${name}.json`, import.meta.url), 'utf8'));
}

async function send(key, transaction) {
  // Writes are reachable only after starting all three fresh, non-forked child nodes.
  await identity(key);
  const hash = await rpc(key, 'eth_sendTransaction', [transaction]);
  for (let attempt = 0; attempt < 40; attempt++) {
    const receipt = await rpc(key, 'eth_getTransactionReceipt', [hash]);
    if (receipt) {
      if (receipt.status !== '0x1') throw new Error(`${key}: fixture transaction reverted`);
      return receipt;
    }
    await delay(100);
  }
  throw new Error(`${key}: fixture receipt timed out`);
}

async function deploy(key, from, name, args = []) {
  const { abi, bytecode } = await artifact(name);
  const receipt = await send(key, { from, data: encodeDeployData({ abi, bytecode: bytecode.object, args }) });
  return { address: receipt.contractAddress, block: BigInt(receipt.blockNumber).toString() };
}

async function installFixture(key, address, name, source) {
  await identity(key);
  const { deployedBytecode } = await artifact(name, source);
  await rpc(key, 'anvil_setCode', [address, deployedBytecode.object]);
}

async function verifyCode(configuration) {
  for (const key of keys) {
    await identity(key);
    const deployment = configuration.deployment[key];
    const head = BigInt(await rpc(key, 'eth_blockNumber'));
    for (const [name, value] of Object.entries(deployment)) {
      if (typeof value === 'bigint' && value > head) throw new Error(`${key}: head precedes ${name}`);
      if (name !== 'rpc' && typeof value === 'string' && await rpc(key, 'eth_getCode', [value, 'latest']) === '0x') {
        throw new Error(`${key}: no bytecode for ${name}`);
      }
    }
  }
}

function configuration(manifest) {
  const result = loadFinancialConfiguration({ COVENANT_FINANCIAL_ENV: 'local', COVENANT_LOCAL_MANIFEST: manifest });
  if (result.environment !== 'local') throw new Error('Local configuration required.');
  return result;
}

async function setup() {
  await Promise.all(keys.map(assertPortFree));
  for (const key of keys) await launch(key);
  for (const key of keys) await identity(key, true);
  const accounts = await rpc('base', 'eth_accounts');
  const [operator, binder, relay, borrower, lender, ...attestors] = accounts;
  if (new Set(accounts).size !== 10) throw new Error('Expected ten distinct disposable development accounts.');
  const custody = await deploy('unichain', binder, 'CollateralVault', [binder]);
  const token = await deploy('base', operator, 'DemoToken', [operator]);
  const market = await deploy('base', operator, 'DemoMarket', [token.address, operator]);
  const oracle = await deploy('base', operator, 'DemoOracle', [operator]);
  const nonce = BigInt(await rpc('base', 'eth_getTransactionCount', [operator, 'latest']));
  const predictedFactory = getContractAddress({ from: operator, nonce: nonce + 2n });
  const manager = getContractAddress({ from: predictedFactory, nonce: 1n });
  const vault = getContractAddress({ from: predictedFactory, nonce: 2n });
  const verifier = await deploy('base', operator, 'CollateralAttestationVerifier', [custody.address, manager, operator, operator, attestors.slice(0, 4)]);
  const adapter = await deploy('base', operator, 'DemoAdapter', [token.address, market.address, manager]);
  const factory = await deploy('base', operator, 'TestnetCreditFactory', [token.address, verifier.address, oracle.address, adapter.address]);
  if (factory.address.toLowerCase() !== predictedFactory.toLowerCase()) throw new Error('Unexpected factory address.');
  const registry = await deploy('base', operator, 'RiskSignalRegistry', [manager, market.address]);
  await installFixture('lasna', system, 'MockOmniSystem', 'Transport.t.sol');
  await installFixture('base', proxy, 'M3DProxy', 'M3DFinancialCallback.t.sol');
  const reactive = await deploy('lasna', relay, 'FinancialReactive', [relay]);
  const receiver = await deploy('base', operator, 'FinancialCallbackReceiver', [reactive.address, manager, registry.address]);
  const reactiveAbi = (await artifact('FinancialReactive')).abi;
  await send('lasna', { from: relay, to: reactive.address,
    data: encodeFunctionData({ abi: reactiveAbi, functionName: 'configure', args: [registry.address, manager, receiver.address, 2_000_000n] }),
  });

  const chain = key => ({ chainId: chains[key].id, rpc: localEndpoints[key] });
  if (lenderFixture) {
    const { abi } = await artifact('DemoToken');
    await send('base', { from: operator, to: token.address,
      data: encodeFunctionData({abi, functionName: 'mint', args: [lender, 10_000_000n]}) });
  }
  if (agreementFixture) {
    const tokenAbi = (await artifact('DemoToken')).abi;
    await send('base', { from: operator, to: token.address,
      data: encodeFunctionData({abi: tokenAbi, functionName: 'mint', args: [borrower, 5_000_000n]}) });
    if (!fullFixture) {
      const vaultAbi = (await artifact('CreditLiquidityVault')).abi;
      await send('base', { from: lender, to: token.address, data: encodeFunctionData({ abi: tokenAbi, functionName: 'approve', args: [vault, 3_000_000n] }) });
      await send('base', { from: lender, to: vault, data: encodeFunctionData({ abi: vaultAbi, functionName: 'deposit', args: [3_000_000n] }) });
    }
  }
  const manifest = JSON.stringify({
    environment: 'local', account: lenderFixture ? lender : borrower,
    ...(lenderFixture ? { lenderFixture: true } : {}),
    ...(agreementFixture ? { reporterFixture: true, borrowerFixture: true } : {}),
    ...(agreementFixture ? { agreementFixture: { managerCodeHash: keccak256(await rpc('base', 'eth_getCode', [manager, 'latest'])) } } : {}),
    approvalAnchor: {
      blockHash: (await rpc('base', 'eth_getBlockByNumber', [toHex(BigInt(receiver.block)), false])).hash,
      vaultCodeHash: keccak256(await rpc('base', 'eth_getCode', [vault, 'latest'])),
    },
    collateralAnchor: {
      block: toHex(BigInt(custody.block)),
      hash: (await rpc('unichain', 'eth_getBlockByNumber', [toHex(BigInt(custody.block)), false])).hash,
      vaultCodeHash: keccak256(await rpc('unichain', 'eth_getCode', [custody.address, 'latest'])),
    },
    base: { ...chain('base'), token: token.address, market: market.address, oracle: oracle.address,
      manager, vault, verifier: verifier.address, registry: registry.address, receiver: receiver.address,
      deploymentBlock: factory.block, registryBlock: registry.block, receiverBlock: receiver.block },
    unichain: { ...chain('unichain'), vault: custody.address, deploymentBlock: custody.block },
    lasna: { ...chain('lasna'), reactive: reactive.address, deploymentBlock: reactive.block },
    roles: { operator, binder, relay, borrower, lender, attestors: attestors.slice(0, 4) },
  }, null, 2) + '\n';
  const configured = configuration(manifest);
  await verifyCode(configured);
  return { manifest, configured };
}

async function snapshot() {
  return Promise.all(keys.map(async key => {
    await identity(key);
    return { id: await rpc(key, 'evm_snapshot'), head: await rpc(key, 'eth_blockNumber') };
  }));
}

async function reset(snapshots) {
  for (const [index, key] of keys.entries()) {
    const { id, head } = snapshots[index];
    await identity(key);
    if (!await rpc(key, 'evm_revert', [id]) || await rpc(key, 'eth_blockNumber') !== head) {
      throw new Error(`${key}: local reset failed; retire all fixtures and restart`);
    }
  }
  return snapshot();
}

async function run() {
  if (mode === 'verify') {
    await verifyCode(configuration(await readFile(manifestPath, 'utf8')));
    console.log('Verified local node identities and deployment bytecode on all three chains.');
    return;
  }
  const { manifest, configured } = await setup();
  let snapshots = await snapshot();
  for (const key of keys) await rpc(key, 'anvil_mine', ['0x1']);
  snapshots = await reset(snapshots);
  await verifyCode(configured);
  const directory = await mkdtemp('/tmp/covenant-e2e-0-manifest-');
  const pending = directory + '/manifest.json';
  try {
    await writeFile(pending, manifest, { mode: 0o600, flag: 'wx' });
    await rename(pending, manifestPath);
  } finally {
    await unlink(pending).catch(error => { if (error.code !== 'ENOENT') throw error; });
    await rmdir(directory);
  }
  console.log(`Verified deployed fixtures and snapshot reset on all three chains. Manifest: ${manifestPath}`);
  const commands = createInterface({ input: process.stdin, output: process.stdout });
  console.log('Enter reset to restore the deployment snapshots, or quit to shut down.');
  for await (const command of commands) {
    if (command.trim() === 'quit') break;
    if (command.trim() === 'reset') {
      snapshots = await reset(snapshots);
      await verifyCode(configured);
      console.log('Restored and verified all three deployment snapshots.');
    }
  }
  commands.close();
}

for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { stop(); process.exit(0); });
try {
  await run();
} finally {
  stop();
}
