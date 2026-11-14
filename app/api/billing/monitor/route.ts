import { timingSafeEqual } from 'node:crypto';
import { serviceConfigured } from '@/lib/billing/runtime';
import { billingConfig } from '@/lib/billing/stripe';
import { runBoundedCapMonitor } from '@/lib/billing/monitor-runtime';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;
export async function GET(request: Request) {
  if (!serviceConfigured()) return new Response(null, { status: 404 });
  const secret = process.env.CRON_SECRET, supplied = request.headers.get('authorization') ?? '';
  const expected = `Bearer ${secret ?? ''}`;
  const suppliedBytes = Buffer.from(supplied), expectedBytes = Buffer.from(expected);
  if (!secret || secret.length < 16 || suppliedBytes.length !== expectedBytes.length ||
    !timingSafeEqual(suppliedBytes, expectedBytes)) return new Response(null, { status: 401 });
  try {
    const batch = process.env.BILLING_MONITOR_BATCH_SIZE ?? '20';
    if (!/^(?:[1-9]|[1-9][0-9]|100)$/.test(batch)) throw new Error('invalid monitor batch');
    const config = billingConfig(request.url);
    const report = await runBoundedCapMonitor(config, { databaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
      serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? '', limit: Number(batch) });
    return Response.json(report, { status: report.busy ? 202 : report.passed ? 200 : 503, headers: { 'cache-control': 'no-store' } });
  } catch {
    return Response.json({ error: 'Billing monitor unavailable.' }, { status: 503, headers: { 'cache-control': 'no-store' } });
  }
}
