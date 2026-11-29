import {
  createPublicClient, defineChain, encodeFunctionData, encodeAbiParameters, getAbiItem, hashTypedData, http,
  isAddress, isHex, keccak256, padHex, parseAbi, TransactionReceiptNotFoundError, zeroAddress, zeroHash,
} from 'viem';
import { baseSepolia, unichainSepolia } from 'viem/chains';
import { CollateralAttestationVerifier, CollateralVault, CreditLiquidityVault, DemoMarket, DemoToken, FinancialCallbackReceiver, FinancialReactive, IOmniDebtProvider, RiskSignalRegistry, TestnetCreditManager } from './abis/live.ts';
import { financial } from './financial-deployment.ts';
import { chains } from './chains.ts';

const base = createPublicClient({ chain: baseSepolia, transport: http(process.env.COVENANT_BASE_RPC_URL || financial.base.rpc, { timeout: 7500, retryCount: 0 }) });
const unichain = createPublicClient({ chain: unichainSepolia, transport: http(process.env.COVENANT_UNICHAIN_RPC_URL || financial.unichain.rpc, { timeout: 7500, retryCount: 0 }) });
const lasnaChain = defineChain({
  id: chains.lasna.id, name: chains.lasna.name,
  nativeCurrency: { name: 'Lasna REACT', symbol: 'lREACT', decimals: 18 },
  rpcUrls: { default: { http: [financial.lasna.rpc] } },
});
const lasna = createPublicClient({ chain: lasnaChain, transport: http(process.env.COVENANT_LASNA_RPC_URL || financial.lasna.rpc, { timeout: 7500, retryCount: 0 }) });
const registry = { address: financial.base.registry, abi: RiskSignalRegistry } as const;
const receiver = { address: financial.base.receiver, abi: FinancialCallbackReceiver } as const;
const reactive = { address: financial.lasna.reactive, abi: FinancialReactive } as const;
const verifier = { address: financial.base.verifier, abi: CollateralAttestationVerifier } as const;
const market = { address: financial.base.market, abi: DemoMarket } as const;
const clients = { base, unichain, lasna };
// Verified provider getter used in docs/M1B_STAGE5_FAILURE_RECOVERY_RUNBOOK.md.
const providerReserves = parseAbi(['function reserves(address account) view returns (uint256)']);

const manager = { address: financial.base.manager, abi: TestnetCreditManager } as const;
const vault = { address: financial.base.vault, abi: CreditLiquidityVault } as const;
const token = { address: financial.base.token, abi: DemoToken } as const;
const collateralVault = { address: financial.unichain.vault, abi: CollateralVault } as const;

export class QueryInputError extends Error {}

function exactHash(value: string | null, label: string) {
  if (!value || !isHex(value) || value.length !== 66 || value === zeroHash) throw new QueryInputError(`Enter a nonzero bytes32 ${label}.`);
  return value;
}

function accountAddress(value: string | null, label: string) {
  if (!value || !isAddress(value, { strict: false }) || value === zeroAddress) throw new QueryInputError(`Enter a valid ${label} address.`);
  return value;
}

function uint(value: string | null, label: string, bits = 256) {
  if (!value || !/^\d{1,78}$/.test(value)) throw new QueryInputError(`${label} must be an integer in base units.`);
  const amount = BigInt(value);
  if (amount >= (1n << BigInt(bits))) throw new QueryInputError(`${label} exceeds its on-chain range.`);
  return amount;
}

const equalAddress = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

async function checkedBlock(client: (typeof clients)[keyof typeof clients]) {
  const [id, block] = await Promise.all([client.getChainId(), client.getBlockNumber()]);
  if (id !== client.chain.id) throw new Error('Wrong RPC chain');
  return block;
}

