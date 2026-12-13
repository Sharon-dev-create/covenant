'use client';

import Link from 'next/link';
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { callbackOutcome, describeFinancialEvent } from '../lib/financial-activity';
import { formatUnits } from '../lib/finance';
import { financialWriteNotice } from '../lib/financial-deployment';
import { receiptRefreshEvent, useFinancialRead } from '../lib/use-financial-read';
import { chains } from '../lib/chains';
import type { FinancialResponses } from '../lib/financial-reads';
import { useWallet } from './wallet';
import { lenderOperations, type LenderOperation } from '../lib/approval-policy';
import { AgreementAuthorization } from './agreement-authorization';
import { ApprovalLifecycle, useApprovalLifecycle } from './approval-lifecycle';
import { Allocation, Network, Panel, StatusIndicator, TokenAmount } from './ui';

type Fields = Record<string, string>;
const amount = (value: string, asset?: 'test ETH') => <TokenAmount value={BigInt(value)} asset={asset} />;
function timestamp(seconds: string) {
  const milliseconds = BigInt(seconds) * 1000n;
  return milliseconds <= 8_640_000_000_000_000n ? new Date(Number(milliseconds)).toISOString() : `${seconds} Unix seconds`;
}
const states = ['Absent', 'Draft', 'Active', 'Closed', 'Drawn', 'Defaulted'];
const isAgreementId = (value?: string) => Boolean(value && /^0x[0-9a-fA-F]{64}$/.test(value) && !/^0x0{64}$/.test(value));

function ReadResult<T>({ result, children }: {
  result: { state: { kind: 'idle' | 'loading' } | { kind: 'error'; message: string } | { kind: 'success'; data: T }; refresh: () => void };
  children: (data: T) => ReactNode;
}) {
  const { state, refresh } = result;
  if (state.kind === 'idle') return null;
  if (state.kind === 'loading') return <p role="status">Reading testnet…</p>;
  if (state.kind === 'error') return <div className="live-error error-notice"><p role="alert">{state.message}</p><button className="button" onClick={refresh}>Retry</button></div>;
  return state.kind === 'success' ? <>{children(state.data)}</> : null;
}

function Ledger({ rows }: { rows: [string, ReactNode][] }) {
  return <dl className="detail-list">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}

function submitFields(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  return Object.fromEntries([...new FormData(event.currentTarget)].map(([key, value]) => [key, String(value).trim()]));
}

function Cash({ historical }: { historical: boolean }) {
  const { account } = useWallet();
  const result = useFinancialRead('cash', account ? { account } : {});
  return <Panel title="Base vault accounting" action={<button className="button" onClick={result.refresh}>Refresh balances</button>}>
    <ReadResult result={result}>{data => <div className="overview-grid">
      <div><Allocation free={BigInt(data.free)} reserved={BigInt(data.reserved)} /><p>Base Sepolia block {data.blockNumber}</p></div>
      <div><h3>Connected lender</h3>{data.lender ? <Ledger rows={[
        ['Free vault liquidity', amount(data.lender.free)],
        ['Reserved vault liquidity', amount(data.lender.reserved)],
        ['Wallet cMOCK balance', amount(data.lender.balance)],
      ]} /> : <p>Connect a wallet to read lender balances. Public vault totals are available without a wallet.</p>}
      <p>{historical ? 'Deposits, withdrawals, and commitments are disabled pending operational approval.' : 'Fixture transactions require separate wallet consent.'}</p></div>
    </div>}</ReadResult>
    <LiquidityPreparation />
  </Panel>;
}

function Lookup({ initial = '', onLookup, onEdit }: { initial?: string; onLookup: (id: string) => void; onEdit?: () => void }) {
  return <form className="live-form" onSubmit={event => onLookup(submitFields(event).id)}>
    <label>Agreement ID<input name="id" required onChange={onEdit} defaultValue={initial} pattern="0x[0-9a-fA-F]{64}" placeholder="0x…" maxLength={66} /></label>
    <button className="button" type="submit">Read on-chain state</button>
  </form>;
}

