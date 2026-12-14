'use client';

import { useMemo, useRef, useState } from 'react';
import type { Address, Hex } from 'viem';
import { receiptRefreshEvent } from '../lib/use-financial-read';
import { useWallet } from './wallet';
import {
  approvalReceipt, buildRepaymentDraft, fetchRepaymentDraft, repaymentReceipt, simulateApproval, simulateRepayment,
  submitApproval, submitRepayment, type RepaymentContext, type RepaymentDraft,
} from '../lib/repayment-workflow';
import type { FinancialResponses } from '../lib/financial-reads';

type Agreement = Extract<FinancialResponses['agreement'], { exists: true }>;
type Phase = 'idle' | 'preparing' | 'ready' | 'approval-required' | 'approval-simulating' | 'approval-awaiting' | 'approval-submitted' | 'approval-confirmed' | 'repayment-ready' | 'repayment-simulating' | 'awaiting' | 'submitted' | 'pending' | 'reconciling' | 'confirmed' | 'closed' | 'rejected' | 'reverted' | 'unknown' | 'failed';
type Status = { phase: Phase; message?: string; hash?: Hex };

const labels: Record<Phase, string> = {
  idle: '', preparing: 'Preparing repayment quote', ready: 'Repayment quote ready', 'approval-required': 'Exact borrower approval required', 'approval-simulating': 'Simulating exact approval', 'approval-awaiting': 'Awaiting approval consent', 'approval-submitted': 'Approval submitted', 'approval-confirmed': 'Approval confirmed', 'repayment-ready': 'Repayment ready', 'repayment-simulating': 'Simulating repayment', awaiting: 'Awaiting repayment consent', submitted: 'Repayment submitted', pending: 'Repayment pending confirmation', reconciling: 'Receipt mined; reconciling financial state', confirmed: 'Repayment financially reconciled', closed: 'Repayment reconciled; agreement closed', rejected: 'Wallet consent rejected', reverted: 'Repayment reverted on-chain', unknown: 'Execution or verification interrupted', failed: 'Repayment preflight failed',
};

function contextFor(data: Agreement, account: string | null): RepaymentContext | undefined {
  const value = data.authorization as (Record<string, unknown> & { environment?: 'local' | 'mocked'; chainId?: number; deployment?: Hex; token?: Address; spender?: Address; manager?: Address; borrower?: Address; lender?: Address; managerCodeHash?: Hex; anchor?: { block: Hex; hash: Hex; vaultCodeHash: Hex }; borrowerFixture?: boolean }) | undefined;
  if (!value || !account || !value.environment || !value.deployment || !value.token || !value.spender || !value.manager || !value.borrower || !value.lender) return undefined;
  if (account.toLowerCase() !== value.borrower.toLowerCase()) return undefined;
  if (value.environment === 'local' && value.borrowerFixture !== true) return undefined;
  return { environment: value.environment, chainId: value.chainId ?? 84532, account: value.borrower, borrower: value.borrower, lender: value.lender, token: value.token, spender: value.spender, manager: value.manager, deployment: value.deployment, managerCodeHash: value.managerCodeHash, anchor: value.anchor, borrowerFixture: value.borrowerFixture };
}

function baseQuote(data: Agreement): Parameters<typeof buildRepaymentDraft>[1] {
  return { blockNumber: String(data.blockNumber), principal: String(data.principal), interest: String(data.interest), totalPayable: String(data.totalPayable), borrowerBalance: String(data.walletBalance ?? '0'), allowance: String(data.allowance ?? '0'), lenderFree: String(data.lenderFree), lenderReserved: String(data.lenderReserved ?? '0'), reservationId: data.reservationId as Hex, state: data.state, timestamp: String(data.timestamp) };
}

