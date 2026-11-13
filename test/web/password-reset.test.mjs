// Resetting a password, in a real browser against the real sign-in service.
//
// Someone who has forgotten their password is already having a bad day, so
// the way back in is held to the same standard as creating the account: the
// fewest steps, on whatever device the email is read on, and a plain sentence
// whenever something does not work.
//
// THE ONLY EMAIL THIS FILE SENDS is the one that tells an account its
// password was changed: four to a run, one for each password a test saves,
// each to one of this tier's own inboxes. The sign-in service sends that
// email by itself whenever a password is saved and cannot be told to leave
// some accounts out (supabase/config.toml has the setting). They count at
// the mail sender like any other email, which is one more reason this tier
// is run by hand and not on every pull request.
// test/unit/password-notice.test.mjs holds "four" to the tests below.
//
// NO RESET EMAIL IS SENT. The sign-in service allows the whole site a set
// number of emails an hour, and a test must not spend them on asking. Three
// facts about the sign-in service, measured on 2026-11-12, make that
// possible:
//   - a reset asked for an address with no account is answered the same as
//     any other, and nothing is sent;
//   - the admin interface hands back the code and the link token an email
//     would have carried, without sending one;
//   - once a code exists for an address, the service refuses to send that
//     address another for one minute.
// The accounts are this tier's own (see TEST_ACCOUNT in session.mjs). Two are
// made and deleted on every run; two are kept between runs.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { chromium } from 'playwright';
import { BASE } from './server.mjs';
import { haveEnv, sessionFor, TEST_ACCOUNT } from './session.mjs';

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SRK = process.env.SUPABASE_SERVICE_ROLE_KEY;
const skip = !haveEnv && 'Supabase env not set';

// Which reset email is going out. While the site's own is registered (see
// supabase/config.toml) it is that one: a code, and a link for any browser.
// While it is parked there it is Supabase's default: a link and no code, and
// a link that only finishes in the browser that asked. The pages go by one
// switch and so do these tests. The ones for the email that is not going out
// are skipped.
const { RESET_EMAIL_HAS_CODE } = await import('../../lib/site/reset.ts');
const SENT = RESET_EMAIL_HAS_CODE ? 'code' : 'link';
const withCode = skip || (!RESET_EMAIL_HAS_CODE && 'the reset email carries no code');
const withLinkOnly = skip || (RESET_EMAIL_HAS_CODE && 'the reset email carries a code');
const admin = (path, init = {}) => fetch(`${URL_}/auth/v1/admin/${path}`, {
  ...init, headers: { apikey: SRK, Authorization: `Bearer ${SRK}`, 'Content-Type': 'application/json' },
});

// Kept between runs, each used by one test here and by no other file.
const KEPT = 'firstpass-reset-test@mailinator.com';
const SIGNED_IN = 'firstpass-password-test@mailinator.com';
const throwaway = (kind) => `firstpass-reset-${kind}-${Date.now().toString(36)}-test@mailinator.com`;
// A password nobody chose and nobody keeps.
const newPassword = () => randomBytes(18).toString('base64url');
const literal = (text) => new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

async function createAccount(email) {
  assert.match(email, TEST_ACCOUNT, `refusing to create ${email}: not a test account`);
  const res = await admin('users', { method: 'POST', body: JSON.stringify({ email, email_confirm: true }) });
  const body = await res.json().catch(() => ({}));
  if (res.ok) return body.id;
  assert.match(JSON.stringify(body), /already|exists|registered/i, `could not create ${email}: ${res.status} ${JSON.stringify(body).slice(0, 160)}`);
  const users = await admin('users?per_page=1000').then((r) => r.json());
  return (users.users ?? []).find((u) => u.email === email).id;
}
async function deleteAccount(email, id) {
  assert.match(email, TEST_ACCOUNT, `refusing to delete ${email}: not a test account`);
  const res = await admin(`users/${id}`, { method: 'DELETE' });
  assert.ok(res.ok, `could not delete ${email}: ${res.status}`);
}
// What a reset email for this account would carry: the code to type, and the
// token its link is built on. Asking for them sends nothing.
async function mintReset(email) {
  const res = await admin('generate_link', { method: 'POST', body: JSON.stringify({ type: 'recovery', email }) });
  const body = await res.json().catch(() => ({}));
  const made = body.properties ?? body;
  assert.ok(made.email_otp && made.hashed_token, `could not mint a reset for ${email}: ${res.status} ${JSON.stringify(body).slice(0, 200)}`);
  return { code: made.email_otp, tokenHash: made.hashed_token };
}

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser.close(); });