function Envelope({ value }: { value: FinancialResponses['prepareLiquidity'] }) {
  return <div className="live-envelope">
    <p>Draft checked at block {value.blockNumber}. Refresh before relying on these checks.</p>
    {value.blockers.length ? <ul aria-label="Preflight blockers">{value.blockers.map(blocker => <li key={blocker}>{blocker}</li>)}</ul> : <p>Unsigned gas estimate succeeded. It excludes any additional rollup fees.</p>}
    <details><summary>Inspect unsigned transaction draft</summary><pre tabIndex={0} aria-label="Unsigned transaction draft">{JSON.stringify(value, null, 2)}</pre></details>
  </div>;
}

function walletRequirement(account: string | null, chainId: number | null, network: 'base' | 'unichain') {
  if (!account) return 'Connect a wallet to prepare this draft.';
  return chainId === chains[network].id ? '' : `Switch your wallet to ${chains[network].name} to prepare this draft.`;
}

function LiquidityPreparation() {
  const { account, chainId, walletRevision } = useWallet();
  const execution = useApprovalLifecycle();
  const [params, setParams] = useState<{ fields: Fields; walletVersion: number }>();
  const requirement = walletRequirement(account, chainId, 'base');
  const result = useFinancialRead('prepareLiquidity', !requirement && account && params && params.walletVersion === walletRevision() ? { ...params.fields, account } : null);
  return <div>
    <h3>Lender transaction preflight</h3>
    <p>The cMOCK spender for deposits and repayments is CreditLiquidityVault.</p>
    <form className="live-form" onChange={() => { setParams(undefined); execution.invalidate(); }} onSubmit={event => {
      const fields = submitFields(event);
      setParams({ fields, walletVersion: walletRevision() });
      result.refresh();
      execution.invalidate();
      if (lenderOperations.includes(fields.action as LenderOperation)) void execution.prepare(fields.amount, fields.action as LenderOperation);
    }}>
      <label>Action<select name="action"><option value="approve">Approve vault allowance</option><option value="deposit">Deposit liquidity</option><option value="withdraw">Withdraw free liquidity</option>{execution.enabled && <option value="setCommitment">Set fixture commitment</option>}</select></label>
      <label>Amount (cMOCK base units)<input name="amount" required inputMode="numeric" pattern="[0-9]+" maxLength={78} /></label>
      <button className="button" disabled={Boolean(requirement) || result.state.kind === 'loading'}>Check unsigned draft</button>
    </form>
    {requirement && <p>{requirement}</p>}
    <ReadResult result={result}>{value => <Envelope value={value} />}</ReadResult>
    <ApprovalLifecycle execution={execution} envelope={result.state.kind === 'success' ? result.state.data : undefined} />
  </div>;
}

function Activation({ id }: { id: string }) {
  const { account, chainId } = useWallet();
  const [prepare, setPrepare] = useState(false);
  const requirement = walletRequirement(account, chainId, 'base');
  const result = useFinancialRead('prepareActivation', prepare && account && !requirement ? { id, account } : null);
  return <div>
    <h3>Activation preflight</h3>
    <button className="button" disabled={Boolean(requirement) || result.state.kind === 'loading'} onClick={() => { setPrepare(true); result.refresh(); }}>Check unsigned activation</button>
    {requirement && <p>{requirement}</p>}
    <ReadResult result={result}>{value => <Envelope value={value} />}</ReadResult>
  </div>;
}

