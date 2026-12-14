import { isAddress, zeroAddress, type Address, type Hex } from 'viem';
import { chains, type ChainKey } from './chains.ts';
import { financial } from './financial-deployment.ts';

import { validHash } from './approval-policy.ts';

export const localEndpoints = {
  base: 'http://127.0.0.1:18545',
  unichain: 'http://127.0.0.1:18546',
  lasna: 'http://127.0.0.1:18547',
} as const;

export type FinancialEnvironment = 'historical' | 'mocked' | 'local';
type Deployment = {
  [K in ChainKey]: { [P in keyof typeof financial[K]]: P extends 'rpc' ? string : (typeof financial[K])[P] extends bigint ? bigint : Address }
};
type ApprovalAnchor = { blockHash: Hex; vaultCodeHash: Hex };
type CollateralAnchor = { block: Hex; hash: Hex; vaultCodeHash: Hex };
export type LocalFinancialConfiguration = { environment: 'local'; deployment: Deployment; account: Address; approvalAnchor?: ApprovalAnchor; collateralAnchor?: CollateralAnchor; lenderFixture?: boolean; borrowerFixture?: boolean; reporterFixture?: Address; agreementFixture?: { borrower: Address; lender: Address; managerCodeHash: Hex } };
type Configuration =
  | { environment: 'mocked' }
  | { environment: 'historical'; deployment: Deployment }
  | LocalFinancialConfiguration;

export class EnvironmentConfigurationError extends Error {}

export function financialEnvironment(value = process.env.COVENANT_FINANCIAL_ENV): FinancialEnvironment {
  if (value === undefined || value === 'historical') return 'historical';
  if (value === 'mocked' || value === 'local') return value;
  throw new EnvironmentConfigurationError('Unknown financial environment.');
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new EnvironmentConfigurationError('Incomplete local deployment manifest.');
  return value as Record<string, unknown>;
}

const historicalAddresses = new Set(Object.values(financial).flatMap(entry =>
  Object.values(entry).flatMap(value =>
    typeof value === 'string' && isAddress(value, { strict: false }) ? [value.toLowerCase()] : []
  )
));

function localAddress(value: unknown): Address {
  if (typeof value !== 'string' || !isAddress(value, { strict: false }) || value.toLowerCase() === zeroAddress ||
      historicalAddresses.has(value.toLowerCase())) throw new EnvironmentConfigurationError('Invalid or historical address in local deployment manifest.');
  return value;
}

function localDeployment(manifest: Record<string, unknown>): Deployment {
  const configured: Partial<Record<ChainKey, Record<string, string | bigint>>> = {};
  const used = new Set<string>();
  for (const key of Object.keys(chains) as ChainKey[]) {
    const chain = record(manifest[key]);
    if (chain.chainId !== chains[key].id || chain.rpc !== localEndpoints[key]) {
      throw new EnvironmentConfigurationError('Invalid local chain ID or RPC endpoint.');
    }
    const fields: Record<string, string | bigint> = { rpc: localEndpoints[key] };
    for (const [name, expected] of Object.entries(financial[key])) {
      if (name === 'rpc') continue;
      const value = chain[name];
      if (typeof expected === 'bigint') {
        if (typeof value !== 'string' || !/^[1-9]\d{0,15}$/.test(value)) throw new EnvironmentConfigurationError('Invalid local deployment block.');
        fields[name] = BigInt(value);
      } else {
        const address = localAddress(value);
        if (used.has(address.toLowerCase())) throw new EnvironmentConfigurationError('Duplicate local contract address.');
        used.add(address.toLowerCase());
        fields[name] = address;
      }
    }
    configured[key] = fields;
  }
  return configured as Deployment;
}

function historicalRpc(override: string | undefined, fallback: string) {
  if (!override) return fallback;
  let url: URL;
  try {
    url = new URL(override);
  } catch {
    throw new EnvironmentConfigurationError('Invalid historical RPC URL.');
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.hash ||
      Object.values(localEndpoints).some(endpoint => new URL(endpoint).port === url.port)) {
    throw new EnvironmentConfigurationError('Invalid or reserved historical RPC endpoint.');
  }
  return override;
}