async function visitor(cookieHeader = '') {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  if (cookieHeader) {
    await context.addCookies(cookieHeader.split('; ').map((pair) => {
      const at = pair.indexOf('=');
      return { name: pair.slice(0, at), value: pair.slice(at + 1), url: BASE };
    }));
  }
  return { context, page: await context.newPage() };
}
const title = (page, name) => page.getByRole('heading', { level: 1, name });
const CHANGED = BASE + '/dashboard?notice=password-changed';

// The cookies the sign-in library keeps for a link in one of Supabase's
// default emails: three kinds, each for 400 days (lib/site/link-cookies.ts).
// While the reset email is the site's own nothing uses them, and the site
// removes them. By name only: what one holds is never read here.
const REF = new URL(URL_ ?? 'https://project.supabase.co').hostname.split('.')[0];
const keptForALink = async (context) => (await context.cookies())
  .map((cookie) => cookie.name).filter((name) => /-code-verifier$/.test(name)).sort();
// What a browser that asked for a reset, or made its account, before the
// site removed them would still be carrying.
const LEFT_OVER = [
  `sb-${REF}-auth-token-code-verifier`,
  `sb-${REF}-auth-token-flow-left-over-code-verifier`,
  `sb-${REF}-auth-token-flows-code-verifier`,
];
const carryLeftOvers = (context) => context.addCookies(
  LEFT_OVER.map((name) => ({ name, value: 'left-over', url: BASE, expires: Math.floor(Date.now() / 1000) + 86_400 })),
);

// The proof that a reset did what it said: in a browser that knows nothing,
// the address and the new password open the account.
//
// Each of these browsers also arrives carrying what an earlier visit would
// have left for a link. Signing in is where the site takes that out, while
// the reset email is its own; while it is Supabase's default, a link in an
// inbox may still need it, and it is left alone.
async function signsInWith(email, password) {
  const { context, page } = await visitor();
  try {
    await carryLeftOvers(context);
    await page.goto(BASE + '/login');
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL(BASE + '/dashboard');
    assert.match(await page.innerText('body'), literal(email));
    assert.deepEqual(await keptForALink(context), RESET_EMAIL_HAS_CODE ? [] : LEFT_OVER,
      RESET_EMAIL_HAS_CODE
        ? 'signing in left an earlier visit\'s cookies in the browser, and nothing uses them'
        : 'signing in removed cookies that the link in a default email opens with');
  } finally { await context.close(); }
}