function Repayment({ id, eligible }: { id: string; eligible: boolean }) {
  const { account, chainId } = useWallet();
  const [draft, setDraft] = useState<Fields>();
  const requirement = walletRequirement(account, chainId, 'base');
  const result = useFinancialRead('prepareRepayment', eligible && !requirement && account && draft ? { ...draft, id, account } : null);
  return <div>
    <h3>Repayment draft</h3>
    {eligible ? <form className="live-form" onChange={() => setDraft(undefined)} onSubmit={event => { setDraft(submitFields(event)); result.refresh(); }}>
      <label>Amount (cMOCK base units)<input name="amount" required inputMode="numeric" pattern="[0-9]+" maxLength={78} /></label>
      <label>Payment nonce<input name="nonce" required inputMode="numeric" pattern="[0-9]+" maxLength={78} /></label>
      <button className="button" type="submit" disabled={Boolean(requirement) || result.state.kind === 'loading'}>Prepare unsigned repayment</button>
      {requirement && <p>{requirement}</p>}
    </form> : <p>A repayment draft requires an agreement with outstanding drawn or defaulted debt.</p>}
    <ReadResult result={result}>{value => <Envelope value={value} />}</ReadResult>
    <button className="button" disabled>Submit repayment</button>
  </div>;
}

function Agreements({ initial }: { initial?: string }) {
  const { account, chainId } = useWallet();
  const [id, setId] = useState(isAgreementId(initial) ? initial : undefined);
  const result = useFinancialRead('agreement', id ? { id, ...(account ? { account } : {}) } : null);
  return <Panel title="Base agreement and debt preview" action={<Link className="text-link" href="/dashboard/agreements/create?mode=live">Prepare agreement terms</Link>}>
    <Lookup initial={id} onEdit={() => setId(undefined)} onLookup={value => { setId(value); result.refresh(); }} />
    {initial && !isAgreementId(initial) && <p>Live agreements use an on-chain bytes32 ID.</p>}
    <ReadResult result={result}>{data => data.exists ? <>
      <Ledger rows={[
        ['Agreement', data.id], ['State', states[data.state] ?? 'Unknown'], ['Borrower', data.terms.borrower], ['Lender', data.terms.lender],
        ['Commitment', amount(data.terms.cap)], ['Authorized repayment', amount(data.terms.autonomousRepayment)],
        ['Simulated market debt', amount(data.simulatedDebt)],
        ['Simulated market distress', data.distressed ? 'Distressed' : 'No distress detected'],
        ['Collateral verifier', data.attested ? 'Accepted by deployed verifier' : 'No accepted attestation for these terms'],
        ['Risk signal generation', data.generation === '0' ? 'None recorded' : data.generation],
        ['Outstanding risk signal', data.outstanding ? 'Yes' : 'No'],
        ['Outstanding principal', amount(data.principal)], ['Accrued interest', amount(data.interest)], ['Total payable', amount(data.totalPayable)],
        ...(data.allowance === null ? [] : [['Wallet allowance to CreditLiquidityVault', amount(data.allowance)] as [string, ReactNode]]),
        ['Consent deadline (UTC)', timestamp(data.terms.consentDeadline)],
        ['Draw deadline (UTC)', timestamp(data.terms.drawDeadline)],
        ['Maturity (UTC)', timestamp(data.terms.maturity)],
        ['Lender commitment consent', amount(data.commitment)],
        ['Lender free liquidity', amount(data.lenderFree)],
        ['Simulated collateral valuation', amount(data.valuation)],
        ['Oracle freshness', data.priceFresh ? 'Fresh at observed block' : 'Stale or unset'],
        ['Lifetime draw capacity remaining', amount(data.lifetimeCapacity)],
        ['Base Sepolia block', data.blockNumber],
      ]} />
      {data.state === 1 && <Activation key={`${data.id}:${account}:${chainId}:${data.state}:${data.totalPayable}`} id={data.id} />}
      <Repayment key={`${data.id}:${account}:${chainId}:${data.state}:${data.totalPayable}`} id={data.id} eligible={(data.state === 4 || data.state === 5) && BigInt(data.totalPayable) > 0n} />
      <p>Verifier acceptance reflects the deployed attestor policy. It does not establish independent source finality.</p>
    </> : <p>No agreement is registered for that ID.</p>}</ReadResult>
  </Panel>;
}

function Custody({ overview = false }: { overview?: boolean }) {
  const { account, chainId } = useWallet();
  return <CustodyForWallet key={`${account}:${chainId}`} overview={overview} />;
}

