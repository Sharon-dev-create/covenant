'use client';

import { useEffect, useRef, useState } from 'react';
import type { Address, Hex } from 'viem';
import type { FinancialResponses } from '../lib/financial-reads';
import type { AgreementContext } from '../lib/agreement-authorization';
import { collateralReceipt, prepareActivation, prepareCollateralLock, submitActivation, submitCollateralLock, type WorkflowDraft } from '../lib/collateral-workflow';
import { receiptRefreshEvent } from '../lib/use-financial-read';
import { useWallet } from './wallet';

type AgreementData = Extract<FinancialResponses['agreement'], { exists: true }>;

export function CollateralActivation({ data, refresh }: { data: AgreementData; refresh: () => void }) {
  const { environment, account, chainId, fixtureParties, switchFixtureParty, pending } = useWallet();
  const context = data.authorization as AgreementContext | undefined;
  const enabled = Boolean(context && (environment === 'local' || environment === 'mocked'));
  const [draft, setDraft] = useState<WorkflowDraft>();
  const [tracking, setTracking] = useState<{ kind: 'collateral' | 'activation'; draft: WorkflowDraft; hash: Hex; transaction: { from: Address; to: Address; data: Hex; value: Hex } }>();
  const [phase, setPhase] = useState('');
  const [hash, setHash] = useState<Hex>();
  const [busy, setBusy] = useState(false);
  const attempts = useRef(0);

  useEffect(() => {
    if (!tracking || !context) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const result = tracking.kind === 'collateral'
          ? await collateralReceipt(tracking.draft, context, tracking.hash, tracking.transaction)
          : await (await import('../lib/collateral-workflow')).activationReceipt(tracking.draft, context, tracking.hash, tracking.transaction);
        if (cancelled) return;
        if (result.status === 'locked' || result.status === 'activated' || result.status === 'reverted' || result.status === 'unexpected') {
          setPhase(result.status === 'locked' ? 'Collateral lock confirmed and independently reconciled.' : result.status === 'activated' ? 'Agreement activated and lender reservation reconciled.' : result.status === 'reverted' ? 'Transaction reverted on-chain.' : 'Transaction mined with an unexpected reconciliation result.');
          setTracking(undefined); setBusy(false); setDraft(undefined); refresh(); window.dispatchEvent(new Event(receiptRefreshEvent)); return;
        }
        setPhase(result.status === 'reconciling' ? 'Transaction mined. Source state reconciliation pending.' : 'Transaction pending confirmation.');
      } catch { if (!cancelled) setPhase('Receipt observation is temporarily unavailable.'); }
      if (!cancelled && attempts.current < 30) { attempts.current++; timer = setTimeout(poll, 1000); }
      else if (!cancelled) { setPhase('Receipt verification interrupted. Inspect the original transaction hash.'); setTracking(undefined); setBusy(false); }
    };
    timer = setTimeout(poll, 300);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [tracking, context, refresh]);

  async function lock() {
    if (!enabled || !context || !account || chainId !== 1301 || data.state !== 1 || data.attested) return;
    setBusy(true); setPhase('Preparing collateral lock on Unichain');
    try {
      const prepared = await prepareCollateralLock(data.id as Hex, account as Address, environment as 'local' | 'mocked');
      setDraft(prepared); setPhase('Collateral lock ready for explicit wallet approval.');
      const sent = await submitCollateralLock(prepared, context, () => true, () => setPhase('Awaiting collateral lock wallet approval'));
      setPhase('Collateral lock submitted.'); setHash(sent.hash); attempts.current = 0; setTracking({ kind: 'collateral', draft: prepared, hash: sent.hash, transaction: sent.transaction });
    } catch (error) { setPhase(error instanceof Error ? error.message : 'Collateral lock failed.'); setBusy(false); }
  }

  async function activate() {
    if (!enabled || !context || !account || chainId !== 84532 || data.state !== 1 || !data.attested) return;
    setBusy(true); setPhase('Preparing agreement activation on Base');
    try {
      const prepared = await prepareActivation(data.id as Hex, account as Address, environment as 'local' | 'mocked');
      setDraft(prepared); setPhase('Activation ready for explicit wallet approval.');
      const sent = await submitActivation(prepared, context, () => true, () => setPhase('Awaiting activation wallet approval'));
      setPhase('Activation submitted.'); setHash(sent.hash); attempts.current = 0; setTracking({ kind: 'activation', draft: prepared, hash: sent.hash, transaction: sent.transaction });
    } catch (error) { setPhase(error instanceof Error ? error.message : 'Activation failed.'); setBusy(false); }
  }

  return <div className="live-envelope">
    <p>Collateral remains on Unichain. A lock receipt is source-chain evidence only; activation stays blocked until the authorized committee attestation is accepted on Base.</p>
    <p>Collateral chain: Unichain Sepolia · Credit chain: Base Sepolia · Contract state: {data.state === 1 ? 'Draft' : data.state === 2 ? 'Active' : 'Not activatable'}</p>
    {data.authorization && <p>Attestation: {data.attested ? 'accepted by the deployed verifier' : 'awaiting authorized committee evidence'} · Lender liquidity: {data.lenderFree} free / {data.commitment} committed</p>}
    {fixtureParties && <div className="wallet-actions"><button className="button" disabled={pending || busy} onClick={() => void switchFixtureParty('borrower')}>Switch to fixture borrower</button><button className="button" disabled={pending || busy} onClick={() => void switchFixtureParty('lender')}>Switch to fixture lender</button></div>}
    <div className="wallet-actions">
      <button className="button" disabled={!enabled || busy || !account || chainId !== 1301 || data.state !== 1 || !data.authorization || data.attested || !sameAccount(account, context?.borrower)} onClick={() => void lock()}>Lock collateral</button>
      <button className="button" disabled={!enabled || busy || !account || chainId !== 84532 || data.state !== 1 || !data.attested || !data.activationReady || !sameAccount(account, context?.lender)} onClick={() => void activate()}>Activate agreement</button>
    </div>
    {draft && <details><summary>Inspect unsigned {draft.kind} transaction</summary><pre>{JSON.stringify(draft, null, 2)}</pre></details>}
    {hash && <p>Original transaction hash <code className="live-hash">{hash}</code></p>}
    {phase && <p role="status">{phase}</p>}
  </div>;
}

function sameAccount(a?: string | null, b?: string) { return Boolean(a && b && a.toLowerCase() === b.toLowerCase()); }
