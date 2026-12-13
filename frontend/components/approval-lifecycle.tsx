'use client';

import { useEffect, useRef, useState } from 'react';
import type { Hex } from 'viem';
import {
  approvalTransaction, lenderFixtureId, operationLabel, sameHex, validateApprovalDraft, type ApprovalDraft, type ApprovalReceipt, type LenderOperation, type LenderState,
} from '../lib/approval-policy';
import { approvalReceipt, approvalRequest, readLenderState, ApprovalRejected, requestApproval, SubmissionUnknown } from '../lib/approval-wallet';
import { receiptRefreshEvent } from '../lib/use-financial-read';
import { useWallet } from './wallet';

type Phase = 'idle' | 'preparing' | 'ready' | 'simulating' | 'awaiting' | 'submitted' | 'pending' |
  'reconciling' | 'unexpected' | 'confirmed' | 'reverted' | 'rejected' | 'invalidated' | 'unknown' | 'failed';
type Status = { phase: Phase; message?: string; hash?: Hex };
type Envelope = { from: string; to: string; chainId: number; data: string; value: string; blockers: string[] };

const labels: Record<Phase, string> = {
  idle: '', preparing: 'Preparing approval', ready: 'Ready for wallet approval', simulating: 'Simulating approval',
  awaiting: 'Awaiting wallet approval', submitted: 'Submitted', pending: 'Pending confirmation', reconciling: 'Transaction confirmed. Financial outcome verification pending', unexpected: 'Unexpected financial outcome', confirmed: 'Confirmed. Financial outcome verified',
  reverted: 'Reverted on-chain', rejected: 'Rejected by wallet', invalidated: 'Approval draft invalidated',
  unknown: 'Submission or verification interrupted', failed: 'Approval preflight failed',
};

const message = (error: unknown) => error instanceof Error ? error.message : 'Approval request failed.';

