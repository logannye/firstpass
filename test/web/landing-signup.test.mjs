// Creating an account from the landing page, in a real browser: the page a
// visitor arrives on is where the account is made, with two fields and one
// button, and the next thing they see is their dashboard.
//
// The tests that reach the sign-in service use the database the site runs on,
// like the rest of this tier. One account is created through the form and
// deleted again; one is kept between runs to stand for an address that is
// already registered. Both match the tier's test-account pattern, and nothing
// here deletes an address that does not.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { chromium } from 'playwright';
import { BASE } from './server.mjs';
import { haveEnv, TEST_ACCOUNT } from './session.mjs';

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SRK = process.env.SUPABASE_SERVICE_ROLE_KEY;
const skip = !haveEnv && 'Supabase env not set';
const admin = (path, init = {}) => fetch(`${URL_}/auth/v1/admin/${path}`, {
  ...init, headers: { apikey: SRK, Authorization: `Bearer ${SRK}`, 'Content-Type': 'application/json' },
});
async function userIdOrNull(email) {
  const users = await admin('users?per_page=1000').then((r) => r.json());
  return (users.users ?? []).find((u) => u.email === email)?.id ?? null;
}
// A password nobody chose and nobody keeps. It is typed into the form and
// goes no further than this process.
const newPassword = () => randomBytes(18).toString('base64url');

const FORM = '#create-account form';
const EMAIL_FIELD = `${FORM} input[name="email"]`;
const PASSWORD_FIELD = `${FORM} input[name="password"]`;
const BUTTON = `${FORM} button[type="submit"]`;
const HINT = `${FORM} p[id$="-hint"]`;
// Inside the form: the framework keeps an empty role="alert" of its own on
// every page, for announcing navigation.
const ALERT = `${FORM} [role="alert"]`;

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser.close(); });

async function landing(viewport = { width: 1280, height: 900 }) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  // Every request the form makes, so a test can say that nothing was sent.
  const posts = [];
  page.on('request', (request) => { if (request.method() === 'POST') posts.push(request.url()); });
  await page.goto(BASE + '/');
  await page.waitForSelector(BUTTON);
  return { context, page, posts };
}

// "As few clicks as possible" starts with none: the form is on screen when
// the page opens. A small laptop shows all of it. A small phone shows the
// headline, the form's own heading and its first field, so what the page is
// for is in view before anything is scrolled.
test('the sign-up form is in view when the landing page opens', async () => {
  const bottom = async (page, selector) => {
    const box = await page.locator(selector).boundingBox();
    return box.y + box.height;
  };

  const laptop = await landing({ width: 1280, height: 720 });
  try {
    assert.ok(await bottom(laptop.page, BUTTON) <= 720, 'on a 1280 by 720 screen the Create account button is below the fold');
    assert.equal(await laptop.page.locator('#create-account h2').innerText(), 'Create your account');
  } finally { await laptop.context.close(); }

  const phone = await landing({ width: 375, height: 667 });
  try {
    assert.ok(await bottom(phone.page, 'h1') < await bottom(phone.page, EMAIL_FIELD), 'the headline comes after the form');
    assert.ok(await bottom(phone.page, EMAIL_FIELD) <= 667, 'on a 375 by 667 phone the email field is below the fold');
    // Nothing takes the keyboard on arrival: on a phone it would cover the
    // headline before anyone had read it.
    assert.equal(await phone.page.evaluate(() => document.activeElement?.tagName), 'BODY');
  } finally { await phone.context.close(); }
});

test('a password that is too short is counted down as it is typed, and is not sent', async () => {
  const { context, page, posts } = await landing();
  try {
    assert.match(await page.innerText(HINT), /^12 characters or more\./);
    await page.fill(EMAIL_FIELD, 'someone@example.com');
    await page.locator(PASSWORD_FIELD).pressSequentially('blue');
    assert.equal(await page.innerText(HINT), '8 more characters to go.');
    await page.locator(PASSWORD_FIELD).pressSequentially(' kettle');
    assert.equal(await page.innerText(HINT), '1 more character to go.');

    await page.click(BUTTON);
    // The browser stops the form itself and points at the field.
    assert.equal(await page.locator(PASSWORD_FIELD).evaluate((el) => el.validity.tooShort), true);
    await page.waitForTimeout(300);
    assert.deepEqual(posts, [], 'a short password was sent to the server');
    assert.equal(new URL(page.url()).pathname, '/');

    await page.locator(PASSWORD_FIELD).pressSequentially('s');
    assert.equal(await page.innerText(HINT), 'Long enough.');
    assert.equal(await page.innerText(`${FORM} [role="status"]`), 'The password is long enough.');
  } finally { await context.close(); }
});