test('by code: ask, type the code and a new password on the same page, and the account opens', { skip: withCode }, async () => {
  const email = throwaway('code');
  const { context, page } = await visitor();
  let id = null;
  try {
    await page.goto(BASE + '/forgot-password');
    await title(page, 'Reset your password').waitFor();
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByRole('button', { name: 'Email me a code' }).click();

    // The same page now asks for the code. The address is on the page and
    // not in the address bar, and a reload does not lose the place.
    await title(page, 'Check your email').waitFor();
    assert.match(await page.innerText('main'), literal(email));
    assert.equal(page.url(), BASE + '/forgot-password');

    // The browser's password manager is told whose password the new one is,
    // in a field the visitor never sees, so it updates the login it has saved
    // and does not add a second one with no name.
    const whose = page.locator('#enter-code input[autocomplete="username"]');
    assert.equal(await whose.count(), 1, 'the code form does not say whose password it is');
    assert.equal(await whose.inputValue(), email);
    assert.equal(await whose.isVisible(), false);

    await page.reload();
    await title(page, 'Check your email').waitFor();
    assert.match(await page.innerText('main'), literal(email));

    // Asking again is answered on the same page. With no account behind the
    // address the sign-in service accepts the request and sends nothing.
    await page.getByRole('button', { name: 'Send a new code' }).click();
    const resent = page.locator('#send-again [role="status"]');
    await resent.waitFor();
    assert.equal(await resent.innerText(), 'A new code is on its way. The earlier one no longer works.');

    // The address had no account when it asked, so nothing was sent. Now it
    // has one, and the code an email would have carried.
    id = await createAccount(email);
    const { code } = await mintReset(email);
    const password = newPassword();
    const codeField = page.getByLabel('Code from the email');
    const passwordField = page.getByLabel('New password');
    const save = page.getByRole('button', { name: 'Save new password' });

    // A wrong code is explained, and costs nothing that was typed.
    const wrong = String((Number(code) + 1) % 10 ** code.length).padStart(code.length, '0');
    await codeField.fill(wrong);
    await passwordField.fill(password);
    await save.click();
    const alert = page.locator('#enter-code [role="alert"]');
    await alert.waitFor();
    assert.match(await alert.innerText(), /^That code did not work\. Check it against the email and try again, or send a new code\./);
    assert.equal(await codeField.inputValue(), wrong, 'the code was cleared by the error');
    assert.equal(await passwordField.inputValue(), password, 'the password was cleared by the error');
    assert.equal(page.url(), BASE + '/forgot-password');

    // The right code with a password that is too short, sent around the
    // field's own check. It is refused before the code is looked at, so the
    // code is still good afterwards. (The sign-in service itself would have
    // taken the code and, at its own lower minimum, the password.)
    await codeField.fill(code);
    await passwordField.evaluate((el) => el.removeAttribute('minlength'));
    await passwordField.fill('too-short');
    await save.click();
    await page.waitForFunction(() =>
      /^Use at least \d+ characters for your password\.$/.test(document.querySelector('#enter-code [role="alert"]')?.textContent ?? ''));
    await passwordField.fill(password);

    // The right one, spaced the way it might be copied out of an email.
    await codeField.fill(` ${code.slice(0, 4)} ${code.slice(4)} `);
    await save.click();
    await page.waitForURL(CHANGED);
    assert.equal(await page.innerText('main [role="status"]'), 'Your password has been changed.');
    assert.match(await page.innerText('body'), literal(email));

    // Done: the reset page has forgotten the address.
    await page.goto(BASE + '/forgot-password');
    await title(page, 'Reset your password').waitFor();
    assert.equal(await page.getByLabel('Email', { exact: true }).inputValue(), '');

    await signsInWith(email, password);
  } finally {
    await context.close();
    if (id) await deleteAccount(email, id);
  }
});

// Supabase's default email: a link, no code. The page must not ask for a code
// the email does not carry, and it has to say the two things that make the
// link work, which are opening it in this browser and opening it soon.
// Nothing is sent: with no account behind the address the sign-in service
// accepts the request and emails nobody.
test('while the email is a link and no code: nothing to type, and the page says where the link opens and for how long', { skip: withLinkOnly }, async () => {
  const email = throwaway('wait');
  const { context, page } = await visitor();
  try {
    await page.goto(BASE + '/forgot-password');
    await title(page, 'Reset your password').waitFor();
    assert.match(await page.innerText('main'), /We will send you a link to choose a new password\./);
    assert.doesNotMatch(await page.innerText('main'), /\bcode\b/i, 'the first screen speaks of a code');
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByRole('button', { name: 'Email me a link' }).click();

    await title(page, 'Check your email').waitFor();
    assert.equal(page.url(), BASE + '/forgot-password');
    const said = await page.innerText('main');
    assert.match(said, literal(email));
    assert.match(said, /we have emailed it a link\./);
    assert.match(said, /Open the link in this browser, and it brings you back here to choose a new password\. It works for five minutes, and it will not work in another browser or on another device\./);
    assert.doesNotMatch(said, /\bcode\b/i, 'the page asks for a code the email does not carry');
    assert.equal(await page.locator('main input:visible').count(), 0, 'there is a field to fill in, and nothing to put in it');

    // A reload keeps the place.
    await page.reload();
    await title(page, 'Check your email').waitFor();
    assert.match(await page.innerText('main'), literal(email));

    await page.getByRole('button', { name: 'Send a new link' }).click();
    const resent = page.locator('#send-again [role="status"]');
    await resent.waitFor();
    assert.equal(await resent.innerText(), 'A new link is on its way. The earlier one no longer works.');

    await page.getByRole('button', { name: 'Use a different email' }).click();
    await title(page, 'Reset your password').waitFor();
    assert.equal(await page.getByLabel('Email', { exact: true }).inputValue(), '');
  } finally { await context.close(); }
});