export function useApprovalLifecycle() {
  const { environment, account, chainId, walletRevision } = useWallet();
  const enabled = environment === 'local' || environment === 'mocked';
  const generation = useRef(0);
  const active = useRef(false);
  const paused = useRef(false);
  const [status, setStatus] = useState<Status>({ phase: 'idle' });
  const [draft, setDraft] = useState<{ value: ApprovalDraft; generation: number; walletVersion: number }>();
  const [tracking, setTracking] = useState<{ draft: ApprovalDraft; hash: Hex }>();
  const currentDraft = draft && draft.walletVersion === walletRevision() && account &&
    sameHex(account, draft.value.context.account) && chainId === draft.value.context.chainId ? draft : undefined;

  function invalidate() {
    generation.current++;
    setDraft(undefined);
    if (!active.current && !paused.current) {
      setStatus(previous => previous.phase === 'preparing' || previous.phase === 'ready'
        ? { phase: 'invalidated' } : previous);
    }
  }

  async function prepare(amount: string, operation: LenderOperation) {
    if (!enabled || !account || chainId !== 84532 || active.current || paused.current) return;
    const next = ++generation.current;
    const walletVersion = walletRevision();
    const intent = { requestId: crypto.randomUUID(), amount, operation: operation === 'approve' ? undefined : operation };
    setStatus({ phase: 'preparing' });
    const isCurrent = () => generation.current === next && walletRevision() === walletVersion;
    try {
      const value = await approvalRequest('prepare', account, intent) as ApprovalDraft;
      if (!isCurrent()) {
        if (generation.current === next) setStatus({ phase: 'invalidated' });
        return;
      }
      if (value.context.environment !== environment || !sameHex(value.context.account, account) ||
          value.context.chainId !== chainId) throw new Error('The prepared approval does not match the selected wallet.');
      validateApprovalDraft(value, value.context, intent);
      setDraft({ value, generation: next, walletVersion });
      setStatus({ phase: 'ready' });
    } catch (error) {
      if (generation.current === next) setStatus(isCurrent() ? { phase: 'failed', message: message(error) } : { phase: 'invalidated' });
    }
  }

  async function approve(envelope: Envelope) {
    if (!enabled || !currentDraft || active.current || paused.current) return;
    const { value, generation: request, walletVersion } = currentDraft;
    const isCurrent = () => generation.current === request && walletRevision() === walletVersion;
    active.current = true;
    setStatus({ phase: 'simulating' });
    try {
      const expected = approvalTransaction(value.context, value);
      if (envelope.blockers.length || envelope.chainId !== value.context.chainId || envelope.value !== '0' ||
          !sameHex(envelope.from, expected.from) || !sameHex(envelope.to, expected.to) ||
          !sameHex(envelope.data, expected.data)) throw new Error('The original unsigned preflight does not match this approval.');
      const simulated = await approvalRequest('simulate', value.context.account, value, value.context.deployment) as ApprovalDraft;
      validateApprovalDraft(simulated, value.context, value);
      if (simulated.allowance !== value.allowance || JSON.stringify(simulated.state) !== JSON.stringify(value.state)) {
        throw new Error('Lender accounting changed. Prepare a fresh draft.');
      }
      const hash = await requestApproval(simulated, value.context, value, isCurrent, () => setStatus({ phase: 'awaiting' }));
      setStatus({ phase: 'submitted', hash });
      setTracking({ draft: value, hash });
      setDraft(undefined);
    } catch (error) {
      setDraft(undefined);
      active.current = false;
      if (error instanceof SubmissionUnknown) {
        paused.current = true;
        setStatus({ phase: 'unknown', message: message(error) });
      } else if (error instanceof ApprovalRejected) {
        setStatus({ phase: 'rejected', message: message(error) });
      } else {
        setStatus({ phase: isCurrent() ? 'failed' : 'invalidated', message: message(error) });
      }
    }
  }

  useEffect(() => {
    if (!tracking) return;
    const { draft, hash } = tracking;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    let attempts = 0;
    let mined = false;
    const interval = draft.context.environment === 'mocked' ? 300 : 1500;
    function finish(result: Exclude<ApprovalReceipt, { status: 'pending' | 'reconciling' }>) {
      active.current = false;
      paused.current = result.status === 'unknown' || result.status === 'unexpected';
      setTracking(undefined);
      if (result.status === 'confirmed') {
        setStatus({ phase: 'confirmed', hash, message: result.state ? `Verified free liquidity: ${result.state.free} base units. Fixture commitment: ${result.state.commitment} base units. Receipt block ${result.block}.`
          : `Verified allowance: ${result.allowance} cMOCK base units at reconciliation (receipt block ${result.block}).` });
        window.dispatchEvent(new Event(receiptRefreshEvent));
      } else if (result.status === 'reverted') {
        setStatus({ phase: 'reverted', hash, message: `Receipt block ${result.block}.` });
      } else {
        setStatus({ phase: result.status, hash, message: result.message });
      }
    }
    async function poll() {
      attempts++;
      try {
        const result = await approvalReceipt(draft, hash);
        if (cancelled) return;
        if (result.status !== 'pending' && result.status !== 'reconciling') return finish(result);
        mined ||= result.status === 'reconciling';
        setStatus({ phase: mined ? 'reconciling' : 'pending', hash });
      } catch {
        if (cancelled) return;
        setStatus({ phase: mined ? 'reconciling' : 'pending', hash, message: 'Receipt verification is temporarily unavailable.' });
      }
      if (attempts === 30) return finish({ status: 'unknown', message: 'Receipt verification timed out. Inspect the original hash before submitting again.' });
      timer = setTimeout(poll, interval);
    }
    timer = setTimeout(poll, interval);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [tracking]);

  const [ledger, setLedger] = useState<{ account: string; state: LenderState }>();
  useEffect(() => {
    if (!enabled || !account || status.phase === 'submitted' || status.phase === 'pending') return;
    const controller = new AbortController();
    void readLenderState(account, controller.signal).then(state => {
      if (state && !controller.signal.aborted) setLedger({ account, state });
    }).catch(() => {});
    return () => controller.abort();
  }, [enabled, account, status.phase]);
  const phase = status.phase === 'ready' && !currentDraft ? 'invalidated' : status.phase;
  return { enabled, invalidate, prepare, approve, ledger: ledger?.account === account ? ledger?.state : undefined, draft: currentDraft?.value, status: { ...status, phase } };
}

export function ApprovalLifecycle({ execution, envelope }: { execution: ReturnType<typeof useApprovalLifecycle>; envelope?: Envelope }) {
  if (!execution.enabled) return null;
  const { status, draft, approve } = execution;
  return <div className="live-envelope">
    <p>Isolated lender operations use six-decimal cMOCK. Approval and deposit require separate consent. A successful simulation can still revert when mined.</p>
    {execution.ledger && <dl className="detail-list">
      <div><dt>Wallet token balance</dt><dd>{execution.ledger.balance} base units</dd></div>
      <div><dt>Vault allowance</dt><dd>{execution.ledger.allowance} base units</dd></div>
      <div><dt>Deposited liquidity (free and reserved)</dt><dd>{String(BigInt(execution.ledger.free) + BigInt(execution.ledger.reserved))} base units</dd></div>
      <div><dt>Free liquidity eligible for withdrawal</dt><dd>{execution.ledger.free} base units</dd></div>
      <div><dt>Reserved liquidity</dt><dd>{execution.ledger.reserved} base units</dd></div>
      <div><dt>Fixture commitment</dt><dd>{execution.ledger.commitment} base units</dd></div>
    </dl>}
    {status.phase !== 'idle' && <p role="status">{labels[status.phase]}{status.message && `. ${status.message}`}</p>}
    {status.hash && <p>Original Base fixture transaction hash <code className="live-hash">{status.hash}</code></p>}
    {draft && status.phase === 'ready' && <>
      <dl className="detail-list">
        <div><dt>Environment and network</dt><dd>{draft.context.environment === 'local' ? 'Local Base fixture (84532)' : 'Mocked Base fixture (84532)'}</dd></div>
        <div><dt>Token</dt><dd>cMOCK · {draft.context.token}</dd></div>
        <div><dt>{operationLabel[draft.operation ?? 'approve']}</dt><dd>{draft.amount} base units</dd></div>
        <div><dt>Current allowance</dt><dd>{draft.allowance} base units</dd></div>
        <div><dt>{draft.operation === 'setCommitment' ? 'Fixture ID' : 'Destination'}</dt><dd>{draft.operation === 'setCommitment' ? lenderFixtureId : draft.transaction.to}</dd></div>
        <div><dt>Vault</dt><dd>{draft.context.spender}</dd></div>
        <div><dt>Account</dt><dd>{draft.context.account}</dd></div>
      </dl>
      <button className="button" disabled={!envelope || envelope.blockers.length > 0} onClick={() => { if (envelope) void approve(envelope); }}>Request wallet approval</button>
    </>}
  </div>;
}
