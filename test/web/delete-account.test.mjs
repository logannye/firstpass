// "Delete account", end to end: the real page in a real browser, the real
// action, the real database. The privacy policy tells people this button
// removes their sign-in and their practice record at once; this is the test
// that it does.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { BASE } from './server.mjs';
import { sessionFor, userIdFor, haveEnv } from './session.mjs';

// This file's OWN user: see the warning in session.mjs. It is deleted by the
// last test here and created again by the next run.
const EMAIL = 'firstpass-delete-test@mailinator.com';
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SRK = process.env.SUPABASE_SERVICE_ROLE_KEY;
const skip = !haveEnv && 'Supabase env not set';
const service = (path, init = {}) => fetch(`${URL_}${path}`, {
  ...init, headers: { apikey: SRK, Authorization: `Bearer ${SRK}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
});
const rows = async (path) => {
  const res = await service(`/rest/v1/${path}`);
  assert.ok(res.ok, `${path}: ${res.status}`);
  return res.json();
};
const api = (path, cookie, init = {}) => fetch(`${BASE}${path}`, {
  ...init, headers: { cookie, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
});

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser.close(); });

async function signedInPage(cookieHeader) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.addCookies(cookieHeader.split('; ').map((pair) => {
    const at = pair.indexOf('=');
    return { name: pair.slice(0, at), value: pair.slice(at + 1), url: BASE };
  }));
  return { context, page: await context.newPage() };
}

test('the dashboard links to the delete page, and the page names the account', { skip }, async () => {
  const { context, page } = await signedInPage(await sessionFor(EMAIL));
  try {
    await page.goto(BASE + '/dashboard');
    await page.click('a[href="/account/delete"]');
    await page.waitForURL(BASE + '/account/delete');
    assert.match(await page.innerText('main'), new RegExp(EMAIL.replace(/[.+]/g, '\\$&')));
    assert.match(await page.innerText('main'), /It cannot be undone\./);
    assert.match(await page.getAttribute('meta[name="robots"]', 'content'), /noindex/);
  } finally { await context.close(); }
});

test('the wrong address deletes nothing', { skip }, async () => {
  const cookie = await sessionFor(EMAIL);
  const id = await userIdFor(EMAIL);
  const { context, page } = await signedInPage(cookie);
  try {
    await page.goto(BASE + '/account/delete');
    await page.fill('input[name="confirm"]', 'someone-else@mailinator.com');
    await page.click('button[type="submit"]');
    // Inside the form: the framework keeps an empty role="alert" of its own
    // on every page, for announcing navigation.
    await page.waitForSelector('form [role="alert"]');
    assert.match(await page.innerText('form [role="alert"]'), /not the email address on this account\. Nothing was deleted\./);
    assert.equal(new URL(page.url()).pathname, '/account/delete');
  } finally { await context.close(); }
  assert.equal((await service(`/auth/v1/admin/users/${id}`)).status, 200, 'the account was deleted on a wrong confirmation');
  assert.equal((await api('/api/block', cookie)).status, 200, 'the session stopped working');
});

test('the right address deletes the sign-in, every block, answer and exam day, and signs the browser out', { skip }, async () => {
  const cookie = await sessionFor(EMAIL);
  const id = await userIdFor(EMAIL);

  // A practice record of every kind the policy lists: a finished study block
  // with an answer in it, and an exam day.
  const created = await api('/api/block', cookie, { method: 'POST', body: JSON.stringify({ size: 10 }) });
  assert.equal(created.status, 200);
  const block = await created.json();
  const answered = await api(`/api/block/${block.blockId}/response`, cookie, {
    method: 'PATCH', body: JSON.stringify({ itemId: block.items[0].id, chosen: 'A' }),
  });
  assert.equal(answered.status, 200, await answered.text());
  assert.equal((await api(`/api/block/${block.blockId}/end`, cookie, { method: 'POST' })).status, 200);
  assert.equal((await api('/api/exam-session', cookie, { method: 'POST' })).status, 201);

  // The control: all of it is there before the button is pressed. Without
  // this, "nothing is left" below would pass on an account that had nothing.
  assert.equal((await rows(`blocks?user_id=eq.${id}&select=id`)).length, 1);
  assert.equal((await rows(`responses?block_id=eq.${block.blockId}&select=item_id`)).length, 1);
  assert.equal((await rows(`exam_sessions?user_id=eq.${id}&select=id`)).length, 1);

  const { context, page } = await signedInPage(cookie);
  try {
    await page.goto(BASE + '/account/delete');
    // Typed the way a person might: capitals and a trailing space.
    await page.fill('input[name="confirm"]', EMAIL.toUpperCase() + ' ');
    await page.click('button[type="submit"]');
    await page.waitForURL(BASE + '/goodbye');
    assert.match(await page.innerText('h1'), /Your account has been deleted\./);
    const left = (await context.cookies(BASE)).filter((c) => /auth-token/.test(c.name) && c.value);
    assert.deepEqual(left.map((c) => c.name), [], 'the browser still holds a session cookie');
    // And the browser really is signed out.
    await page.goto(BASE + '/dashboard');
    assert.equal(new URL(page.url()).pathname, '/login');
  } finally { await context.close(); }

  assert.equal((await service(`/auth/v1/admin/users/${id}`)).status, 404, 'the sign-in record still exists');
  assert.deepEqual(await rows(`blocks?user_id=eq.${id}&select=id`), []);
  assert.deepEqual(await rows(`responses?block_id=eq.${block.blockId}&select=item_id`), []);
  assert.deepEqual(await rows(`exam_sessions?user_id=eq.${id}&select=id`), []);

  // The cookie this test still holds is a signed token with up to an hour
  // left on it. It must open nothing.
  assert.equal((await api('/api/block', cookie)).status, 401);
  const dash = await api('/dashboard', cookie, { redirect: 'manual' });
  assert.ok([302, 303, 307].includes(dash.status), `the dashboard answered ${dash.status} to a deleted account`);
  assert.match(dash.headers.get('location'), /\/login/);
});
