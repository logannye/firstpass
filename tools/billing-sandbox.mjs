// Explicit, disposable sandbox rehearsals. Never targets production or sends
// email. Private credentials and hosted URLs stay in ignored 0600 manifests.
import { mkdir, readFile, writeFile, lstat } from 'node:fs/promises';
import { randomBytes, randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { billingConfig, billingStripe, assertBillingBinding, objectId } from '../lib/billing/stripe.ts';
import { entitlement } from '../lib/billing/entitlement-core.ts';
import { PAYMENT_MANDATE_VERSION } from '../lib/billing/terms.ts';
import { reconcileBilling } from '../lib/billing/reconciliation.ts';
import { resolveOwnedInvoice } from '../lib/billing/ownership.ts';
import { managedMandateFor, verifyManagedSubscription } from '../lib/billing/managed-checkout.ts';

export const SANDBOX_ACCOUNT = 'acct_1UbbLaLGOyESkdbe';
export const SCENARIOS = ['initial-decline', 'renewal-decline', 'sca', 'stop-resume', 'refund', 'dispute', 'deletion', 'delayed-event'];
const COMMANDS = ['plan', 'prepare', 'checkout', 'portal', 'recover', 'stop', 'inspect', 'assert', 'clock', 'advance', 'refund', 'replay', 'reconcile'];
const MUTATIONS = new Set(['prepare', 'checkout', 'portal', 'recover', 'stop', 'clock', 'advance', 'refund', 'replay']);
const RUN = /^[a-z]+(?:-[a-z]+)*-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const DIR = resolve('.sandbox/scenarios');

export function parseSandboxArgs(argv) {
  const [command, target, ...tail] = argv;
  if (!COMMANDS.includes(command)) throw Error('unknown command');
  if (command === 'plan') { if (target || tail.length) throw Error('unexpected arguments'); return { command }; }
  if (command === 'prepare' ? !SCENARIOS.includes(target) : !RUN.test(target ?? '')) throw Error('invalid scenario');
  const options = { command, target, apply: false };
  for (let i = 0; i < tail.length; i++) {
    if (tail[i] === '--apply' && !options.apply) { options.apply = true; continue; }
    const key = tail[i].slice(2);
    if (!['at', 'invoice', 'amount', 'event', 'expect'].includes(key) || !tail[i].startsWith('--') || options[key] !== undefined || !tail[i + 1]) throw Error('invalid option');
    options[key] = tail[++i];
  }
  const allowed = { advance: ['at'], refund: ['invoice', 'amount'], replay: ['event'], assert: ['expect'] }[command] ?? [];
  if (Object.keys(options).some(k => !['command', 'target', 'apply', ...allowed].includes(k)) || allowed.some(k => !options[k])) throw Error('invalid command arguments');
  if (MUTATIONS.has(command) && !options.apply) throw Error('explicit apply required');
  if (options.apply && !MUTATIONS.has(command) && command !== 'reconcile') throw Error('read-only command');
  if (command === 'advance' && !Number.isFinite(Date.parse(options.at))) throw Error('invalid clock time');
  if (command === 'refund' && (!/^in_[A-Za-z0-9]+$/.test(options.invoice) || !['500', '1000', '1500'].includes(options.amount))) throw Error('invalid refund scope');
  if (command === 'replay' && !/^evt_[A-Za-z0-9]+$/.test(options.event)) throw Error('invalid event');
  return options;
}

export function verifySandboxEnvironment(env, config) {
  if (config.mode !== 'test' || config.integration !== 'managed_payments' || config.accountId !== SANDBOX_ACCOUNT ||
      config.origin !== 'http://localhost:3000' || env.NEXT_PUBLIC_SUPABASE_URL !== 'http://127.0.0.1:54331' ||
      !env.SUPABASE_SERVICE_ROLE_KEY || !env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.VERCEL_ENV === 'production') throw Error('isolated sandbox required');
}

export function verifyScenarioClock(record, customer, clock) {
  if (!record.customer || !record.clock || customer.deleted || customer.livemode || clock.livemode ||
      customer.id !== record.customer || customer.metadata?.user_id !== record.user.id ||
      objectId(customer.test_clock) !== record.clock || clock.id !== record.clock || clock.name !== record.run) throw Error('clock scenario binding changed');
}

async function services(env) {
  const config = billingConfig(env.BILLING_ORIGIN ?? '', env);
  verifySandboxEnvironment(env, config);
  const { createClient } = await import('@supabase/supabase-js');
  const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const stripe = billingStripe(config);
  await assertBillingBinding(db, stripe, config);
  return { env, config, db, stripe };
}

async function privateWrite(path, value) {
  await mkdir(DIR, { recursive: true, mode: 0o700 });
  try { if ((await lstat(path)).isSymbolicLink()) throw Error('symlink refused'); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 });
}
const manifestPath = run => resolve(DIR, `${run}.json`);
async function readRun(run, ctx, allowDeleted = false) {
  if (!RUN.test(run)) throw Error('invalid run');
  const file = manifestPath(run);
  if ((await lstat(file)).isSymbolicLink()) throw Error('symlink refused');
  const record = JSON.parse(await readFile(file, 'utf8'));
  if (record.run !== run || !SCENARIOS.includes(record.scenario) || record.account !== SANDBOX_ACCOUNT || record.origin !== ctx.config.origin) throw Error('run binding changed');
  const { data, error } = await ctx.db.auth.admin.getUserById(record.user.id);
  if (allowDeleted && record.scenario === 'deletion' && record.customer && error?.status === 404) {
    record.authDeleted = true; return record;
  }
  if (error || data.user?.user_metadata?.firstpass_sandbox_run !== run || data.user.email !== record.user.email) throw Error('isolated user unavailable');
  return record;
}