function CustodyForWallet({ overview }: { overview: boolean }) {
  const { account, chainId } = useWallet();
  const [id, setId] = useState('');
  const [prepare, setPrepare] = useState(false);
  const result = useFinancialRead('collateral', id ? { id } : {});
  const requirement = walletRequirement(account, chainId, 'unichain');
  const draft = useFinancialRead('prepareCollateral', id && account && prepare && !requirement ? { id, account } : null);
  return <Panel title="Unichain collateral custody" action={<Network network="unichain" />}>
    {!overview && <Lookup onEdit={() => { setId(''); setPrepare(false); }} onLookup={value => { setId(value); setPrepare(false); result.refresh(); }} />}
    <ReadResult result={result}>{data => <>
      <Ledger rows={[[ 'Total locked', amount(data.totalLocked, 'test ETH') ], ['Unichain Sepolia block', data.blockNumber]]} />
      {data.position && <>
        <Ledger rows={[
          ['Lot ID', data.position.lot], ['Custody state', data.position.state === 1 ? 'Locked' : data.position.state === 0 ? 'No lock recorded' : 'Unknown'],
          ['Locked amount', amount(data.position.amount, 'test ETH')],
          ...(BigInt(data.position.boundAmount) > 0n ? [
            ['Authorized borrower', data.position.boundBorrower],
            ['Bound amount', amount(data.position.boundAmount, 'test ETH')],
          ] as [string, ReactNode][] : []),
        ]} />
        <button className="button" disabled={Boolean(requirement) || draft.state.kind === 'loading' || !account || data.position.state !== 0 || BigInt(data.position.boundAmount) === 0n || data.position.boundBorrower.toLowerCase() !== account.toLowerCase()} onClick={() => { setPrepare(true); draft.refresh(); }}>Prepare unsigned lock</button>
        {requirement && <p>{requirement}</p>}
      </>}
    </>}</ReadResult>
    <ReadResult result={draft}>{value => <Envelope value={value} />}</ReadResult>
    {!overview && <p>The deployed vault is lock-only. Collateral attestation and release are unavailable from this interface.</p>}
  </Panel>;
}

const termsInputs = [
  ['borrower', 'Borrower address'], ['lender', 'Lender address'],
  ['collateralAmount', 'Collateral amount (wei)'], ['cap', 'Commitment (cMOCK base units)'],
  ['autonomousRepayment', 'Authorized repayment (cMOCK base units)'], ['maxHealth', 'Maximum health (1e18 units)'],
  ['borrowerNonce', 'Borrower nonce'], ['lenderNonce', 'Lender nonce'],
  ['consentDeadline', 'Consent deadline (Unix seconds)'], ['drawDeadline', 'Draw deadline (Unix seconds)'],
  ['maturity', 'Maturity (Unix seconds)'], ['grace', 'Grace period (seconds)'], ['ltvBps', 'Maximum LTV (basis points)'],
] as const;

