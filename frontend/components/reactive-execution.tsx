'use client';

import { useEffect, useRef, useState } from 'react';
import type { Address, Hex } from 'viem';
import type { FinancialResponses } from '../lib/financial-reads';
import type { AgreementContext } from '../lib/agreement-authorization';
import { prepareRiskSignal, riskSignalReceipt, submitRiskSignal, type RiskDraft } from '../lib/reactive-workflow';
import { useWallet } from './wallet';

type AgreementData = Extract<FinancialResponses['agreement'], { exists: true }>;

export function ReactiveExecution({ data }: { data: AgreementData }) {
  const { environment, account, chainId, fixtureParties, switchFixtureParty, pending } = useWallet();
  const context = data.authorization as AgreementContext | undefined;
  const enabled = Boolean(context && (environment === 'local' || environment === 'mocked'));
  const [draft, setDraft] = useState<RiskDraft>();
  const [tracking, setTracking] = useState<{ draft: RiskDraft; hash: Hex; transaction: { from: Address; to: Address; data: Hex; value: Hex } }>();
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
        const result = await riskSignalReceipt(tracking.draft, context, tracking.hash, tracking.transaction);
        if (cancelled) return;
        if (result.status === 'signaled' || result.status === 'reverted' || result.status === 'unexpected') {
          setPhase(result.status === 'signaled' ? `Risk signal confirmed at generation ${result.generation}. Reactive processing is now independently observable.` : result.status === 'reverted' ? 'Risk signal transaction reverted on-chain.' : 'Risk signal mined with an unexpected reconciliation result.');
          setTracking(undefined); setBusy(false); setDraft(undefined); return;
        }
        setPhase('Risk signal transaction pending confirmation.');
      } catch { if (!cancelled) setPhase('Risk signal receipt observation is temporarily unavailable.'); }
      if (!cancelled && attempts.current < 30) { attempts.current++; timer = setTimeout(poll, 1000); }
      else if (!cancelled) { setPhase('Risk signal verification interrupted. Inspect the original transaction hash.'); setTracking(undefined); setBusy(false); }
    };
    timer = setTimeout(poll, 300);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [tracking, context]);

  async function signal() {
    if (!enabled || !context || !account || chainId !== 84532 || data.state !== 2 || !sameAccount(account, context.reporter)) return;
    setBusy(true); setPhase('Preparing qualifying risk signal on Base');
    try {
      const prepared = await prepareRiskSignal(data.id as Hex, account as Address, context, environment as 'local' | 'mocked');
      setDraft(prepared); setPhase('Risk signal ready for explicit reporter approval.');
      const sent = await submitRiskSignal(prepared, context, () => true, () => setPhase('Awaiting authorized reporter wallet approval'));
      setPhase('Risk signal submitted.'); setHash(sent.hash); attempts.current = 0; setTracking({ draft: prepared, hash: sent.hash, transaction: sent.transaction });
    } catch (error) { setPhase(error instanceof Error ? error.message : 'Risk signal failed.'); setBusy(false); }
  }

  return <div className="live-envelope">
    <p>Autonomous emergency credit is event-driven. The borrower cannot trigger it from this interface. A qualifying report is sent by the designated local reporter, then the existing Reactive route and authenticated callback receiver decide whether the manager executes.</p>
    <p>Reactive transport: {enabled ? 'local simulation of the deployed Lasna route' : 'historical read-only evidence'} · Agreement state: {data.state === 2 ? 'Active' : data.state === 4 ? 'Drawn' : 'Not eligible'}</p>
    <p>Workflow: {data.state === 4 ? 'Credit execution confirmed and financially reconciled' : data.generation === '0' ? 'Awaiting qualifying risk signal' : data.outstanding ? 'Risk signal confirmed · Reactive observation and authenticated callback are independently observable' : 'Risk signal retired'}</p>
    <p>Risk condition: {data.distressed ? 'qualifying distress observed' : 'nonqualifying market state'} · Market debt: {data.simulatedDebt} · Authorized repayment: {data.terms.autonomousRepayment} · Signal: {data.outstanding ? `generation ${data.generation} outstanding` : data.generation === '0' ? 'none recorded' : `generation ${data.generation} recorded`}</p>
    {data.state === 4 && <p>Verified draw: {data.principal} principal · market debt after execution: {data.simulatedDebt} · no borrower-initiated draw was used.</p>}
    {fixtureParties?.reporter && <div className="wallet-actions"><button className="button" disabled={pending || busy} onClick={() => void switchFixtureParty('reporter')}>Switch to authorized reporter</button></div>}
    {data.state === 2 && <button className="button" disabled={!enabled || busy || !account || chainId !== 84532 || !context?.reporter || !sameAccount(account, context.reporter) || data.outstanding || !data.distressed} onClick={() => void signal()}>Report qualifying risk</button>}
    {draft && <details><summary>Inspect unsigned risk transaction</summary><pre>{JSON.stringify(draft, null, 2)}</pre></details>}
    {hash && <p>Risk signal transaction hash <code className="live-hash">{hash}</code></p>}
    {phase && <p role="status">{phase}</p>}
  </div>;
}

function sameAccount(a?: string | null, b?: string) { return Boolean(a && b && a.toLowerCase() === b.toLowerCase()); }