async function memberFor(ctx, record) {
  const { data, error } = await ctx.db.from('memberships').select('*').eq('user_id', record.user.id).maybeSingle();
  if (error) throw Error('membership unavailable');
  if (data?.stripe_customer_id) {
    const customer = await ctx.stripe.customers.retrieve(data.stripe_customer_id);
    if (customer.deleted || customer.livemode || customer.metadata?.user_id !== record.user.id || customer.metadata?.firstpass_plan !== 'firstpass-step1-v1') throw Error('customer binding changed');
    if (record.customer && record.customer !== customer.id) throw Error('customer identity changed');
    record.customer = customer.id;
  }
  if (!data && record.customer) {
    const customer = await ctx.stripe.customers.retrieve(record.customer);
    if (customer.deleted || customer.livemode || customer.metadata?.user_id !== record.user.id || customer.metadata?.firstpass_plan !== 'firstpass-step1-v1') throw Error('historical customer binding changed');
  }
  return data;
}

async function cookiesFor(ctx, record) {
  const { createServerClient } = await import('@supabase/ssr');
  const jar = new Map();
  const auth = createServerClient(ctx.env.NEXT_PUBLIC_SUPABASE_URL, ctx.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    { cookies: { getAll: () => [...jar].map(([name, value]) => ({ name, value })), setAll: values => values.forEach(v => jar.set(v.name, v.value)) } });
  const { data, error } = await auth.auth.signInWithPassword({ email: record.user.email, password: record.user.password });
  if (error || data.user?.id !== record.user.id) throw Error('local sign-in failed');
  return [...jar].map(([name, value]) => `${name}=${value}`).join('; ');
}

async function appAction(ctx, record, action, body = {}) {
  const response = await fetch(`${ctx.config.origin}/api/billing/${action}`, { method: 'POST', redirect: 'error',
    headers: { origin: ctx.config.origin, 'content-type': 'application/json', cookie: await cookiesFor(ctx, record) }, body: JSON.stringify(body) });
  const result = await response.json().catch(() => ({}));
  if (response.ok && result.url) {
    const url = new URL(result.url);
    if (url.protocol !== 'https:' || !['checkout.stripe.com', 'billing.stripe.com', 'invoice.stripe.com'].includes(url.hostname)) throw Error('unexpected provider destination');
    record.handoff = { action, url: result.url, at: new Date().toISOString() };
  }
  record.actions.push({ action, status: response.status, at: new Date().toISOString() });
  await memberFor(ctx, record); await privateWrite(manifestPath(record.run), record);
  return { action, status: response.status, passed: response.ok, handoffReady: !!(response.ok && result.url) };
}

