import { financialQueries, QueryInputError } from '../../../lib/financial-reads';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = params.get('query');
  const headers = { 'Cache-Control': 'no-store' };
  if (!query || !Object.hasOwn(financialQueries, query)) return Response.json({ error: 'Unknown read operation.' }, { status: 400, headers });
  try {
    const data = await financialQueries[query as keyof typeof financialQueries](params);
    return new Response(JSON.stringify({ data }, (_, value) => typeof value === 'bigint' ? value.toString() : value), {
      headers: { ...headers, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    if (error instanceof QueryInputError) return Response.json({ error: error.message }, { status: 400, headers });
    return Response.json({ error: 'Live testnet RPC read failed. Retry or check the RPC configuration.' }, { status: 503, headers });
  }
}
