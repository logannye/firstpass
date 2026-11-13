// A real password-reset email, asked for on the site's own page and finished
// from the inbox. This is the part of the reset that
// test/web/password-reset.test.mjs cannot reach. Those tests take a code and
// a token from the sign-in service's admin interface and send nothing, so
// they never see an email arrive, what it says, or who it is from; and only a
// reset the site itself asked for has a link /auth/callback can finish.
//
// RUN BY HAND, never by a test tier. `ask` sends a real email. It runs against
// the live sign-in service, from a local build (`npm run build` first), with
// a throwaway account it makes and deletes and a public test inbox it reads
// itself. It never prints the link, the token, the code or a password.
//
//   node --env-file-if-exists=.env.local tools/reset-email-check.mjs probe     no email: which return addresses the service accepts
//   node --env-file-if-exists=.env.local tools/reset-email-check.mjs dead      no email: where a browser lands with a link the service will not honour
//   node --env-file-if-exists=.env.local tools/reset-email-check.mjs rehearse  no reset email: the site's own email, filled in by hand, finished as a real one would be
//   node --env-file-if-exists=.env.local tools/reset-email-check.mjs ask       ONE REAL EMAIL
//   node --env-file-if-exists=.env.local tools/reset-email-check.mjs finish    reads the inbox and finishes; can be run again
//   node --env-file-if-exists=.env.local tools/reset-email-check.mjs abandon   deletes the test account and what was saved
//
// Every plan that saves a password, `rehearse` included, also sets off the
// sign-in service's own email saying the password was changed
// (supabase/config.toml), to the throwaway account's test inbox. `probe` and
// `dead` save nothing and send nothing.
//
// `ask` and `finish` are two steps, with the asking browser's cookies saved
// in between (in the system's temporary folder), so an inbox that is slow to
// show the email costs a second try at reading it and not a second email.
//
// WHICH EMAIL. The script goes by RESET_EMAIL_HAS_CODE in lib/site/reset.ts,
// as the pages do, and PLAN= chooses what is done with the email.
//
// THE SITE'S OWN EMAIL (the switch is true): a code, and a link for any
// browser. Two plans, one email each:
//
//   code (the default)  The code from the email is typed, with a new password,
//     on the page that asked. Afterwards the same email's link is opened in a
//     browser that never asked, and must be refused as used.
//   link  The email's link is opened in a browser that never asked, and the
//     new password is chosen there. Afterwards the same email's code is typed
//     in the browser that asked, and must be refused.
//
// Either way the email is first read for what it should carry and what it
// should not (tools/reset-email-read.mjs): one code, one link to
// /forgot-password on the domain, no link to anywhere else and no picture. A
// mail sender set to follow clicks or opens would add the last two. The link
// in a real email goes to the live domain whichever build asked for it, so
// the script takes the link's token and opens the same page on this build.
// Nothing here depends on the port: WEB_TEST_PORT can be any free one.
//
// SUPABASE'S DEFAULT EMAIL (the switch is false): a link and no code, finished
// through /auth/callback in the browser that asked.
//
// The build is served on port 3000, because http://localhost:3000/auth/callback
// is the one local address the project lists as a return address, so the
// link in the email is followed exactly as it arrives. Nothing is started if
// something else is already listening there. With WEB_TEST_PORT set to
// another port the service returns the link to the live site instead; the
// script then takes the one-time code from that redirect and gives it to
// this build's /auth/callback by hand (`dead` refuses to run that way).
//
// Two plans for it:
//
//   impatient (the default)  After asking, "Send a new link" is pressed at
//     once (refused as too soon: nothing is sent, and the link already on its
//     way must still open), then "Use a different email" (the reset cookie
//     goes; the link must still end at the new password). The link is opened
//     as soon as it arrives.
//   late  Ask and nothing else, then open the link OPEN_AFTER_S seconds after
//     asking (330 by default), in the browser that asked. The sign-in service
//     keeps what it needs to finish a reset link for five minutes from the
//     ask, so this one should be turned away, and land back on the reset
//     page, which keeps its place.
//
// The sign-in service pairs a link with the NEWEST request it has seen for
// the account, a refused one included, and the browser is left holding what
// goes with the newest request (send() in app/forgot-password/actions.ts says
// which library does what). So after the refused ask the browser is expected
// to hold something different, and the link is expected to open with it.
// README, "Resetting a password", has what both plans showed on 2026-11-13.
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { createConnection } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';

const { RESET_EMAIL_HAS_CODE } = await import('../lib/site/reset.ts');
const { readResetEmail, SITE } = await import('./reset-email-read.mjs');
// What the email carries, in the words on the buttons.
const SENT = RESET_EMAIL_HAS_CODE ? 'code' : 'link';
const PLANS = RESET_EMAIL_HAS_CODE ? ['code', 'link'] : ['impatient', 'late'];
const PLAN = process.env.PLAN ?? PLANS[0];
if (!PLANS.includes(PLAN)) {
  console.error(`PLAN is ${PLANS.join(' or ')} while the reset email is ${RESET_EMAIL_HAS_CODE ? "the site's own" : "Supabase's default"} (see the top of the file)`);
  process.exit(2);
}
const OPEN_AFTER_S = Number(process.env.OPEN_AFTER_S ?? 330);
const HERE = join(tmpdir(), 'firstpass-reset-check');
mkdirSync(HERE, { recursive: true, mode: 0o700 });
const NOTE = join(HERE, `note-${PLAN}.json`);       // the test account, and when it asked
const COOKIES = join(HERE, `browser-${PLAN}.json`); // the asking browser, as it was left
const forget = () => { for (const f of [NOTE, COOKIES]) if (existsSync(f)) unlinkSync(f); };

