import {
  createPublicClient, decodeEventLog, decodeFunctionResult, http, keccak256, toHex, stringToHex, parseAbi, rpcSchema,
  type Address, type Hex, type Transaction, type TransactionReceipt,
} from 'viem';
import { baseSepolia } from 'viem/chains';
import { CreditLiquidityVault, DemoToken } from './abis/live.ts';
import { type LocalFinancialConfiguration, localEndpoints } from './financial-environment.ts';
import {
  approvalTransaction, demoTokenCodeHash, lenderFixtureId, lenderVaultAbi, sameHex, type ApprovalContext, type ApprovalDraft,
  type ApprovalIntent, type ApprovalReceipt, type LenderState,
} from './approval-policy.ts';
import { requireLenderEligibility, verifyLenderAccounting } from './lender-accounting.ts';
import { observeReceipt } from './receipt-observation.ts';

const approvalEvent = parseAbi(['event Approval(address indexed owner, address indexed spender, uint256 amount)']);
const bindings = parseAbi([
  'function asset() view returns (address)', 'function manager() view returns (address)', 'function vault() view returns (address)',
]);
type ObservedTransaction = Pick<Transaction, 'hash' | 'blockHash' | 'chainId' | 'to' | 'from' | 'input' | 'value'>;

function matchesTransaction(draft: ApprovalDraft, receipt: TransactionReceipt, tx: ObservedTransaction) {
  const { transaction, context } = draft;
  return !(!sameHex(receipt.transactionHash, tx.hash) || receipt.blockHash !== tx.blockHash ||
      (tx.chainId !== undefined && tx.chainId !== context.chainId) || !tx.to || !receipt.to ||
      !sameHex(tx.to, transaction.to) || !sameHex(receipt.to, transaction.to) ||
      !sameHex(tx.from, transaction.from) || !sameHex(receipt.from, transaction.from) ||
      !sameHex(tx.input, transaction.data) || tx.value !== 0n);
}

export function reconcileApproval(
  draft: ApprovalDraft, receipt: TransactionReceipt, tx: ObservedTransaction, allowance: bigint,
): ApprovalReceipt {
  const { context } = draft;
  if (!matchesTransaction(draft, receipt, tx)) {
    return { status: 'unknown', message: 'The mined transaction does not match the prepared approval.' };
  }
  const block = receipt.blockNumber.toString();
  if (receipt.status === 'reverted') return { status: 'reverted', block };
  const events = receipt.logs.filter(log => sameHex(log.address, context.token)).flatMap(log => {
    try {
      return [decodeEventLog({ abi: approvalEvent, eventName: 'Approval', data: log.data, topics: log.topics })];
    } catch {
      return [];
    }
  });
  if (events.length !== 1 || !sameHex(events[0].args.owner, context.account) ||
      !sameHex(events[0].args.spender, context.spender) || events[0].args.amount !== BigInt(draft.amount) ||
      allowance !== BigInt(draft.amount)) {
    return { status: 'unknown', message: 'The expected Approval event and allowance could not both be verified.' };
  }
  return { status: 'confirmed', block, allowance: allowance.toString() };
}

