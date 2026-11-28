// Public billing pages can be checked separately from the authenticated web
// tier. BILLING_PAGE_BASE points at a local server using placeholder keys.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE as WEB_BASE } from './server.mjs';
import { freeAccountLead, searchDescription, signupLead } from '../../lib/site/pricing-copy.ts';

const BASE = process.env.BILLING_PAGE_BASE || WEB_BASE;
const live = process.env.BILLING_PAGE_LIVE === '1';
const servicing = process.env.BILLING_PAGE_SERVICING === '1';
const visible = (html) => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
async function page(path) {
  const response = await fetch(BASE + path, { redirect: 'manual' });
  return { status: response.status, html: await response.text() };
}

test(`pricing ${live ? 'is offered' : 'is absent'} in the selected server mode`, async () => {
  const { status, html } = await page('/pricing');
  assert.equal(status, live ? 200 : 404);
  const text = visible(html);
  if (!live) {
    assert.doesNotMatch(text, /\$15 a month|100 questions a week/);
    return;
  }
  for (const wording of ['$15 a month, including tax. The fourth payment is the last.', '730 days from that payment', '100 questions a week', 'Stop any time', 'choose to buy again', 'Reports for days you have already sat stay yours']) {
    assert.ok(text.includes(wording), `missing ${wording}`);
  }
  assert.doesNotMatch(text.replaceAll('100 questions a week', ''), /\b\d{3,}\s+(questions|items|images)\b/);
});

test(`the purchase ${live ? 'takes a visitor without an account to sign up and back' : 'is absent'} in the selected server mode`, async () => {
  const purchase = await fetch(BASE + '/full-access', { redirect: 'manual' });
  if (!live) {
    assert.equal(purchase.status, 404);
    return;
  }
  // The plans page sends a buyer straight to the purchase, not to the dashboard.
  assert.match((await page('/pricing')).html, /href="\/full-access"[^>]*>Get full access<\/a>/);
  // Nobody is signed in here: the purchase asks for an account first and
  // names itself as the place to come back to.
  assert.equal(purchase.status, 307);
  const onward = new URL(purchase.headers.get('location'), BASE);
  assert.equal(onward.origin, new URL(BASE).origin);
  assert.equal(onward.pathname + onward.search, '/signup?next=/full-access');
  const signup = await page('/signup?next=/full-access');
  assert.equal(signup.status, 200);
  assert.match(visible(signup.html), /Create your account to continue to secure payment\./);
  assert.match(signup.html, /<input[^>]*type="hidden"[^>]*name="next"[^>]*value="\/full-access"/);
  // A destination on another site is never carried into the form.
  const hostile = await page('/signup?next=https://example.com/full-access');
  assert.equal(hostile.status, 200);
  assert.doesNotMatch(hostile.html, /name="next"/);
  assert.ok(visible(hostile.html).includes(freeAccountLead));
});

test('signup and landing match the enabled offer without changing account creation', async () => {
  for (const path of ['/', '/signup']) {
    const { status, html } = await page(path);
    assert.equal(status, 200);
    const text = visible(html);
    assert.ok(text.includes(live && path === '/signup' ? freeAccountLead : signupLead(live)));
    if (live) assert.doesNotMatch(text, /Free\. No card needed\./);
  }
});

test('the sitemap lists pricing only when the page is available', async () => {
  const { status, html } = await page('/sitemap.xml');
  assert.equal(status, 200);
  assert.equal(/\/pricing<\/loc>/.test(html), live);
});

test('search metadata and the shared footer follow the runtime offer', async () => {
  const { html } = await page('/');
  const expected = searchDescription(live);
  for (const name of ['description', 'og:description', 'twitter:description']) {
    const tag = html.match(new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`));
    assert.equal(tag?.[1], expected, `stale ${name}`);
  }
  const credits = (await page('/credits')).html;
  assert.equal(/href="\/pricing"[^>]*>Plans<\/a>/.test(credits), live);
});

test('terms and privacy describe current or prospective payment handling consistently', async () => {
  const terms = visible((await page('/terms')).html);
  const privacy = visible((await page('/privacy')).html);
  assert.match(terms, /730 days from that payment, with no further automatic payments/);
  assert.match(terms, /No new purchase starts automatically/);
  assert.match(privacy, /purchase cycles, invoices and their payment, refund or dispute status/);
  if (live || servicing) {
    assert.doesNotMatch(terms, /No paid plan is offered yet/);
    assert.doesNotMatch(privacy, /firstpass takes no payment today/);
    assert.match(privacy, /Four companies help firstpass run/);
    assert.match(privacy, /Beyond those six/);
    if (!live) {
      assert.match(terms, /New purchases are paused/);
      assert.match(privacy, /New purchases are paused/);
    }
  } else {
    assert.match(terms, /No paid plan is offered yet/);
    assert.match(privacy, /firstpass takes no payment today/);
    assert.match(privacy, /Three companies help firstpass run/);
    assert.match(privacy, /Beyond those five/);
  }
});