async function cash(params: URLSearchParams) {
  const account = params.has('account') ? accountAddress(params.get('account'), 'lender') : null;
  const blockNumber = await checkedBlock(base);
  const [free, reserved, decimals, lender] = await Promise.all([
    base.readContract({ ...vault, blockNumber, functionName: 'totalFree' }),
    base.readContract({ ...vault, blockNumber, functionName: 'totalReserved' }),
    base.readContract({ ...token, blockNumber, functionName: 'decimals' }),
    account && Promise.all([
      base.readContract({ ...vault, blockNumber, functionName: 'free', args: [account] }),
      base.readContract({ ...vault, blockNumber, functionName: 'reserved', args: [account] }),
      base.readContract({ ...token, blockNumber, functionName: 'balanceOf', args: [account] }),
    ]),
  ]);
  if (decimals !== 6) throw new Error('Unexpected asset precision');
  return { blockNumber, free, reserved, lender: lender && { free: lender[0], reserved: lender[1], balance: lender[2] } };
}

async function agreement(params: URLSearchParams) {
  const id = exactHash(params.get('id'), 'agreement ID');
  const blockNumber = await checkedBlock(base);
  const [terms, state, reservationId] = await base.readContract({ ...manager, blockNumber, functionName: 'agreement', args: [id] });
  if (state === 0) return { exists: false } as const;
  const [[principal, interest, totalPayable], simulatedDebt, distressed, attested, generation, outstanding] = await Promise.all([
    base.readContract({ ...manager, blockNumber, functionName: 'debtPreview', args: [id] }),
    base.readContract({ ...market, blockNumber, functionName: 'debt', args: [terms.borrower] }),
    base.readContract({ ...market, blockNumber, functionName: 'isDistressed', args: [terms.borrower] }),
    base.readContract({ ...verifier, blockNumber, functionName: 'verify', args: [id, terms.lotId, terms.borrower, terms.collateralAmount] }),
    base.readContract({ ...registry, blockNumber, functionName: 'latestGeneration', args: [id] }),
    base.readContract({ ...registry, blockNumber, functionName: 'outstanding', args: [id] }),
  ]);
  const account = params.has('account') ? accountAddress(params.get('account'), 'payer') : null;
  const allowance = account ? await base.readContract({ ...token, blockNumber, functionName: 'allowance', args: [account, manager.address] }) : null;
  return { exists: true, id, terms, state, reservationId, blockNumber, principal, interest, totalPayable, allowance, simulatedDebt, distressed, attested, generation, outstanding } as const;
}

async function collateral(params: URLSearchParams) {
  const id = params.has('id') ? exactHash(params.get('id'), 'agreement ID') : null;
  const blockNumber = await checkedBlock(unichain);
  const totalLocked = await unichain.readContract({ ...collateralVault, blockNumber, functionName: 'totalLocked' });
  if (!id) return { totalLocked, blockNumber, position: null };
  const [lot, boundBorrower, boundAmount] = await Promise.all([
    unichain.readContract({ ...collateralVault, blockNumber, functionName: 'positionId', args: [id] }),
    unichain.readContract({ ...collateralVault, blockNumber, functionName: 'borrowers', args: [id] }),
    unichain.readContract({ ...collateralVault, blockNumber, functionName: 'lockAmounts', args: [id] }),
  ]);
  const [borrower, agreementId, amount, state] = await unichain.readContract({ ...collateralVault, blockNumber, functionName: 'positions', args: [lot] });
  return { totalLocked, blockNumber, position: { lot, boundBorrower, boundAmount, borrower, agreementId, amount, state } };
}

const eventGroups = {
  base: [
    { address: manager.address, floor: financial.base.deploymentBlock, events: [
      getAbiItem({ abi: TestnetCreditManager, name: 'AgreementRegistered' }),
      getAbiItem({ abi: TestnetCreditManager, name: 'AgreementActivated' }),
      getAbiItem({ abi: TestnetCreditManager, name: 'DrawExecuted' }),
      getAbiItem({ abi: TestnetCreditManager, name: 'DebtRepaid' }),
    ] },
    { address: vault.address, floor: financial.base.deploymentBlock, events: [
      getAbiItem({ abi: CreditLiquidityVault, name: 'LiquidityDeposited' }),
      getAbiItem({ abi: CreditLiquidityVault, name: 'LiquidityWithdrawn' }),
    ] },
    { address: registry.address, floor: financial.base.registryBlock, events: [
      getAbiItem({ abi: RiskSignalRegistry, name: 'RiskSignaled' }),
      getAbiItem({ abi: RiskSignalRegistry, name: 'RiskSignalRetired' }),
    ] },
    { address: receiver.address, floor: financial.base.receiverBlock, events: [
      getAbiItem({ abi: FinancialCallbackReceiver, name: 'Disposition' }),
      getAbiItem({ abi: FinancialCallbackReceiver, name: 'Duplicate' }),
    ] },
  ],
  lasna: [{ address: reactive.address, floor: financial.lasna.deploymentBlock, events: [
    getAbiItem({ abi: FinancialReactive, name: 'FinancialSignalObserved' }),
    getAbiItem({ abi: FinancialReactive, name: 'FinancialCallbackRequested' }),
    getAbiItem({ abi: FinancialReactive, name: 'FinancialSignalDuplicate' }),
  ] }],
  unichain: [{ address: collateralVault.address, floor: financial.unichain.deploymentBlock, events: [getAbiItem({ abi: CollateralVault, name: 'CollateralLocked' })] }],
} as const;

