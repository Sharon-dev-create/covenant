'use client';

import { useEffect, useRef, useState } from 'react';
import type { Address } from 'viem';
import { sameHex } from '../lib/approval-policy';
import { authorizeAgreement, registrationReceipt, submitAgreement, SubmissionUnknown } from '../lib/approval-wallet';
import { validateAgreement, type AgreementDraft, type Party, type Signatures } from '../lib/agreement-authorization';
import { useWallet } from './wallet';

export function AgreementAuthorization({ draft, revision, getRevision, fields }: {
  draft?: AgreementDraft; revision: number; getRevision: () => number; fields?: Record<string, string>;
}) {
  const { environment, account, chainId, walletRevision, fixtureParties, switchFixtureParty, pending } = useWallet();
  const enabled = Boolean(draft?.authorization && (environment === 'local' || environment === 'mocked'));
  const active = useRef(false);
  const [interrupted, setInterrupted] = useState(false);
  const [locked, setLocked] = useState(false);
  const [registeredDigest, setRegisteredDigest] = useState<string>();
  const [signed, setSigned] = useState<{ revision: number; digest: string; deployment: string; signatures: Signatures }>();
  const [phase, setPhase] = useState('');
  const [busy, setBusy] = useState(false);
  const [tracking, setTracking] = useState<{ draft: AgreementDraft; submitted: Awaited<ReturnType<typeof submitAgreement>> }>();
  const [evidence, setEvidence] = useState<{ hash: string; id: string }>();
  const authorization = draft?.authorization;
  const signatures = signed && signed.revision === revision && signed.digest === draft?.digest &&
    signed.deployment === authorization?.deployment ? signed.signatures : {};
  const rightParty = (role: Party) => Boolean(account && authorization && sameHex(account, authorization[role]) && chainId === 84532);
  const both = Boolean(signatures.borrower && signatures.lender);

  async function run(role?: Party) {
    if (!draft || !authorization || !fields || !account || chainId !== 84532 ||
        (environment !== 'local' && environment !== 'mocked') || authorization.environment !== environment ||
        active.current || interrupted || registeredDigest === draft.digest || (role ? !rightParty(role) || signatures[role] : !both || (!rightParty('borrower') && !rightParty('lender')))) return;
    const walletVersion = walletRevision();
    const current = () => getRevision() === revision && walletRevision() === walletVersion;
    active.current = true;
    setBusy(true);
    let submitted = false;
    setPhase(role ? 'Checking terms before wallet authorization' : 'Checking terms and simulating registration');
    async function fresh() {
      const response = await fetch('/api/financial?' + new URLSearchParams({ query: 'signingDraft', ...fields }), {
        cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(12000),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? 'Agreement terms could not be revalidated.');
      const latest = body.data as AgreementDraft;
      validateAgreement(latest, authorization!.environment);
      if (!current() || latest.digest !== draft!.digest || latest.authorization?.deployment !== authorization!.deployment ||
          latest.authorization?.managerCodeHash !== authorization!.managerCodeHash ||
          latest.authorization?.anchor?.hash !== authorization!.anchor?.hash) {
        throw new Error('Agreement authorization was invalidated.');
      }
    }
    try {
      await fresh();
      if (role) {
        setPhase('Wallet authorization pending');
        const signature = await authorizeAgreement(draft, role, account as Address, environment, current, fresh);
        if (!current()) throw new Error('Agreement authorization was invalidated.');
        setSigned({ revision, digest: draft.digest, deployment: authorization.deployment, signatures: { ...signatures, [role]: signature } });
        setPhase(signatures[role === 'borrower' ? 'lender' : 'borrower'] ? 'Fully authorized. Registration ready.' : 'Partially authorized');
      } else {
        const result = await submitAgreement(draft, signatures, account as Address, environment, current,
          () => setPhase('Awaiting registration transaction approval'));
        submitted = true;
        setEvidence({ hash: result.hash, id: draft.id });
        setTracking({ draft, submitted: result });
        setPhase('Registration submitted');
      }
    } catch (error) {
      if (error instanceof SubmissionUnknown) { setInterrupted(true); setLocked(true); }
      const message = error instanceof Error ? error.message : 'Unknown wallet failure.';
      setPhase(current() ? message : 'Agreement authorization was invalidated.');
    } finally {
      if (!submitted) {
        active.current = false;
        setBusy(false);
      }
    }
  }

  useEffect(() => {
    if (!tracking) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    let attempts = 0;
    let mined = false;
    const interval = tracking.draft.authorization?.environment === 'mocked' ? 300 : 1500;
    async function poll() {
      if (!tracking) return;
      try {
        const result = await registrationReceipt(tracking.draft, tracking.submitted.hash, tracking.submitted.transaction);
        if (cancelled) return;
        if (result.status === 'registered' || result.status === 'reverted' || result.status === 'unexpected') {
          if (result.status === 'registered') setRegisteredDigest(tracking.draft.digest);
          if (result.status === 'unexpected') { setInterrupted(true); setLocked(true); }
          active.current = false;
          setBusy(false);
          setTracking(undefined);
          setPhase(result.status === 'registered' ? 'Registered and verified. Agreement state: Draft.'
            : result.status === 'reverted' ? 'Registration reverted on-chain.' : 'Unexpected registration outcome.');
          return;
        }
        mined ||= result.status === 'reconciling';
      } catch {
        if (cancelled) return;
      }
      setPhase(mined ? 'Registration mined. Outcome verification pending.' : 'Registration pending confirmation.');
      if (++attempts < 30) timer = setTimeout(poll, interval);
      else {
        setInterrupted(true);
        setLocked(true);
        setTracking(undefined);
        setBusy(false);
        setPhase('Registration verification interrupted. Inspect the original transaction hash.');
      }
    }
    timer = setTimeout(poll, interval);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [tracking]);

  const status = phase && (busy || evidence || !signed || signed.revision === revision) ? phase : '';
  return <>
    {(enabled || evidence || busy) && <div className="live-envelope">
      <p>Signing authorizes the exact displayed terms. Registration is a separate transaction and creates a Draft with zero reservation. It does not require a commitment.</p>
      <p>Isolated {environment} Base fixture · Connected account {account ?? 'disconnected'}</p>
      {enabled && <p>Lender: {signatures.lender ? 'verified' : 'awaiting authorization'} · Borrower: {signatures.borrower ? 'verified' : 'awaiting authorization'}</p>}
      {status && <p role="status">{status}</p>}
      {evidence && <p>Agreement <code className="live-hash">{evidence.id}</code><br />Registration hash <code className="live-hash">{evidence.hash}</code></p>}
      {enabled && fixtureParties && <div className="wallet-actions">
        <button type="button" className="button" disabled={pending} onClick={() => void switchFixtureParty('borrower')}>Switch to fixture borrower</button>
        <button type="button" className="button" disabled={pending} onClick={() => void switchFixtureParty('lender')}>Switch to fixture lender</button>
      </div>}
    </div>}
    <div className="wallet-actions">
      <button type="button" className="button" disabled={!enabled || busy || pending || !rightParty('borrower') || Boolean(signatures.borrower)} onClick={() => void run('borrower')}>Sign as borrower</button>
      <button type="button" className="button" disabled={!enabled || busy || pending || !rightParty('lender') || Boolean(signatures.lender)} onClick={() => void run('lender')}>Sign as lender</button>
      <button type="button" className="button" disabled={!enabled || busy || pending || !both || locked || interrupted || registeredDigest === draft?.digest || (!rightParty('borrower') && !rightParty('lender'))} onClick={() => void run()}>Submit registration</button>
    </div>
  </>;
}
