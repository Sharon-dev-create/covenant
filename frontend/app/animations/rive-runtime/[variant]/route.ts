import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export const dynamic = 'force-static';

export function generateStaticParams() {
  return [{ variant: 'standard' }, { variant: 'fallback' }];
}

export async function GET(_request: Request, { params }: { params: Promise<{ variant: string }> }) {
  const { variant } = await params;
  const file = variant === 'standard'
    ? 'rive.wasm'
    : variant === 'fallback'
      ? 'rive_fallback.wasm'
      : null;

  if (!file) return new Response(null, { status: 404 });

  const bytes = await readFile(join(process.cwd(), 'node_modules', '@rive-app', 'canvas', file));
  return new Response(new Uint8Array(bytes), { headers: { 'Content-Type': 'application/wasm' } });
}