function RegistrationPreparation({ draft }: { draft: FinancialResponses['signingDraft'] }) {
  const [pending, setPending] = useState(false);
  const [output, setOutput] = useState<{ data: string } | { error: string }>();
  const requestVersion = useRef(0);
  async function prepare(event: FormEvent<HTMLFormElement>) {
    const fields = submitFields(event);
    const request = ++requestVersion.current;
    setPending(true);
    setOutput(undefined);
    try {
      const { registrationCalldata, restoreTerms } = await import('../lib/financial-signing');
      const terms = restoreTerms(draft.typedData.message);
      const params = new URLSearchParams({ query: 'signingDraft' });
      for (const [name] of termsInputs) params.set(name, String(terms[name]));
      const response = await fetch('/api/financial?' + params, { cache: 'no-store' });
      const latest = await response.json();
      if (!response.ok) throw new Error(latest.error ?? 'Could not refresh agreement terms.');
      if (latest.data.digest !== draft.digest) throw new Error('The refreshed agreement digest differs. Prepare a fresh draft.');
      if (!/^0x[0-9a-fA-F]{130}$/.test(fields.borrowerSignature) || !/^0x[0-9a-fA-F]{130}$/.test(fields.lenderSignature)) {
        throw new Error('Enter both complete hexadecimal signatures.');
      }
      const data = await registrationCalldata(terms, draft.typedData.domain.chainId, draft.typedData.domain.verifyingContract, fields.borrowerSignature as `0x${string}`, fields.lenderSignature as `0x${string}`);
      if (requestVersion.current === request) setOutput({ data });
    } catch (error) {
      if (requestVersion.current === request) setOutput({ error: error instanceof Error ? error.message : 'Signature validation failed.' });
    } finally {
      if (requestVersion.current === request) setPending(false);
    }
  }
  return <details className="live-envelope">
    <summary>Validate existing consent and encode registration</summary>
    <p>Optional local check for previously authorized signatures. This interface will not prompt a wallet or submit the resulting calldata. Refresh the draft to recheck both nonces before use.</p>
    <form className="live-form" onChange={() => { requestVersion.current += 1; setOutput(undefined); setPending(false); }} onSubmit={prepare}>
      <label>Borrower signature<input name="borrowerSignature" required maxLength={132} autoComplete="off" spellCheck={false} /></label>
      <label>Lender signature<input name="lenderSignature" required maxLength={132} autoComplete="off" spellCheck={false} /></label>
      <button className="button" disabled={pending}>Validate and encode locally</button>
    </form>
    {output && ('error' in output ? <p role="alert">{output.error}</p> : <details><summary>Inspect registration calldata</summary><pre tabIndex={0} aria-label="Registration calldata">{output.data}</pre></details>)}
  </details>;
}

function AgreementDraft() {
  const revision = useRef(0);
  const [draftRevision, setDraftRevision] = useState(0);
  const advance = () => setDraftRevision(++revision.current);
  const [params, setParams] = useState<Fields>();
  const result = useFinancialRead('signingDraft', params ?? null);
  return <Panel title="Prepare EIP-712 agreement terms">
    <p>Both borrower and lender must sign identical normalized terms. Six-decimal cMOCK amounts must be entered in base units. A draft does not reserve funds or activate an agreement.</p>
    <form className="live-form" onChange={() => { advance(); setParams(undefined); }} onSubmit={event => { advance(); setParams(submitFields(event)); result.refresh(); }}>
      {termsInputs.map(([name, label], index) => <label key={name}>{label}<input name={name} required inputMode={index < 2 ? 'text' : 'numeric'} pattern={index < 2 ? '0x[0-9a-fA-F]{40}' : '[0-9]+'} maxLength={index < 2 ? 42 : 78} /></label>)}
      <button className="button" type="submit">Validate and prepare typed data</button>
    </form>
    <ReadResult result={result}>{data => <>
      <Ledger rows={[[ 'Derived agreement ID', data.id ], ['Signing digest', data.digest], ['Normalized terms hash', data.termsHash], ['Derived lot ID for registration', data.lotId]]} />
      <details className="live-envelope"><summary>Inspect unsigned EIP-712 typed data</summary><pre tabIndex={0} aria-label="Unsigned EIP-712 typed data">{JSON.stringify(data.typedData, null, 2)}</pre></details>
      <RegistrationPreparation key={data.digest} draft={data} />
    </>}</ReadResult>
    <AgreementAuthorization draft={result.state.kind === 'success' ? result.state.data : undefined}
      revision={draftRevision} getRevision={() => revision.current} fields={params} />
  </Panel>;
}

function providerAmount(value: string | null, unit: string) {
  return value === null ? 'Unavailable' : `${formatUnits(BigInt(value), 18)} ${unit}`;
}

function providerReserve(value: string | null, unit: string) {
  return providerAmount(value, unit) + (value === '0' ? ' · unfunded' : '');
}

