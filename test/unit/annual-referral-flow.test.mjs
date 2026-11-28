import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadTypeScript } from '../load-typescript.mjs';
import { LEGAL } from '../../lib/site/legal.ts';
import * as pricingCopy from '../../lib/site/pricing-copy.ts';
import * as referralPath from '../../lib/site/referral-path.ts';
import * as reset from '../../lib/site/reset.ts';
import { annualReferralOffered } from '../../lib/billing/runtime.ts';

const code = 'a58aedc6-e442-4d50-ba03-c9fa05c06b4e';
const path = '/r/' + code;
const origin = 'https://example.test';
const load = (file, deps) => loadTypeScript(new URL('../../' + file, import.meta.url), deps);
const nav = { redirect(path) { throw Object.assign(new Error('redirect'), { path }); } };
const goes = (call, path) => assert.rejects(call, error => error.path === path);
const userAuth = user => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user } }) } }) });
const link = ({ children, ...props }) => jsx.jsx('a', { ...props, children });
const shell = ({ title, lead, children, footer }) => jsx.jsxs('main', { children: [title, lead, children, footer] });
const formWith = fields => { const form = new FormData(); for (const [k, v] of Object.entries(fields)) form.set(k, v); return form; };

test('enrollment needs the live annual offer, its new price configuration and a separate pilot switch', () => {
  const settings = { BILLING_ANNUAL_REFERRALS: '1', BILLING_LIVE: '1', BILLING_LAUNCH_AT: '2026-01-01T00:00:00Z',
    BILLING_RENEWING: '1', STRIPE_RENEWING_MONTHLY_PRICE_ID: 'price_m', STRIPE_RENEWING_ANNUAL_99_PRICE_ID: 'price_a' };
  const now = Date.parse('2026-11-27T00:00:00Z');
  assert.equal(annualReferralOffered(settings, now), true);
  for (const key of Object.keys(settings)) assert.equal(annualReferralOffered({ ...settings, [key]: '' }, now), false, key);
  assert.equal(annualReferralOffered({ ...settings, BILLING_PROVIDER_MODE: 'live' }, now), false);
});

test('share action takes the referrer from the authenticated session and confirms availability', async () => {
  let owner, enabled = true, available = true, user = { id: 'referrer' };
  const action = () => load('app/refer/actions.ts', {
    'next/navigation': nav, '@/lib/billing/runtime': { annualReferralOffered: () => enabled },
    '@/lib/billing/referrals': { inviteFor: async (_db, who) => { owner = who; return code; }, inviteAvailable: async () => available },
    '@/lib/site/auth': { requestOrigin: async () => origin }, '@/lib/exam/db': { serviceClient: () => ({}) },
    '@/lib/supabase/server': userAuth(user),
  }).createInvite({}, formWith({ usEligible: 'yes', referrer: 'forged' }));
  assert.deepEqual(await action(), { link: origin + path }); assert.equal(owner, 'referrer');
  available = false; assert.match((await action()).error, /ten/);
  user = null; await goes(action, '/login?next=/refer');
  enabled = false; assert.match((await action()).error, /closed/);
});

test('public invitation retains the code through both auth choices, checks availability, and exposes only annual checkout', async () => {
  let user = null, available = true, enabled = true, codeRead, planOk = true;
  async function invite(value = code) {
    const page = load('app/r/[code]/page.tsx', {
      'react/jsx-runtime': jsx, 'next/link': link, '@/components/site/AuthShell': { AuthShell: shell },
      '@/components/site/buttons': { buttonPrimary: 'button' },
      '@/app/dashboard/PlanActions': { RenewingPurchase: ({ referralCode }) => jsx.jsx('button', { children: referralCode }) },
      '@/lib/billing/runtime': { annualReferralOffered: () => enabled },
      '@/lib/billing/referrals': { inviteAvailable: async (_db, c) => { codeRead = c; if (available instanceof Error) throw available; return available; } },
      '@/lib/billing/membership': { planFor: async () => ({ offer: 'renewing', canCheckout: planOk }) },
      '@/lib/supabase/server': userAuth(user), '@/lib/exam/db': { serviceClient: () => ({}) },
      '@/lib/site/referral-path': referralPath, '@/lib/site/legal': { LEGAL }, '@/lib/site/pricing-copy': pricingCopy, './actions': { saveForFree() {} },
    }).default;
    return renderToStaticMarkup(await page({ params: Promise.resolve({ code: value }), searchParams: Promise.resolve({}) }));
  }
  const guest = await invite();
  assert.match(guest, /US\$99/); assert.match(guest, /\$10 back/); assert.match(guest, /\$20/);
  assert.match(guest, /Get 100 free questions each week from a bank of 8,000 original Step 1 questions/);
  for (const route of ['/signup', '/login']) assert.ok(guest.includes(route + '?next=' + encodeURIComponent(path)));
  user = { id: 'buyer' };
  assert.match(await invite(), new RegExp(code + '</button>')); assert.equal(codeRead, code);
  planOk = false; assert.match(await invite(), /cannot open a new annual checkout/);
  available = false; assert.match(await invite(), /unavailable/);
  available = new Error(); assert.match(await invite(), /couldn’t check this invitation/);
  codeRead = null; assert.match(await invite('invalid'), /unavailable/); assert.equal(codeRead, null);
  enabled = false; assert.match(await invite(), /unavailable/); assert.equal(codeRead, null);
});