test('by the emailed link: any browser, one field, and opening the link does not use it up', { skip }, async () => {
  const email = throwaway('link');
  const id = await createAccount(email);
  try {
    const { tokenHash } = await mintReset(email);
    const link = `${BASE}/forgot-password?token_hash=${tokenHash}`;

    // What a mail scanner does before the reader ever sees the email: it
    // asks for the link, and sends nothing back.
    for (const visit of [1, 2]) {
      const res = await fetch(link, { redirect: 'manual' });
      assert.equal(res.status, 200, `scanner visit ${visit} got ${res.status}`);
    }

    // A browser that never asked for the reset: a phone, say, when the reset
    // was asked for on a laptop.
    const password = newPassword();
    const reader = await visitor();
    try {
      // It may have asked for a reset of its own some other day, before the
      // site removed what the sign-in library keeps for a link.
      await carryLeftOvers(reader.context);
      await reader.page.goto(link);
      await title(reader.page, 'Choose a new password').waitFor();
      assert.equal(await reader.page.locator('main input:not([type="hidden"])').count(), 1,
        'the link asks for more than a new password');

      // A password that is too short, sent around the field's own check, is
      // refused before the link is redeemed: the link is still good after it.
      const field = reader.page.getByLabel('New password');
      await field.evaluate((el) => el.removeAttribute('minlength'));
      await field.fill('too-short');
      await reader.page.getByRole('button', { name: 'Save new password' }).click();
      await reader.page.waitForURL(`${link}&error=short`);
      assert.match(await reader.page.innerText('main [role="alert"]'), /^Use at least \d+ characters\.$/);

      await reader.page.getByLabel('New password').fill(password);
      await reader.page.getByRole('button', { name: 'Save new password' }).click();
      await reader.page.waitForURL(CHANGED);
      assert.equal(await reader.page.innerText('main [role="status"]'), 'Your password has been changed.');
      assert.match(await reader.page.innerText('body'), literal(email));
      if (RESET_EMAIL_HAS_CODE) {
        assert.deepEqual(await keptForALink(reader.context), [],
          'finishing a reset left an earlier ask\'s cookies in the browser, and nothing uses them');
      }
    } finally { await reader.context.close(); }
    await signsInWith(email, password);

    // The link works once. Used again, it says so and offers a new one, and
    // the password stays as the first use left it.
    const again = await visitor();
    try {
      await again.page.goto(link);
      await again.page.getByLabel('New password').fill(newPassword());
      await again.page.getByRole('button', { name: 'Save new password' }).click();
      await again.page.waitForURL(BASE + '/forgot-password?expired=1');
      assert.equal(await again.page.innerText('main [role="status"]'), RESET_EMAIL_HAS_CODE
        ? 'That code or link has expired, or has already been used. Enter your email and we will send a new one.'
        : 'That link has expired or has already been used. Enter your email and we will send a new one.');
      await title(again.page, 'Reset your password').waitFor();
      assert.equal(await again.page.getByLabel('Email', { exact: true }).count(), 1);
    } finally { await again.context.close(); }
    await signsInWith(email, password);
  } finally {
    await deleteAccount(email, id);
  }
});

// A password is reset because it was forgotten, or because someone else may
// have it. In the second case, whoever is already signed in must not stay
// signed in. The sign-in service ends the account's other sessions when the
// password is saved; the pages that ask it are what turn the browser away.
test('a reset turns away a browser that was already signed in to the account', { skip }, async () => {
  const email = throwaway('others');
  const id = await createAccount(email);
  try {
    const old = await visitor(await sessionFor(email));
    try {
      // Signed in: the account's own page opens.
      await old.page.goto(BASE + '/account/password');
      await title(old.page, 'Choose a new password').waitFor();

      const { tokenHash } = await mintReset(email);
      const reader = await visitor();
      try {
        await reader.page.goto(`${BASE}/forgot-password?token_hash=${tokenHash}`);
        await reader.page.getByLabel('New password').fill(newPassword());
        await reader.page.getByRole('button', { name: 'Save new password' }).click();
        await reader.page.waitForURL(CHANGED);
      } finally { await reader.context.close(); }

      // The same browser with the same cookies, a moment later.
      await old.page.goto(BASE + '/account/password');
      await old.page.waitForURL(BASE + '/login');
      await old.page.goto(BASE + '/dashboard');
      await old.page.waitForURL(BASE + '/login');
    } finally { await old.context.close(); }
  } finally {
    await deleteAccount(email, id);
  }
});

