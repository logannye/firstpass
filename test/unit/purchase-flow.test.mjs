// The way from "I want full access" to Stripe, held one step at a time.
//
// Every button that offers full access leads to /full-access. That page sends
// each visitor to the step they are actually on: a guest makes an account and
// comes straight back, a free account sees the purchase, and anyone else is
// sent to the dashboard, which says where their payment stands. Before this,
// a guest who pressed the button on the plans page was sent to the sign-in
// form, with no account to sign in to.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadTypeScript } from '../load-typescript.mjs';
import * as referralPath from '../../lib/site/referral-path.ts';
import { startDecision } from '../../lib/billing/start-decision.ts';
import * as pricingCopy from '../../lib/site/pricing-copy.ts';
import { CRAWL_DISALLOWED, indexedPaths } from '../../lib/site/url.ts';

const read = file => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
const Link = ({ children, ...props }) => jsx.jsx('a', { ...props, children });
class Redirect extends Error { constructor(path) { super(`redirect ${path}`); this.path = path; } }
const navigation = { redirect(path) { throw new Redirect(path); }, notFound() { throw new Error('not found'); } };
// Where a call ends up: the path it redirected to, or null if it rendered.
async function destination(run) {
  try { await run(); } catch (error) { if (error instanceof Redirect) return error.path; throw error; }
  return null;
}
const { safeNext } = loadTypeScript(new URL('../../lib/site/auth.ts', import.meta.url), {
  'next/headers': { headers: async () => new Map() }, './password': { MIN_PASSWORD: 12 },
});
const AuthShell = ({ title, lead, children, footer }) => jsx.jsxs('main', {
  children: [jsx.jsx('h1', { children: title }, 'h'), jsx.jsx('p', { className: 'lead', children: lead }, 'l'), children, jsx.jsx('p', { className: 'footer', children: footer }, 'f')],
});
const signedIn = user => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user } }) } }) });
const HOSTILE = ['https://evil.example/full-access', '//evil.example', '/\\evil.example', 'full-access', '', ['/full-access']];

function purchasePage({ user = { id: 'owner' }, plan, offers = true, fail = false } = {}) {
  const seen = { reads: 0 };
  const module = loadTypeScript(new URL('../../app/full-access/page.tsx', import.meta.url), {
    'react/jsx-runtime': jsx, 'next/link': Link, 'next/navigation': navigation,
    '@/components/site/AuthShell': { AuthShell }, '@/lib/site/pricing-copy': pricingCopy,
    '@/app/dashboard/PlanActions': { FullAccessPurchase: ({ paymentsLeft }) => jsx.jsx('button', { 'data-payments-left': paymentsLeft, children: 'Agree and continue to payment' }) },
    '@/lib/billing/membership': { planFor: async (_db, id, _now, live) => { seen.reads++; seen.user = id; seen.live = live; if (fail) throw new Error('read unavailable'); return plan; } },
    '@/lib/billing/runtime': { billingLive: () => true, billingOffersLive: () => offers },
    '@/lib/exam/db': { serviceClient: () => ({}) },
    '@/lib/supabase/server': signedIn(user),
  });
  return { seen, module, open: async () => renderToStaticMarkup(await module.default()) };
}
const free = (changes = {}) => ({ full: false, paymentsLeft: 4, canCheckout: true, canResumeCheckout: false, paymentState: null, ...changes });

test('a guest who chooses full access is sent to make an account, with the way back kept', async () => {
  const f = purchasePage({ user: null, plan: free() });
  assert.equal(await destination(f.open), '/signup?next=/full-access');
  assert.equal(f.seen.reads, 0, 'no plan is read for someone who is not signed in');
});

test('a free account sees the purchase with the payments the server says are left', async () => {
  for (const left of [4, 3, 1]) {
    const f = purchasePage({ plan: free({ paymentsLeft: left }) });
    const page = await f.open();
    assert.match(page, new RegExp(`data-payments-left="${left}"`));
    assert.match(page, /<h1>Full access<\/h1>/);
    assert.match(page, /href="\/dashboard"/, 'there is a way out that is not the back button');
    assert.equal(f.seen.user, 'owner'); assert.equal(f.seen.live, true);
  }
});