test('saving an invite before free study persists only the verified buyer, and failures never claim success', async () => {
  let user = { id: 'buyer' }, accept = true, calls = [];
  function save() {
    const { saveForFree } = load('app/r/[code]/actions.ts', {
      'next/navigation': nav, '@/lib/billing/runtime': { annualReferralOffered: () => true },
      '@/lib/billing/referrals': { claimInvite: async (_db, who, code) => {
        calls.push([who, code]); if (accept instanceof Error) throw accept; return accept;
      } }, '@/lib/supabase/server': userAuth(user), '@/lib/exam/db': { serviceClient: () => ({}) }, '@/lib/site/referral-path': referralPath,
    });
    return saveForFree(code, formWith({ usEligible: 'yes', buyer: 'forged' }));
  }
  await goes(save, '/dashboard?notice=referral-saved'); assert.deepEqual(calls, [['buyer', code]]);
  accept = false; await goes(save, path + '?error=ineligible');
  accept = new Error(); await goes(save, path + '?error=unavailable');
  user = null; await goes(save, '/login?next=' + encodeURIComponent(path)); assert.equal(calls.length, 3);
});

test('an invite survives immediate sign-up, sign-in, and signup email confirmation without changing reset destinations', async () => {
  const values = new Map();
  const jar = { has: key => values.has(key), get: key => values.has(key) ? { value: values.get(key) } : undefined,
    set(key, val, options) { assert.ok(options.httpOnly && options.secure); values.set(key, val); }, delete: key => values.delete(key) };
  const headers = { cookies: async () => jar };
  const safeNext = load('lib/site/auth.ts', { 'next/headers': headers, './password': { MIN_PASSWORD: 12 } }).safeNext;
  let session = {}, opened = true, recovery = false;
  const auth = { createClient: async () => ({ auth: {
    signUp: async req => { assert.equal(req.options.emailRedirectTo, origin + '/auth/callback'); return { data: { session }, error: null }; },
    signInWithPassword: async () => ({ error: null }),
    exchangeCodeForSession: async () => ({ data: { redirectType: recovery ? 'recovery' : null }, error: opened ? null : {} }),
  } }) };
  const deps = { 'next/cache': { revalidatePath() {} }, 'next/headers': headers, 'next/navigation': nav,
    '@/lib/supabase/server': auth, '@/lib/site/auth': { MIN_PASSWORD: 12, safeNext, requestOrigin: async () => origin },
    '@/lib/site/referral-path': referralPath, '@/lib/site/link-cookies': { forgetLinkCookies() {} }, '@/lib/site/reset': reset };
  const signup = load('app/signup/actions.ts', deps).signUp;
  const login = load('app/login/actions.ts', deps).signIn;
  const form = formWith({ email: 'student@example.test', password: 'long-enough-password', next: path });
  await goes(() => signup({}, form), path);
  await goes(() => login({}, form), path);
  session = null;
  assert.equal((await signup({}, form)).status, 'sent');
  assert.equal(jar.get(referralPath.SIGNUP_REFERRAL_COOKIE).value, path);
  const callback = load('app/auth/callback/route.ts', { ...deps, 'next/server': { NextResponse: { redirect: url => url } } }).GET;
  const request = new Request(origin + '/auth/callback?code=example');
  opened = false;
  assert.equal(await callback(request), origin + '/login?error=link&next=' + encodeURIComponent(path));
  opened = true;
  assert.equal(await callback(request), origin + path); assert.equal(values.size, 0);
  values.set(referralPath.SIGNUP_REFERRAL_COOKIE, path); recovery = true;
  assert.equal(await callback(request), origin + '/account/password');
  for (const next of ['//external.test', '/r/bad', path + '?next=//external.test']) {
    assert.equal(referralPath.signupReferralPath(next), null);
  }
});
