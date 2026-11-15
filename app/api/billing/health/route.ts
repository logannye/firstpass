import { timingSafeEqual } from 'node:crypto';
import { readBillingHealth } from '@/lib/billing/health';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 10;

export async function GET(request: Request) {
  const secret = process.env.BILLING_HEALTH_TOKEN;
  const supplied = Buffer.from(request.headers.get('authorization') ?? '');
  const expected = Buffer.from(`Bearer ${secret ?? ''}`);
  // This read-only credential is distinct from credentials that run work.
  if (!secret || secret.length < 32 || secret.length > 256 || /\s/.test(secret) || secret === process.env.CRON_SECRET ||
      secret === process.env.BILLING_CAP_WORKER_TOKEN || supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    return new Response(null, { status: 401, headers: { 'cache-control': 'no-store' } });
  }
  try {
    const health = await readBillingHealth({ databaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
      serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? '' });
    return Response.json(health, { status: health.healthy ? 200 : 503, headers: { 'cache-control': 'no-store' } });
  } catch {
    return Response.json({ healthy: false, reason: 'health_unavailable' }, { status: 503, headers: { 'cache-control': 'no-store' } });
  }
}
