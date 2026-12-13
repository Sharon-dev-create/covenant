'use client';

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Wallet } from 'lucide-react';
import { chains } from '../lib/chains';
import { walletChainStatus } from '../lib/wallet-status';
import { connectedLocalAccount } from '../lib/approval-wallet';
import { financial } from '../lib/financial-deployment';

type Provider = {
  request(args: { method: string; params?: readonly unknown[] }): Promise<unknown>;
  on?(event: string, listener: (value: unknown) => void): void;
  removeListener?(event: string, listener: (value: unknown) => void): void;
};

type TestWallet = { environment: 'historical' | 'mocked' | 'local' | 'unavailable'; account?: string; fixtureParties?: { borrower: string; lender: string; reporter?: string } };

function provider(environment: TestWallet['environment']) {
  const browser = window as Window & { ethereum?: Provider; covenantMockWallet?: Provider };
  if (environment === 'historical') return browser.ethereum;
  if (environment === 'mocked') return browser.covenantMockWallet;
}
const address = (value: unknown) => Array.isArray(value) && typeof value[0] === 'string' && /^0x[0-9a-f]{40}$/i.test(value[0]) ? value[0] : null;
const chain = (value: unknown) => typeof value === 'string' && /^0x[0-9a-f]+$/i.test(value) ? Number(value) : null;

type ChainChoice = 'base' | 'unichain';
type WalletSession = {
  account: string | null;
  chainId: number | null;
  pending: boolean;
  message: string;
  environment: TestWallet['environment'];
  walletRevision: () => number;
  connect: () => Promise<void>;
  fixtureParties?: TestWallet['fixtureParties'];
  switchFixtureParty: (role: 'borrower' | 'lender' | 'reporter') => Promise<void>;
  disconnect: () => void;
  switchChain: (key: ChainChoice) => Promise<void>;
};

const WalletContext = createContext<WalletSession | null>(null);

export function useWallet() {
  const session = useContext(WalletContext);
  if (!session) throw new Error('WalletProvider is required');
  return session;
}