async function inspect(ctx, record) {
  const member = await memberFor(ctx, record);
  const subscriptions = [], invoices = [];
  let checkout = null;
  if (member?.checkout_session_id) {
    const session = await ctx.stripe.checkout.sessions.retrieve(member.checkout_session_id);
    if (session.livemode || objectId(session.customer) !== record.customer || session.client_reference_id !== record.user.id) throw Error('checkout scope changed');
    checkout = { session: session.id, status: session.status, paymentStatus: session.payment_status,
      attempt: member.checkout_attempt, payments: member.checkout_managed_terms?.payments ?? null };
  }
  if (record.customer) {
    for await (const sub of ctx.stripe.subscriptions.list({ customer: record.customer, status: 'all', limit: 100 })) {
      if (subscriptions.length >= 100 || sub.livemode || objectId(sub.customer) !== record.customer || sub.metadata.user_id !== record.user.id) throw Error('subscription scope changed');
      let capVerified = false;
      if (member) {
        const proof = await managedMandateFor(ctx.db, member, sub.id);
        if (proof && !proof.checkout_setup_pending) {
          try { verifyManagedSubscription(sub, ctx.config, proof); capVerified = true; } catch { /* An unverified cap cannot pass a paid scenario. */ }
        }
      }
      subscriptions.push({ id: sub.id, status: sub.status, cancelAt: sub.cancel_at, created: sub.created, periodEnd: sub.items.data[0]?.current_period_end, capVerified });
    }
    for await (const invoice of ctx.stripe.invoices.list({ customer: record.customer, limit: 100 })) {
      if (invoices.length >= 100 || invoice.livemode || objectId(invoice.customer) !== record.customer) throw Error('invoice scope changed');
      invoices.push({ id: invoice.id, subscription: objectId(invoice.parent?.subscription_details?.subscription), status: invoice.status,
        amountPaid: invoice.amount_paid, total: invoice.total, currency: invoice.currency, created: invoice.created });
    }
  }
  const clock = record.clock ? await ctx.stripe.testHelpers.testClocks.retrieve(record.clock) : null;
  if (clock) verifyScenarioClock(record, await ctx.stripe.customers.retrieve(record.customer), clock);
  const access = entitlement(member?.state ?? null, clock ? clock.frozen_time * 1000 : Date.now(), true);
  const evidence = { run: record.run, scenario: record.scenario, at: new Date().toISOString(), revision: record.revision,
    subscriptions, invoices, ledger: member?.state ?? null, payment: member?.payment_status ?? null,
    capVerified: subscriptions.length > 0 && subscriptions.every(sub => sub.capVerified),
    authDeleted: record.authDeleted === true, membershipMissing: !member,
    checkout,
    pending: !!member?.checkout_setup_pending, stopping: !!member?.billing_stopping, deleting: !!member?.deleting,
    clock: clock ? { id: clock.id, status: clock.status, frozenTime: clock.frozen_time } : null, access,
    accessAtWallTime: entitlement(member?.state ?? null, Date.now(), true) };
  await privateWrite(resolve(DIR, `${record.run}.evidence.json`), evidence);
  await privateWrite(resolve(DIR, `${record.run}.${Date.now()}.evidence.json`), evidence);
  await privateWrite(manifestPath(record.run), record);
  return evidence;
}