// The test tier's own server, on the one port the project lists. Its port is
// read when it is first loaded, so it is loaded after the port is chosen.
process.env.WEB_TEST_PORT ??= '3000';
const { startServer, stopServer, BASE } = await import('../test/web/server.mjs');
const { TEST_ACCOUNT } = await import('../test/web/session.mjs');

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SRK = process.env.SUPABASE_SERVICE_ROLE_KEY;
assert.ok(URL_ && SRK, 'Supabase env not set');
const admin = (path, init = {}) => fetch(`${URL_}/auth/v1/admin/${path}`, {
  ...init, headers: { apikey: SRK, Authorization: `Bearer ${SRK}`, 'Content-Type': 'application/json' },
});
// The route's redirects name the server as "localhost", and a cookie set for
// 127.0.0.1 is not sent there, so the whole visit is made on localhost.
const LOCAL = BASE.replace('127.0.0.1', 'localhost');
const title = (page, name) => page.getByRole('heading', { level: 1, name });
const literal = (text) => new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
// Anything long and random-looking is taken out of what gets printed.
const tame = (text, ...secrets) => secrets.filter(Boolean).reduce((t, s) => t.split(s).join('[hidden]'), String(text))
  .replace(/[A-Za-z0-9_-]{24,}/g, '[hidden]');
// What the sign-in library keeps in a browser for an emailed link, each
// cookie by a fingerprint of its value.
const kept = async (context) => (await context.cookies())
  .filter((c) => /-code-verifier(\.\d+)?$/.test(c.name))
  .map((c) => `${c.name.replace(/sb-[a-z0-9]+-/, 'sb-…-')} ${createHash('sha256').update(c.value).digest('hex').slice(0, 12)}`)
  .sort();
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// The one the library reads when a link comes back without saying which
// request it belongs to: the newest request's.
const readByTheLink = (list) => list.filter((line) => /^sb-…-auth-token-code-verifier /.test(line));
// The names of what an address carries, never the values.
const carries = (url) => [...new URL(url).searchParams.keys()].join(',') || 'nothing';

// Never start beside something else on the port, and never mistake it for
// this build.
const portTaken = () => new Promise((resolve) => {
  const sock = createConnection({ port: Number(new URL(BASE).port), host: '127.0.0.1' });
  sock.once('connect', () => { sock.destroy(); resolve(true); });
  sock.once('error', () => resolve(false));
});

async function makeAccount(kind, email = `firstpass-reset-${kind}-${randomBytes(5).toString('hex')}-test@mailinator.com`) {
  assert.match(email, TEST_ACCOUNT);
  const made = await admin('users', { method: 'POST', body: JSON.stringify({ email, email_confirm: true }) });
  const body = await made.json();
  assert.ok(made.ok, `could not create the account: ${made.status}`);
  return { email, id: body.id };
}
async function removeAccount({ email, id }) {
  assert.match(email, TEST_ACCOUNT);
  const gone = await admin(`users/${id}`, { method: 'DELETE' });
  console.log('test account deleted:', gone.ok);
}

// The link once it is spent, in a browser that never asked: turned away to
// the sign-in page, and told why. The sign-in service adds its own account of
// the error after a "#", and the browser carries that along, so the address
// is matched without it.
async function strayIsTurnedAway(browser, target) {
  const other = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const stray = await other.newPage();
  await stray.goto(target);
  await stray.waitForURL((url) => url.origin + url.pathname + url.search === LOCAL + '/login?error=link', { timeout: 20000 });
  const told = await stray.innerText('main [role="status"]');
  console.log('   the spent link in another browser lands on /login?error=link | after the "#":', carries('http://x/?' + new URL(stray.url()).hash.slice(1)),
    '| and is told:', JSON.stringify(told));
  await other.close();
}

// ---- The site's own email --------------------------------------------------

