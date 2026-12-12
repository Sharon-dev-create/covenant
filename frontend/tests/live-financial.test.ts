import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeFunctionData, encodeFunctionResult } from 'viem';
import { CreditLiquidityVault, DemoToken } from '../lib/abis/live.ts';
import { financial } from '../lib/financial-deployment.ts';
import { createFinancialQueries, QueryInputError } from '../lib/financial-reads.ts';

import { loadFinancialConfiguration } from '../lib/financial-environment.ts';

const configuration = loadFinancialConfiguration({});
assert(configuration.environment === 'historical');
const financialQueries = createFinancialQueries(configuration);

test('verified cash reads use the deployed vault and token at one block', async context => {
  const account = '0x1111111111111111111111111111111111111111';
  const reads: string[] = [];
  context.mock.method(globalThis, 'fetch', async (request: string | URL | Request, init?: RequestInit) => {
    const { id, method, params } = await new Request(request, init).json();
    let result;
    if (method === 'eth_chainId') result = '0x14a34';
    else if (method === 'eth_blockNumber') result = '0x3dd0000';
    else {
      assert.equal(method, 'eth_call');
      assert.equal(params[1], '0x3dd0000');
      const [call] = params;
      if (call.to.toLowerCase() === financial.base.vault.toLowerCase()) {
        const decoded = decodeFunctionData({ abi: CreditLiquidityVault, data: call.data });
        reads.push(decoded.functionName);
        if (decoded.functionName === 'free' || decoded.functionName === 'reserved') assert.deepEqual(decoded.args, [account]);
        assert(decoded.functionName === 'free' || decoded.functionName === 'reserved' || decoded.functionName === 'totalFree' || decoded.functionName === 'totalReserved');
        result = encodeFunctionResult({ abi: CreditLiquidityVault, functionName: decoded.functionName, result: 25n });
      } else {
        assert.equal(call.to.toLowerCase(), financial.base.token.toLowerCase());
        const decoded = decodeFunctionData({ abi: DemoToken, data: call.data });
        reads.push(decoded.functionName);
        result = decoded.functionName === 'decimals'
          ? encodeFunctionResult({ abi: DemoToken, functionName: 'decimals', result: 6 })
          : encodeFunctionResult({ abi: DemoToken, functionName: 'balanceOf', result: 19n });
      }
    }
    return Response.json({ jsonrpc: '2.0', id, result });
  });
  const data = await financialQueries.cash(new URLSearchParams({ account }));
  assert.deepEqual(data.lender, { free: 25n, reserved: 25n, balance: 19n });
  assert.deepEqual(reads.sort(), ['balanceOf', 'decimals', 'free', 'reserved', 'totalFree', 'totalReserved']);
});

test('wrong chain and RPC failures reject instead of returning demo balances', async context => {
  context.mock.method(globalThis, 'fetch', async (request: string | URL | Request, init?: RequestInit) => {
    const { id, method } = await new Request(request, init).json();
    return Response.json({ jsonrpc: '2.0', id, result: method === 'eth_chainId' ? '0x1' : '0x3dd0000' });
  });
  await assert.rejects(financialQueries.cash(new URLSearchParams()), /Wrong RPC chain/);
});

test('invalid IDs fail before a contract read or preparation', async () => {
  await assert.rejects(financialQueries.agreement(new URLSearchParams({ id: 'demo-001' })), QueryInputError);
  await assert.rejects(financialQueries.prepareRepayment(new URLSearchParams({ id: 'demo-001' })), QueryInputError);
});

test('confirmed receipts define events while unknown transactions omit them', async context => {
  const hash = '0x' + 'ab'.repeat(32);
  const address = '0x1111111111111111111111111111111111111111';
  let transactionKnown = true;
  context.mock.method(globalThis, 'fetch', async (request: string | URL | Request, init?: RequestInit) => {
    const { id, method } = await new Request(request, init).json();
    let result;
    if (method === 'eth_chainId') result = '0x14a34';
    else if (method === 'eth_blockNumber') result = '0x3dd0000';
    else if (method === 'eth_getTransactionReceipt') {
      result = transactionKnown ? {
        transactionHash: hash, transactionIndex: '0x0', blockHash: '0x' + 'cd'.repeat(32), blockNumber: '0x3dd0000',
        from: address, to: address, cumulativeGasUsed: '0x0', gasUsed: '0x0', contractAddress: null,
        logs: [], logsBloom: '0x' + '00'.repeat(256), status: '0x1', type: '0x2', effectiveGasPrice: '0x1',
      } : null;
      transactionKnown = false;
    } else if (method === 'eth_getTransactionByHash') result = null;
    else throw new Error(`Unexpected RPC method ${method}`);
    return Response.json({ jsonrpc: '2.0', id, result });
  });

  const confirmed = await financialQueries.receipt(new URLSearchParams({ chain: 'base', hash }));
  assert.equal(confirmed.status, 'Confirmed');
  assert.deepEqual(confirmed.events, []);

  const unknown = await financialQueries.receipt(new URLSearchParams({ chain: 'base', hash }));
  assert.equal(unknown.status, 'Unknown transaction');
  assert.equal('events' in unknown, false);
});

test('unsigned token approval encodes the CreditLiquidityVault spender', async context => {
  context.mock.method(globalThis, 'fetch', async (request: string | URL | Request, init?: RequestInit) => {
    const { id, method } = await new Request(request, init).json();
    const values: Record<string, string> = {
      eth_chainId: '0x14a34', eth_blockNumber: '0x3dd0000', eth_getBalance: '0x0',
    };
    assert.ok(Object.hasOwn(values, method));
    return Response.json({ jsonrpc: '2.0', id, result: values[method] });
  });
  const result = await financialQueries.prepareLiquidity(new URLSearchParams({
    account: '0x1111111111111111111111111111111111111111', action: 'approve', amount: '1000000',
  }));
  const decoded = decodeFunctionData({ abi: DemoToken, data: result.data });
  assert.equal(decoded.functionName, 'approve');
  assert.equal(decoded.args?.[0].toLowerCase(), financial.base.vault.toLowerCase());
  assert.equal(decoded.args?.[1], 1000000n);
  assert.match(result.blockers[0], /native balance/);
});
