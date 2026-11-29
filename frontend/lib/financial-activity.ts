export const callbackOutcomes = [
  'No disposition recorded', 'Executed disposition', 'Unknown agreement', 'Risk recovered',
  'Draw window expired', 'Terminal or inactive agreement', 'Already drawn', 'Stale signal',
] as const;

export function callbackOutcome(outcome: number) {
  return callbackOutcomes[outcome] ?? 'Unrecognized outcome';
}

export function describeFinancialEvent(name: string, args: Record<string, unknown> = {}) {
  switch (name) {
    case 'RiskSignaled': return 'Risk event detected';
    case 'RiskSignalRetired': return 'Risk signal retired';
    case 'FinancialSignalObserved': return 'Reactive observation';
    case 'FinancialCallbackRequested': return Number(args.attempt) > 1 ? 'Callback retry requested' : 'Callback requested';
    case 'FinancialSignalDuplicate': return 'Duplicate source observation';
    case 'Duplicate': return 'Duplicate callback delivery';
    case 'Disposition': return args.outcome === 1 ? 'Callback delivered · executed disposition' : 'Callback delivered · terminal disposition';
    case 'DrawExecuted': return 'Successful financial execution';
    case 'AgreementRegistered': return 'Agreement registered';
    case 'AgreementActivated': return 'Agreement activated';
    case 'DebtRepaid': return 'Debt repayment recorded';
    case 'LiquidityDeposited': return 'Lender deposit recorded';
    case 'LiquidityWithdrawn': return 'Lender withdrawal recorded';
    case 'CollateralLocked': return 'Collateral lock recorded';
    default: return name;
  }
}

type ReceiptEvidence = {
  receipt: 'success' | 'reverted';
  draws: number;
  dispositions: number;
  duplicates: number;
  verifiedFailedAttempt?: { triggerId: string; requestExists: boolean; receiverRecordAbsent: boolean };
};

export function classifyReceipt(evidence: ReceiptEvidence) {
  if (evidence.receipt === 'reverted') {
    const attempt = evidence.verifiedFailedAttempt;
    if (attempt?.triggerId && attempt.requestExists && attempt.receiverRecordAbsent) return 'Correlated temporary callback failure';
    return 'Reverted receipt · callback correlation incomplete';
  }
  if (evidence.draws > 0) return 'Successful financial execution';
  if (evidence.duplicates > 0) return 'Duplicate callback delivery';
  if (evidence.dispositions > 0) return 'Callback delivered · inspect receiver disposition';
  return 'Successful receipt · no Covenant execution evidence';
}