// The email as the public test inbox shows it: its markup and its words. The
// inbox page is loaded afresh every few seconds: it is not relied on to show
// new mail by itself. An email that has not come yet is "not yet", not a
// failure: the account and the asking browser are kept for another try.
async function emailInTheInbox(browser, email, since, hide, problems) {
  const notYet = (message) => Object.assign(new Error(message), { waiting: true });
  const inbox = await (await browser.newContext()).newPage();
  const inboxUrl = `https://www.mailinator.com/v4/public/inboxes.jsp?to=${email.split('@')[0]}`;
  const subjects = inbox.getByText(/reset your firstpass password/i);
  const until = Date.now() + Number(process.env.INBOX_WAIT_S ?? 240) * 1000;
  let shown = 0;
  while (Date.now() < until) {
    await inbox.goto(inboxUrl, { waitUntil: 'domcontentloaded' });
    await inbox.waitForTimeout(5000);
    shown = await subjects.count();
    if (shown) break;
  }
  if (!shown) {
    const text = (await inbox.innerText('body')).replace(/\s+/g, ' ');
    throw notYet(`no email with the site's own subject in the test inbox ${since()} s after asking. The inbox page says: ${text.slice(text.indexOf('From Subject'), text.indexOf('From Subject') + 200)}`);
  }
  const row = subjects.first();
  const line = row.locator('xpath=ancestor::tr[1]');
  const rowText = (await line.count()) ? await line.innerText() : await row.innerText();
  console.log('3. the email is in the test inbox', since(), 's after asking | inbox row (who it is from, and its subject):',
    JSON.stringify(hide(rowText.replace(/\s+/g, ' ').trim())));
  if (shown !== 1) problems.push(`${shown} reset emails arrived, not 1`);
  await row.click();
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    for (const frame of inbox.frames()) {
      const found = await frame.evaluate(() => ({ html: document.documentElement.outerHTML, text: document.body?.innerText ?? '' })).catch(() => null);
      if (found && /Enter this code on the page where you asked for it/.test(found.text)) return found;
    }
    await inbox.waitForTimeout(500);
  }
  throw notYet("the email was opened, but the words of the site's own email were not found in it");
}

// The email filled in by hand, for `rehearse`: the same markup, with the code
// and the token the sign-in service says an email would carry.
function emailFilledIn(code, tokenHash) {
  const html = readFileSync(new URL('../supabase/templates/recovery.html', import.meta.url), 'utf8')
    .replaceAll('{{ .Token }}', code).replaceAll('{{ .SiteURL }}', SITE).replaceAll('{{ .TokenHash }}', tokenHash);
  return { html, text: html.replace(/<head>[\s\S]*<\/head>/, '').replace(/<[^>]+>/g, ' ') };
}

// From the email to the end: read it for what it carries, finish by its code
// (in the browser that asked) or by its link (in one that never did), and
// show that the other half of the same email is then refused and changes
// nothing. The build must be running. `secrets` collects what must never be
// printed, as it becomes known.
async function finishFromTheEmail(browser, { body, email, since, cookies, secrets, problems }) {
  const password = randomBytes(18).toString('base64url');
  // Offered with the half of the email that is already spent. Never saved.
  const refused = randomBytes(18).toString('base64url');
  secrets.push(password, refused);
  const hide = (text) => tame(text, ...secrets);

  const read = readResetEmail(body.html, body.text);
  const spaced = read.code ? `${read.code.slice(0, 4)} ${read.code.slice(4)}` : null;
  secrets.push(read.code, spaced, read.tokenHash, read.link);
  const words = body.text.replace(/\s+/g, ' ').trim();
  console.log('   the email says:', JSON.stringify(hide(words).slice(0, 600)));
  console.log('   one eight-digit code:', Boolean(read.code), `| one link to /forgot-password on ${SITE}:`, Boolean(read.link),
    '| sites linked to:', read.linkHosts.join(', ') || 'none', '| pictures:', read.images);
  problems.push(...read.problems);
  for (const sentence of [
    'Use the code or the link, whichever is easier. They work once, for one hour.',
    'If you did not ask to reset your password, ignore this email. Your password stays as it is.',
  ]) {
    if (!words.includes(sentence)) problems.push(`the email does not say: ${sentence}`);
  }
  assert.ok(read.code && read.tokenHash, `the email does not carry a code and a link that can be used: ${read.problems.join('; ')}`);

  // The link in the email goes to the live domain. Its token, on this build.
  const linkHere = `${LOCAL}/forgot-password?token_hash=${encodeURIComponent(read.tokenHash)}`;
  const SAVED = LOCAL + '/dashboard?notice=password-changed';
  // The browser that asked, as it was left.
  const asking = await browser.newContext({ viewport: { width: 1280, height: 900 }, storageState: cookies });
  const page = await asking.newPage();

  const typeTheCode = async (newPassword) => {
    await page.goto(LOCAL + '/forgot-password');
    await title(page, 'Check your email').waitFor();
    assert.match(await page.innerText('main'), literal(email));
    // Spaced, the way it is read out of an email.
    await page.getByLabel('Code from the email').fill(spaced);
    await page.getByLabel('New password').fill(newPassword);
    await page.getByRole('button', { name: 'Save new password' }).click();
  };
  // A browser that never asked: a phone, say.
  const openTheLink = async (newPassword) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const reader = await context.newPage();
    await reader.goto(linkHere);
    await title(reader, 'Choose a new password').waitFor();
    assert.equal(await reader.locator('main input:not([type="hidden"])').count(), 1, 'the link asks for more than a new password');
    await reader.getByLabel('New password').fill(newPassword);
    await reader.getByRole('button', { name: 'Save new password' }).click();
    return { context, reader };
  };
  // In a browser that knows nothing, the address and the password open the account.
  const signsIn = async () => {
    const fresh = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const login = await fresh.newPage();
    await login.goto(LOCAL + '/login');
    await login.getByLabel('Email', { exact: true }).fill(email);
    await login.getByLabel('Password', { exact: true }).fill(password);
    await login.getByRole('button', { name: 'Sign in' }).click();
    await login.waitForURL(LOCAL + '/dashboard');
    await fresh.close();
  };

  if (PLAN === 'code') {
    await typeTheCode(password);
    await page.waitForURL(SAVED);
    assert.equal(await page.innerText('main [role="status"]'), 'Your password has been changed.');
    console.log('4. the code, typed', since(), 's after asking in the browser that asked: saved, and the dashboard says "Your password has been changed."');
    console.log('   the reset cookie is gone afterwards:', !(await asking.cookies()).some((c) => c.name === 'fp_reset'));
    await signsIn();
    console.log('5. a second browser signs in with the new password: yes');
    const { context, reader } = await openTheLink(refused);
    await reader.waitForURL(LOCAL + '/forgot-password?expired=1');
    console.log("6. the same email's link, afterwards, in a browser that never asked: the page opens, and saving is refused. It is told:",
      JSON.stringify(await reader.innerText('main [role="status"]')));
    await context.close();
  } else {
    const { context, reader } = await openTheLink(password);
    await reader.waitForURL(SAVED);
    assert.equal(await reader.innerText('main [role="status"]'), 'Your password has been changed.');
    console.log('4. the link, opened', since(), 's after asking in a browser that never asked: one field, saved, and the dashboard says "Your password has been changed."');
    await context.close();
    await signsIn();
    console.log('5. another browser signs in with the new password: yes');
    await typeTheCode(refused);
    const alert = page.locator('#enter-code [role="alert"]');
    await alert.waitFor();
    console.log("6. the same email's code, afterwards, in the browser that asked, is refused. It is told:", JSON.stringify(await alert.innerText()));
  }
  await asking.close();
  await signsIn();
  console.log('7. after that refusal, the password chosen in step 4 still signs in: yes');
}