function Readiness() {
  const result = useFinancialRead('readiness');
  return <Panel title="Operational readiness" action={<button className="button" onClick={result.refresh}>Refresh readiness</button>}>
    <p>All three callback contracts are deployed. Financial actions remain locked pending operator approval and a verified end-to-end route.</p>
    <ReadResult result={result}>{({ base, lasna }) => <div className="overview-grid">
      <section><h3><Network network="base" /></h3>{base ? <Ledger rows={[
        ['Registry and receiver bindings', base.bindingsMatch ? 'Match verified deployment' : 'Binding mismatch'],
        ['Receiver provider reserve', providerReserve(base.reserves, 'ETH')],
        ['Receiver provider debt', providerAmount(base.debt, 'ETH')],
        ['Receiver native balance', providerAmount(base.balance, 'ETH')],
        ['Attestation verifier', base.paused ? 'Paused' : 'Unpaused'],
        ['Observed block', base.blockNumber],
      ]} /> : <p>Base readiness reads unavailable.</p>}</section>
      <section><h3><Network network="lasna" /></h3>{lasna ? <Ledger rows={[
        ['Financial Reactive', lasna.active ? 'Active' : 'Inactive'],
        ['Callback gas', lasna.callbackGas === '0' ? 'Unconfigured' : lasna.callbackGas],
        ['Route bindings', lasna.bindingsMatch ? 'Match verified deployment' : 'Unconfigured or mismatched'],
        ['Subscription', lasna.active ? 'Requires provider verification' : 'No active financial route'],
        ['Reactive provider reserve', providerReserve(lasna.reserves, 'lREACT')],
        ['Reactive provider debt', providerAmount(lasna.debt, 'lREACT')],
        ['Reactive native balance', providerAmount(lasna.balance, 'lREACT')],
        ['Observed block', lasna.blockNumber],
      ]} /> : <p>Lasna readiness reads unavailable.</p>}</section>
    </div>}</ReadResult>
  </Panel>;
}

const traceFields = [
  ['agreementId', 'Agreement ID'], ['triggerId', 'Trigger ID'], ['operationId', 'Operation ID'],
  ['generation', 'Generation'], ['attempt', 'Attempt'], ['txHash', 'Source transaction hash'],
] as const;

function TriggerLookup() {
  const [id, setId] = useState('');
  const result = useFinancialRead('trigger', id ? { id } : null);
  return <Panel title="Callback trigger trace">
    <form className="live-form" onSubmit={event => { setId(submitFields(event).id); result.refresh(); }}>
      <label>Trigger ID<input name="id" required pattern="0x[0-9a-fA-F]{64}" maxLength={66} /></label>
      <button className="button">Read callback state</button>
    </form>
    <ReadResult result={result}>{({ request, disposition }) => <>
      <Ledger rows={[
        ['Reactive request', request ? request.attempts ? 'Recorded on Lasna' : 'No request recorded' : 'Lasna read unavailable'],
        ...(request?.attempts ? [
          ['Agreement ID', request.agreementId], ['Generation', request.generation], ['Attempt count', request.attempts],
          ['Retry cooldown ends (Unix seconds)', request.retryAfter], ['Source log identity', request.sourceIdentity],
        ] as [string, ReactNode][] : []),
        ['Base receiver disposition', disposition ? callbackOutcome(disposition.outcome) : 'Base read unavailable'],
        ...(disposition?.outcome === 1 ? [['Operation ID', disposition.operationId]] as [string, ReactNode][] : []),
      ]} />
      <p>A request with no receiver record may still be pending or may have failed. Check the destination receipt and correlate the operation with the manager event.</p>
    </>}</ReadResult>
  </Panel>;
}

