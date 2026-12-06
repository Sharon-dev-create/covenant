import assert from 'node:assert/strict';
import { test } from 'node:test';
import { walletChainStatus } from '../lib/wallet-status.ts';

test('wallet status preserves supported testnet names', () => {
  assert.equal(walletChainStatus(84532), 'Base Sepolia');
  assert.equal(walletChainStatus(1301), 'Unichain Sepolia');
});

test('wallet status identifies known and unknown unsupported chains', () => {
  assert.equal(walletChainStatus(1), 'Unsupported wallet network: Ethereum Mainnet (chain ID 1)');
  assert.equal(walletChainStatus(99999), 'Unsupported wallet network (chain ID 99999)');
  assert.equal(walletChainStatus(null), 'Unsupported wallet network (chain ID unavailable)');
  assert.equal(walletChainStatus(11155111), 'Unsupported wallet network: Ethereum Sepolia (chain ID 11155111)');
  assert.equal(walletChainStatus(5318007), 'Unsupported wallet network: Reactive Lasna (chain ID 5318007)');
});