export function evaluateScenario(evidence, expected) {
  const paid = evidence.ledger?.invoices.filter(i => i.status === 'paid').length ?? 0;
  const terminal = evidence.subscriptions.every(s => ['canceled', 'incomplete_expired'].includes(s.status));
  switch (expected) {
    case 'unpaid': return paid === 0 && !evidence.access.full;
    case 'paid-once': return paid === 1 && evidence.access.full && !evidence.pending && evidence.capVerified === true;
    case 'failed': return evidence.payment?.state === 'failed';
    case 'action-required': return evidence.payment?.state === 'action_required' && evidence.payment.recoverable === true;
    case 'stopped': return evidence.subscriptions.length > 0 && terminal && !evidence.stopping && !evidence.pending && evidence.invoices.every(i => ['paid', 'void'].includes(i.status));
    case 'refunded': return evidence.ledger?.invoices.some(i => i.status === 'refunded') === true;
    case 'disputed': return evidence.ledger?.invoices.some(i => i.status === 'disputed') === true;
    case 'deleted': return evidence.authDeleted === true && evidence.membershipMissing === true && terminal && evidence.invoices.every(i => ['paid', 'void'].includes(i.status));
    case 'paid-up': return paid === 4 && evidence.access.full && evidence.access.paymentsLeft === 0 && evidence.capVerified === true && terminal && evidence.invoices.filter(i => i.status === 'paid').length === 4;
    default: throw Error('unknown assertion');
  }
}

