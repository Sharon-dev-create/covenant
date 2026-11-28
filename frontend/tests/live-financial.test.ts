import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeFunctionData, encodeFunctionResult } from 'viem';
import { CreditLiquidityVault, DemoToken } from '../lib/abis/live.ts';
import { financial } from '../lib/financial-deployment.ts';
import { financialQueries, QueryInputError } from '../lib/financial-reads.ts';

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