export async function localApproval(configuration: LocalFinancialConfiguration) {
  const deployment = configuration.deployment.base;
  const anchor = configuration.approvalAnchor;
  if (!anchor || deployment.rpc !== localEndpoints.base) throw new Error('A verified local approval manifest is required.');
  const client = createPublicClient({
    chain: baseSepolia, rpcSchema: rpcSchema<[{ Method: 'eth_accounts'; Parameters: []; ReturnType: Address[] }]>(), transport: http(localEndpoints.base, { timeout: 3500, retryCount: 0, fetchOptions: { redirect: 'error' } }),
  });
  const [chainId, version, block, tokenCode, vaultCode, accounts] = await Promise.all([
    client.getChainId(), client.request({ method: 'web3_clientVersion' }),
    client.getBlock({ blockNumber: deployment.receiverBlock }),
    client.getCode({ address: deployment.token }), client.getCode({ address: deployment.vault }),
    client.request({ method: 'eth_accounts', params: [] }),
  ]);
  if (chainId !== baseSepolia.id || !version.startsWith('anvil/') ||
      !sameHex(block.hash, anchor.blockHash) || !tokenCode || keccak256(tokenCode) !== demoTokenCodeHash ||
      !vaultCode || !sameHex(keccak256(vaultCode), anchor.vaultCodeHash) ||
      !accounts.some(account => sameHex(account, configuration.account))) {
    throw new Error('The local wallet, node or deployed code does not match the fixture manifest.');
  }
  const [asset, manager, vault] = await Promise.all([
    client.readContract({ address: deployment.vault, abi: bindings, functionName: 'asset' }),
    client.readContract({ address: deployment.vault, abi: bindings, functionName: 'manager' }),
    client.readContract({ address: deployment.manager, abi: bindings, functionName: 'vault' }),
  ]);
  if (!sameHex(asset, deployment.token) || !sameHex(manager, deployment.manager) || !sameHex(vault, deployment.vault)) {
    throw new Error('Local liquidity vault bindings do not match.');
  }
  const context: ApprovalContext = {
    environment: 'local', chainId, lenderFixture: configuration.lenderFixture, account: configuration.account, token: deployment.token, spender: deployment.vault,
    anchor: { block: toHex(deployment.receiverBlock), hash: anchor.blockHash, vaultCodeHash: anchor.vaultCodeHash },
    deployment: keccak256(stringToHex(JSON.stringify(configuration, (_, value) => typeof value === 'bigint' ? value.toString() : value))),
  };
  const allowance = () => client.readContract({
    address: context.token, abi: DemoToken, functionName: 'allowance', args: [context.account, context.spender],
  });

  async function state(blockNumber: bigint): Promise<LenderState> {
    const token = { address: context.token, abi: DemoToken, blockNumber } as const;
    const vault = { address: context.spender, abi: CreditLiquidityVault, blockNumber } as const;
    const reservation = { address: context.spender, abi: lenderVaultAbi, blockNumber } as const;
    const [balance, vaultBalance, allowed, free, reserved, totalFree, totalReserved, commitment, reservationId, decimals] = await Promise.all([
      client.readContract({ ...token, functionName: 'balanceOf', args: [context.account] }),
      client.readContract({ ...token, functionName: 'balanceOf', args: [context.spender] }),
      client.readContract({ ...token, functionName: 'allowance', args: [context.account, context.spender] }),
      client.readContract({ ...vault, functionName: 'free', args: [context.account] }),
      client.readContract({ ...vault, functionName: 'reserved', args: [context.account] }),
      client.readContract({ ...vault, functionName: 'totalFree' }),
      client.readContract({ ...vault, functionName: 'totalReserved' }),
      client.readContract({ ...vault, functionName: 'commitments', args: [context.account, lenderFixtureId] }),
      client.readContract({ ...reservation, functionName: 'reservationId', args: [lenderFixtureId] }),
      client.readContract({ ...token, functionName: 'decimals' }),
    ]);
    if (decimals !== 6) throw new Error('Unexpected cMOCK decimals.');
    const [, , , status] = await client.readContract({ ...reservation, functionName: 'reservations', args: [reservationId] });
    return { balance: String(balance), vaultBalance: String(vaultBalance), allowance: String(allowed), free: String(free),
      reserved: String(reserved), totalFree: String(totalFree), totalReserved: String(totalReserved),
      commitment: String(commitment), reservation: status };
  }

  async function draft(intent: ApprovalIntent): Promise<ApprovalDraft> {
    const transaction = approvalTransaction(context, intent);
    const current = context.lenderFixture ? await state(await client.getBlockNumber()) : undefined;
    if (current) requireLenderEligibility(intent, current);
    return { ...intent, context, transaction, state: current, allowance: current?.allowance ?? (await allowance()).toString() };
  }

  async function simulate(value: ApprovalDraft) {
    const { from, to, data } = value.transaction;
    const args = { account: from, to, data, value: 0n } as const;
    const [result, gas, price, balance] = await Promise.all([
      client.call(args), client.estimateGas(args), client.getGasPrice(), client.getBalance({ address: from }),
    ]);
    if ((value.operation ?? 'approve') === 'approve' &&
        (!result.data || decodeFunctionResult({ abi: DemoToken, functionName: 'approve', data: result.data }) !== true)) {
      throw new Error('Token simulation did not return a successful approval.');
    }
    if (balance < gas * price) throw new Error('The fixture account has insufficient native gas balance.');
  }

  async function receipt(intent: ApprovalIntent, hash: Hex): Promise<ApprovalReceipt> {
    const transaction = approvalTransaction(context, intent);
    const value = { ...intent, context, transaction, allowance: '' };
    const observed = await observeReceipt(client, hash);
    if (!observed.receipt) return { status: 'pending' };
    const mined = observed.receipt;
    const block = mined.blockNumber.toString();
    try {
      const tx = await client.getTransaction({ hash });
      if (!sameHex(mined.transactionHash, hash) || !matchesTransaction(value, mined, tx)) {
        return { status: 'unexpected', block, message: 'The mined transaction differs from the prepared lender operation.' };
      }
      if (mined.status === 'reverted') return { status: 'reverted', block };
      if ((intent.operation ?? 'approve') === 'approve') {
        const result = reconcileApproval(value, mined, tx, await allowance());
        if (result.status === 'unknown') return { status: 'unexpected', block, message: result.message };
        return result;
      }
      const minedBlock = await client.getBlock({ blockNumber: mined.blockNumber });
      if (minedBlock.hash !== mined.blockHash || minedBlock.transactions.length !== 1) {
        return { status: 'unexpected', block, message: 'Cannot attribute the accounting change to a single canonical fixture transaction.' };
      }
      const [before, after] = await Promise.all([state(mined.blockNumber - 1n), state(mined.blockNumber)]);
      if (!verifyLenderAccounting(value, mined, before, after)) {
        return { status: 'unexpected', block, message: 'The expected lender event and accounting changes could not both be verified.' };
      }
      return { status: 'confirmed', block, allowance: after.allowance, state: after };
    } catch {
      return { status: 'reconciling', block };
    }
  }

  return { context, draft, simulate, receipt, state: async () => state(await client.getBlockNumber()) };
}
