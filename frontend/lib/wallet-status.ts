import { chains, walletNetwork } from './chains.ts';

/** Describe the connected chain without changing the set of supported wallet networks. */
export function walletChainStatus(chainId: number | null): string {
  const supported = walletNetwork(chainId);
  if (supported) return supported.name;
  if (chainId === null) return 'Unsupported wallet network (chain ID unavailable)';
  if (chainId === 1) return 'Unsupported wallet network: Ethereum Mainnet (chain ID 1)';
  if (chainId === 11155111) return 'Unsupported wallet network: Ethereum Sepolia (chain ID 11155111)';
  if (chainId === chains.lasna.id) return `Unsupported wallet network: ${chains.lasna.name} (chain ID ${chainId})`;
  return `Unsupported wallet network (chain ID ${chainId})`;
}
