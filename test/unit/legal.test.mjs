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

// The address is at the domain the reader is on. Until 2026-11-13 it was
// another product's (the domain had no mailbox). The domain is read from the
// sign-in settings, which put it in every email an account is sent, so the
// address a reader writes to and the address that writes to them are the same
// site's.
test('the contact address is at the site\'s own domain', () => {
  const email = (FACTS.match(/const contactEmail: string = '([^']*)'/) || [])[1] ?? '';
  const site = (read('supabase/config.toml').match(/^site_url = "https:\/\/([^"\/]+)"$/m) || [])[1];
  assert.ok(site, 'supabase/config.toml no longer gives the site address the way this test reads it');
  assert.equal(email.split('@')[1], site, 'the legal pages send a reader to another domain');
});

test('a production build without a contact address is refused', () => {
  assert.match(FACTS, /!LEGAL\.contactEmail && process\.env\.VERCEL_ENV === 'production'[\s\S]{0,20}throw new Error/);
});

test('"successful deletion removes blocks, answers and exam days" matches the schema', () => {
  says(PRIVACY, /Once account deletion succeeds, its blocks, answers and exam days are deleted/, 'what deletion removes');
  const owned = [...SQL.matchAll(/create table if not exists (\w+) \(([\s\S]*?)\n\);/g)]
    .filter(([, , body]) => /references auth\.users/.test(body));
  assert.deepEqual(owned.map(([, name]) => name).sort(), ['blocks', 'exam_sessions'],
    'the tables that hold a user id changed: the privacy policy lists what an account owns');
  for (const [, name, body] of owned) {
    assert.match(body, /references auth\.users\(id\) on delete cascade/, `${name} would survive its account`);
  }
  assert.match(SQL, /create table if not exists responses \(\s*block_id\s+uuid not null references blocks\(id\) on delete cascade/,
    'answers would survive their block');
  // What is recorded about how a block was taken goes with the block too. Not
  // by a foreign key: the check on one made a recording hold the block's row
  // against the saving of an answer (the migration says how that was
  // measured). A trigger on blocks deletes it, in the migration that creates
  // the tables. test/database/block-activity.test.mjs proves it on a real
  // database, with a recording in flight.
  const activity = read('supabase/migrations/20261116000000_block_activity.sql');
  for (const name of ['block_item_activity', 'block_activity']) {
    const body = (activity.match(new RegExp(`create table if not exists ${name} \\(([\\s\\S]*?)\\n\\);`)) || [])[1] ?? '';
    assert.ok(body, `${name} is no longer created`);
    assert.doesNotMatch(body, /references\s+blocks/, `${name} has a foreign key to blocks: a recording would make the saving of an answer wait`);
  }
  assert.match(activity, /create trigger blocks_delete_activity\s+after delete on blocks\s+for each row execute function public\.delete_block_activity\(\);/,
    'a block\'s recordings would survive it');
  const deletes = (activity.match(/create or replace function public\.delete_block_activity\(\)[\s\S]*?\n\$\$;/) || [])[0] ?? '';
  for (const name of ['block_item_activity', 'block_activity']) {
    assert.match(deletes, new RegExp(`delete from public\\.${name} where block_id = old\\.id;`), `${name} would survive its block`);
  }
  // And no later migration takes the trigger away.
  const last = [...SQL.matchAll(/(drop trigger if exists|create trigger) blocks_delete_activity/g)].at(-1);
  assert.equal(last?.[1], 'create trigger', 'the trigger that deletes a block\'s recordings was dropped');
});

test('"you can delete your account yourself from your dashboard" matches the code', () => {
  says(PRIVACY, /You can request account deletion from the Delete account link on your dashboard\. We stop future payments before deleting the account\. If that step cannot be completed, your account stays intact and the page asks you to try again\. Once deletion succeeds, it takes effect immediately and cannot be undone\./,
    'that an account can be deleted by its owner');
  says(TERMS, /you can delete your account from your dashboard/, 'that an account can be deleted by its owner');
  // The link the policy names is on the dashboard, under that name.
  says(read('app/dashboard/(overview)/page.tsx'), /<Link href="\/account\/delete"[^>]*> Delete account <\/Link>/, 'the dashboard link');
  // "Immediately": the action deletes the sign-in record itself, in the same
  // request, and the account it deletes is the session's own.
  const action = read('app/account/delete/actions.ts');
  assert.match(action, /const \{ data \} = await supabase\.auth\.getUser\(\);\s+const user = data\.user;/,
    'the account to delete is no longer taken from the session');
  assert.match(action, /db\.auth\.admin\.deleteUser\(user\.id\)/, 'the action no longer deletes the account');
  assert.doesNotMatch(action, /formData\.get\('(id|user|user_id|email)'\)/, 'the form must not say which account to delete');
});

test('"what a note says, which words and which answers are not sent to us" matches the sync code', () => {
  says(PRIVACY, /What a note says, which words you highlighted and which answers you struck out are not sent to us\. We record only the counts listed above\./,
    'what stays in the browser');
  // Clearing the browser removes the browser's copy and nothing else. "Removes
  // them", straight after "we record only...", read as if it removed the record.
  says(PRIVACY, /Clearing your browser&rsquo;s site data removes what is kept in your browser\. It does not change what is stored on our servers\./,
    'what clearing the browser does and does not remove');
  // Two of the counts are of what is there (js/activity.js takes the size of
  // each list), not of how many times a tool was used. The page says which.
  assert.doesNotMatch(PRIVACY.replace(/\s+/g, ' '), /how many times you used each tool|only how often you used each tool/);
  for (const line of [
    /<li>when each question was open and for how long, each change of your answer and of its mark, and when in the block each happened;<\/li>/,
    /<li> ?how you used the tools on each question: how many answers you had struck out, how many highlights you had made, whether you had written a note, and how often you opened the lab values and the calculator; ?<\/li>/,
    /<li>how each block ended, by its clock or by you, and how much of its clock was used\.<\/li>/,
  ]) says(PRIVACY, line, 'what is recorded about how a block is taken');
  // js/api.js is the only place the exam calls fetch (its own header says so,
  // and test/unit/api-seam.test.mjs holds that).
  const api = read('js/api.js');
  assert.doesNotMatch(api, /notes|annotations|strikeouts|highlight/i, 'js/api.js now mentions notes, highlights or strikeouts');
  // Dynamic request fields include the student's selected feedback timing and study subject.
  // Checking an answer sends only its question ID and the chosen letter.
  const sent = [...api.matchAll(/body\.(\w+)\s*=/g)].map((m) => m[1]).sort();
  assert.deepEqual(sent, ['chosen', 'expectedVersion', 'feedbackMode', 'focus', 'marked'], 'the fields the exam sends changed');
  assert.match(read('js/modals.js'), /return \{ itemId: item\.id, chosen: chosen, marked: !!st\.marked\[item\.id\] \};/,
    'what is sent when a block ends changed');
  // And the server has nowhere to keep anything else about a question.
  const table = (SQL.match(/create table if not exists responses \(([\s\S]*?)\n\);/) || [])[1] ?? '';
  const columns = table.split('\n').map((l) => (l.match(/^\s+([a-z_]+)\s+(uuid|text|char|boolean|timestamptz)/) || [])[1]).filter(Boolean);
  assert.deepEqual(columns, ['block_id', 'item_id', 'chosen', 'marked', 'updated_at'], 'the responses table changed');

  // The recorder (js/activity.js) is the one file that looks at what a
  // student wrote or marked up, and it takes three things from it: how many
  // answers are struck out, how many highlights there are, and whether there
  // is a note. Every mention of the three stores in that file, its comments
  // included, is one of those three expressions.
  const recorder = read('js/activity.js');
  const mentions = recorder.match(/\b(notes|annotations|strikeouts)\b/g) ?? [];
  const counted = recorder.match(/size\(st\.strikeouts\[id\]\)|size\(st\.annotations\[id\]\)|!!st\.notes\[id\]/g) ?? [];
  assert.deepEqual([...counted].sort(), ['!!st.notes[id]', 'size(st.annotations[id])', 'size(st.strikeouts[id])'],
    'the recorder no longer takes exactly a count, a count and a yes-or-no');
  assert.equal(mentions.length, counted.length, 'js/activity.js reads notes, highlights or strike-outs somewhere else');
  assert.match(recorder, /function size\(list\) \{ return Array\.isArray\(list\) \? list\.length : 0; \}/,
    'size() no longer gives a count and nothing else');
  // And the table it is kept in has nowhere to put words: counts, times,
  // yes-or-no, and lists the server rebuilds from numbers and option letters
  // (lib/exam/activity-core.ts; test/unit/activity-core.test.mjs holds that).
  const kept = (SQL.match(/create table if not exists block_item_activity \(([\s\S]*?)\n\);/) || [])[1] ?? '';
  const keptColumns = kept.split('\n')
    .map((l) => l.match(/^\s+([a-z_]+)\s+(uuid|text|char|int|jsonb|boolean|timestamptz)\b/)).filter(Boolean)
    .map((m) => ({ name: m[1], type: m[2] }));
  assert.deepEqual(keptColumns.map((c) => c.name), [
    'block_id', 'item_id', 'rev', 'seconds_open', 'visits', 'answers', 'marks',
    'struck', 'highlights', 'has_note', 'lab_opens', 'calc_opens', 'updated_at',
  ], 'what is recorded about a question changed: the privacy policy lists it');
  assert.deepEqual(keptColumns.filter((c) => c.type === 'text' || c.type === 'char').map((c) => c.name), ['item_id'],
    'the record of a question gained a column that can hold words');
});

test('"no advertising, no analytics trackers" matches the dependencies and the pages', () => {
  says(PRIVACY, /no advertising, no analytics trackers and no social media buttons/, 'no trackers');
  const pkg = JSON.parse(read('package.json'));
  assert.deepEqual(Object.keys(pkg.dependencies).sort(),
    ['@supabase/ssr', '@supabase/supabase-js', 'next', 'react', 'react-dom', 'stripe'],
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

// "Who else handles it" lists every company that is handed something about a
// person. Two of them the repository can vouch for: Supabase is in the
// dependencies, and Vercel is where the site is built and served. The third,
// the company that delivers the email, is a setting in Supabase's dashboard
// that no file here shows (supabase/config.toml says why it is kept out), so
// this test can only hold the page to itself: the count, the names in order,
// what the sender is given, and how long it keeps it. A company that is added
// or dropped changes all of them together.
//
// Two more carry the mail a reader sends to the contact address (since
// 2026-11-13): ImprovMX forwards it, by the domain's MX records, and Google
// runs the mailbox it is read in. Neither is in a file here either.
test('"three companies help firstpass run" names each one, and says what the email sender is given', () => {
  const who = PRIVACY.slice(PRIVACY.indexOf("id: 'who-handles-it'"), PRIVACY.indexOf("id: 'how-long'"));
  assert.notEqual(who, '', 'the "Who else handles it" section is no longer where this test reads it');
  says(who, /\{handlesPayments \? 'Four' : 'Three'\} companies help firstpass run and handle information as described below\./, 'how many companies handle data');
  assert.match(who, /handlesPayments && <li><strong>\{LEGAL\.payments\.processor\}<\/strong>/, 'Stripe remains disclosed while existing payments are serviced');
  assert.deepEqual([...who.matchAll(/<strong>(\w+)<\/strong>/g)].map((m) => m[1]), ['Supabase', 'Vercel', 'Resend', 'ImprovMX', 'Google'],
    'the companies named under "Who else handles it" changed');
  says(who, /<strong>Resend<\/strong> delivers the emails an account needs, such as the one for a password reset\. It is given your email address and the email itself\./,
    'what the email sender does, and what it is given');
  says(who, /Two more carry the email you send us\. <strong>ImprovMX<\/strong> forwards mail sent to(\{' '\})? <ContactEmail \/> to our mailbox, and <strong>Google<\/strong> runs that mailbox, in Gmail\. They are given what you write and the address you write from\./,
    'who carries the mail a reader sends, and what they are given');
  says(who, /Beyond those \{handlesPayments \? 'six' : 'five'\}, we share personal information only in these cases:/, 'the count before the exceptions');
  // Supabase still writes the email. It no longer delivers it.
  assert.doesNotMatch(who.replace(/\s+/g, ' '), /also sends our account emails/, 'the page still says Supabase sends the email');
  says(PRIVACY, /Resend keeps its record of an email it has delivered for a limited period that it sets\./,
    'how long the email sender keeps an email');
  says(PRIVACY, /Email you send us stays in our mailbox until we delete it, and ImprovMX keeps a log of the mail it forwards for a limited period that it sets\./,
    'how long the mail a reader sends is kept');
});

// What a reader sends is collected too, and the page lists what is collected.
test('"if you write to us" is under what we collect', () => {
  const collect = PRIVACY.slice(PRIVACY.indexOf("id: 'what-we-collect'"), PRIVACY.indexOf("id: 'cookies'"));
  says(collect, /<h3>What you send us<\/h3> <p> If you write to us, we receive your email address and whatever you put in the message\. <\/p>/,
    'that a message sent to us is collected');
});

// WHO "WE" IS. Both pages speak as "we", and until 2026-11-13 neither said who
// that was: a reader had nobody to hold to what the pages promise. The
// operator is a person, not a company, and is named once, in
// lib/site/legal.ts, with a city and a state. A street address is not
// published (Logan's choice, 2026-11-13), so the place carries no number.
// The exam-day report puts stored exam-day answers to a use of its own. The
// policy promises to say so before a change to how held information is used
// takes effect, so this line was written, and merged, before the report was.
test('the policy names the exam-day report among the uses of your answers', () => {
  says(PRIVACY, /score a study block, and show you a report of an exam day when it is over: your answers counted by block and by subject, and how you used the clock\./,
    'that exam-day answers are used for the report');
});

// The dashboard counts a student's answers across blocks and exam days. That is
// a use of its own, so the policy names it, and this line was merged before the
// dashboard that does it.
test('the policy names the dashboard\'s figures among the uses of your answers', () => {
  says(PRIVACY, /To show you how you are doing across your blocks and exam days: your answers counted over time and by subject\./,
    'that answers are counted across blocks for the dashboard');
});

// A finished study block can be opened again, with how long each question was
// open and the answers it went through (app/dashboard/blocks). That is a use
// of what is recorded, so the policy names it.
test('the policy names the block review among the uses of what is recorded', () => {
  says(PRIVACY, /<li> ?To show you how you took a finished study block: how long each question was open and the answers you chose on the way\. ?<\/li>/,
    'that recordings are used to show a finished block again');
  // The rest of what is recorded is on no page yet. It is kept for one
  // purpose, and the policy names it: nothing is collected with no use given.
  says(PRIVACY, /<li> ?To build the reports of your own practice from the rest of what is recorded about how you took a block: each change of a question&rsquo;s mark, your use of the tools, and how each block ended\. ?<\/li>/,
    'what the rest of what is recorded is kept for');
});

test('both pages say who operates firstpass, from one place, and publish no street address', () => {
  const fact = (key) => (FACTS.match(new RegExp(`^  ${key}: '([^']*)',$`, 'm')) || [])[1];
  assert.match(fact('operator') ?? '', /^\S+( \S+)+$/, 'lib/site/legal.ts names no operator');
  assert.equal(fact('operatorIs'), 'an individual', 'what the operator is (a person, or a company and its kind) is not said');
  assert.match(fact('operatorLocation') ?? '', /^[A-Z][A-Za-z. ]+, [A-Z][A-Za-z ]+$/, 'the operator has no city and state');
  assert.doesNotMatch(fact('operatorLocation'), /\d/, 'the place carries a number: a street address or a postcode is not published');
  says(read('components/site/Legal.tsx'),
    /export function Operator\(\) \{ return <>\{LEGAL\.operator\}, \{LEGAL\.operatorIs\} in \{LEGAL\.operatorLocation\}<\/>; \}/,
    'the operator, written out from lib/site/legal.ts');
  for (const [name, src] of [['privacy', PRIVACY], ['terms', TERMS]]) {
    says(src, /firstpass is operated by <Operator \/>\. &ldquo;We&rdquo; and &ldquo;us&rdquo; /, `who operates firstpass, and who "we" is (${name})`);
    assert.doesNotMatch(src, new RegExp(`${fact('operator')}|${fact('operatorLocation')}`), `${name} hard-codes the operator`);
  }
});

// firstpass is a name. It cannot own the questions, be liable for anything or
// be party to an agreement; the person who operates it can. Where the terms
// need someone to stand behind a sentence, they say "we", which the top of
// the page defines.
test('the terms put the operator, not the name, behind ownership, liability and the agreement', () => {
  says(TERMS, /the software behind it belong to us and are protected by copyright/, 'who owns the content');
  says(TERMS, /To the fullest extent the law allows, we are not liable for any indirect/, 'whose liability is limited');
  says(TERMS, /are the whole agreement between you and us about firstpass\./, 'who the agreement is with');
  assert.doesNotMatch(TERMS.replace(/\s+/g, ' '), /belong to firstpass|firstpass is not liable|between you and firstpass/,
    'the terms still make the name a party');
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

// PAID PLANS. Nothing is charged yet. The policy promises to say how
// information will be used before a change takes effect, so the terms and the
// privacy page describe paid plans, and the company that will take payment,
// before any code can take one (docs/superpowers/specs/2026-11-14-paid-plan-design.md).
// The numbers are in lib/site/legal.ts and nowhere else, so the pages, the
// pricing page and the code that counts payments cannot disagree.
test('the paid plan\'s numbers are stated once, in lib/site/legal.ts', () => {
  const block = (FACTS.match(/payments: \{([\s\S]*?)\n  \},/) || [])[1] ?? '';
  const fact = (key) => (block.match(new RegExp(`\\b${key}: ('?)([^',\\n]*)\\1,`)) || [])[2];
  assert.equal(fact('priceUsd'), '15');
  assert.equal(fact('paymentsToCap'), '4');
  assert.equal(fact('paidUpDays'), '730');
  assert.equal(fact('refundDays'), '14');
  assert.equal(fact('processor'), 'Stripe');
  // Runtime availability has one source, not a second boolean in legal facts.
  assert.equal(fact('offered'), undefined);
  for (const page of [PRIVACY, TERMS]) assert.match(page, /billingOffersLive/);
});

test('the terms say what a paid plan costs, when it stops by itself, and how to stop it sooner', () => {
  const paid = TERMS.slice(TERMS.indexOf("id: 'paid-plans'"), TERMS.indexOf("id: 'changes-to-the-service'"));
  assert.notEqual(paid, '', 'the terms have no "Paid plans" section before "Changes to the service"');
  says(paid, /title: 'Paid plans'/, 'the section title');
  says(read('lib/site/pricing-copy.ts'), /No paid plan is offered yet\./, 'the prospective copy when offers and servicing are disabled');
  says(paid, /paidTermsIntroduction\(offersLive, servicing\)/, 'the terms select their current billing context');
  says(paid, /\$\{LEGAL\.payments\.priceUsd\} a month, including tax\. The \{PAYMENT_ORDINAL\} payment is the last in that purchase\./, 'the price and the cap');
  says(paid, /After it you have full access for \{LEGAL\.payments\.paidUpDays\} days from that payment, with no further automatic payments\./, 'what the last payment buys');
  says(paid, /renews each month until then/, 'that it renews');
  says(paid, /Only after the access from a completed purchase ends may you choose to buy again on the same terms, starting a new purchase with its own payment count\. No new purchase starts automatically\./, 'a new cycle requires a new purchase');
  says(paid, /Stop any time with the Stop future payments button on your dashboard\. You keep all access you have already paid for and any complimentary access\./,
    'how to stop, and what stopping leaves');
  says(paid, /refund any payment in full if you ask within \{LEGAL\.payments\.refundDays\} days/, 'the refund');
  says(paid, /A report for an exam day you have sat stays yours/, 'that stopping takes nothing back');
  assert.doesNotMatch(paid, /\b(15|14|730)\b|fourth/, 'the section hard-codes a number that lib/site/legal.ts holds');
  // The published duration follows the same fixed-day entitlement constant.
  assert.match(FACTS, /paidUpDays: 730,/);
});

// The promise is more time, not a result. The terms say above it that
// firstpass promises no result, and the two must not contradict each other.
test('the first-pass promise gives time and promises no result', () => {
  const paid = TERMS.slice(TERMS.indexOf("id: 'paid-plans'"), TERMS.indexOf("id: 'changes-to-the-service'"));
  says(paid, /This is not a promise that you will pass\. If you have made every payment, sit Step 1 and do not pass, write to <ContactEmail \/> and you get a further year of full access at no charge\./,
    'the first-pass promise');
  says(TERMS, /We do not promise that using firstpass will lead to a passing result/, 'no promise about a result');
});

test('prospective privacy names the payment service and its retained references', () => {
  const who = PRIVACY.slice(PRIVACY.indexOf("id: 'who-handles-it'"), PRIVACY.indexOf("id: 'how-long'"));
  says(who, /firstpass takes no payment today\. When paid plans begin, \{LEGAL\.payments\.processor\} Managed Payments will sell paid access through Link as merchant of record\./, 'the prospective payment service');
  says(who, /We will keep references to your customer record, purchase cycles, invoices and their payment, refund or dispute status, confirmation of the payment terms you accepted, access grants, and the date your access runs to\./, 'what firstpass retains');
  assert.doesNotMatch(PRIVACY.replace(/\s+/g, ' '), /or any payment details/);
  says(PRIVACY, /Creating a firstpass account does not require your name, your school or your exam date\. We never see or store a full card number\./, 'account fields and card-data boundary');
});
