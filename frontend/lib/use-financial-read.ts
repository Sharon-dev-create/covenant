'use client';

import { useCallback, useEffect, useState } from 'react';
import type { FinancialResponses } from './financial-reads';

export const receiptRefreshEvent = 'covenant:confirmed-receipt';
const refreshable = new Set(['cash', 'agreement', 'collateral', 'activity', 'readiness', 'trigger']);

type ReadState<T> = { kind: 'idle' | 'loading' } | { kind: 'success'; data: T } | { kind: 'error'; message: string };

export function useFinancialRead<Q extends keyof FinancialResponses>(query: Q, params: Record<string, string> | null = {}) {
  const path = params === null ? null : '/api/financial?' + new URLSearchParams({ query, ...params });
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!refreshable.has(query)) return;
    const refresh = () => setRevision(value => value + 1);
    window.addEventListener(receiptRefreshEvent, refresh);
    return () => window.removeEventListener(receiptRefreshEvent, refresh);
  }, [query]);
  const requestId = path && path + '#' + revision;
  const [result, setResult] = useState<{ requestId: string; state: ReadState<FinancialResponses[Q]> }>();
  useEffect(() => {
    if (!path || !requestId) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(path, { signal: controller.signal, cache: 'no-store' });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? 'The live read failed.');
        if (!controller.signal.aborted) setResult({ requestId, state: { kind: 'success', data: body.data } });
      } catch (error) {
        if (!controller.signal.aborted) setResult({ requestId, state: { kind: 'error', message: error instanceof Error ? error.message : 'The live read failed.' } });
      }
    })();
    return () => controller.abort();
  }, [path, requestId]);
  const state: ReadState<FinancialResponses[Q]> = !path ? { kind: 'idle' } : result && result.requestId === requestId ? result.state : { kind: 'loading' };
  const refresh = useCallback(() => setRevision(value => value + 1), []);
  return { state, refresh };
}