test('asking twice within a minute sends nothing new, says so, and goes on to the next screen', { skip }, async () => {
  await createAccount(KEPT);
  const { context, page } = await visitor();
  try {
    // A code made a moment ago. For the next minute the sign-in service will
    // not send this address another, which is what lets this test press the
    // buttons without an email going out. If the minute were to pass first, it
    // stops before pressing.
    await mintReset(KEPT);
    const minted = Date.now();
    const inTime = () => assert.ok(Date.now() - minted < 40_000, 'too slow: asking now could send a real email');

    await page.goto(BASE + '/forgot-password');
    await page.getByLabel('Email', { exact: true }).fill(KEPT);
    inTime();
    await page.getByRole('button', { name: `Email me a ${SENT}` }).click();
    // Refused by the service as too soon, which means an email is already on
    // its way: the page goes on to the next screen.
    await title(page, 'Check your email').waitFor();
    assert.match(await page.innerText('main'), literal(KEPT));

    inTime();
    await page.getByRole('button', { name: `Send a new ${SENT}` }).click();
    const note = page.locator('#send-again [role="status"]');
    await note.waitFor();
    assert.match(await note.innerText(), new RegExp(`^A ${SENT} was sent less than a minute ago\\. Give it a moment to arrive, or wait (\\d+ seconds?|a minute) and ask again\\.$`));

    // A different address is one press away.
    await page.getByRole('button', { name: 'Use a different email' }).click();
    await title(page, 'Reset your password').waitFor();
    assert.equal(await page.getByLabel('Email', { exact: true }).inputValue(), '');
  } finally { await context.close(); }
});

// While the email is Supabase's default, its link opens only with what the
// sign-in library keeps in the browser that asks (a "verifier" cookie), and
// the sign-in service pairs a link with the NEWEST request it has seen for
// the account, including one it refused as too soon. So after "Send a new
// link" is pressed a little too early, the link already in the inbox opens
// only if the browser holds what goes with that refused request, not with the
// one that sent the email.
//
// Both halves were measured with real emails on 2026-11-13, by the same
// steps: ask, press "Send a new link" at once (refused), open the link from
// the email. With the earlier request's cookie kept in the browser, which
// looks like the careful thing to do, the link failed. With the newest
// request's cookie, as the libraries leave it, the reset finished.
// README, "Resetting a password", has the detail. This test holds the half a
// browser can see without an email: a refused ask still leaves the newest
// request's cookie in place of the old one.
//
// It is also the test to run after an upgrade of @supabase/auth-js or
// @supabase/ssr. On a refusal auth-js asks for the new cookie to be removed
// again, and it stays only because @supabase/ssr does not send that removal
// from a server action (read in both at 2.112.4 and 0.12.5; this passed
// again on 2026-11-13, after the upgrade to 2.119.0 and 0.12.7; see send()
// in app/forgot-password/actions.ts). If a later version sends it, this
// fails. test/unit/reset-cookies.test.mjs holds the same of the libraries
// with the service stubbed out, on every pull request. This one needs the
// live service.
//
// The cookie counted here is the fixed one, "…-auth-token-code-verifier".
// auth-js also keeps a cookie for each request
// ("…-auth-token-flow-<id>-code-verifier") and a list of them
// ("…-auth-token-flows-code-verifier"). The pattern below leaves both out
// on purpose: /auth/callback finishes a link with the fixed one. If a later
// auth-js stops writing the fixed one, the first assertion here fails, and
// the callback then has to name the request it is finishing.
//
// The first two asks are for addresses with no account, which the service
// accepts while emailing nobody, so the library keeps its cookie exactly as
// it would for a real one. Each cookie is compared by a fingerprint of its
// value, so a failure prints no secret.
const keptForTheLink = async (context) => (await context.cookies())
  .filter((cookie) => /-auth-token-code-verifier$/.test(cookie.name))
  .map((cookie) => `${cookie.name} ${createHash('sha256').update(cookie.value).digest('hex').slice(0, 12)}`);

