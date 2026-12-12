import { createFinancialQueries, QueryInputError } from '../../../lib/financial-reads.ts';
import { EnvironmentConfigurationError, loadFinancialConfiguration } from '../../../lib/financial-environment.ts';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = params.get('query');
  const headers = new Headers({ 'Cache-Control': 'no-store' });
  try {
    const configuration = loadFinancialConfiguration();
    headers.set('X-Covenant-Environment', configuration.environment);
    if (configuration.environment === 'mocked') {
      return Response.json({ error: 'Mocked mode requires the isolated browser fixtures.' }, { status: 503, headers });
    }
    const queries = createFinancialQueries(configuration);
    if (!query || !Object.hasOwn(queries, query)) return Response.json({ error: 'Unknown read operation.' }, { status: 400, headers });
    const data = await queries[query as keyof typeof queries](params);
    headers.set('Content-Type', 'application/json');
    return new Response(JSON.stringify({ data }, (_, value) => typeof value === 'bigint' ? value.toString() : value), { headers });
  } catch (error) {
    if (error instanceof QueryInputError) return Response.json({ error: error.message }, { status: 400, headers });
    if (error instanceof EnvironmentConfigurationError) return Response.json({ error: error.message }, { status: 503, headers });
    const message = headers.get('X-Covenant-Environment') === 'local'
      ? 'Local RPC read failed. Check the isolated nodes and deployment manifest.'
      : 'Live testnet RPC read failed. Retry or check the RPC configuration.';
    return Response.json({ error: message }, { status: 503, headers });
  }
}
