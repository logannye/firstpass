import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
import { BILLING_API_VERSION, type BillingConfig } from './stripe.ts';
import { runCapMonitor } from './cap-monitor.ts';

type Budget = { providerMs: number; totalMs: number; requestMs: number };
type Settings = { databaseUrl: string; serviceKey: string; limit: number };
// Reserve time for the database completion RPC and return before the route's
// 60-second platform limit. Tests shorten these ceilings using injected fetch.
const DEFAULT_BUDGET: Budget = { providerMs: 40_000, totalMs: 55_000, requestMs: 10_000 };

export async function runBoundedCapMonitor(config: BillingConfig, settings: Settings,
  dependencies: { fetch?: typeof fetch; budget?: Budget } = {}) {
  const budget = dependencies.budget ?? DEFAULT_BUDGET;
  if (!settings.databaseUrl || !settings.serviceKey || !Object.values(budget).every(n => Number.isFinite(n) && n > 0) ||
      budget.providerMs >= budget.totalMs || budget.totalMs > 55_000 || budget.requestMs > budget.providerMs) {
    throw new Error('invalid monitor runtime');
  }
  const started = Date.now(), total = new AbortController(), provider = new AbortController();
  const totalTimer = setTimeout(() => total.abort(new DOMException('monitor invocation deadline', 'TimeoutError')), budget.totalMs);
  const providerTimer = setTimeout(() => provider.abort(new DOMException('monitor provider deadline', 'TimeoutError')), budget.providerMs);
  const network = dependencies.fetch ?? fetch;
  const boundedFetch = (providerRequest: boolean): typeof fetch => async (input, init) => {
    const request = new AbortController(), timer = setTimeout(() => request.abort(new DOMException('monitor request deadline', 'TimeoutError')), budget.requestMs);
    let streaming = false;
    const signal = AbortSignal.any([total.signal, request.signal, ...(providerRequest ? [provider.signal] : []),
      ...(init?.signal ? [init.signal] : []), ...(input instanceof Request ? [input.signal] : [])]);
    try {
      signal.throwIfAborted();
      const response = await network(input, { ...init, signal });
      if (!response.body) return response;
      const reader = response.body.getReader();
      const body = new ReadableStream<Uint8Array>({
        async pull(controller) {
          try {
            const item = await reader.read();
            if (item.done) { clearTimeout(timer); controller.close(); }
            else controller.enqueue(item.value);
          } catch (error) { clearTimeout(timer); controller.error(error); }
        },
        async cancel(reason) { clearTimeout(timer); await reader.cancel(reason); },
      });
      const bounded = new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers });
      streaming = true;
      return bounded;
    } finally { if (!streaming) clearTimeout(timer); }
  };
  try {
    const stripe = new Stripe(config.key, { apiVersion: BILLING_API_VERSION, maxNetworkRetries: 0, timeout: budget.requestMs,
      httpClient: Stripe.createFetchHttpClient(boundedFetch(true)) });
    const db = createClient(settings.databaseUrl, settings.serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: boundedFetch(false) },
    });
    return await runCapMonitor(db, stripe, config, { limit: settings.limit, deadlineAt: started + budget.providerMs });
  } finally {
    clearTimeout(providerTimer); clearTimeout(totalTimer);
    provider.abort(); total.abort();
  }
}
