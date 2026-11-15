#!/usr/bin/env node
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { boundedJsonRequest, parseBillingHealth } from '../lib/billing/health.ts';

export const HEALTH_URL = 'https://firstpassmd.com/api/billing/health';
const RESEND_URL = 'https://api.resend.com/emails';
const FROM = 'FirstPass <no-reply@firstpassmd.com>';
const DEFAULT_TO = 'support@firstpassmd.com';

export function parseArguments(args) {
  if (args.length > 1 || (args.length === 1 && !['--send', '--dry-run'].includes(args[0]))) {
    throw new Error('Usage: node tools/billing-watchdog.mjs [--dry-run | --send]');
  }
  return { send: args[0] === '--send' };
}

function notification(now, to) {
  if (!Number.isFinite(now)) throw new Error('invalid watchdog time');
  const hour = new Date(now).toISOString().slice(0, 13);
  // Fixed construction order gives a canonical body. A deliberate recipient or
  // template change gets a new key; ordinary repeated observations do not.
  const body = JSON.stringify({ from: FROM, to: [to], subject: 'FirstPass billing health needs review',
    text: `FirstPass billing health was unhealthy or could not be verified during UTC hour ${hour}:00.\n\nReview the billing health endpoint and incident runbook. This notification does not acknowledge an incident or establish payment state. Check current health before acting.\n\nhttps://firstpassmd.com\n` });
  return {
    key: `firstpass-billing-health-v1/firstpassmd.com/${hour}/${createHash('sha256').update(body).digest('hex')}`,
    // Do not add the current reason, precise check time, request ID, or user
    // details: every request sharing this hour's key must have identical body.
    body,
  };
}

export async function runWatchdog({ env = process.env, send = false, fetch: network = fetch, now = Date.now(),
  healthMs = 10_000, sendMs = 8000, wait = ms => new Promise(resolve => setTimeout(resolve, ms)) } = {}) {
  const token = env.BILLING_HEALTH_TOKEN, to = env.BILLING_ALERT_TO || DEFAULT_TO;
  if (!token || token.length < 32 || token.length > 256 || /\s/.test(token)) throw new Error('Watchdog health token is missing or invalid.');
  if (send && (env.BILLING_WATCHDOG_ENABLED !== '1' || !/^re_[A-Za-z0-9_-]+$/.test(env.RESEND_API_KEY ?? ''))) {
    throw new Error('Sending requires --send, BILLING_WATCHDOG_ENABLED=1 and a Resend application key.');
  }
  if (!/^[A-Za-z0-9.!#$%&'*+\-/=?^_`{|}~]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(to) || to.length > 254) throw new Error('Invalid alert recipient.');
  if (!Number.isFinite(healthMs) || !Number.isFinite(sendMs) || healthMs <= 0 || healthMs > 10_000 || sendMs <= 0 || sendMs > 8000) throw new Error('Invalid watchdog budget.');
  const message = notification(now, to);
  let health = { healthy: false, reason: 'health_unavailable' };
  try {
    const result = await boundedJsonRequest(HEALTH_URL, { method: 'GET', headers: { authorization: `Bearer ${token}` }, cache: 'no-store' }, healthMs, network);
    const parsed = parseBillingHealth(result.data);
    if ((parsed.healthy && result.status === 200) || (!parsed.healthy && result.status === 503)) health = parsed;
  } catch { /* No response/error text enters the alert or console. */ }
  if (health.healthy) return { ...health, delivery: 'not-needed', attempts: 0 };
  if (!send) return { ...health, delivery: 'dry-run', attempts: 0 };

  for (let attempt = 1; attempt <= 3; attempt++) {
    let retry = true;
    try {
      const response = await boundedJsonRequest(RESEND_URL, { method: 'POST', headers: {
        authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json', 'Idempotency-Key': message.key,
      }, body: message.body }, sendMs, network);
      if (response.status === 200 && typeof response.data?.id === 'string' && response.data.id.length > 0) {
        return { ...health, delivery: 'accepted', attempts: attempt };
      }
      retry = response.status === 429 || response.status >= 500 ||
        (response.status === 409 && response.data?.name === 'concurrent_idempotent_requests');
    } catch { /* Unknown delivery: retry the identical request with its key. */ }
    if (!retry || attempt === 3) return { ...health, delivery: 'failed', attempts: attempt };
    await wait(attempt * 500);
  }
  throw new Error('unreachable watchdog state');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = await runWatchdog(parseArguments(process.argv.slice(2)));
    console.log(JSON.stringify(result));
    // An unhealthy run stays visibly failed even if Resend accepted the alert.
    if (!result.healthy) process.exitCode = 1;
  } catch {
    console.error('Billing watchdog configuration or execution failed. No private details logged.');
    process.exitCode = 1;
  }
}
