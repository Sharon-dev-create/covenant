import {
  createPublicClient, defineChain, decodeEventLog, encodeFunctionData, encodeAbiParameters, getAbiItem, http,
  isAddress, isHex, keccak256, padHex, parseAbi, zeroAddress, zeroHash, type Address, type Hex,
} from 'viem';
import { baseSepolia, unichainSepolia } from 'viem/chains';
import { CollateralAttestationVerifier, CollateralVault, CreditLiquidityVault, DemoMarket, DemoOracle, DemoToken, FinancialCallbackReceiver, FinancialReactive, IOmniDebtProvider, RiskSignalRegistry, TestnetCreditManager } from './abis/live.ts';
import { loadFinancialConfiguration } from './financial-environment.ts';
import { chains } from './chains.ts';
import { classifyReceipt } from './financial-activity.ts';
import { lenderFixtureId, lenderVaultAbi } from './approval-policy.ts';
import { observeReceipt } from './receipt-observation.ts';
import { localApproval } from './local-approval.ts';
import { sameHex } from './approval-policy.ts';
import { deriveAgreement } from './financial-signing.ts';

export class QueryInputError extends Error {}

export function createFinancialQueries(configuration: Exclude<ReturnType<typeof loadFinancialConfiguration>, { environment: 'mocked' }>) {
  const financial = configuration.deployment;
  const options = {
    timeout: 7500, retryCount: 0,
    fetchOptions: configuration.environment === 'local' ? { redirect: 'error' as const } : undefined,
  };
  const base = createPublicClient({ chain: baseSepolia, transport: http(financial.base.rpc, options) });
  const unichain = createPublicClient({ chain: unichainSepolia, transport: http(financial.unichain.rpc, options) });
  const lasnaChain = defineChain({
    id: chains.lasna.id, name: chains.lasna.name,
    nativeCurrency: { name: 'Lasna REACT', symbol: 'lREACT', decimals: 18 },
    rpcUrls: { default: { http: [financial.lasna.rpc] } },
  });
  const lasna = createPublicClient({ chain: lasnaChain, transport: http(financial.lasna.rpc, options) });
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
  const oracle = { address: financial.base.oracle, abi: DemoOracle } as const;
  const collateralVault = { address: financial.unichain.vault, abi: CollateralVault } as const;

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
    if (configuration.environment === 'local') {
      const version = await client.request({ method: 'web3_clientVersion' });
      if (!version.startsWith('anvil/')) throw new Error('Local RPC is not Anvil');
    }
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
    const [allowance, walletBalance] = account ? await Promise.all([
      base.readContract({ ...token, blockNumber, functionName: 'allowance', args: [account, vault.address] }),
      base.readContract({ ...token, blockNumber, functionName: 'balanceOf', args: [account] }),
    ]) : [null, null];
    const [{ timestamp }, [valuation, updatedAt], maxAge, limit, created, commitment, lenderFree, lenderReserved] = await Promise.all([
      base.getBlock({ blockNumber }),
      base.readContract({ ...oracle, blockNumber, functionName: 'valueUSDC', args: [terms.collateralAmount] }),
      base.readContract({ ...manager, blockNumber, functionName: 'MAX_PRICE_AGE' }),
      base.readContract({ ...manager, blockNumber, functionName: 'DEMO_LIFETIME_LIMIT' }),
      base.readContract({ ...manager, blockNumber, functionName: 'lifetimePrincipalCreated' }),
      base.readContract({ ...vault, blockNumber, functionName: 'commitments', args: [terms.lender, id] }),
      base.readContract({ ...vault, blockNumber, functionName: 'free', args: [terms.lender] }),
      base.readContract({ ...vault, blockNumber, functionName: 'reserved', args: [terms.lender] }),
    ]);
    const priceFresh = valuation > 0n && updatedAt > 0n && timestamp >= updatedAt && timestamp - updatedAt <= maxAge;
    const activationReady = state === 1 && attested && timestamp < terms.drawDeadline && priceFresh &&
      terms.cap <= valuation * BigInt(terms.ltvBps) / 10000n && commitment >= terms.cap && lenderFree >= terms.cap;
    let authorization;
    if (configuration.environment === 'local' && configuration.agreementFixture &&
        sameHex(terms.borrower, configuration.agreementFixture.borrower) && sameHex(terms.lender, configuration.agreementFixture.lender)) {
      const approved = await localApproval(configuration);
      const code = await base.getCode({ address: manager.address, blockNumber });
      if (!code || !sameHex(keccak256(code), configuration.agreementFixture.managerCodeHash)) throw new Error('Local manager code does not match the fixture.');
      authorization = { ...approved.context, manager: manager.address, managerCodeHash: configuration.agreementFixture.managerCodeHash,
        borrower: configuration.agreementFixture.borrower, lender: configuration.agreementFixture.lender, market: market.address,
        collateralVault: collateralVault.address,
        borrowerFixture: configuration.borrowerFixture === true,
        ...(configuration.environment === 'local' ? { registry: registry.address, reactive: reactive.address, receiver: receiver.address } : {}),
        ...(configuration.reporterFixture ? { reporter: configuration.reporterFixture } : {}),
        ...(configuration.collateralAnchor ? { collateralAnchor: configuration.collateralAnchor } : {}) };
    }
    return { exists: true, id, terms, state, reservationId, blockNumber, principal, interest, totalPayable, allowance, walletBalance, simulatedDebt,
      distressed, attested, generation, outstanding, timestamp, valuation, updatedAt, priceFresh, activationReady,
      commitment, lenderFree, lenderReserved, lifetimeCapacity: limit - created, authorization } as const;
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
        { type: 'event', name: 'AgreementClosed', inputs: [{ name: 'agreementId', type: 'bytes32', indexed: true }] } as const,
        { type: 'event', name: 'InterestAccrued', inputs: [{ name: 'agreementId', type: 'bytes32', indexed: true }, { name: 'amount', type: 'uint256', indexed: false }, { name: 'remainder', type: 'uint256', indexed: false }] } as const,
      ] },
      { address: vault.address, floor: financial.base.deploymentBlock, events: [
        getAbiItem({ abi: CreditLiquidityVault, name: 'LiquidityDeposited' }),
        getAbiItem({ abi: CreditLiquidityVault, name: 'LiquidityWithdrawn' }),
        { type: 'event', name: 'RepaymentCredited', inputs: [{ name: 'reservationId', type: 'bytes32', indexed: true }, { name: 'paymentId', type: 'bytes32', indexed: true }, { name: 'lender', type: 'address', indexed: true }, { name: 'payer', type: 'address', indexed: false }, { name: 'amount', type: 'uint256', indexed: false }] } as const,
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
    const observation = await observeReceipt(client, hash);
    if (!('receipt' in observation) || !observation.receipt) return observation;
    const { receipt } = observation;
    const events = receipt.logs.flatMap(log => {
      const group = eventGroups[key].find(item => equalAddress(log.address, item.address));
      if (!group) return [];
      try {
        const decoded = decodeEventLog({ abi: group.events, data: log.data, topics: log.topics });
        return [{ name: decoded.eventName, args: decoded.args as Record<string, string | bigint | number> }];
      } catch { return []; }
    });
    const count = (name: string) => events.filter(event => event.name === name).length;
    const classification = classifyReceipt({
      receipt: receipt.status, draws: count('DrawExecuted'), dispositions: count('Disposition'), duplicates: count('Duplicate'),
    });
    return { status: receipt.status === 'success' ? 'Confirmed' : 'Reverted', block: receipt.blockNumber, classification, events };
  }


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
        !ltv || ltv > 5000n || message.consentDeadline < timestamp || message.drawDeadline <= timestamp ||
        message.maturity <= message.drawDeadline || message.maturity - message.drawDeadline > 31_536_000n) {
      throw new QueryInputError('Terms are outside the deployed limits or deadlines. Check the commitment, LTV and dates.');
    }
    const [id, digest, termsHash, borrowerUsed, lenderUsed] = await Promise.all([
      base.readContract({ ...manager, blockNumber, functionName: 'agreementId', args: [message] }),
      base.readContract({ ...manager, blockNumber, functionName: 'digest', args: [message] }),
      base.readContract({ ...manager, blockNumber, functionName: 'termsHash', args: [message] }),
      base.readContract({ ...manager, blockNumber, functionName: 'usedBorrowerNonce', args: [borrower, message.borrowerNonce] }),
      base.readContract({ ...manager, blockNumber, functionName: 'usedLenderNonce', args: [lender, message.lenderNonce] }),
    ]);
    if (borrowerUsed || lenderUsed) throw new QueryInputError('A borrower or lender nonce has already been consumed.');
    const derived = deriveAgreement(message, baseSepolia.id, manager.address);
    if (derived.digest !== digest || derived.id !== id || derived.termsHash !== termsHash) {
      throw new Error('Signing payload differs from the deployed manager');
    }
    let authorization;
    if (configuration.environment === 'local' && configuration.agreementFixture) {
      const fixture = configuration.agreementFixture;
      if (!sameHex(borrower, fixture.borrower) || !sameHex(lender, fixture.lender)) {
        throw new QueryInputError('Select the designated local borrower and lender.');
      }
      const approved = await localApproval(configuration);
      const code = await base.getCode({ address: manager.address, blockNumber });
      if (!code || !sameHex(keccak256(code), fixture.managerCodeHash)) throw new Error('Local manager code does not match the fixture.');
      authorization = { ...approved.context, manager: manager.address, managerCodeHash: fixture.managerCodeHash,
        borrower: fixture.borrower, lender: fixture.lender, market: market.address, collateralVault: collateralVault.address,
        ...(configuration.environment === 'local' ? { registry: registry.address, reactive: reactive.address, receiver: receiver.address } : {}),
        ...(configuration.reporterFixture ? { reporter: configuration.reporterFixture } : {}),
        ...(configuration.collateralAnchor ? { collateralAnchor: configuration.collateralAnchor } : {}) };
    }
    return { ...derived, blockNumber, authorization };
  }

  async function preflight(client: typeof base | typeof unichain, blockNumber: bigint, from: Address, to: Address, value: bigint, data: Hex, blockers: string[] = []) {
    const nativeBalance = await client.getBalance({ address: from, blockNumber });
    if (nativeBalance <= value) blockers.push('Insufficient native balance for value and transaction gas.');
    let estimatedGas: bigint | null = null;
    let estimatedExecutionFee: bigint | null = null;
    if (!blockers.length) {
      try {
        const [gas, gasPrice] = await Promise.all([
          client.estimateGas({ account: from, to, data, value, blockNumber }),
          client.getGasPrice(),
        ]);
        estimatedGas = gas;
        estimatedExecutionFee = gas * gasPrice;
        if (nativeBalance < value + estimatedExecutionFee) blockers.push('Native balance is below the estimated execution fee plus value.');
      } catch {
        blockers.push('Unsigned simulation or gas estimation failed. Refresh state before retrying.');
      }
    }
    return { chainId: client.chain.id, blockNumber, from, to, value, data, nativeBalance, estimatedGas, estimatedExecutionFee, blockers };
  }

  async function prepareLiquidity(params: URLSearchParams) {
    const action = params.get('action');
    if (action === 'setCommitment' && configuration.environment === 'local' && configuration.lenderFixture) {
      const account = accountAddress(params.get('account'), 'wallet');
      if (!equalAddress(account, configuration.account)) throw new QueryInputError('Fixture lender only.');
      const amount = uint(params.get('amount'), 'Commitment');
      const block = await checkedBlock(base);
      const data = encodeFunctionData({ abi: lenderVaultAbi, functionName: 'setCommitment', args: [lenderFixtureId, amount] });
      return preflight(base, block, account, vault.address, 0n, data);
    }
    if (action !== 'approve' && action !== 'deposit' && action !== 'withdraw') throw new QueryInputError('Choose approval, deposit, or withdrawal.');
    const account = accountAddress(params.get('account'), 'wallet');
    const amount = uint(params.get('amount'), 'Amount');
    if (!amount) throw new QueryInputError('Enter a positive amount.');
    const blockNumber = await checkedBlock(base);
    const blockers: string[] = [];
    if (action === 'approve') return preflight(base, blockNumber, account, token.address, 0n, encodeFunctionData({ ...token, functionName: 'approve', args: [vault.address, amount] }));
    if (action === 'deposit') {
      const [balance, allowance] = await Promise.all([
        base.readContract({ ...token, blockNumber, functionName: 'balanceOf', args: [account] }),
        base.readContract({ ...token, blockNumber, functionName: 'allowance', args: [account, vault.address] }),
      ]);
      if (balance < amount) blockers.push('Insufficient wallet cMOCK balance.');
      if (allowance < amount) blockers.push('Missing cMOCK allowance to CreditLiquidityVault.');
    } else {
      const free = await base.readContract({ ...vault, blockNumber, functionName: 'free', args: [account] });
      if (free < amount) blockers.push('Withdrawal exceeds free vault liquidity.');
    }
    return preflight(base, blockNumber, account, vault.address, 0n, encodeFunctionData({ ...vault, functionName: action, args: [amount] }), blockers);
  }

  async function prepareActivation(params: URLSearchParams) {
    const id = exactHash(params.get('id'), 'agreement ID');
    const account = accountAddress(params.get('account'), 'wallet');
    const data = await agreement(params);
    if (!data.exists) throw new QueryInputError('Register the agreement before preparing activation.');
    const blockers = data.activationReady ? [] : ['Activation requires a draft, an open draw window, accepted collateral, fresh valuation within LTV, free liquidity, and lender commitment.'];
    return preflight(base, data.blockNumber, account, manager.address, 0n, encodeFunctionData({ ...manager, functionName: 'activate', args: [id] }), blockers);
  }

  async function prepareRiskSignal(params: URLSearchParams) {
    if (configuration.environment !== 'local' || !configuration.reporterFixture) {
      throw new QueryInputError('Risk reporting is enabled only for the authorized local reporter fixture.');
    }
    const id = exactHash(params.get('id'), 'agreement ID');
    const account = accountAddress(params.get('account'), 'risk reporter');
    if (!equalAddress(account, configuration.reporterFixture)) throw new QueryInputError('Select the designated local risk reporter.');
    const data = await agreement(params);
    const blockers: string[] = [];
    if (!data.exists || data.state !== 2) blockers.push('Risk reporting requires an activated agreement.');
    if (data.exists && !data.distressed) blockers.push('The simulated market is not in a qualifying distressed state.');
    if (data.exists && BigInt(data.simulatedDebt) < BigInt(data.terms.autonomousRepayment)) blockers.push('Market debt is below the authorized emergency repayment amount.');
    if (data.exists && data.outstanding) blockers.push('An outstanding risk signal already exists.');
    if (data.exists && BigInt(data.timestamp) >= BigInt(data.terms.drawDeadline)) blockers.push('The draw window has expired.');
    return preflight(base, data.exists ? data.blockNumber : await checkedBlock(base), account, registry.address,
      0n, encodeFunctionData({ abi: [{ type: 'function', name: 'signal', stateMutability: 'nonpayable', inputs: [{ name: 'agreementId', type: 'bytes32' }], outputs: [{ name: 'generation', type: 'uint64' }] }] as const, functionName: 'signal', args: [id] }), blockers);
  }

  async function prepareCollateral(params: URLSearchParams) {
    const id = exactHash(params.get('id'), 'agreement ID');
    const account = accountAddress(params.get('account'), 'borrower');
    const { position, blockNumber } = await collateral(params);
    if (!position || position.state !== 0 || position.boundAmount === 0n || !equalAddress(position.boundBorrower, account)) {
      throw new QueryInputError('A matching binder authorization and an unused lot are required.');
    }
    return preflight(unichain, blockNumber, account, collateralVault.address, position.boundAmount, encodeFunctionData({ ...collateralVault, functionName: 'lock', args: [id] }));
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
    const blockNumber = debt.blockNumber;
    const paymentId = keccak256(encodeAbiParameters(
      [{ type: 'string' }, { type: 'uint256' }, { type: 'address' }, { type: 'bytes32' }, { type: 'address' }, { type: 'uint256' }],
      ['REPAYMENT_V1', BigInt(baseSepolia.id), manager.address, id, account, nonce],
    ));
    const [balance, used, lenderFree, lenderReserved, vaultBalance, timestamp] = await Promise.all([
      base.readContract({ ...token, blockNumber, functionName: 'balanceOf', args: [account] }),
      base.readContract({ ...vault, blockNumber, functionName: 'repaymentUsed', args: [paymentId] }),
      base.readContract({ ...vault, blockNumber, functionName: 'free', args: [debt.terms.lender] }),
      base.readContract({ ...vault, blockNumber, functionName: 'reserved', args: [debt.terms.lender] }),
      base.readContract({ ...token, blockNumber, functionName: 'balanceOf', args: [vault.address] }),
      base.getBlock({ blockNumber }).then(block => block.timestamp),
    ]);
    const blockers: string[] = [];
    if (balance < amount) blockers.push('Insufficient wallet cMOCK balance.');
    if ((debt.allowance ?? 0n) < amount) blockers.push('Exact borrower approval required before repayment simulation.');
    if (used) blockers.push('This payer has already used the payment nonce for this agreement.');
    return { ...await preflight(base, blockNumber, account, manager.address, 0n, encodeFunctionData({ ...manager, functionName: 'repay', args: [id, amount, nonce] }), blockers),
      id, state: debt.state, principal: debt.principal, interest: debt.interest, totalPayable: debt.totalPayable,
      borrowerBalance: balance, allowance: debt.allowance ?? 0n, lenderFree, lenderReserved, vaultBalance,
      reservationId: debt.reservationId, paymentId, timestamp };
  }

  return { cash, agreement, collateral, activity, readiness, trigger, receipt, signingDraft, prepareLiquidity, prepareActivation, prepareRiskSignal, prepareCollateral, prepareRepayment };
}

export type FinancialQueries = ReturnType<typeof createFinancialQueries>;
type JsonShape<T> = T extends bigint ? string : T extends object ? { [K in keyof T]: JsonShape<T[K]> } : T;
export type FinancialResponses = { [Q in keyof FinancialQueries]: JsonShape<Awaited<ReturnType<(FinancialQueries)[Q]>>> };
