// /privacy and /terms make statements of fact about the code. A privacy
// policy that says something the site does not do is worse than none, so the
// statements a test can check are held here to the code they describe. When
// one of these fails, either the code changed and the page must follow, or
// the page is wrong.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const PRIVACY = read('app/privacy/page.tsx');
const TERMS = read('app/terms/page.tsx');
const FACTS = read('lib/site/legal.ts');
const SQL = readdirSync(join(root, 'supabase/migrations')).map((f) => read(join('supabase/migrations', f))).join('\n');
const says = (src, re, what) => assert.match(src.replace(/\s+/g, ' '), re, `the page no longer says: ${what}`);

// RED UNTIL AN ADDRESS IS SET. Both pages tell the reader to write to this
// address to see or correct their information, or to have an account deleted
// that they can no longer sign in to. lib/site/legal.ts refuses a production
// build without one.
test('the pages publish a contact address', () => {
  const email = (FACTS.match(/const contactEmail: string = '([^']*)'/) || [])[1];
  assert.notEqual(email, undefined, 'contactEmail is no longer declared the way this test reads it');
  assert.match(email, /^[^@\s]+@[^@\s]+\.[^@\s]+$/, 'contactEmail in lib/site/legal.ts is empty or not an address');
});

test('a production build without a contact address is refused', () => {
  assert.match(FACTS, /!LEGAL\.contactEmail && process\.env\.VERCEL_ENV === 'production'[\s\S]{0,20}throw new Error/);
});

