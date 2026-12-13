import { loadFinancialConfiguration } from '../../../../lib/financial-environment.ts';
import { localApproval } from '../../../../lib/local-approval.ts';
import { type ApprovalIntent, localApprovalOrigin, sameHex, validHash, validateIntent } from '../../../../lib/approval-policy.ts';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const headers = { 'Cache-Control': 'no-store' };
  const url = new URL(request.url);
  try {
    const configuration = loadFinancialConfiguration();
    // Next may canonicalize the request URL hostname. The inbound Host retains the browser origin.
    if (configuration.environment !== 'local' || url.protocol !== 'http:' ||
        request.headers.get('host') !== new URL(localApprovalOrigin).host) {
      return Response.json({ error: 'Local approval is unavailable in this environment.' }, { status: 403, headers });
    }
    const query = url.searchParams;
    const op = query.get('op');
    const intent: ApprovalIntent = { requestId: query.get('requestId') ?? '', amount: query.get('amount') ?? '',
      operation: (query.get('operation') ?? undefined) as ApprovalIntent['operation'] };
    if (op !== 'state') validateIntent(intent);
    if (!['prepare', 'simulate', 'receipt', 'state'].includes(op ?? '') ||
        !sameHex(query.get('account') ?? '', configuration.account)) {
      return Response.json({ error: 'Approval operation or fixture account is invalid.' }, { status: 400, headers });
    }
    const approval = await localApproval(configuration);
    if (op === 'state') {
      if (!approval.context.lenderFixture) return Response.json({ error: 'Lender fixture required.' }, { status: 403, headers });
      return Response.json({ data: await approval.state() }, { headers });
    }
    if (op !== 'prepare' && !sameHex(query.get('deployment') ?? '', approval.context.deployment)) {
      return Response.json({ error: 'Local approval deployment changed.' }, { status: 409, headers });
    }
    if (op === 'receipt') {
      const hash = query.get('hash');
      if (!validHash(hash)) return Response.json({ error: 'Invalid transaction hash.' }, { status: 400, headers });
      return Response.json({ data: await approval.receipt(intent, hash) }, { headers });
    }
    const value = await approval.draft(intent);
    if (op === 'simulate') await approval.simulate(value);
    return Response.json({ data: value }, { headers });
  } catch (error) {
    const detail = error instanceof Error ? error.message.split('\n')[0] : 'Local approval request failed.';
    return Response.json({ error: detail }, { status: 422, headers });
  }
}