//
// Only while Supabase's default email is the one going out. While the reset
// email is the site's own, nothing opens with these cookies and the site
// removes them: the test after this one holds that instead, and
// test/unit/reset-cookies.test.mjs goes on holding the libraries to all of
// the above on every pull request. If the site's own email is ever parked,
// this is the test to run first.
test('asking again too soon: the browser holds what goes with the newest ask, refused or not', { skip: withLinkOnly }, async () => {
  const email = throwaway('soon');
  const id = await createAccount(email);
  const { context, page } = await visitor();
  const ask = async (address) => {
    await title(page, 'Reset your password').waitFor();
    await page.getByLabel('Email', { exact: true }).fill(address);
    await page.getByRole('button', { name: `Email me a ${SENT}` }).click();
    await title(page, 'Check your email').waitFor();
    assert.match(await page.innerText('main'), literal(address));
  };
  const startAgain = async () => {
    await page.getByRole('button', { name: 'Use a different email' }).click();
    await title(page, 'Reset your password').waitFor();
  };
  try {
    await page.goto(BASE + '/forgot-password');
    // An ask that is accepted keeps one cookie for its link, and the next ask
    // accepted puts its own in that place.
    await ask(throwaway('first'));
    const first = await keptForTheLink(context);
    assert.equal(first.length, 1, 'an accepted ask did not keep exactly one cookie in the browser for its link');
    await startAgain();
    await ask(throwaway('second'));
    const second = await keptForTheLink(context);
    assert.equal(second.length, 1);
    assert.notDeepEqual(second, first, 'a second link was asked for and accepted, and the browser kept nothing new for it');

    // Now an address the service will not email again for a minute. If the
    // minute were to pass first, the test stops before pressing.
    await startAgain();
    await mintReset(email);
    const minted = Date.now();
    const inTime = () => assert.ok(Date.now() - minted < 40_000, 'too slow: asking now could send a real email');

    inTime();
    await ask(email);
    const third = await keptForTheLink(context);
    assert.equal(third.length, 1, 'a refused ask left the browser with nothing to open a link with');
    assert.notDeepEqual(third, second,
      'a refused ask left the earlier cookie in the browser: the link in the inbox will not open (see the note above)');

    inTime();
    await page.getByRole('button', { name: `Send a new ${SENT}` }).click();
    const note = page.locator('#send-again [role="status"]');
    await note.waitFor();
    assert.match(await note.innerText(), new RegExp(`^A ${SENT} was sent less than a minute ago\\.`));
    const fourth = await keptForTheLink(context);
    assert.equal(fourth.length, 1, `"Send a new ${SENT}", pressed too soon, left the browser with nothing to open a link with`);
    assert.notDeepEqual(fourth, third,
      `"Send a new ${SENT}", pressed too soon, left the earlier cookie in the browser: the link in the inbox will not open`);
  } finally {
    await context.close();
    await deleteAccount(email, id);
  }
});

// The site's own reset email opens with nothing kept in the browser: its code
// is typed and its link works anywhere. So what the sign-in library keeps for
// a link (three cookies for an ask, up to seven after several, each for 400
// days) has no use, and the site takes it out in the same answer that would
// have set it: for an ask the service accepts, for one it refuses, and for
// "Send a new code" pressed too soon. A browser that asked before the site
// did this loses what it was left with at its next ask.
//
// As above, the accepted ask is for an address with no account, and the
// refused ones lean on the one minute the service keeps between emails to an
// address, so nobody is emailed.
test('asking for a reset leaves nothing in the browser for a link that is never sent, accepted or refused', { skip: withCode }, async () => {
  const email = throwaway('clean');
  const id = await createAccount(email);
  const { context, page } = await visitor();
  const ask = async (address) => {
    await title(page, 'Reset your password').waitFor();
    await page.getByLabel('Email', { exact: true }).fill(address);
    await page.getByRole('button', { name: 'Email me a code' }).click();
    await title(page, 'Check your email').waitFor();
    assert.match(await page.innerText('main'), literal(address));
  };
  try {
    await carryLeftOvers(context);
    await page.goto(BASE + '/forgot-password');
    assert.deepEqual(await keptForALink(context), LEFT_OVER, 'opening the page is not what removes them');

    await ask(throwaway('first'));
    assert.deepEqual(await keptForALink(context), [],
      'an accepted ask left cookies in the browser that nothing uses: its own, or an earlier visit\'s');

    await page.getByRole('button', { name: 'Use a different email' }).click();
    await mintReset(email);
    const minted = Date.now();
    const inTime = () => assert.ok(Date.now() - minted < 40_000, 'too slow: asking now could send a real email');

    inTime();
    await ask(email);
    assert.deepEqual(await keptForALink(context), [], 'a refused ask left cookies in the browser that nothing uses');

    inTime();
    await page.getByRole('button', { name: 'Send a new code' }).click();
    const note = page.locator('#send-again [role="status"]');
    await note.waitFor();
    assert.match(await note.innerText(), /^A code was sent less than a minute ago\./);
    assert.deepEqual(await keptForALink(context), [],
      '"Send a new code", pressed too soon, left cookies in the browser that nothing uses');
    // The one cookie the site sets for itself is still there: the page knows
    // an email is on its way.
    assert.ok((await context.cookies()).some((cookie) => cookie.name === 'fp_reset'));
  } finally {
    await context.close();
    await deleteAccount(email, id);
  }
});