// The browser accepts name@gmail as an email address; the server does not.
// The answer comes back on the same page, says what to do, and leaves both
// fields as they were typed. No account is asked for.
test('a mistyped email address is explained, and the password does not have to be typed again', async () => {
  const { context, page } = await landing();
  try {
    const password = newPassword();
    await page.fill(EMAIL_FIELD, 'name@gmail');
    await page.fill(PASSWORD_FIELD, password);
    await page.click(BUTTON);
    await page.waitForSelector(ALERT);
    assert.equal(await page.innerText(ALERT), 'That email address looks incomplete. Check it and try again.');
    assert.equal(new URL(page.url()).pathname, '/');
    assert.equal(await page.inputValue(EMAIL_FIELD), 'name@gmail');
    assert.equal(await page.inputValue(PASSWORD_FIELD), password, 'the password was cleared by the error');
    assert.equal(await page.innerText(HINT), 'Long enough.');
  } finally { await context.close(); }
});

test('an account is created from the landing page in one step, and opens on the dashboard', { skip }, async () => {
  const email = `firstpass-landing-${Date.now().toString(36)}-test@mailinator.com`;
  assert.match(email, TEST_ACCOUNT);
  const { context, page } = await landing();
  let created = null;
  try {
    await page.fill(EMAIL_FIELD, email);
    await page.fill(PASSWORD_FIELD, newPassword());
    await page.click(BUTTON);
    await page.waitForURL(BASE + '/dashboard');
    // Signed in, as the account just made: the dashboard names it.
    assert.match(await page.innerText('body'), new RegExp(email.replace(/[.+]/g, '\\$&')));
    created = await userIdOrNull(email);
    assert.ok(created, 'the dashboard opened but no account exists');

    // The sign-in library keeps three cookies for a confirmation link with
    // every new account, for 400 days. No such link is sent while sign-up
    // signs the visitor straight in, so the site takes them out again
    // (lib/site/link-cookies.ts). What is left is the sign-in cookie.
    const names = (await context.cookies()).map((cookie) => cookie.name);
    assert.deepEqual(names.filter((name) => /-code-verifier$/.test(name)), [],
      'a new account left cookies in the browser that nothing uses');
    assert.ok(names.some((name) => /^sb-.+-auth-token(\.\d+)?$/.test(name)), 'the new account has no sign-in cookie');
  } finally {
    await context.close();
    created ??= await userIdOrNull(email);
    if (created) {
      const del = await admin(`users/${created}`, { method: 'DELETE' });
      assert.ok(del.ok, `could not delete the account this test made: ${del.status}`);
    }
  }
});

// Someone who forgot they already signed up should be one click from the way
// in, not left reading an error.
test('an address that already has an account is told so and offered sign-in', { skip }, async () => {
  const taken = 'firstpass-landing-taken-test@mailinator.com';
  assert.match(taken, TEST_ACCOUNT);
  const made = await admin('users', { method: 'POST', body: JSON.stringify({ email: taken, email_confirm: true }) });
  if (!made.ok) {
    const body = JSON.stringify(await made.json().catch(() => ({})));
    assert.match(body, /already|exists|registered/i, `could not create ${taken}: ${made.status} ${body.slice(0, 160)}`);
  }

  const { context, page } = await landing();
  try {
    await page.fill(EMAIL_FIELD, taken);
    await page.fill(PASSWORD_FIELD, newPassword());
    await page.click(BUTTON);
    await page.waitForSelector(ALERT);
    assert.match(await page.innerText(ALERT), /^An account with that email address already exists\. Sign in instead\.$/);
    assert.equal(new URL(page.url()).pathname, '/');
    await page.click(`${ALERT} a[href="/login"]`);
    await page.waitForURL(BASE + '/login');
  } finally { await context.close(); }
});