export function WalletProvider({ children, environment = 'historical', account: fixtureAccount, fixtureParties }: TestWallet & { children: ReactNode }) {
  const [account, setAccount] = useState<string | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const revision = useRef(0);

  useEffect(() => {
    const wallet = provider(environment);
    if (!wallet) return;
    let active = true;
    let accountChanged = false;
    let chainChanged = false;
    const onAccount = (value: unknown) => { accountChanged = true; revision.current++; setAccount(address(value)); };
    const onChain = (value: unknown) => { chainChanged = true; revision.current++; setChainId(chain(value)); };
    const onDisconnect = () => { onAccount([]); onChain(null); };
    wallet.on?.('accountsChanged', onAccount);
    wallet.on?.('chainChanged', onChain);
    wallet.on?.('disconnect', onDisconnect);
    void wallet.request({ method: 'eth_accounts' }).then(value => {
      if (active && !accountChanged) setAccount(address(value));
    }).catch(() => {});
    void wallet.request({ method: 'eth_chainId' }).then(value => {
      if (active && !chainChanged) setChainId(chain(value));
    }).catch(() => {});
    return () => {
      active = false;
      wallet.removeListener?.('accountsChanged', onAccount);
      wallet.removeListener?.('chainChanged', onChain);
      wallet.removeListener?.('disconnect', onDisconnect);
    };
  }, [environment]);

  async function connectFixture(account: string) {
    const current = ++revision.current;
    setPending(true);
    try {
      const connected = await connectedLocalAccount(account);
      if (current !== revision.current) return;
      setAccount(connected);
      setChainId(chains.base.id);
      setMessage('Disposable local fixture account.');
    } catch (error) {
      if (current === revision.current) setMessage(error instanceof Error ? error.message : 'Local wallet connection failed.');
    } finally {
      if (current === revision.current) setPending(false);
    }
  }

  async function switchFixtureParty(role: 'borrower' | 'lender' | 'reporter') {
    if (environment === 'local' && fixtureParties?.[role]) await connectFixture(fixtureParties[role]);
  }

  async function connect() {
    if (environment === 'local' && fixtureAccount) {
      await connectFixture(fixtureAccount);
      return;
    }
    const wallet = provider(environment);
    if (!wallet) { setMessage('No browser wallet detected.'); return; }
    setMessage('');
    setPending(true);
    try {
      const connected = address(await wallet.request({ method: 'eth_requestAccounts' }));
      revision.current++;
      setAccount(connected);
      setChainId(chain(await wallet.request({ method: 'eth_chainId' })));
      if (!connected) setMessage('The wallet returned no accounts.');
    } catch {
      setMessage('Wallet connection was declined or unavailable.');
    } finally {
      setPending(false);
    }
  }

  function disconnect() {
    revision.current++;
    setPending(false);
    setAccount(null);
    setChainId(null);
    setMessage('Disconnected from this app. Wallet permissions can be revoked in your wallet.');
  }

  async function switchChain(key: ChainChoice) {
    if (environment === 'local' && account) {
      revision.current++;
      setChainId(chains[key].id);
      return;
    }
    const wallet = provider(environment);
    if (!wallet || !account || pending) return;
    revision.current++;
    const network = chains[key];
    const target = '0x' + network.id.toString(16);
    const switchRequest = { method: 'wallet_switchEthereumChain', params: [{ chainId: target }] };
    setMessage('');
    setPending(true);
    try {
      try {
        await wallet.request(switchRequest);
      } catch (error) {
        if ((error as { code?: number } | null)?.code !== 4902) throw error;
        await wallet.request({ method: 'wallet_addEthereumChain', params: [{
          chainId: target, chainName: network.name, rpcUrls: environment === 'historical' ? [financial[key].rpc] : [],
          nativeCurrency: { name: 'Sepolia Ether', symbol: 'ETH', decimals: 18 },
        }] });
        if (chain(await wallet.request({ method: 'eth_chainId' })) !== network.id) await wallet.request(switchRequest);
      }
      const current = chain(await wallet.request({ method: 'eth_chainId' }));
      setChainId(current);
      if (current !== network.id) setMessage('The wallet has not switched networks.');
    } catch (error) {
      setMessage((error as { code?: number } | null)?.code === 4001 ? 'Network switch was declined.' : 'The wallet could not switch networks.');
    } finally {
      setPending(false);
    }
  }

  return <WalletContext.Provider value={{ account, chainId, pending, message, environment, fixtureParties, switchFixtureParty, walletRevision: () => revision.current, connect, disconnect, switchChain }}>{children}</WalletContext.Provider>;
}

export function WalletControl() {
  const { account, chainId, pending, message, connect, disconnect, switchChain } = useWallet();
  return <div className="wallet">
    {account ? <div className="wallet-actions">
      <span className="wallet-account" tabIndex={0} aria-label={`Wallet address ${account}`} title={account}><Wallet size={16} aria-hidden />{account.slice(0, 6)}…{account.slice(-4)}</span>
      <span className="wallet-network-select"><select aria-label="Wallet network" value={chainId === chains.base.id ? 'base' : chainId === chains.unichain.id ? 'unichain' : ''} disabled={pending} onChange={event => {
        const key = event.target.value;
        if (key === 'base' || key === 'unichain') void switchChain(key);
      }}>
        <option value="" disabled>Choose testnet</option>
        <option value="base">Base Sepolia</option>
        <option value="unichain">Unichain Sepolia</option>
      </select></span>
      <button className="button" type="button" disabled={pending} onClick={disconnect}>Disconnect</button>
    </div> : <button className="button wallet-button" type="button" onClick={connect} disabled={pending}><Wallet size={16} aria-hidden />{pending ? 'Connecting…' : 'Connect wallet'}</button>}
    <div role="status" className="wallet-status">{message || (pending && account ? 'Switching wallet network…' : account ? walletChainStatus(chainId) : '')}</div>
  </div>;
}