async function recent(chain: keyof typeof clients) {
  const client = clients[chain];
  const toBlock = await checkedBlock(client);
  const floor = financial[chain].deploymentBlock;
  const fromBlock = toBlock - 999n > floor ? toBlock - 999n : floor;
  if (toBlock < floor) throw new Error('RPC head precedes deployment');
  const logs = (await Promise.all(eventGroups[chain].map(({ address, events, floor }) =>
    toBlock < floor ? [] : client.getLogs({ address, events, fromBlock: fromBlock > floor ? fromBlock : floor, toBlock, strict: true }),
  ))).flat();
  logs.sort((a, b) => a.blockNumber === b.blockNumber ? b.logIndex - a.logIndex : a.blockNumber > b.blockNumber ? -1 : 1);
  return { fromBlock, toBlock, events: logs.slice(0, 30).map(log => ({
    name: log.eventName, blockNumber: log.blockNumber, hash: log.transactionHash, index: log.logIndex, args: log.args as Record<string, string | bigint | number>,
  })) };
}

async function activity() {
  const [baseEvents, custodyEvents, reactiveEvents] = await Promise.allSettled([recent('base'), recent('unichain'), recent('lasna')]);
  const value = <T>(result: PromiseSettledResult<T>) => result.status === 'fulfilled' ? result.value : null;
  return { base: value(baseEvents), unichain: value(custodyEvents), lasna: value(reactiveEvents) };
}

async function readiness() {
  const [origin, orchestration] = await Promise.allSettled([
    (async () => {
      const blockNumber = await checkedBlock(base);
      const [registryManager, registryMarket, receiverManager, receiverRegistry, receiverReactive, provider, balance, paused] = await Promise.all([
        base.readContract({ ...registry, blockNumber, functionName: 'manager' }),
        base.readContract({ ...registry, blockNumber, functionName: 'market' }),
        base.readContract({ ...receiver, blockNumber, functionName: 'manager' }),
        base.readContract({ ...receiver, blockNumber, functionName: 'registry' }),
        base.readContract({ ...receiver, blockNumber, functionName: 'reactive' }),
        base.readContract({ ...receiver, blockNumber, functionName: '_SERVICE_PROVIDER' }),
        base.getBalance({ address: receiver.address, blockNumber }),
        base.readContract({ ...verifier, blockNumber, functionName: 'paused' }),
      ]);
      const [debt, reserves] = await Promise.all([
        base.readContract({ address: provider, abi: IOmniDebtProvider, blockNumber, functionName: 'debt', args: [receiver.address] }).catch(() => null),
        base.readContract({ address: provider, abi: providerReserves, blockNumber, functionName: 'reserves', args: [receiver.address] }).catch(() => null),
      ]);
      return { blockNumber, balance, reserves, debt, paused, bindingsMatch: equalAddress(registryManager, manager.address) &&
        equalAddress(registryMarket, market.address) && equalAddress(receiverManager, manager.address) &&
        equalAddress(receiverRegistry, registry.address) && equalAddress(receiverReactive, reactive.address) };
    })(),
    (async () => {
      const blockNumber = await checkedBlock(lasna);
      const [active, callbackGas, routeRegistry, routeManager, routeReceiver, provider, balance] = await Promise.all([
        lasna.readContract({ ...reactive, blockNumber, functionName: 'active' }),
        lasna.readContract({ ...reactive, blockNumber, functionName: 'callbackGas' }),
        lasna.readContract({ ...reactive, blockNumber, functionName: 'registry' }),
        lasna.readContract({ ...reactive, blockNumber, functionName: 'manager' }),
        lasna.readContract({ ...reactive, blockNumber, functionName: 'receiver' }),
        lasna.readContract({ ...reactive, blockNumber, functionName: '_SERVICE_PROVIDER' }),
        lasna.getBalance({ address: reactive.address, blockNumber }),
      ]);
      const [debt, reserves] = await Promise.all([
        lasna.readContract({ address: provider, abi: IOmniDebtProvider, blockNumber, functionName: 'debt', args: [reactive.address] }).catch(() => null),
        lasna.readContract({ address: provider, abi: providerReserves, blockNumber, functionName: 'reserves', args: [reactive.address] }).catch(() => null),
      ]);
      return { blockNumber, active, callbackGas, balance, reserves, debt, bindingsMatch: equalAddress(routeRegistry, registry.address) &&
        equalAddress(routeManager, manager.address) && equalAddress(routeReceiver, receiver.address) };
    })(),
  ]);
  return { base: origin.status === 'fulfilled' ? origin.value : null, lasna: orchestration.status === 'fulfilled' ? orchestration.value : null };
}

