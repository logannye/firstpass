import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
import { BILLING_API_VERSION } from '../../../lib/billing/stripe.ts';
import { createCapWorkerHandler } from './handler.ts';

// Keep runtime-only globals in this entrypoint; the handler and the complete
// recovery/ownership graph are exercised under both Node and Deno.
const runtime = (globalThis as unknown as { Deno: {
  env: { toObject(): Record<string, string> }; serve(handler: (request: Request) => Promise<Response>): unknown;
} }).Deno;

runtime.serve(createCapWorkerHandler(runtime.env.toObject(), {
  createServices: async ({ config, databaseUrl, serviceKey }, signal) => {
    const boundedFetch: typeof fetch = (input, init) => fetch(input, { ...init,
      signal: AbortSignal.any([signal, ...(init?.signal ? [init.signal] : []), ...(input instanceof Request ? [input.signal] : [])]) });
    const stripe = new Stripe(config.key, { apiVersion: BILLING_API_VERSION, maxNetworkRetries: 0, timeout: 10_000,
      httpClient: Stripe.createFetchHttpClient(boundedFetch) });
    const db = createClient(databaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: boundedFetch } });
    return { stripe, db };
  },
}));