async function finishOwnEmail() {
  const account = JSON.parse(readFileSync(NOTE, 'utf8'));
  const { email, askedAt } = account;
  assert.match(email, TEST_ACCOUNT);
  const since = () => Math.round((Date.now() - askedAt) / 1000);
  const secrets = [];
  const hide = (text) => tame(text, ...secrets);
  const problems = [];
  let failed = null;
  let waiting = false;
  let browser = null;
  try {
    browser = await chromium.launch();
    const body = await emailInTheInbox(browser, email, since, hide, problems);
    if (await portTaken()) {
      throw Object.assign(new Error(`something else is listening on ${BASE}: not starting, and nothing is finished`), { waiting: true });
    }
    await startServer();
    await finishFromTheEmail(browser, { body, email, since, cookies: COOKIES, secrets, problems });
  } catch (e) {
    waiting = Boolean(e?.waiting);
    failed = hide(e?.message ?? e);
  } finally {
    if (browser) await browser.close();
    await stopServer();
  }
  for (const problem of problems) console.error('PROBLEM:', hide(problem));
  if (failed) console.error(waiting ? 'NOT YET:' : 'FAILED:', failed.slice(0, 900));
  if (waiting) {
    console.error('the test account and the asking browser are kept: run "finish" again, or "abandon"');
    process.exit(3);
  }
  await removeAccount(account);
  forget();
  if (failed || problems.length) process.exit(1);
  console.log(`plan "${PLAN}": every step went as expected`);
}