async function trigger(params: URLSearchParams) {
  const id = exactHash(params.get('id'), 'trigger ID');
  const [request, disposition] = await Promise.allSettled([
    (async () => {
      const blockNumber = await checkedBlock(lasna);
      const [agreementId, generation, retryAfter, attempts, sourceIdentity] = await lasna.readContract({ ...reactive, blockNumber, functionName: 'requests', args: [id] });
      return { blockNumber, agreementId, generation, retryAfter, attempts, sourceIdentity };
    })(),
    (async () => {
      const blockNumber = await checkedBlock(base);
      const [outcome, operationId] = await base.readContract({ ...receiver, blockNumber, functionName: 'records', args: [id] });
      return { blockNumber, outcome, operationId };
    })(),
  ]);
  return { request: request.status === 'fulfilled' ? request.value : null, disposition: disposition.status === 'fulfilled' ? disposition.value : null };
}

async function receipt(params: URLSearchParams) {
  const hash = exactHash(params.get('hash'), 'transaction hash');
  const key = params.get('chain');
  if (key !== 'base' && key !== 'unichain' && key !== 'lasna') throw new QueryInputError('Choose a supported testnet.');
  const client = clients[key];
  await checkedBlock(client);
  try {
    const receipt = await client.getTransactionReceipt({ hash });
    return { status: receipt.status === 'success' ? 'Confirmed' : 'Reverted', block: receipt.blockNumber };
  } catch (error) {
    if (error instanceof TransactionReceiptNotFoundError) return { status: 'No receipt found', block: null };
    throw error;
  }
}

const registerAbi = getAbiItem({ abi: TestnetCreditManager, name: 'register' });
const termsFields = registerAbi.inputs[0].components;
const signingDomain = { name: 'Covenant', version: '3', chainId: baseSepolia.id, verifyingContract: manager.address } as const;

