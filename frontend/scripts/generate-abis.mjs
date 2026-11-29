import { mkdir, readFile, writeFile } from 'node:fs/promises';

const selection = {
  CollateralVault: ['positions', 'totalLocked', 'CollateralLocked'],
  CreditLiquidityVault: ['totalFree', 'totalReserved', 'free', 'reserved', 'LiquidityDeposited', 'LiquidityReserved', 'ReservationConsumed', 'RepaymentCredited'],
  TestnetCreditManager: ['agreement', 'pendingDraw', 'principal', 'debtPreview', 'AgreementActivated', 'DrawExecuted', 'DebtRepaid'],
  CollateralAttestationVerifier: ['verify', 'EvidenceAccepted', 'EvidenceConflict'],
  RiskSignalRegistry: ['RiskSignaled'],
  FinancialReactive: ['FinancialSignalObserved', 'FinancialCallbackRequested'],
  FinancialCallbackReceiver: ['Disposition', 'Duplicate'],
  DemoMarket: ['debt'],
};

const bindings = await Promise.all(Object.entries(selection).map(async ([name, members]) => {
  const source = name === 'IOmniDebtProvider' ? 'OmniPayer' : name;
  const artifact = new URL(`../../out/${source}.sol/${name}.json`, import.meta.url);
  const { abi } = JSON.parse(await readFile(artifact, 'utf8'));
  const subset = abi.filter(item => members.includes(item.name));
  if (subset.length !== members.length || subset.some(item => item.type !== 'event' && item.stateMutability !== 'view' && item.stateMutability !== 'pure')) {
    throw new Error(`Unexpected read ABI in ${name}`);
  }
  return [name, subset];
}));

const target = new URL('../lib/abis/', import.meta.url);
await mkdir(target, { recursive: true });
await writeFile(new URL('reads.json', target), JSON.stringify(Object.fromEntries(bindings), null, 2) + '\n');

const liveSelection = {
  RiskSignalRegistry: ['manager', 'market', 'outstanding', 'latestGeneration', 'RiskSignaled', 'RiskSignalRetired'],
  FinancialReactive: ['active', 'callbackGas', 'registry', 'manager', 'receiver', 'requests', 'observed', '_SERVICE_PROVIDER', 'FinancialSignalObserved', 'FinancialCallbackRequested', 'FinancialSignalDuplicate'],
  FinancialCallbackReceiver: ['manager', 'registry', 'reactive', '_SERVICE_PROVIDER', 'records', 'Disposition', 'Duplicate'],
  DemoMarket: ['debt', 'health', 'isDistressed'],
  DemoOracle: ['valueUSDC', 'updatedAt'],
  CollateralAttestationVerifier: ['verify', 'paused'],
  IOmniDebtProvider: ['debt'],
  DemoToken: ['balanceOf', 'allowance', 'decimals', 'approve'],
  CreditLiquidityVault: ['totalFree', 'totalReserved', 'free', 'reserved', 'commitments', 'repaymentUsed', 'deposit', 'withdraw', 'LiquidityDeposited', 'LiquidityWithdrawn'],
  CollateralVault: ['totalLocked', 'positionId', 'positions', 'borrowers', 'lockAmounts', 'lock', 'CollateralLocked'],
  TestnetCreditManager: ['agreement', 'debtPreview', 'agreementId', 'termsHash', 'digest', 'activate', 'MAX_PRICE_AGE', 'DEMO_LIFETIME_LIMIT', 'lifetimePrincipalCreated', 'usedBorrowerNonce', 'usedLenderNonce', 'register', 'repay', 'AgreementRegistered', 'AgreementActivated', 'DrawExecuted', 'DebtRepaid'],
};
const live = await Promise.all(Object.entries(liveSelection).map(async ([name, members]) => {
  const source = name === 'IOmniDebtProvider' ? 'OmniPayer' : name;
  const artifact = new URL(`../../out/${source}.sol/${name}.json`, import.meta.url);
  const { abi } = JSON.parse(await readFile(artifact, 'utf8'));
  const subset = abi.filter(item => members.includes(item.name));
  if (subset.length !== members.length) throw new Error(`Unexpected live ABI in ${name}`);
  return `export const ${name} = ${JSON.stringify(subset, null, 2)} as const;`;
}));
await writeFile(new URL('live.ts', target), '// Generated from Foundry artifacts by pnpm generate:abis.\n' + live.join('\n\n') + '\n');