export function RepaymentWorkflow({ data }: { data: Agreement }) {
  const { account, chainId, environment, walletRevision, fixtureParties, switchFixtureParty } = useWallet();
  const context = useMemo(() => contextFor(data, account), [data, account]);
  const [amountText, setAmountText] = useState(String(data.totalPayable));
  const [nonceText, setNonceText] = useState('1');
  const [draft, setDraft] = useState<RepaymentDraft>();
  const [status, setStatus] = useState<Status>({ phase: 'idle' });
  const [busy, setBusy] = useState(false);
  const [historicalDraft, setHistoricalDraft] = useState<unknown>();
  const [historicalError, setHistoricalError] = useState<string>();
  const [historicalLoading, setHistoricalLoading] = useState(false);
  const generation = useRef(0);
  const active = useRef(false);
  const nonceRef = useRef(0);
  const eligible = (data.state === 4 || data.state === 5) && BigInt(data.totalPayable) > 0n;
  const supported = environment === 'local' || environment === 'mocked';
  const wrongChain = account !== null && chainId !== 84532;

  function invalidate() {
    generation.current++;
    setDraft(undefined);
    setHistoricalDraft(undefined);
    setHistoricalError(undefined);
    if (!active.current) setStatus({ phase: 'idle' });
  }

  async function prepareHistorical() {
    if (!account || wrongChain || !eligible) return;
    setHistoricalLoading(true);
    setHistoricalDraft(undefined);
    setHistoricalError(undefined);
    try {
      const params = new URLSearchParams({ query: 'prepareRepayment', id: data.id, account, amount: amountText, nonce: nonceText });
      const response = await fetch('/api/financial?' + params, { cache: 'no-store' });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? 'Historical repayment draft failed.');
      setHistoricalDraft(body.data);
    } catch (error) {
      setHistoricalError(error instanceof Error ? error.message : 'Historical repayment draft failed.');
    } finally {
      setHistoricalLoading(false);
    }
  }

  async function prepare() {
    if (!context || wrongChain || !eligible || active.current) return;
    const request = ++generation.current;
    const walletVersion = walletRevision();
    setStatus({ phase: 'preparing' });
    try {
      if (context.environment === 'mocked') (window as Window & { __covenantRepaymentFixture?: { quote: ReturnType<typeof baseQuote> } }).__covenantRepaymentFixture = { quote: baseQuote(data) };
      const next = await fetchRepaymentDraft(data.id as Hex, context.account, amountText, nonceText, context);
      if (request !== generation.current || walletVersion !== walletRevision()) return;
      setDraft(next);
      setStatus({ phase: BigInt(next.quote.allowance) < BigInt(next.amount) ? 'approval-required' : 'repayment-ready' });
    } catch (error) {
      if (request === generation.current) setStatus({ phase: 'failed', message: error instanceof Error ? error.message : 'Repayment preparation failed.' });
    }
  }

  async function approve() {
    if (!draft || active.current || BigInt(draft.quote.allowance) >= BigInt(draft.amount)) return;
    active.current = true;
    setBusy(true);
    const request = generation.current;
    try {
      setStatus({ phase: 'approval-simulating' });
      await simulateApproval(draft);
      setStatus({ phase: 'approval-awaiting' });
      const consent = draft.context.environment !== 'local' || window.confirm(`Local Base fixture wallet\n\nApprove exactly ${draft.amount} cMOCK base units for repayment?\nToken: ${draft.context.token}\nSpender: ${draft.context.spender}\nBorrower: ${draft.context.account}\nNative value: 0`);
      const hash = await submitApproval(draft, consent);
      setStatus({ phase: 'approval-submitted', hash });
      active.current = false;
      setBusy(false);
      void pollApproval(draft, hash, request);
    } catch (error) {
      active.current = false;
      setBusy(false);
      setStatus({ phase: (error instanceof Error && error.message.includes('declined')) ? 'rejected' : 'failed', message: error instanceof Error ? error.message : 'Approval failed.' });
    }
  }

  async function pollApproval(value: RepaymentDraft, hash: Hex, request: number) {
    for (let attempt = 0; attempt < 30; attempt++) {
      const result = await approvalReceipt(value, hash);
      if (result.status === 'pending') { setStatus({ phase: 'approval-submitted', hash }); await new Promise(resolve => setTimeout(resolve, value.context.environment === 'mocked' ? 250 : 1200)); continue; }
      if (result.status === 'confirmed') {
        if (request !== generation.current) return;
        setDraft(previous => previous ? { ...previous, quote: { ...previous.quote, allowance: result.allowance ?? previous.amount } } : previous);
        setStatus({ phase: 'approval-confirmed', hash, message: `Verified exact allowance ${result.allowance ?? value.amount} at receipt block ${result.block}.` });
        return;
      }
      setStatus({ phase: result.status === 'reverted' ? 'reverted' : 'unknown', hash, message: 'message' in result ? result.message : undefined });
      return;
    }
    setStatus({ phase: 'unknown', hash, message: 'Approval receipt verification timed out. Inspect the original hash before retrying.' });
  }

  async function repay() {
    if (!draft || active.current || BigInt(draft.quote.allowance) < BigInt(draft.amount)) return;
    active.current = true;
    setBusy(true);
    const request = ++nonceRef.current;
    const walletVersion = walletRevision();
    try {
      // Refresh the quote immediately before simulation. A full-payoff quote that
      // changes due to inclusion-time interest must be prepared again explicitly.
      const fresh = await fetchRepaymentDraft(data.id as Hex, draft.context.account, draft.amount, draft.nonce, draft.context);
      if (walletVersion !== walletRevision()) throw new Error('The borrower account or network changed. Prepare a fresh repayment.');
      if (BigInt(draft.amount) === BigInt(draft.quote.totalPayable) && BigInt(fresh.quote.totalPayable) !== BigInt(draft.amount)) throw new Error('The full repayment quote became stale as interest accrued. Prepare a fresh quote.');
      if (BigInt(fresh.quote.allowance) < BigInt(fresh.amount)) throw new Error('The exact repayment allowance is no longer sufficient. Approve again.');
      setDraft(fresh);
      setStatus({ phase: 'repayment-simulating' });
      await simulateRepayment(fresh);
      setStatus({ phase: 'awaiting' });
      const consent = fresh.context.environment !== 'local' || window.confirm(`Local Base fixture wallet\n\nRepay ${fresh.amount} cMOCK base units?\nAgreement: ${fresh.id}\nManager: ${fresh.context.manager}\nBorrower: ${fresh.context.account}\nNative value: 0`);
      const hash = await submitRepayment(fresh, consent);
      setStatus({ phase: 'submitted', hash });
      active.current = false;
      setBusy(false);
      void pollRepayment(fresh, hash, request);
    } catch (error) {
      active.current = false;
      setBusy(false);
      setStatus({ phase: (error instanceof Error && error.message.includes('declined')) ? 'rejected' : 'failed', message: error instanceof Error ? error.message : 'Repayment failed.' });
    }
  }

  async function pollRepayment(value: RepaymentDraft, hash: Hex, request: number) {
    for (let attempt = 0; attempt < 30; attempt++) {
      const result = await repaymentReceipt(value, hash);
      if (result.status === 'pending') { setStatus({ phase: 'pending', hash }); await new Promise(resolve => setTimeout(resolve, value.context.environment === 'mocked' ? 250 : 1200)); continue; }
      if (result.status === 'confirmed') {
        if (request !== nonceRef.current) return;
        setStatus({ phase: result.closed ? 'closed' : 'confirmed', hash, message: `Principal paid ${result.principalPaid}; interest paid ${result.interestPaid}; receipt block ${result.block}.` });
        window.dispatchEvent(new Event(receiptRefreshEvent));
        return;
      }
      setStatus({ phase: result.status === 'reverted' ? 'reverted' : 'unknown', hash, message: result.message });
      return;
    }
    setStatus({ phase: 'unknown', hash, message: 'Repayment receipt verification timed out. Inspect the original hash before retrying.' });
  }

  if (!eligible) return <div className="live-envelope"><h3>Borrower repayment</h3><p>Repayment is unavailable until the agreement has outstanding Drawn or Defaulted debt. Collateral remains locked; this interface provides no release or recovery operation.</p></div>;
  if (!supported) return <div className="live-envelope">
    <h3>Borrower repayment</h3>
    <p>Historical mode is read-only. Prepare an unsigned repayment draft for inspection; signing and broadcasting remain disabled.</p>
    <form className="live-form" onChange={invalidate} onSubmit={event => { event.preventDefault(); void prepareHistorical(); }}>
      <label>Repayment amount (cMOCK base units)<input name="repaymentAmount" value={amountText} onChange={event => setAmountText(event.target.value)} required inputMode="numeric" pattern="[0-9]+" /></label>
      <label>Payment nonce<input name="paymentNonce" value={nonceText} onChange={event => setNonceText(event.target.value)} required inputMode="numeric" pattern="[0-9]+" /></label>
      <button className="button" disabled={!account || wrongChain || historicalLoading}>Prepare unsigned repayment</button>
    </form>
    {historicalError && <p role="alert">{historicalError}</p>}
    {historicalDraft !== undefined && <details open><summary>Inspect unsigned repayment draft</summary><pre tabIndex={0} aria-label="Unsigned repayment draft">{JSON.stringify(historicalDraft, null, 2)}</pre></details>}
    <p>No financial wallet request or transaction broadcast is made in historical mode.</p>
  </div>;
  return <div className="live-envelope">
    <h3>Borrower repayment and closure</h3>
    <p>Environment: {environment === 'local' ? 'isolated local Base fixture (84532)' : 'deterministic mocked fixture'} · Agreement state: {data.state === 4 ? 'Drawn' : 'Defaulted'}</p>
    <dl className="detail-list">
      <div><dt>Borrower</dt><dd>{data.terms.borrower}</dd></div>
      <div><dt>Outstanding principal</dt><dd>{data.principal} cMOCK base units</dd></div>
      <div><dt>Accrued interest</dt><dd>{data.interest} cMOCK base units</dd></div>
      <div><dt>Total payable quote</dt><dd>{data.totalPayable} cMOCK base units · quote block {data.blockNumber}</dd></div>
      <div><dt>Borrower balance</dt><dd>{data.walletBalance ?? 'Unavailable'} cMOCK base units</dd></div>
      <div><dt>Allowance to CreditLiquidityVault</dt><dd>{data.allowance ?? 'Unavailable'} cMOCK base units</dd></div>
      <div><dt>Collateral custody</dt><dd>Locked; repayment does not release or recover collateral.</dd></div>
    </dl>
    {!context && <p role="alert">Connect the designated borrower fixture on Base Sepolia to prepare repayment.</p>}
    {!context && environment === 'local' && fixtureParties?.borrower && <button className="button" onClick={() => void switchFixtureParty('borrower')}>Switch to fixture borrower</button>}
    {wrongChain && <p role="alert">Switch the connected wallet to Base Sepolia before preparing repayment.</p>}
    <form className="live-form" onChange={invalidate} onSubmit={event => { event.preventDefault(); void prepare(); }}>
      <label>Repayment amount (cMOCK base units)<input name="repaymentAmount" value={amountText} onChange={event => setAmountText(event.target.value)} required inputMode="numeric" pattern="[0-9]+" maxLength={78} /></label>
      <label>Payment nonce<input name="paymentNonce" value={nonceText} onChange={event => setNonceText(event.target.value)} required inputMode="numeric" pattern="[0-9]+" maxLength={78} /></label>
      <button className="button" disabled={!context || wrongChain || status.phase === 'preparing' || busy}>Prepare unsigned repayment</button>
    </form>
    {status.phase !== 'idle' && <p role="status">{labels[status.phase]}{status.message ? `. ${status.message}` : ''}</p>}
    {status.hash && <p>Original Base fixture transaction hash <code className="live-hash">{status.hash}</code></p>}
    {draft && <details open><summary>Inspect verified repayment draft</summary><pre tabIndex={0} aria-label="Verified repayment draft">{JSON.stringify(draft, null, 2)}</pre></details>}
    {draft && BigInt(draft.quote.allowance) < BigInt(draft.amount) && <button className="button" disabled={busy || status.phase === 'approval-submitted'} onClick={() => void approve()}>Approve exact repayment amount</button>}
    {draft && BigInt(draft.quote.allowance) >= BigInt(draft.amount) && <button className="button" disabled={busy || ['submitted', 'pending', 'reconciling', 'closed'].includes(status.phase)} onClick={() => void repay()}>Request repayment consent</button>}
  </div>;
}