function Activity() {
  const result = useFinancialRead('activity');
  return <>
    <Readiness />
    <Panel title="Recent on-chain events" action={<button className="button" onClick={result.refresh}>Refresh events</button>}>
      <p>Collateral logs are source-chain observations. A Base DrawExecuted log records financial execution. A callback request alone does not establish execution.</p>
      <ReadResult result={result}>{data => <div className="network-grid">
        {(['unichain', 'base', 'lasna'] as const).map(chain => {
          const range = data[chain];
          return <section key={chain}><h3><Network network={chain} /></h3>
            <p>{range ? `Blocks ${range.fromBlock}–${range.toBlock}` : 'Event read failed for this chain.'}</p>
            {range && (range.events.length ? <ul className="live-events">{range.events.map(event =>
              <li key={event.hash + ':' + event.index}>
                <strong>{describeFinancialEvent(event.name, event.args)}</strong>
                <div className="live-hash">Block {event.blockNumber} · {event.hash}</div>
                <details><summary>Event evidence</summary><Ledger rows={[
                  ...traceFields.flatMap(([key, label]) => event.args[key] === undefined ? [] : [[label, key === 'txHash' ? `0x${BigInt(event.args[key]).toString(16).padStart(64, '0')}` : event.args[key]] as [string, ReactNode]]),
                  ...(event.args.outcome === undefined && event.args.originalOutcome === undefined ? [] : [['Receiver outcome', callbackOutcome(Number(event.args.outcome ?? event.args.originalOutcome))]] as [string, ReactNode][]),
                ]} /></details>
              </li>,
            )}</ul> : <p>No matching logs in this block range.</p>)}
          </section>;
        })}
      </div>}</ReadResult>
    </Panel>
    <TriggerLookup />
    <ReceiptLookup />
  </>;
}

function ReceiptLookup() {
  const [params, setParams] = useState<Fields>();
  const result = useFinancialRead('receipt', params ?? null);
  const status = result.state.kind === 'success' ? result.state.data.status : null;
  const relevantConfirmed = result.state.kind === 'success' && result.state.data.status === 'Confirmed' &&
    'events' in result.state.data && Boolean(result.state.data.events?.length);
  useEffect(() => {
    if (relevantConfirmed) window.dispatchEvent(new Event(receiptRefreshEvent));
  }, [relevantConfirmed]);
  const { refresh } = result;
  useEffect(() => {
    if (status !== 'Pending') return;
    const timeout = window.setTimeout(refresh, 12000);
    return () => window.clearTimeout(timeout);
  }, [status, refresh]);
  return <Panel title="Transaction receipt lookup">
    <form className="live-form" onSubmit={event => { setParams(submitFields(event)); result.refresh(); }}>
      <label>Network<select name="chain"><option value="base">Base Sepolia</option><option value="unichain">Unichain Sepolia</option><option value="lasna">Reactive Lasna</option></select></label>
      <label>Transaction hash<input name="hash" required pattern="0x[0-9a-fA-F]{64}" maxLength={66} /></label>
      <button className="button" disabled={result.state.kind === 'loading'}>Check receipt</button>
    </form>
    <ReadResult result={result}>{data => <>
      <p role="status"><StatusIndicator status={data.status} />{data.block ? ` at block ${data.block}` : ''}</p>
      {'classification' in data && <p>{data.classification}</p>}
      {'events' in data && Boolean(data.events?.length) && <ul>{data.events?.map((event, index) => <li key={index}>{describeFinancialEvent(event.name, event.args)}</li>)}</ul>}
      {data.status === 'Reverted' && <p>Confirm the provider attempt and trigger correlation before treating a revert as temporary or eligible for retry.</p>}
    </>}</ReadResult>
  </Panel>;
}

export function LiveFinancial({ view, agreementId, historical }: { view: string; agreementId?: string; historical: boolean }) {
  return <>
    <div className="demo-note"><strong>{historical ? 'Live testnet reads' : 'Isolated test reads'}</strong><span>cMOCK and the market are simulated contracts. {historical ? financialWriteNotice : 'Lender execution is limited to verified isolated fixtures.'}</span></div>
    {view === 'overview' && <><Readiness /><Cash historical={historical} /><Custody overview /></>}
    {view === 'liquidity' && <Cash historical={historical} />}
    {(view === 'agreements' || view === 'detail') && <Agreements initial={agreementId} />}
    {view === 'create' && <AgreementDraft />}
    {view === 'collateral' && <Custody />}
    {view === 'activity' && <Activity />}
  </>;
}
