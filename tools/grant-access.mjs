// Operator-only grants. The default is a dry run. A write requires --apply;
// dates and identities are fixed by the caller, so retrying cannot add time.
//
// Single: --source assistance --email <address> --at <UTC ISO> --grant-id <id>
// Bulk:   --source founding --all-before <UTC ISO> --at <UTC ISO>
// Add --apply only after reading the dry-run counts. Output contains no names,
// addresses, user ids, tokens, customer references or supplied flag values.
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { applyGrant, emptyBillingState } from '../lib/billing/entitlement-core.ts';
import { membershipFor, changeMembership } from '../lib/billing/membership.ts';

const SOURCES = new Set(['founding', 'assistance', 'promise']);
const VALUES = new Set(['--source', '--email', '--all-before', '--at', '--grant-id']);

function dateArgument(raw) {
  if (typeof raw !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(raw)) {
    throw new Error('dates must be UTC ISO timestamps');
  }
  const value = Date.parse(raw);
  if (!Number.isFinite(value) || new Date(value).toISOString().slice(0, 19) !== raw.slice(0, 19)) {
    throw new Error('invalid grant date');
  }
  return new Date(value).toISOString();
}

export function parseArguments(argv) {
  const flags = new Map();
  for (let index = 0; index < argv.length; index++) {
    const name = argv[index];
    if (flags.has(name)) throw new Error('repeated grant flag');
    if (name === '--apply' || name === '--dry-run') flags.set(name, true);
    else if (VALUES.has(name)) {
      const value = argv[++index];
      if (!value || value.startsWith('--')) throw new Error('missing grant flag value');
      flags.set(name, value);
    } else throw new Error('unknown grant flag');
  }
  if (flags.has('--apply') && flags.has('--dry-run')) throw new Error('choose apply or dry run');
  const source = flags.get('--source');
  if (!SOURCES.has(source)) throw new Error('invalid grant source');
  const at = dateArgument(flags.get('--at'));
  const email = flags.has('--email') ? flags.get('--email').trim().toLowerCase() : null;
  const before = flags.has('--all-before') ? dateArgument(flags.get('--all-before')) : null;
  if (Boolean(email) === Boolean(before)) throw new Error('choose one account or a founding cutoff');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('invalid account email');
  if (before && (source !== 'founding' || flags.has('--grant-id'))) throw new Error('bulk grants are founding only');
  if (before && Date.parse(before) > Date.parse(at)) throw new Error('founding cutoff must not follow its grant date');
  const grantId = flags.get('--grant-id') ?? null;
  if (email && (typeof grantId !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,159}$/.test(grantId))) {
    throw new Error('a single grant needs a stable grant id');
  }
  return { source, at, email, before, grantId, apply: flags.has('--apply') };
}

export function isTestEmail(email) {
  const normalized = String(email ?? '').trim().toLowerCase();
  if (/^firstpass-[a-z0-9-]+-test@mailinator\.com$/.test(normalized)) return true;
  if (/^firstpass-signup-gate-\d+@mailinator\.com$/.test(normalized)) return true;
  const domain = normalized.split('@')[1] ?? '';
  return ['example.com', 'example.org', 'example.net', 'localhost'].includes(domain) ||
    /(?:^|\.)(?:invalid|test|example)$/.test(domain);
}

function grantIdentity(options, userId) {
  if (options.grantId) return options.grantId;
  return `founding:${createHash('sha256').update(JSON.stringify({
    userId, before: options.before, at: options.at,
  })).digest('hex')}`;
}

export async function grantAccess(db, options, { pageSize = 1000 } = {}) {
  if (!Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 1000) throw new Error('invalid user page size');
  const counts = { scanned: 0, eligible: 0, skippedTest: 0, skippedDeleting: 0, unchanged: 0, planned: 0, applied: 0 };
  const seen = new Set();
  let matched = false;
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: pageSize });
    if (error) throw error;
    if (!Array.isArray(data?.users)) throw new Error('user list unavailable');
    for (const user of data.users) {
      if (typeof user.id !== 'string' || !user.id) throw new Error('invalid account identity');
      if (seen.has(user.id)) continue;
      seen.add(user.id);
      counts.scanned++;
      const email = String(user.email ?? '').trim().toLowerCase();
      if (options.email && email !== options.email) continue;
      matched = true;
      if (isTestEmail(email)) { counts.skippedTest++; continue; }
      if (!email) continue;
      if (options.before) {
        const created = Date.parse(user.created_at);
        if (!Number.isFinite(created)) throw new Error('account creation date unavailable');
        if (created >= Date.parse(options.before)) continue;
      }
      counts.eligible++;
      const row = await membershipFor(db, user.id);
      if (row?.deleting) { counts.skippedDeleting++; continue; }
      const before = row?.state ?? emptyBillingState();
      const request = { id: grantIdentity(options, user.id), source: options.source, from: Date.parse(options.at) };
      const after = applyGrant(before, request);
      if (after === before) { counts.unchanged++; continue; }
      counts.planned++;
      if (options.apply) {
        await changeMembership(db, user.id, (state) => applyGrant(state, request));
        counts.applied++;
      }
    }
    if (data.users.length < pageSize) break;
  }
  if (options.email && !matched) throw new Error('account not found');
  return counts;
}

async function createDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('database environment is missing');
  const { createClient } = await import('@supabase/supabase-js');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function runCli(argv, dependencies = {}) {
  const write = dependencies.write ?? ((line) => process.stdout.write(`${line}\n`));
  try {
    // Parse before creating a client, including when flags would only read.
    const options = parseArguments(argv);
    const db = await (dependencies.createDb ?? createDb)();
    write(JSON.stringify(await grantAccess(db, options)));
    return 0;
  } catch {
    // SDK errors can contain a request URL or personal information. Do not
    // print them. A partially applied batch is safe to rerun with the same
    // dates and identities; it stops at the first failure.
    write('Grant command failed. Check flags, dates, database access and eligibility. No further accounts were processed.');
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = await runCli(process.argv.slice(2));
}
