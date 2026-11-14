// Public billing pages can be checked separately from the authenticated web
// tier. BILLING_PAGE_BASE points at a local server using placeholder keys.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE as WEB_BASE } from './server.mjs';

const BASE = process.env.BILLING_PAGE_BASE || WEB_BASE;
const live = process.env.BILLING_PAGE_LIVE === '1';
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
  for (const wording of ['$15 a month. The fourth payment is the last.', 'two years from that payment', '100 questions a week', 'Stop any time', 'choose to buy again', 'Reports for days you have already sat stay yours']) {
    assert.ok(text.includes(wording), `missing ${wording}`);
  }
  assert.doesNotMatch(text.replace('100 questions a week', ''), /\b\d{3,}\s+(questions|items|images)\b/);
});

test('signup and landing match the enabled offer without changing account creation', async () => {
  for (const path of ['/', '/signup']) {
    const { status, html } = await page(path);
    assert.equal(status, 200);
    const text = visible(html);
    assert.match(text, live ? /Free to start\. No card needed\./ : /Free\. No card needed\./);
    if (live) assert.doesNotMatch(text, /Free\. No card needed\./);
  }
});

test('the sitemap lists pricing only when the page is available', async () => {
  const { status, html } = await page('/sitemap.xml');
  assert.equal(status, 200);
  assert.equal(/\/pricing<\/loc>/.test(html), live);
});

test('terms and privacy describe current or prospective payment handling consistently', async () => {
  const terms = visible((await page('/terms')).html);
  const privacy = visible((await page('/privacy')).html);
  assert.match(terms, /two years from that payment, with no further automatic payments/);
  assert.match(terms, /new purchase, with its own payments, only if you ask for it/);
  assert.match(privacy, /purchase cycles, invoices and their payment or refund status/);
  if (live) {
    assert.doesNotMatch(terms, /No paid plan is offered yet/);
    assert.doesNotMatch(privacy, /firstpass takes no payment today/);
    assert.match(privacy, /Four companies process data/);
    assert.match(privacy, /Beyond those six/);
  } else {
    assert.match(terms, /No paid plan is offered yet/);
    assert.match(privacy, /firstpass takes no payment today/);
    assert.match(privacy, /Three companies process data/);
    assert.match(privacy, /Beyond those five/);
  }
});
