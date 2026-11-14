import { timingSafeEqual } from 'node:crypto';
import { runCapRecovery, type CapRecoveryOptions } from '../../../lib/billing/cap-recovery.ts';
import type { BillingConfig } from '../../../lib/billing/stripe.ts';

type Environment = Record<string, string | undefined>;
type Services = { db: any; stripe: any };
type Dependencies = { createServices: (settings: ReturnType<typeof capWorkerConfiguration>, signal: AbortSignal) => Promise<Services>;
  run?: typeof runCapRecovery };

export function capWorkerConfiguration(env: Environment) {
  const mode = env.BILLING_PROVIDER_MODE;
  const apply = env.BILLING_CAP_WORKER_APPLY === '1';
  const allowLiveServicing = env.BILLING_CAP_WORKER_LIVE_SERVICING === '1';
  const batch = env.BILLING_CAP_WORKER_BATCH_SIZE ?? '20';
  if (!/^[1-9]\d{0,2}$/.test(batch) || Number(batch)>100) throw new Error('invalid worker batch size');
  if (!['test', 'live'].includes(mode ?? '') || env.BILLING_INTEGRATION !== 'managed_payments' ||
      !['0','1',undefined].includes(env.BILLING_CAP_WORKER_APPLY) || !['0','1',undefined].includes(env.BILLING_CAP_WORKER_LIVE_SERVICING)) throw new Error('invalid worker mode');
  if (mode === 'live' && apply && !allowLiveServicing) throw new Error('live servicing is not enabled');
  const origin = new URL(env.BILLING_ORIGIN ?? '');
  const database = new URL(env.SUPABASE_URL ?? '');
  const pinned = new URL(env.BILLING_CAP_DATABASE_URL ?? '');
  const local = (url: URL) => ['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  const clean = (url: URL) => !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash;
  if (!clean(origin) || !clean(database) || !clean(pinned) || database.origin !== pinned.origin ||
      !(database.protocol === 'https:' && /^[a-z0-9-]+\.supabase\.co$/.test(database.hostname) || mode === 'test' && local(database) && database.protocol === 'http:') ||
      !(origin.protocol === 'https:' || mode === 'test' && local(origin) && origin.protocol === 'http:') ||
      mode === 'live' && origin.origin !== 'https://firstpassmd.com' ||
      mode === 'test' && ['firstpassmd.com','www.firstpassmd.com'].includes(origin.hostname) ||
      !new RegExp(`^(sk|rk)_${mode}_[A-Za-z0-9_]+$`).test(env.STRIPE_SECRET_KEY ?? '') ||
      !/^acct_[A-Za-z0-9_]+$/.test(env.STRIPE_ACCOUNT_ID ?? '') || !/^price_[A-Za-z0-9_]+$/.test(env.STRIPE_PRICE_ID ?? '') ||
      !env.SUPABASE_SERVICE_ROLE_KEY) throw new Error('invalid worker binding');
  const config: BillingConfig = { mode: mode as 'test'|'live', integration: 'managed_payments', origin: origin.origin,
    key: env.STRIPE_SECRET_KEY!, accountId: env.STRIPE_ACCOUNT_ID!, priceId: env.STRIPE_PRICE_ID!,
    webhookSecret: '', portalConfigurationId: '', launchAt: env.BILLING_LAUNCH_AT };
  const options: CapRecoveryOptions = { apply, allowLiveServicing, limit: Number(batch) };
  return { config, options, databaseUrl: database.origin, serviceKey: env.SUPABASE_SERVICE_ROLE_KEY };
}

export function createCapWorkerHandler(env: Environment, dependencies: Dependencies) {
  return async (request: Request): Promise<Response> => {
    const headers = { 'cache-control': 'no-store' };
    const answer = (status: number, body: unknown) => Response.json(body, { status, headers });
    const token = env.BILLING_CAP_WORKER_TOKEN ?? '';
    if (!/^[A-Za-z0-9_-]{43,128}$/.test(token)) return answer(503, { error: 'worker unavailable' });
    const supplied = new TextEncoder().encode(request.headers.get('authorization') ?? ''), expected = new TextEncoder().encode(`Bearer ${token}`);
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return answer(401, { error: 'unauthorized' });
    if (request.method !== 'POST' || new URL(request.url).search) return answer(405, { error: 'invalid worker request' });
    // Invocation never accepts purchase identities, mode, applying flags or limits.
    if ((await request.text()).trim() !== '{}') return answer(400, { error: 'invalid worker request' });
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 60_000);
    try {
      const settings = capWorkerConfiguration(env);
      const { db, stripe } = await dependencies.createServices(settings, controller.signal);
      const report = await (dependencies.run ?? runCapRecovery)(db, stripe, settings.config, settings.options);
      return answer(report.passed && (!settings.options.apply || report.coverageComplete) ? 200 : 503, report);
    } catch { return answer(503, { error: 'worker recovery incomplete' }); }
    finally { clearTimeout(timer); }
  };
}