// "Use a different email" means begin again, with nothing left over from the
// attempt before it: not the address, and not a note about a link that
// expired. Nothing here reaches the sign-in service.
test('starting over after a link has expired leaves a clean first screen', async () => {
  const { context, page } = await visitor('fp_reset=someone%40example.com');
  try {
    await page.goto(BASE + '/forgot-password?expired=1');
    await title(page, 'Check your email').waitFor();
    // The note says what to do next, in the words of the email going out.
    assert.equal(await page.locator('main [role="status"]').first().innerText(), RESET_EMAIL_HAS_CODE
      ? 'That link has expired or has already been used. Enter the code from the newest email, or send a new code.'
      : 'That link has expired or has already been used. Use the link in the newest email, or send a new one below.');

    await page.getByRole('button', { name: 'Use a different email' }).click();
    await title(page, 'Reset your password').waitFor();
    await page.waitForURL(BASE + '/forgot-password');
    assert.equal(await page.locator('main [role="status"]').count(), 0, 'the first screen still speaks of an expired link');
    assert.equal(await page.getByLabel('Email', { exact: true }).inputValue(), '');
  } finally { await context.close(); }
});

test('signed in: one field changes the password, and the dashboard says it is done', { skip }, async () => {
  // Signed in, with a reset asked for earlier and never finished. The privacy
  // policy says the cookie that reset left is gone once a new password is saved.
  const { context, page } = await visitor(`${await sessionFor(SIGNED_IN)}; fp_reset=${encodeURIComponent(SIGNED_IN)}`);
  const password = newPassword();
  try {
    assert.ok((await context.cookies()).some((cookie) => cookie.name === 'fp_reset'));
    await page.goto(BASE + '/dashboard');
    await page.click('a[href="/account/password"]');
    await page.waitForURL(BASE + '/account/password');
    assert.match(await page.innerText('main'), literal(SIGNED_IN));
    assert.equal(await page.locator('main input:visible').count(), 1);
    // As on the reset page: the password manager is told whose password this is.
    const whose = page.locator('main form input[autocomplete="username"]');
    assert.equal(await whose.count(), 1, 'the form does not say whose password it is');
    assert.equal(await whose.inputValue(), SIGNED_IN);
    assert.equal(await whose.isVisible(), false);
    await page.getByLabel('New password').fill(password);
    await page.getByRole('button', { name: 'Save new password' }).click();
    await page.waitForURL(CHANGED);
    assert.equal(await page.innerText('main [role="status"]'), 'Your password has been changed.');
    assert.ok(!(await context.cookies()).some((cookie) => cookie.name === 'fp_reset'),
      'the password is saved and the reset cookie is still in the browser');
  } finally { await context.close(); }
  await signsInWith(SIGNED_IN, password);
});

// Most resets start here: a password that did not work. The way to a new one
// is in the message, and the address already typed goes along.
test('a wrong password on sign-in offers the reset, with the email address already filled in', { skip }, async () => {
  const email = throwaway('nobody');
  const { context, page } = await visitor();
  try {
    await page.goto(BASE + '/login');
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill(newPassword());
    await page.getByRole('button', { name: 'Sign in' }).click();
    const alert = page.locator('form [role="alert"]');
    await alert.waitFor();
    assert.equal(await alert.innerText(), 'That email and password do not match. Check both and try again, or reset your password.');
    await alert.getByRole('link', { name: 'reset your password' }).click();
    await page.waitForURL(BASE + '/forgot-password');
    await title(page, 'Reset your password').waitFor();
    const field = page.getByLabel('Email', { exact: true });
    await assert.doesNotReject(page.waitForFunction((el) => el.value !== '', await field.elementHandle()),
      'the address typed on the sign-in page was not carried over');
    assert.equal(await field.inputValue(), email);
    assert.equal(page.url(), BASE + '/forgot-password', 'the address went into the URL');
  } finally { await context.close(); }
});