test('"deleting an account deletes its blocks, answers and exam days" matches the schema', () => {
  says(PRIVACY, /Deleting an account deletes its blocks, answers and exam days/, 'what deletion removes');
  const owned = [...SQL.matchAll(/create table if not exists (\w+) \(([\s\S]*?)\n\);/g)]
    .filter(([, , body]) => /references auth\.users/.test(body));
  assert.deepEqual(owned.map(([, name]) => name).sort(), ['blocks', 'exam_sessions'],
    'the tables that hold a user id changed: the privacy policy lists what an account owns');
  for (const [, name, body] of owned) {
    assert.match(body, /references auth\.users\(id\) on delete cascade/, `${name} would survive its account`);
  }
  assert.match(SQL, /create table if not exists responses \(\s*block_id\s+uuid not null references blocks\(id\) on delete cascade/,
    'answers would survive their block');
});

test('"you can delete your account yourself from your dashboard" matches the code', () => {
  says(PRIVACY, /You can delete your account yourself, at any time, from the Delete account link on your dashboard\. It takes effect immediately and cannot be undone\./,
    'that an account can be deleted by its owner');
  says(TERMS, /you can delete your account from your dashboard/, 'that an account can be deleted by its owner');
  // The link the policy names is on the dashboard, under that name.
  says(read('app/dashboard/page.tsx'), /<Link href="\/account\/delete"[^>]*> Delete account <\/Link>/, 'the dashboard link');
  // "Immediately": the action deletes the sign-in record itself, in the same
  // request, and the account it deletes is the session's own.
  const action = read('app/account/delete/actions.ts');
  assert.match(action, /const \{ data \} = await supabase\.auth\.getUser\(\);\s+const user = data\.user;/,
    'the account to delete is no longer taken from the session');
  assert.match(action, /serviceClient\(\)\.auth\.admin\.deleteUser\(user\.id\)/, 'the action no longer deletes the account');
  assert.doesNotMatch(action, /formData\.get\('(id|user|user_id|email)'\)/, 'the form must not say which account to delete');
});

test('"notes, highlights and struck-out answers are not sent to us" matches the sync code', () => {
  says(PRIVACY, /notes, highlights, struck-out answers and display settings.*They are not sent to us/, 'what stays in the browser');
  // js/api.js is the only place the exam calls fetch (its own header says so,
  // and test/unit/api-seam.test.mjs holds that).
  const api = read('js/api.js');
  assert.doesNotMatch(api, /notes|annotations|strikeouts|highlight/i, 'js/api.js now mentions notes, highlights or strikeouts');
  // Everything the exam puts in a request body: an answer, a mark, and the
  // exam-day version number that guards against two tabs racing.
  const sent = [...api.matchAll(/body\.(\w+)\s*=/g)].map((m) => m[1]).sort();
  assert.deepEqual(sent, ['chosen', 'expectedVersion', 'marked'], 'the fields the exam sends changed');
  assert.match(read('js/modals.js'), /return \{ itemId: item\.id, chosen: chosen, marked: !!st\.marked\[item\.id\] \};/,
    'what is sent when a block ends changed');
  // And the server has nowhere to keep anything else about a question.
  const table = (SQL.match(/create table if not exists responses \(([\s\S]*?)\n\);/) || [])[1] ?? '';
  const columns = table.split('\n').map((l) => (l.match(/^\s+([a-z_]+)\s+(uuid|text|char|boolean|timestamptz)/) || [])[1]).filter(Boolean);
  assert.deepEqual(columns, ['block_id', 'item_id', 'chosen', 'marked', 'updated_at'], 'the responses table changed');
});

test('"no advertising, no analytics trackers" matches the dependencies and the pages', () => {
  says(PRIVACY, /no advertising, no analytics trackers and no social media buttons/, 'no trackers');
  const pkg = JSON.parse(read('package.json'));
  assert.deepEqual(Object.keys(pkg.dependencies).sort(),
    ['@supabase/ssr', '@supabase/supabase-js', 'next', 'react', 'react-dom'],
    'a runtime dependency was added: check whether the privacy policy must name it');
  const sources = (dir) => readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? sources(join(dir, e.name)) : /\.(tsx?|html|js)$/.test(e.name) ? [join(dir, e.name)] : []);
  for (const file of [...sources('app'), ...sources('components'), ...sources('lib'), ...sources('js'), 'index.html']) {
    assert.doesNotMatch(read(file), /<script[^>]+src=["']https?:|googletagmanager|google-analytics|next\/script/i,
      `${file} loads a script from another site`);
  }
});

test('"one cookie that lasts up to an hour" matches the reset cookie, the only one the site sets itself', () => {
  says(PRIVACY, /one cookie that lasts up to an hour after you ask for a password reset\. It holds the email address you entered, so the page can carry on with the reset when you come back from your email\. It is removed by the time your new password is saved\./,
    'the reset cookie, and what is in it');
  // What it holds, and for how long.
  assert.match(read('app/forgot-password/actions.ts'), /\.set\(RESET_COOKIE, email, \{[\s\S]{0,160}maxAge: 60 \* 60,/);
  const setters = ['app', 'lib'].flatMap(function walk(dir) {
    return readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(join(dir, e.name)) : /\.tsx?$/.test(e.name) && /cookies\(\)\)\.set\(|document\.cookie\s*=/.test(read(join(dir, e.name))) ? [join(dir, e.name)] : []);
  });
  assert.deepEqual(setters, ['app/forgot-password/actions.ts'], 'another file now sets a cookie of its own');
});

test('the two pages take their shared facts from one place', () => {
  for (const [name, src] of [['privacy', PRIVACY], ['terms', TERMS]]) {
    assert.match(src, /LEGAL\.minimumAge/, `${name} does not state the minimum age from lib/site/legal.ts`);
    assert.doesNotMatch(src, /\b(18|13|21)\b/, `${name} hard-codes an age`);
    assert.match(src, /<ContactEmail \/>/, `${name} gives no contact address`);
    assert.doesNotMatch(src, /mailto:|@[a-z0-9-]+\.[a-z]{2,}/i, `${name} hard-codes an address`);
  }
  assert.match(read('components/site/Legal.tsx'), /Effective \{LEGAL\.effective\}/);
});

test('the terms keep the statements the product depends on', () => {
  says(TERMS, /not affiliated with, endorsed by, or produced by the FSMB or the NBME/, 'independence from the FSMB and NBME');
  says(TERMS, /They are not real exam questions/, 'the questions are original');
  says(TERMS, /It is not medical advice/, 'not medical advice');
  says(TERMS, /does not predict how you will do on Step 1/, 'no promise about a result');
  says(TERMS, /governed by the laws of the State of \{LEGAL\.governingLaw\}/, 'governing law');
  assert.match(FACTS, /governingLaw: 'California'/);
});