async function signingDraft(params: URLSearchParams) {
  const borrower = accountAddress(params.get('borrower'), 'borrower');
  const lender = accountAddress(params.get('lender'), 'lender');
  const ltv = uint(params.get('ltvBps'), 'LTV', 16);
  const message = {
    borrower, lender, collateralVault: collateralVault.address, collateralChainId: BigInt(unichainSepolia.id), lotId: zeroHash,
    collateralAmount: uint(params.get('collateralAmount'), 'Collateral'),
    market: financial.base.market, debtor: borrower, policy: padHex('0x01', { size: 32 }),
    cap: uint(params.get('cap'), 'Commitment'),
    autonomousRepayment: uint(params.get('autonomousRepayment'), 'Authorized repayment'),
    maxHealth: uint(params.get('maxHealth'), 'Health threshold'),
    borrowerNonce: uint(params.get('borrowerNonce'), 'Borrower nonce'),
    lenderNonce: uint(params.get('lenderNonce'), 'Lender nonce'),
    consentDeadline: uint(params.get('consentDeadline'), 'Consent deadline', 64),
    drawDeadline: uint(params.get('drawDeadline'), 'Draw deadline', 64),
    maturity: uint(params.get('maturity'), 'Maturity', 64),
    grace: uint(params.get('grace'), 'Grace period', 64),
    ltvBps: Number(ltv),
  } as const;
  const blockNumber = await checkedBlock(base);
  const { timestamp } = await base.getBlock({ blockNumber });
  if (message.cap === 0n || message.cap > 300_000_000n || message.autonomousRepayment === 0n ||
      message.autonomousRepayment > message.cap || message.collateralAmount === 0n || message.maxHealth === 0n ||
      !ltv || ltv > 5000n || message.consentDeadline <= timestamp || message.drawDeadline <= timestamp ||
      message.maturity <= message.drawDeadline || message.maturity - message.drawDeadline > 31_536_000n) {
    throw new QueryInputError('Terms are outside the deployed limits or deadlines. Check the commitment, LTV and dates.');
  }
  const [id, digest, borrowerUsed, lenderUsed] = await Promise.all([
    base.readContract({ ...manager, blockNumber, functionName: 'agreementId', args: [message] }),
    base.readContract({ ...manager, blockNumber, functionName: 'digest', args: [message] }),
    base.readContract({ ...manager, blockNumber, functionName: 'usedBorrowerNonce', args: [borrower, message.borrowerNonce] }),
    base.readContract({ ...manager, blockNumber, functionName: 'usedLenderNonce', args: [lender, message.lenderNonce] }),
  ]);
  if (borrowerUsed || lenderUsed) throw new QueryInputError('A borrower or lender nonce has already been consumed.');
  const types = {
    EIP712Domain: [
      { name: 'name', type: 'string' }, { name: 'version', type: 'string' },
      { name: 'chainId', type: 'uint256' }, { name: 'verifyingContract', type: 'address' },
    ],
    Terms: termsFields,
  } as const;
  const typedData = { domain: signingDomain, primaryType: 'Terms', types, message } as const;
  if (hashTypedData({ ...typedData, types: { Terms: termsFields } }) !== digest) throw new Error('Signing digest differs from the manager');
  const lotId = keccak256(encodeAbiParameters(
    [{ type: 'string' }, { type: 'uint256' }, { type: 'address' }, { type: 'bytes32' }],
    ['LOT_V1', message.collateralChainId, message.collateralVault, id],
  ));
  return { typedData, id, digest, lotId };
}

async function prepareCollateral(params: URLSearchParams) {
  const id = exactHash(params.get('id'), 'agreement ID');
  const account = accountAddress(params.get('account'), 'borrower');
  const { position } = await collateral(params);
  if (!position || position.state !== 0 || position.boundAmount === 0n || !equalAddress(position.boundBorrower, account)) {
    throw new QueryInputError('A matching binder authorization and an unused lot are required.');
  }
  return { chainId: unichainSepolia.id, from: account, to: collateralVault.address, value: position.boundAmount, data: encodeFunctionData({ ...collateralVault, functionName: 'lock', args: [id] }) };
}

async function prepareRepayment(params: URLSearchParams) {
  const id = exactHash(params.get('id'), 'agreement ID');
  const account = accountAddress(params.get('account'), 'payer');
  const amount = uint(params.get('amount'), 'Repayment amount');
  const nonce = uint(params.get('nonce'), 'Payment nonce');
  const debt = await agreement(params);
  if (!debt.exists || (debt.state !== 4 && debt.state !== 5) || amount === 0n || amount > debt.totalPayable) {
    throw new QueryInputError('Repayment requires drawn or defaulted debt and an amount no greater than the current total payable.');
  }
  return { chainId: baseSepolia.id, from: account, to: manager.address, value: 0n, data: encodeFunctionData({ ...manager, functionName: 'repay', args: [id, amount, nonce] }) };
}

export const financialQueries = { cash, agreement, collateral, activity, readiness, trigger, receipt, signingDraft, prepareCollateral, prepareRepayment };
type JsonShape<T> = T extends bigint ? string : T extends object ? { [K in keyof T]: JsonShape<T[K]> } : T;
export type FinancialResponses = { [Q in keyof typeof financialQueries]: JsonShape<Awaited<ReturnType<(typeof financialQueries)[Q]>>> };