test('a buyer who stepped back from Stripe gets the purchase again, not a dead end', async () => {
  const f = purchasePage({ plan: free({ canCheckout: false, canResumeCheckout: true, paymentState: 'pending' }) });
  assert.match(await f.open(), /Agree and continue to payment/);
});

test('an account that cannot buy right now is sent to the dashboard, which says why', async () => {
  for (const plan of [free({ full: true, canCheckout: false }), free({ canCheckout: false, paymentState: 'pending' }),
      free({ canCheckout: false, paymentState: 'failed' }), free({ canCheckout: false, paymentState: 'stopping' })]) {
    assert.equal(await destination(purchasePage({ plan }).open), '/dashboard#your-plan');
  }
  const silenced = console.error; console.error = () => {};
  try { assert.equal(await destination(purchasePage({ fail: true }).open), '/dashboard#your-plan', 'a plan that cannot be read is never guessed at'); }
  finally { console.error = silenced; }
});

test('the purchase screen does not exist while purchases are paused, and is kept out of search', async () => {
  const guest = purchasePage({ user: null, offers: false, plan: free() });
  await assert.rejects(guest.open(), /not found/);
  assert.equal(guest.seen.reads, 0);
  // An account can still arrive: from a dashboard drawn before the pause, or
  // straight from signing up to buy. It gets its dashboard, not a missing page.
  const f = purchasePage({ offers: false, plan: free() });
  assert.equal(await destination(f.open), '/dashboard');
  assert.equal(f.seen.reads, 0, 'no purchase is prepared while purchases are paused');
  assert.deepEqual(f.module.metadata.robots, { index: false, follow: false });
  assert.ok(CRAWL_DISALLOWED.includes('/full-access'));
  assert.equal(indexedPaths(true).includes('/full-access'), false);
});

function signupAction() {
  const asked = [];
  const module = loadTypeScript(new URL('../../app/signup/actions.ts', import.meta.url), {
    'next/cache': { revalidatePath() {} }, 'next/headers': { cookies: async () => ({}) }, 'next/navigation': navigation,
    '@/lib/supabase/server': { createClient: async () => ({ auth: { signUp: async request => { asked.push(request); return { data: { session: {} }, error: null }; } } }) },
    '@/lib/site/auth': { MIN_PASSWORD: 12, requestOrigin: async () => 'https://example.test', safeNext },
    '@/lib/site/link-cookies': { forgetLinkCookies() {} }, '@/lib/site/referral-path': referralPath,
  });
  return { asked, submit: fields => destination(() => {
    const form = new FormData();
    for (const [name, value] of Object.entries({ email: 'student@example.test', password: 'a long enough phrase', ...fields })) form.set(name, value);
    return module.signUp({ status: 'idle' }, form);
  }) };
}

test('a new account goes on to the purchase it came for, and to the dashboard otherwise', async () => {
  const f = signupAction();
  assert.equal(await f.submit({ next: '/full-access' }), '/full-access');
  assert.equal(await f.submit({}), '/dashboard');
  assert.equal(f.asked[0].options.emailRedirectTo, 'https://example.test/auth/callback', 'the address given to the sign-in service is unchanged');
});

test('the destination carried through sign-up cannot send a new account off the site', async () => {
  const f = signupAction();
  for (const next of HOSTILE.filter(value => typeof value === 'string')) assert.equal(await f.submit({ next }), '/dashboard', next);
});

function signupPage({ user = null, offers = true, referrals = true } = {}) {
  const module = loadTypeScript(new URL('../../app/signup/page.tsx', import.meta.url), {
    'react/jsx-runtime': jsx, 'next/link': Link, 'next/navigation': navigation,
    '@/lib/billing/runtime': { annualReferralOffered: () => referrals && offers, billingLive: () => offers, billingOffersLive: () => offers },
    '@/lib/site/pricing-copy': pricingCopy, '@/components/site/AuthShell': { AuthShell },
    '@/lib/supabase/server': signedIn(user), '@/lib/site/auth': { safeNext }, '@/lib/site/referral-path': referralPath,
    './SignupForm': { SignupForm: ({ next, autoFocus }) => jsx.jsx('form', { 'data-next': next ?? 'none', 'data-autofocus': String(autoFocus) }) },
  });
  return params => module.default({ searchParams: Promise.resolve(params) });
}

