// Read-only operational checks. This command has no apply or enable operation.
// Supply credentials in the local environment; output contains only named
// checks, statuses and counts. A technical pass does not approve launch.
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { runBillingPreflight } from '../lib/billing/preflight.ts';

async function createServices(env) {
  const { billingConfig, billingStripe } = await import('../lib/billing/stripe.ts');
  // Validate the mode/account/origin before constructing either service client.
  // Sales may be off while configuration is checked or existing billing stops.
  const config = billingConfig(env.BILLING_ORIGIN ?? '', env);
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('database environment missing');
  const { createClient } = await import('@supabase/supabase-js');
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return { config, db, stripe: await billingStripe(config) };
}

export async function runCli(argv, dependencies = {}) {
  const write = dependencies.write ?? (value => process.stdout.write(`${value}\n`));
  try {
    if (argv.length) throw new Error('preflight accepts no flags');
    const { stripe, db, config } = await (dependencies.createServices ?? createServices)(dependencies.env ?? process.env);
    const result = await runBillingPreflight(stripe, db, config);
    write(JSON.stringify(result));
    return result.passed ? 0 : 1;
  } catch {
    // Errors can contain URLs, keys or account details. Emit none of them.
    write(JSON.stringify({ passed: false, checks: [{ name: 'configuration', status: 'fail' }],
      counts: { pass: 0, fail: 1, manual: 0 } }));
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = await runCli(process.argv.slice(2));
}