// No reset email. `ask` and `finish` for the site's own email, with one difference:
// the address has no account when the page asks, so the sign-in service
// accepts the request and emails nobody. The account is made afterwards, and
// what an email would have carried is taken from the sign-in service's admin
// interface and put into the email's own markup by hand. Everything after
// "the email has arrived" is then the same code as a real run.
async function rehearseOwnEmail() {
  assert.ok(RESET_EMAIL_HAS_CODE, "rehearse is for the site's own email, and the switch in lib/site/reset.ts is off");
  assert.ok(!(await portTaken()), `something else is listening on ${BASE}: nothing was started`);
  const email = `firstpass-reset-rehearse-${randomBytes(5).toString('hex')}-test@mailinator.com`;
  const cookies = join(HERE, `browser-rehearse-${PLAN}.json`);
  const askedAt = Date.now();
  const since = () => Math.round((Date.now() - askedAt) / 1000);
  const secrets = [];
  const problems = [];
  let account = null;
  let failed = null;
  let browser = null;
  try {
    await startServer();
    browser = await chromium.launch();
    console.log('this build answers on', LOCAL, '| plan:', PLAN, '| NO RESET EMAIL IS SENT');

    const asking = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await asking.newPage();
    await page.goto(LOCAL + '/forgot-password');
    await title(page, 'Reset your password').waitFor();
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByRole('button', { name: 'Email me a code' }).click();
    await title(page, 'Check your email').waitFor();
    assert.match(await page.innerText('main'), /we have emailed it a code\./);
    console.log('1. asked for an address with no account: the page went on to "Check your email". The sign-in service accepts such a request and emails nobody');
    console.log('2. nothing else is pressed: the page is left on "Check your email", reset cookie there:',
      (await asking.cookies()).some((c) => c.name === 'fp_reset'));
    await asking.storageState({ path: cookies });
    chmodSync(cookies, 0o600);
    await asking.close();

    account = await makeAccount('rehearse', email);
    const res = await admin('generate_link', { method: 'POST', body: JSON.stringify({ type: 'recovery', email }) });
    const made = await res.json().then((b) => b.properties ?? b).catch(() => ({}));
    assert.ok(made.email_otp && made.hashed_token, `the admin interface did not say what an email would carry: ${res.status}`);
    secrets.push(made.email_otp, made.hashed_token);
    console.log('3. in place of an email arriving: the account is made now, and the email is filled in by hand with the code and token the sign-in service gives for it');
    await finishFromTheEmail(browser, { body: emailFilledIn(made.email_otp, made.hashed_token), email, since, cookies, secrets, problems });
  } catch (e) {
    failed = tame(e?.message ?? e, ...secrets);
  } finally {
    if (browser) await browser.close();
    await stopServer();
    if (existsSync(cookies)) unlinkSync(cookies);
    if (account) await removeAccount(account);
  }
  for (const problem of problems) console.error('PROBLEM:', tame(problem, ...secrets));
  if (failed) console.error('FAILED:', failed.slice(0, 900));
  if (failed || problems.length) process.exit(1);
  console.log(`rehearsal of plan "${PLAN}": every step went as expected, and no reset email was sent (the password it saved set off one password-changed email, to its own test inbox)`);
}

const phase = process.argv[2];