async function execute(options, ctx) {
  if (options.command === 'prepare') {
    const run = `${options.target}-${randomUUID()}`;
    const user = { email: `${run}@example.test`, password: randomBytes(32).toString('base64url') };
    const { data, error } = await ctx.db.auth.admin.createUser({ ...user, email_confirm: true, user_metadata: { firstpass_sandbox_run: run } });
    if (error || !data.user?.id) throw Error('local user creation failed');
    const record = { run, scenario: options.target, account: ctx.config.accountId, origin: ctx.config.origin,
      createdAt: new Date().toISOString(), revision: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
      user: { ...user, id: data.user.id }, actions: [] };
    await privateWrite(manifestPath(run), record);
    return { passed: true, run, prepared: true, providerWrites: 0 };
  }
  const record = await readRun(options.target, ctx, ['inspect', 'assert'].includes(options.command));
  const member = await memberFor(ctx, record);
  if (['checkout', 'portal', 'recover', 'stop'].includes(options.command)) {
    const body = options.command === 'checkout' ? { termsAccepted: true, mandateVersion: PAYMENT_MANDATE_VERSION, paymentsLeft: entitlement(member?.state ?? null, Date.now(), true).paymentsLeft } : {};
    return appAction(ctx, record, options.command === 'stop' ? 'cancel' : options.command, body);
  }
  if (options.command === 'clock') {
    if (!record.customer || record.clock) throw Error('fresh customer without clock required');
    const clock = await ctx.stripe.testHelpers.testClocks.create({ customer: record.customer, frozen_time: Math.floor(Date.now() / 1000), name: record.run }, { idempotencyKey: `${record.run}-clock` });
    if (clock.livemode) throw Error('clock mode changed'); record.clock = clock.id;
    verifyScenarioClock(record, await ctx.stripe.customers.retrieve(record.customer), clock);
    await privateWrite(manifestPath(record.run), record); return { passed: true, clockCreated: true, status: clock.status };
  }
  if (options.command === 'advance') {
    if (!record.clock) throw Error('clock missing');
    const clock = await ctx.stripe.testHelpers.testClocks.retrieve(record.clock), at = Math.floor(Date.parse(options.at) / 1000);
    verifyScenarioClock(record, await ctx.stripe.customers.retrieve(record.customer), clock);
    if (clock.livemode || clock.status !== 'ready' || at <= clock.frozen_time || at - clock.frozen_time > 60 * 86400) throw Error('clock advance out of bounds');
    const advanced = await ctx.stripe.testHelpers.testClocks.advance(clock.id, { frozen_time: at });
    return { passed: true, clockStatus: advanced.status, targetTime: at };
  }
  if (options.command === 'refund') {
    if (record.scenario !== 'refund' || !record.customer) throw Error('refund scenario required');
    const invoice = await ctx.stripe.invoices.retrieve(options.invoice);
    if (invoice.livemode || invoice.status !== 'paid' || objectId(invoice.customer) !== record.customer || invoice.currency !== 'usd' || invoice.amount_paid !== 1500) throw Error('owned paid invoice required');
    const owned = await resolveOwnedInvoice(ctx.db, ctx.stripe, ctx.config, invoice);
    if (owned?.userId !== record.user.id) throw Error('owned purchase invoice required');
    const payments = await ctx.stripe.invoicePayments.list({ invoice: invoice.id, status: 'paid', limit: 100 });
    if (payments.has_more || payments.data.length !== 1 || payments.data[0].payment.type !== 'payment_intent') throw Error('invoice payment ambiguous');
    const id = objectId(payments.data[0].payment.payment_intent), intent = await ctx.stripe.paymentIntents.retrieve(id);
    if (intent.livemode || objectId(intent.customer) !== record.customer || intent.currency !== 'usd' || intent.amount_received !== 1500 || intent.status !== 'succeeded') throw Error('payment owner changed');
    const refund = await ctx.stripe.refunds.create({ payment_intent: id, amount: Number(options.amount) }, { idempotencyKey: `${record.run}-${invoice.id}-refund-${options.amount}` });
    return { passed: refund.status === 'succeeded', refundStatus: refund.status };
  }
  if (options.command === 'replay') {
    if (!record.customer) throw Error('owned customer required');
    const event = await ctx.stripe.events.retrieve(options.event);
    // Re-sign only an authentic provider object scoped to this fresh customer.
    // This proves local duplicate delivery; it is not a provider resend claim.
    if (event.livemode || objectId(event.data.object.customer) !== record.customer) throw Error('event outside scenario');
    const payload = JSON.stringify(event), signature = ctx.stripe.webhooks.generateTestHeaderString({ payload, secret: ctx.config.webhookSecret });
    const before = JSON.stringify(member?.state);
    const response = await fetch(`${ctx.config.origin}/billing/events`, { method: 'POST', redirect: 'error', headers: { 'stripe-signature': signature, 'content-type': 'application/json' }, body: payload });
    const after = await memberFor(ctx, record);
    return { passed: response.ok && before === JSON.stringify(after?.state), status: response.status, ledgerUnchanged: before === JSON.stringify(after?.state), delivery: 'locally-resigned-provider-event' };
  }
  if (options.command === 'reconcile') {
    if (!record.customer) throw Error('owned customer required');
    const now = Date.now(); return reconcileBilling(ctx.db, ctx.stripe, ctx.config, { customer: record.customer,
      from: Math.max(Math.floor(Date.parse(record.createdAt) / 1000) - 60, Math.floor(now / 1000) - 29 * 86400), to: Math.floor(now / 1000), apply: options.apply, now });
  }
  const evidence = await inspect(ctx, record);
  return { passed: options.command === 'assert' ? evaluateScenario(evidence, options.expect) : true, run: record.run,
    counts: { subscriptions: evidence.subscriptions.length, invoices: evidence.invoices.length, ledger: evidence.ledger?.invoices.length ?? 0 },
    paymentState: evidence.payment?.state ?? null, pending: evidence.pending, stopping: evidence.stopping,
    accessFull: evidence.access.full, accessAtWallTimeFull: evidence.accessAtWallTime.full, paymentsLeft: evidence.access.paymentsLeft, capVerified: evidence.capVerified,
    checkoutStatus: evidence.checkout?.status ?? null, clockStatus: evidence.clock?.status ?? null };
}

export async function runSandboxCli(argv, dependencies = {}) {
  const write = dependencies.write ?? (text => process.stdout.write(`${text}\n`));
  try {
    const options = parseSandboxArgs(argv);
    if (options.command === 'plan') { write(JSON.stringify({ scenarios: SCENARIOS, mutationsRequireApply: true, liveAllowed: false })); return 0; }
    const context = await (dependencies.services ?? services)(dependencies.env ?? process.env);
    const result = await execute(options, context);
    if (RUN.test(options.target)) await privateWrite(resolve(DIR, `${options.target}.${options.command}.${Date.now()}.result.json`),
      { at: new Date().toISOString(), command: options.command, ...result });
    write(JSON.stringify(result)); return result.passed ? 0 : 1;
  } catch {
    write(JSON.stringify({ passed: false, error: 'Sandbox step did not complete; inspect scoped provider status and approval requirements before retrying.' })); return 1;
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) process.exitCode = await runSandboxCli(process.argv.slice(2));