test('the sign-up page tells a buyer what comes next and keeps their destination in the form and the sign-in link', async () => {
  const page = renderToStaticMarkup(await signupPage()({ next: '/full-access' }));
  assert.match(page, /Create your account to continue to secure payment\./);
  assert.match(page, /data-next="\/full-access"/);
  assert.match(page, /href="\/login\?next=%2Ffull-access"/);
  assert.doesNotMatch(page, /No card needed/);
});

test('an invited student can create a free account before deciding whether to buy', async () => {
  const path = '/r/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
  const page = renderToStaticMarkup(await signupPage()({ next: path }));
  assert.match(page, /try a study block before deciding on an annual plan/);
  assert.ok(page.includes(`data-next="${path}"`));
  const closed = renderToStaticMarkup(await signupPage({ referrals: false })({ next: path }));
  assert.doesNotMatch(closed, /classmate’s invitation/);
});

test('without a destination the sign-up page is exactly the free one', async () => {
  for (const params of [{}, ...HOSTILE.map(next => ({ next })), { next: '/dashboard' }]) {
    const page = renderToStaticMarkup(await signupPage()(params));
    assert.match(page, /Get 100 free questions each week from a bank of 8,000 original Step 1 questions\. Use the pixel-matched exam screen from your first block\. No card needed\./, JSON.stringify(params));
    assert.match(page, /data-next="none"/); assert.match(page, /href="\/login"/);
    assert.doesNotMatch(page, /Payment for full access/);
  }
  const paused = renderToStaticMarkup(await signupPage({ offers: false })({ next: '/full-access' }));
  assert.match(paused, /Free\. No card needed\./, 'a purchase pause never promises a payment step');
});

test('someone already signed in skips the form and goes where they were going', async () => {
  assert.equal(await destination(() => signupPage({ user: { id: 'owner' } })({ next: '/full-access' })), '/full-access');
  assert.equal(await destination(() => signupPage({ user: { id: 'owner' } })({})), '/dashboard');
  assert.equal(await destination(() => signupPage({ user: { id: 'owner' } })({ next: '//evil.example' })), '/dashboard');
});

function signupForm(state, props) {
  const { SignupForm } = loadTypeScript(new URL('../../app/signup/SignupForm.tsx', import.meta.url), {
    'react/jsx-runtime': jsx, 'next/link': Link,
    react: { useActionState: () => [state, () => {}], useState: initial => [initial, () => {}] },
    '@/components/site/FormControls': {
      Field: ({ name }) => jsx.jsx('input', { name }), PasswordField: () => jsx.jsx('input', { name: 'password' }),
      Notice: ({ children }) => jsx.jsx('p', { role: 'alert', children }), SubmitButton: ({ children }) => jsx.jsx('button', { children }),
    },
    '@/lib/site/password': { MIN_PASSWORD: 12 }, './actions': { signUp() {} },
  });
  return renderToStaticMarkup(SignupForm(props));
}

test('the form carries the destination as one hidden field and adds nothing a visitor has to fill in', () => {
  const withNext = signupForm({ status: 'idle' }, { next: '/full-access' });
  assert.match(withNext, /<input type="hidden" name="next" value="\/full-access"\/>/);
  const plain = signupForm({ status: 'idle' }, {});
  assert.doesNotMatch(plain, /name="next"/);
  // Still an email address, a password and one button: nothing else to do.
  for (const form of [withNext, plain]) {
    assert.equal(form.match(/<input(?![^>]*type="hidden")/g).length, 2);
    assert.equal(form.match(/<button/g).length, 1);
    assert.doesNotMatch(form, /type="checkbox"/);
  }
});

test('an address that already has an account is offered sign-in with the destination kept', () => {
  const taken = { status: 'error', message: 'An account with that email address already exists.', email: 'student@example.test', signIn: true };
  assert.match(signupForm(taken, { next: '/full-access' }), /href="\/login\?next=%2Ffull-access"[^>]*>Sign in instead/);
  assert.match(signupForm(taken, {}), /href="\/login"[^>]*>Sign in instead/);
});

