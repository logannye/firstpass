// No credentials in arguments or output. --apply is explicit and sandbox-only.
// A dry run lists counts of owned work and makes no provider/database writes.
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { reconcileBilling } from '../lib/billing/reconciliation.ts';

export function parseArguments(argv, now = Date.now()) {
  const args = new Map(); let apply = false;
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (key === '--apply' && !apply) { apply = true; continue; }
    if (!['--customer', '--from', '--to'].includes(key) || args.has(key) || !argv[i + 1] || argv[i + 1].startsWith('--')) throw new Error('invalid arguments');
    args.set(key, argv[++i]);
  }
  const customer = args.get('--customer'), from = Date.parse(args.get('--from')), to = Date.parse(args.get('--to'));
  if (args.size !== 3 || !/^cus_[A-Za-z0-9_]+$/.test(customer) || !Number.isFinite(from) || !Number.isFinite(to) ||
      from >= to || from < now - 30 * 86400000 || to > now) throw new Error('invalid scope');
  return { customer, from: Math.floor(from / 1000), to: Math.floor(to / 1000), now, apply };
}

async function createServices(env) {
  const { billingConfig, billingStripe } = await import('../lib/billing/stripe.ts');
  const config = billingConfig(env.BILLING_ORIGIN ?? '', env);
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) throw new Error('database environment missing');
  const { createClient } = await import('@supabase/supabase-js');
  const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } });
  return { config, db, stripe: await billingStripe(config) };
}

export async function runCli(argv, dependencies = {}) {
  const write = dependencies.write ?? (line => process.stdout.write(`${line}\n`));
  try {
    const options = parseArguments(argv, (dependencies.now ?? Date.now)());
    const { db, stripe, config } = await (dependencies.createServices ?? createServices)(dependencies.env ?? process.env);
    const report = await reconcileBilling(db, stripe, config, options);
    write(JSON.stringify(report)); return report.passed ? 0 : 1;
  } catch {
    write(JSON.stringify({ passed: false, counts: { failed: 1 } })); return 1;
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) process.exitCode = await runCli(process.argv.slice(2));