if (phase === 'probe') {
  // Where would a reset link return to? The admin interface builds the same
  // link an email would carry, checks the return address the same way, and
  // sends nothing.
  const account = await makeAccount('probe');
  try {
    for (const want of [
      'https://firstpassmd.com/auth/callback',
      'https://firstpass-ashen.vercel.app/auth/callback',
      'http://localhost:3000/auth/callback',
      'https://not-ours.example/auth/callback',
    ]) {
      const res = await admin('generate_link', { method: 'POST', body: JSON.stringify({ type: 'recovery', email: account.email, redirect_to: want }) });
      const body = await res.json().catch(() => ({}));
      const link = new URL((body.properties ?? body).action_link);
      const got = link.searchParams.get('redirect_to');
      console.log(JSON.stringify({ asked_to_return_to: want, link_returns_to: got, accepted: got === want }));
    }
  } finally {
    await removeAccount(account);
  }
} else if (phase === 'dead') {
  // Where a browser ends up with a reset link the sign-in service will not
  // honour: used, too old, or never real. The token here is made up, which the
  // service answers the same way. Twice: in a browser that never asked, and
  // in one that holds the reset cookie.
  assert.equal(LOCAL, 'http://localhost:3000', 'only on port 3000: on any other port the service sends the browser to the live site');
  assert.ok(!(await portTaken()), `something else is listening on ${BASE}: nothing was started`);
  const dead = `${URL_}/auth/v1/verify?token=pkce_${'0'.repeat(56)}&type=recovery&redirect_to=${encodeURIComponent(LOCAL + '/auth/callback')}`;
  let browser = null;
  try {
    await startServer();
    browser = await chromium.launch();
    for (const asked of [false, true]) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      if (asked) await context.addCookies([{ name: 'fp_reset', value: encodeURIComponent('someone@example.com'), url: LOCAL }]);
      const page = await context.newPage();
      // What the sign-in service hands /auth/callback in the query, by name.
      const handed = [];
      page.on('request', (request) => {
        if (request.url().startsWith(LOCAL + '/auth/callback')) handed.push(carries(request.url()));
      });
      await page.goto(dead);
      await page.waitForLoadState('networkidle');
      const at = new URL(page.url());
      assert.equal(at.origin + at.pathname + at.search, LOCAL + (asked ? '/forgot-password?expired=1' : '/login?error=link'));
      console.log(JSON.stringify({
        browser_asked_for_a_reset: asked,
        callback_was_handed: handed.join(' | ') || 'no request to it was seen',
        lands_on: at.pathname + at.search,
        after_the_hash: carries('http://x/?' + at.hash.slice(1)),
        heading: await page.locator('h1').first().innerText(),
        note: await page.locator('main [role="status"]').first().innerText(),
        reset_cookie_after: (await context.cookies()).some((c) => c.name === 'fp_reset'),
      }));
      await context.close();
    }
  } finally {
    if (browser) await browser.close();
    await stopServer();
  }
} else if (phase === 'ask') {
  assert.ok(!existsSync(NOTE), 'an earlier ask is still waiting: finish it or abandon it first');
  assert.ok(!(await portTaken()), `something else is listening on ${BASE}: nothing was started and nothing was sent`);
  const account = await makeAccount(RESET_EMAIL_HAS_CODE ? PLAN : 'stock');
  const { email } = account;
  writeFileSync(NOTE, JSON.stringify({ ...account, askedAt: null }));
  let failed = null;
  let browser = null;
  try {
    await startServer();
    browser = await chromium.launch();
    console.log('this build answers on', LOCAL);

    // 1. Ask, on the site's own page.
    const asking = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await asking.newPage();
    await page.goto(LOCAL + '/forgot-password');
    await title(page, 'Reset your password').waitFor();
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByRole('button', { name: `Email me a ${SENT}` }).click();
    const answered = await Promise.race([
      title(page, 'Check your email').waitFor().then(() => 'next screen'),
      page.locator('form [role="alert"]').waitFor().then(async () => 'refused: ' + await page.locator('form [role="alert"]').innerText()),
    ]);
    const askedAt = Date.now();
    console.log('1. asked at', new Date(askedAt).toISOString(), 'for a throwaway test address; the page answered:', answered);
    assert.equal(answered, 'next screen');
    const said = await page.innerText('main');
    assert.match(said, literal(email));
    if (RESET_EMAIL_HAS_CODE) {
      assert.match(said, /we have emailed it a code\./);
      assert.equal(await page.getByLabel('Code from the email').count(), 1, 'the page has no field for the code');
    } else {
      assert.match(said, /we have emailed it a link\./);
      assert.doesNotMatch(said, /\bcode\b/i);
      assert.match(said, /It works for five minutes, and it will not work in another browser or on another device\./);
    }
    const afterAsking = await kept(asking);
    console.log('   cookies in the asking browser:', (await asking.cookies()).map((c) => c.name.replace(/sb-[a-z0-9]+-/, 'sb-…-').replace(/flow-[A-Za-z0-9_-]+-/, 'flow-…-')).sort().join(', '));
    // Only Supabase's default email is finished with what the library keeps
    // here. The site's own needs nothing kept.
    if (!RESET_EMAIL_HAS_CODE) assert.equal(readByTheLink(afterAsking).length, 1, 'asking did not leave the browser the one thing a link is read with');
    let refusedAskReplacedIt = null;

    if (PLAN === 'impatient') {
      // 2. Impatience: "Send a new link", at once. The service refuses and
      //    sends nothing. It has all the same noted the request, and pairs the
      //    link already on its way with it, so the browser has to be holding
      //    what goes with this request, not the first.
      await page.getByRole('button', { name: 'Send a new link' }).click();
      const note = page.locator('#send-again [role="status"], #send-again [role="alert"]').first();
      await note.waitFor();
      const noteText = await note.innerText();
      console.log('2. "Send a new link" pressed', Math.round((Date.now() - askedAt) / 1000), 's after asking; the page says:', JSON.stringify(noteText));
      assert.match(noteText, /^A link was sent less than a minute ago\./, 'the second ask was not refused as too soon, so a second email may have gone out');
      const afterRefusal = await kept(asking);
      assert.equal(readByTheLink(afterRefusal).length, 1);
      refusedAskReplacedIt = !same(readByTheLink(afterRefusal), readByTheLink(afterAsking));
      console.log('   the refused ask replaced what the browser holds for a link:', refusedAskReplacedIt, '(expected: true)');

      // 3. "Use a different email": the reset cookie goes. The link is still
      //    on its way, and should still end at the new password.
      await page.getByRole('button', { name: 'Use a different email' }).click();
      await title(page, 'Reset your password').waitFor();
      const cookieLeft = (await asking.cookies()).some((c) => c.name === 'fp_reset');
      console.log('3. after "Use a different email": reset cookie still there:', cookieLeft,
        '| held for a link unchanged by it:', same(readByTheLink(await kept(asking)), readByTheLink(afterRefusal)));
      assert.equal(cookieLeft, false);
    } else {
      console.log('2. nothing else is pressed: the page is left on "Check your email", reset cookie there:',
        (await asking.cookies()).some((c) => c.name === 'fp_reset'));
    }

    const atTheEnd = await kept(asking);
    await asking.storageState({ path: COOKIES });
    chmodSync(COOKIES, 0o600);
    writeFileSync(NOTE, JSON.stringify({ ...account, askedAt, atTheEnd, refusedAskReplacedIt }));
    console.log('   saved. plan:', PLAN, '| test inbox:', email.split('@')[0]);
  } catch (e) {
    failed = tame(e?.message ?? e);
  } finally {
    if (browser) await browser.close();
    await stopServer();
  }
  if (failed) {
    // Nothing worth keeping: no email is known to be on its way.
    await removeAccount(account);
    forget();
    console.error('FAILED:', failed.slice(0, 900));
    process.exit(1);
  }
} else if (phase === 'rehearse') {
  await rehearseOwnEmail();
} else if (phase === 'finish' && RESET_EMAIL_HAS_CODE) {
  await finishOwnEmail();
} else if (phase === 'finish') {
  const account = JSON.parse(readFileSync(NOTE, 'utf8'));
  const { email, askedAt, atTheEnd } = account;
  assert.match(email, TEST_ACCOUNT);
  const password = randomBytes(18).toString('base64url');
  let code = '';
  let href = null;
  const problems = PLAN === 'impatient' && account.refusedAskReplacedIt !== true ? ['the refused ask did not replace what the browser holds for a link'] : [];
  let failed = null;
  let waiting = false;
  let browser = null;
  try {
    browser = await chromium.launch();

    // 4. Read the email in the public test inbox. The page is loaded afresh
    //    every few seconds: it is not relied on to show new mail by itself.
    const inbox = await (await browser.newContext()).newPage();
    const inboxUrl = `https://www.mailinator.com/v4/public/inboxes.jsp?to=${email.split('@')[0]}`;
    const subjects = inbox.getByText(/reset your password/i);
    const until = Date.now() + Number(process.env.INBOX_WAIT_S ?? 240) * 1000;
    let shown = 0;
    while (Date.now() < until) {
      await inbox.goto(inboxUrl, { waitUntil: 'domcontentloaded' });
      await inbox.waitForTimeout(5000);
      shown = await subjects.count();
      if (shown) break;
    }
    if (!shown) {
      waiting = true;
      const text = (await inbox.innerText('body')).replace(/\s+/g, ' ');
      throw new Error(`no reset email in the test inbox ${Math.round((Date.now() - askedAt) / 1000)} s after asking. The inbox page says: ${text.slice(text.indexOf('From Subject'), text.indexOf('From Subject') + 200)}`);
    }
    const row = subjects.first();
    const line = row.locator('xpath=ancestor::tr[1]');
    const rowText = (await line.count()) ? await line.innerText() : await row.innerText();
    console.log('4. the email is in the test inbox', Math.round((Date.now() - askedAt) / 1000), 's after asking | inbox row:',
      JSON.stringify(tame(rowText.replace(/\s+/g, ' ').trim())));
    console.log('   reset emails in the inbox:', shown);
    if (shown !== 1) problems.push(`${shown} reset emails arrived, not 1`);
    await row.click();
    const deadline = Date.now() + 30000;
    let bodyText = '';
    while (!href && Date.now() < deadline) {
      for (const frame of inbox.frames()) {
        const found = await frame.evaluate(() => ({
          href: [...document.querySelectorAll('a[href]')].map((a) => a.href).find((h) => h.includes('/auth/v1/verify')) ?? null,
          text: document.body?.innerText ?? '',
        })).catch(() => null);
        if (found?.href) { href = found.href; bodyText = found.text; break; }
      }
      if (!href) await inbox.waitForTimeout(500);
    }
    if (!href) { waiting = true; throw new Error('the email was opened but no reset link was found in it'); }
    const link = new URL(href);
    assert.equal(link.host, new URL(URL_).host, 'the link is not to this project');
    assert.equal(link.pathname, '/auth/v1/verify');
    assert.equal(link.searchParams.get('type'), 'recovery');
    const returnsTo = link.searchParams.get('redirect_to');
    console.log('   email body:', JSON.stringify(tame(bodyText.replace(/\s+/g, ' ').trim()).slice(0, 400)));
    console.log('   the email carries an 8-digit code:', /\b\d{8}\b/.test(bodyText));
    console.log('   its link is to the sign-in service and returns to:', returnsTo,
      '| token has the pkce_ prefix:', (link.searchParams.get('token') ?? '').startsWith('pkce_'));

    if (PLAN === 'late') {
      const wait = askedAt + OPEN_AFTER_S * 1000 - Date.now();
      console.log('   plan "late": the link is held back until', OPEN_AFTER_S, 's after asking;', Math.max(0, Math.round(wait / 1000)), 's to go');
      if (wait > 0) await inbox.waitForTimeout(wait);
    }

    if (await portTaken()) {
      waiting = true;
      throw new Error(`something else is listening on ${BASE}: not starting, and the link is not opened`);
    }
    await startServer();
    // The browser that asked, as it was left.
    const asking = await browser.newContext({ viewport: { width: 1280, height: 900 }, storageState: COOKIES });
    const page = await asking.newPage();
    console.log('   the asking browser still holds what it held when it was left:', same(await kept(asking), atTheEnd),
      '| reset cookie there:', (await asking.cookies()).some((c) => c.name === 'fp_reset'));

    // 5. Open the link in the browser that asked.
    const asArrived = returnsTo === `${LOCAL}/auth/callback`;
    if (asArrived) {
      // The link exactly as it arrived: the sign-in service sends the browser
      // on to this build's own /auth/callback.
      const hops = [];
      page.on('response', (res) => { if (res.request().isNavigationRequest() && res.status() >= 300 && res.status() < 400) hops.push(`${res.status()} ${new URL(res.url()).origin}${new URL(res.url()).pathname} [carries: ${carries(res.url())}]`); });
      const openedAt = Date.now();
      await page.goto(href);
      await page.waitForLoadState('domcontentloaded');
      console.log('5. the link was followed as it arrived,', Math.round((openedAt - askedAt) / 1000), 's after asking. Redirects on the way:', hops.join('  ->  '));
    } else {
      // This build listens on a port the project does not list, so the
      // redirect names the site address. The one-time code is taken from it
      // and given to this build's own /auth/callback.
      const verify = await fetch(href, { redirect: 'manual' });
      const where = new URL(verify.headers.get('location') ?? 'http://none.invalid/');
      code = where.searchParams.get('code') ?? '';
      console.log('5. opening the link: status', verify.status, '| sends the browser to', where.origin + where.pathname,
        '| with a one-time code:', Boolean(code), '| with an error:', where.searchParams.get('error_code') ?? where.searchParams.get('error') ?? 'none');
      assert.ok(code, 'the sign-in service did not hand back a code');
      await page.goto(`${LOCAL}/auth/callback?code=${encodeURIComponent(code)}`);
    }
    await page.waitForURL((url) => !url.pathname.startsWith('/auth/'), { timeout: 20000 }).catch(() => {});
    const landed = new URL(page.url());
    console.log('   in the browser that asked, the link lands on:', landed.origin + landed.pathname + landed.search.replace(/=[^&]*/g, '=…'));
    if (PLAN === 'late') {
      // Too old by the sign-in service's rule: back to the reset page, which
      // keeps its place. Nothing is pressed there: "Send a new link" would
      // send one.
      if (page.url() === LOCAL + '/account/password') {
        problems.push(`the link still opened ${OPEN_AFTER_S} s after asking: the five-minute rule did not hold`);
      } else {
        assert.equal(page.url(), LOCAL + '/forgot-password?expired=1');
        await title(page, 'Check your email').waitFor();
        const main = await page.innerText('main');
        assert.match(main, literal(email));
        assert.match(main, /That link has expired or has already been used\. Use the link in the newest email, or send a new one below\./);
        assert.equal(await page.getByRole('button', { name: 'Send a new link' }).count(), 1);
        console.log('   too old, as the five-minute rule says: the reset page kept its place ("Check your email", the address, the note, "Send a new link"), reset cookie still there:',
          (await asking.cookies()).some((c) => c.name === 'fp_reset'));
      }
      await asking.close();
      console.log('6. the same link, opened again elsewhere:');
      await strayIsTurnedAway(browser, asArrived ? href : `${LOCAL}/auth/callback?code=${encodeURIComponent(code)}`);
      throw Object.assign(new Error('done'), { done: true });
    }
    if (page.url() !== LOCAL + '/account/password') {
      problems.push(`the link landed on ${landed.pathname}${landed.search.replace(/=[^&]*/g, '=…')}, not /account/password`);
      // Signed in all the same? Then the rest can still be checked.
      await page.goto(LOCAL + '/account/password');
    }
    await title(page, 'Choose a new password').waitFor();
    assert.match(await page.innerText('main'), literal(email));
    assert.equal(await page.locator('main input:visible').count(), 1);
    console.log('   the page shows whose password it is, and one field');

    // 6. Choose the new password.
    await page.getByLabel('New password').fill(password);
    await page.getByRole('button', { name: 'Save new password' }).click();
    await page.waitForURL(LOCAL + '/dashboard?notice=password-changed');
    assert.equal(await page.innerText('main [role="status"]'), 'Your password has been changed.');
    assert.match(await page.innerText('body'), literal(email));
    console.log('6. saved: the dashboard says "Your password has been changed." and shows the account');
    console.log('   the reset cookie is gone afterwards:', !(await asking.cookies()).some((c) => c.name === 'fp_reset'));
    await asking.close();

    // 7. The new password opens the account in a browser that knows nothing.
    const fresh = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const login = await fresh.newPage();
    await login.goto(LOCAL + '/login');
    await login.getByLabel('Email', { exact: true }).fill(email);
    await login.getByLabel('Password', { exact: true }).fill(password);
    await login.getByRole('button', { name: 'Sign in' }).click();
    await login.waitForURL(LOCAL + '/dashboard');
    console.log('7. a second browser signs in with the new password: yes');
    await fresh.close();

    // 8. The same link in a browser that never asked: turned away, and told why.
    console.log('8. the same link, opened again elsewhere:');
    await strayIsTurnedAway(browser, asArrived ? href : `${LOCAL}/auth/callback?code=${encodeURIComponent(code)}`);
  } catch (e) {
    if (!e?.done) failed = tame(e?.message ?? e, code, password, href);
  } finally {
    if (browser) await browser.close();
    await stopServer();
  }
  for (const problem of problems) console.error('PROBLEM:', tame(problem, code, password, href));
  if (failed) console.error(waiting ? 'NOT YET:' : 'FAILED:', failed.slice(0, 900));
  if (waiting) {
    console.error('the test account and the asking browser are kept: run "finish" again, or "abandon"');
    process.exit(3);
  }
  await removeAccount(account);
  forget();
  if (failed || problems.length) process.exit(1);
  console.log(`plan "${PLAN}": every step went as expected`);
} else if (phase === 'abandon') {
  if (existsSync(NOTE)) await removeAccount(JSON.parse(readFileSync(NOTE, 'utf8')));
  forget();
} else {
  console.error('usage: reset-email-check.mjs probe | dead | rehearse | ask | finish | abandon   (see the top of the file; "ask" sends a real email)');
  process.exit(2);
}