test('the sign-in page hands its destination to sign-up for a visitor with no account', async () => {
  const module = loadTypeScript(new URL('../../app/login/page.tsx', import.meta.url), {
    'react/jsx-runtime': jsx, 'next/link': Link, 'next/navigation': navigation,
    '@/components/site/AuthShell': { AuthShell }, '@/components/site/FormControls': { Notice: ({ children }) => jsx.jsx('p', { children }) },
    '@/lib/supabase/server': signedIn(null), '@/lib/site/auth': { safeNext },
    '@/lib/site/reset': { LINK_LASTS: 'an hour', RESET_EMAIL_HAS_CODE: true },
    './LoginForm': { LoginForm: ({ next }) => jsx.jsx('form', { 'data-next': next }) },
  });
  const page = async params => renderToStaticMarkup(await module.default({ searchParams: Promise.resolve(params) }));
  assert.match(await page({ next: '/full-access' }), /href="\/signup\?next=%2Ffull-access"[^>]*>Create account/);
  assert.match(await page({ next: '/full-access' }), /data-next="\/full-access"/);
  for (const params of [{}, { next: '/dashboard' }, { next: '//evil.example' }]) assert.match(await page(params), /href="\/signup"[^>]*>Create account/);
});

test('every offer of full access leads to the one purchase screen', () => {
  const pricing = read('app/pricing/page.tsx');
  assert.match(pricing, /<Link href="\/full-access" className=\{[^>]*\bbuttonPrimary\b[^>]*>Get full access<\/Link>/);
  assert.doesNotMatch(pricing, /href="\/dashboard"/, 'the plans page no longer sends a buyer to the dashboard to look for the button');
  assert.match(read('app/dashboard/Plan.tsx'), /href="\/full-access"/);
  // The exam launcher builds its link from a fixed path, never from the reply.
  const launcher = read('js/app.js');
  assert.match(launcher, /link\.href = "\/full-access";/);
  assert.doesNotMatch(launcher, /link\.href = (?!"\/full-access")/);
  assert.match(read('lib/billing/managed-checkout.ts'), /cancel_url: `\$\{config\.origin\}\/full-access`/);
});

test('a spent weekly allowance says full access is on sale only when it is', () => {
  const weekly = { allowed: false, served: 100, left: 0, retryAt: '2030-01-04T15:45:00.000Z' };
  const refusal = offersLive => startDecision({ live: true, offersLive, mode: 'study', full: false, resuming: false, weekly, now: Date.parse('2030-01-01T00:00:00Z') });
  assert.equal(refusal(true).status, 429); assert.equal(refusal(true).body.pricing, '/pricing');
  assert.equal(refusal(true).body.code, 'weekly_allowance');
  for (const unknown of [false, undefined]) assert.equal('pricing' in refusal(unknown).body, false);
  // The exam-day refusal is as it was.
  const exam = offersLive => startDecision({ live: true, offersLive, mode: 'exam', full: false, resuming: false });
  assert.equal(exam(true).body.pricing, '/pricing'); assert.equal('pricing' in exam(false).body, false);
});

test('the plans page states the price and both plans up front and folds the fine print', () => {
  const pricing = read('app/pricing/page.tsx');
  // Up front: the two plans, the price, and what happens after the last payment.
  for (const wording of ['{weeklyQuestionAllowance}', '{priceSentence()}', '{accessSentence()}', 'Create a free account', 'Get full access']) {
    assert.ok(pricing.indexOf(wording) > 0 && pricing.indexOf(wording) < pricing.indexOf('<details'), `${wording} is not above the fold`);
  }
  // Folded, and still on the page: nothing a buyer could read before is gone.
  for (const wording of ['Stop any time', 'choose to buy again', 'Reports for days you have already sat stay yours', 'does not promise a result',
      'AAMC fee assistance', 'served in the last seven days', 'Founding members', 'LEGAL.payments.refundDays', 'href="/terms#paid-plans"']) {
    assert.ok(pricing.indexOf(wording) > pricing.indexOf('<details') || wording === 'LEGAL.payments.refundDays' || wording === 'Stop any time', `${wording} left the page`);
    assert.ok(pricing.includes(wording), `${wording} left the page`);
  }
  assert.equal(pricing.match(/<details/g).length, 6);
  assert.doesNotMatch(pricing, /currencyDisclosure/, 'the currency note is on the purchase screen and in the Terms, where a buyer is about to pay');
  assert.doesNotMatch(pricing, /before paid plans begin receive/, 'paid plans have begun: a new visitor is not offered a founding year');
});