export function loadFinancialConfiguration(env: Readonly<Record<string, string | undefined>> = process.env): Configuration {
  const environment = financialEnvironment(env.COVENANT_FINANCIAL_ENV ?? 'historical');
  const overrides = [env.COVENANT_BASE_RPC_URL, env.COVENANT_UNICHAIN_RPC_URL, env.COVENANT_LASNA_RPC_URL];
  if (environment !== 'historical' && overrides.some(value => value !== undefined)) {
    throw new EnvironmentConfigurationError('Historical RPC overrides are forbidden in test environments.');
  }
  if (environment !== 'local' && env.COVENANT_LOCAL_MANIFEST !== undefined) {
    throw new EnvironmentConfigurationError('A local manifest requires explicit local mode.');
  }
  if (environment === 'mocked') return { environment };
  if (environment === 'historical') {
    return { environment, deployment: {
      base: { ...financial.base, rpc: historicalRpc(overrides[0], financial.base.rpc) },
      unichain: { ...financial.unichain, rpc: historicalRpc(overrides[1], financial.unichain.rpc) },
      lasna: { ...financial.lasna, rpc: historicalRpc(overrides[2], financial.lasna.rpc) },
    } };
  }
  let manifest: unknown;
  try {
    manifest = JSON.parse(env.COVENANT_LOCAL_MANIFEST ?? '');
  } catch {
    throw new EnvironmentConfigurationError('Local mode requires a valid deployment manifest.');
  }
  const root = record(manifest);
  if (root.environment !== 'local') throw new EnvironmentConfigurationError('Incorrect local manifest environment.');
  let approvalAnchor: ApprovalAnchor | undefined;
  if (root.approvalAnchor !== undefined) {
    const { blockHash, vaultCodeHash } = record(root.approvalAnchor);
    if (!validHash(blockHash) || !validHash(vaultCodeHash)) throw new EnvironmentConfigurationError('Invalid local approval anchor.');
    approvalAnchor = { blockHash, vaultCodeHash };
  }
  let collateralAnchor: CollateralAnchor | undefined;
  if (root.collateralAnchor !== undefined) {
    const { block, hash, vaultCodeHash } = record(root.collateralAnchor);
    if (typeof block !== 'string' || !/^0x[1-9a-f][0-9a-f]*$/i.test(block) || !validHash(hash) || !validHash(vaultCodeHash)) throw new EnvironmentConfigurationError('Invalid local collateral anchor.');
    collateralAnchor = { block: block as Hex, hash, vaultCodeHash };
  }
  const account = localAddress(root.account);
  const roles = root.roles === undefined ? undefined : record(root.roles);
  const reporterFixture = root.reporterFixture === true ? localAddress(roles?.relay) : undefined;
  const borrowerFixture = root.borrowerFixture === true ? localAddress(roles?.borrower) : undefined;
  if (root.lenderFixture !== undefined && (root.lenderFixture !== true ||
      !roles || localAddress(roles.lender).toLowerCase() !== account.toLowerCase())) {
    throw new EnvironmentConfigurationError('Invalid lender fixture account.');
  }
  let agreementFixture: LocalFinancialConfiguration['agreementFixture'];
  if (root.agreementFixture !== undefined) {
    const { managerCodeHash } = record(root.agreementFixture);
    if (!roles) throw new EnvironmentConfigurationError('Invalid bilateral fixture.');
    const borrower = localAddress(roles.borrower);
    const lender = localAddress(roles.lender);
    if (!approvalAnchor || root.lenderFixture !== true || borrower.toLowerCase() === lender.toLowerCase() ||
        !validHash(managerCodeHash)) throw new EnvironmentConfigurationError('Invalid bilateral fixture.');
    agreementFixture = { borrower, lender, managerCodeHash };
  }
  return { environment, deployment: localDeployment(root), account, approvalAnchor, collateralAnchor, lenderFixture: root.lenderFixture === true, borrowerFixture: borrowerFixture !== undefined, reporterFixture, agreementFixture };
}
