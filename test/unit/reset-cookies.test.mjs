// What the sign-in libraries leave in a browser when a password reset is asked
// for, and which of it they send back when a link is finished. It matters to
// one thing: the link in Supabase's default email, which opens only with a
// cookie the libraries keep (README, "Resetting a password": "The newest ask
// wins"). The site can do nothing about that cookie except know how it is
// kept, so these tests hold @supabase/auth-js and @supabase/ssr to what the
// README says of them. They run with the unit tier, on every pull request, so
// an upgrade of either library that changes any of it fails before it is
// merged.
//
// The sign-in service is stubbed out: no request leaves the process and
// nobody is emailed. So this is the libraries' half. What the live service
// makes of it is held by test/web/password-reset.test.mjs ("asking again too
// soon") and was measured with real emails; the README has both.
//
// A failure says which cookie and how many, never what one holds: values are
// compared for being the same, and never shown.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createServerClient } from '@supabase/ssr';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

// The address is used for one thing, the names of the cookies: its first label.
const SERVICE = 'https://project.supabase.co';
// The one cookie a link is finished with.
const FIXED = 'sb-project-auth-token-code-verifier';
// One for each request, and a list of those.
const ofOneRequest = (name) => /^sb-project-auth-token-flow-.+-code-verifier$/.test(name);
const LIST = 'sb-project-auth-token-flows-code-verifier';
const FOUR_HUNDRED_DAYS = 400 * 24 * 60 * 60;

const answer = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json' },
});

// What a cookie of this kind holds, unpacked: the library keeps JSON, and
// @supabase/ssr packs it for a cookie. For a reset the library adds a mark
// after a "/".
const unpacked = (value) => {
  const text = value.startsWith('base64-')
    ? Buffer.from(value.slice('base64-'.length), 'base64url').toString('utf8')
    : value;
  return String(JSON.parse(text));
};

// One browser: a cookie jar, handed to the library the way
// lib/supabase/server.ts hands it Next's, and a sign-in service that answers
// as it is told to. The last test holds this to the site's own code.
function browser() {
  const jar = new Map();
  const written = [];
  const sent = [];
  let accepts = true;

  const fetch = async (input, init = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url);
    sent.push({ path: url.pathname, body: typeof init.body === 'string' ? JSON.parse(init.body) : null });
    if (url.pathname === '/auth/v1/recover') {
      return accepts ? answer(200, {}) : answer(429, {
        code: 429,
        error_code: 'over_email_send_rate_limit',
        msg: 'For security purposes, you can only request this after 56 seconds.',
      });
    }
    // Anything else is refused, a link being finished included: all that is
    // read of that request is which value the library sent with it.
    return answer(400, { code: 400, error_code: 'flow_state_not_found', msg: 'invalid flow state, no valid flow state found' });
  };

  const client = () => createServerClient(SERVICE, 'not-a-key', {
    global: { fetch },
    cookies: {
      getAll: () => [...jar].map(([name, cookie]) => ({ name, value: cookie.value })),
      setAll: (cookies) => {
        for (const { name, value, options } of cookies) {
          // How a removal arrives: an empty value that has already expired.
          if (value === '' || options?.maxAge === 0) {
            jar.delete(name);
          } else {
            jar.set(name, { value, maxAge: options?.maxAge });
            written.push({ name, value });
          }
        }
      },
    },
  });

  // As send() in app/forgot-password/actions.ts asks: a client of its own for
  // each request. Hands back the cookie this ask kept for itself, which is
  // gone again by now if the service refused.
  const ask = async ({ refused = false } = {}) => {
    accepts = !refused;
    const from = written.length;
    const { error } = await client().auth.resetPasswordForEmail('someone@example.com', {
      redirectTo: 'http://localhost:3000/auth/callback',
    });
    assert.equal(error?.code ?? 'accepted', refused ? 'over_email_send_rate_limit' : 'accepted',
      'the library did not report the answer the service gave');
    const own = written.slice(from).filter((cookie) => ofOneRequest(cookie.name));
    assert.equal(own.length, 1, `an ask wrote ${own.length} cookies of its own, and one is expected`);
    return own[0];
  };

  // As app/auth/callback/route.ts finishes a link: with the code and nothing
  // else. Hands back the value the library sent to the service with it.
  const finish = async () => {
    const from = sent.length;
    await client().auth.exchangeCodeForSession('the-code-from-the-link');
    const exchanges = sent.slice(from).filter((request) => request.path === '/auth/v1/token');
    assert.equal(exchanges.length, 1,
      `finishing a link sent ${exchanges.length} requests to exchange its code, and one is expected: with none, the library found nothing in the browser to finish it with`);
    return exchanges[0].body.code_verifier;
  };

  const kinds = () => {
    const names = [...jar.keys()];
    return {
      fixed: names.filter((name) => name === FIXED).length,
      ofOneRequest: names.filter(ofOneRequest).length,
      list: names.filter((name) => name === LIST).length,
      other: names.filter((name) => name !== FIXED && name !== LIST && !ofOneRequest(name)).length,
    };
  };

  return { jar, ask, finish, kinds, holds: (name) => jar.get(name)?.value };
}

test('an ask leaves three cookies: the fixed one, one of its own and a list, each for 400 days', async () => {
  const visitor = browser();
  const own = await visitor.ask();

  assert.deepEqual(visitor.kinds(), { fixed: 1, ofOneRequest: 1, list: 1, other: 0 },
    'an ask no longer leaves the three cookies the README names');
  assert.ok(visitor.holds(FIXED) === own.value, 'the fixed cookie does not hold what the ask kept for itself');
  for (const [name, cookie] of visitor.jar) {
    const which = name === FIXED ? 'the fixed cookie' : name === LIST ? 'the list' : 'the cookie of one request';
    assert.equal(cookie.maxAge, FOUR_HUNDRED_DAYS,
      `${which} no longer lasts 400 days: the README gives that number, and the privacy policy describes the site's cookies`);
  }
});

test('the fixed cookie follows the newest ask, and the newest five keep a cookie each', async () => {
  const visitor = browser();
  const asks = [];
  for (let n = 1; n <= 7; n += 1) {
    const own = await visitor.ask();
    asks.push(own);
    assert.ok(visitor.holds(FIXED) === own.value, `after ask ${n} the fixed cookie does not hold that ask's value`);
  }

  assert.ok(asks.slice(-5).every((own) => visitor.jar.has(own.name)), 'one of the newest five asks has lost its cookie');
  assert.ok(asks.slice(0, 2).every((own) => !visitor.jar.has(own.name)), 'an ask older than the newest five has kept its cookie');
  assert.deepEqual(visitor.kinds(), { fixed: 1, ofOneRequest: 5, list: 1, other: 0 },
    'seven asks no longer leave seven cookies, which is the most the README says a browser is left with');
});

test('an ask the service refuses still leaves its value in the fixed cookie', async () => {
  const visitor = browser();
  const first = await visitor.ask();
  const list = visitor.holds(LIST);
  const refused = await visitor.ask({ refused: true });
  assert.ok(refused.value !== first.value, 'two asks kept the same value');

  // The service pairs a link with the newest request it has noted for the
  // account, a refused one included, so this is what lets the link already in
  // the inbox open (README, "The newest ask wins").
  assert.equal(visitor.kinds().fixed, 1,
    'a refused ask left the browser without the fixed cookie: the link in the inbox has nothing to open with');
  assert.ok(visitor.holds(FIXED) === refused.value,
    'a refused ask left the value of an earlier ask in the fixed cookie: the link in the inbox will not open');

  // The refused request's own cookie is taken back, and the list with it.
  assert.ok(!visitor.jar.has(refused.name), 'a refused ask has kept a cookie of its own');
  assert.ok(visitor.jar.has(first.name), 'a refused ask took away the cookie of the ask before it');
  assert.ok(visitor.holds(LIST) === list, 'a refused ask left the list changed');
  assert.deepEqual(visitor.kinds(), { fixed: 1, ofOneRequest: 1, list: 1, other: 0 });
});

test('an ask refused with nothing before it leaves the fixed cookie and no other', async () => {
  const visitor = browser();
  const refused = await visitor.ask({ refused: true });

  assert.deepEqual(visitor.kinds(), { fixed: 1, ofOneRequest: 0, list: 0, other: 0 });
  assert.ok(visitor.holds(FIXED) === refused.value, 'the fixed cookie does not hold what the refused ask kept for itself');
});

test('a link is finished with the value of the newest ask, a refused one included', async () => {
  const visitor = browser();
  await visitor.ask();
  const refused = await visitor.ask({ refused: true });

  const [value, mark] = unpacked(refused.value).split('/');
  assert.equal(mark, 'recovery',
    'the library no longer marks what it keeps for a reset: app/auth/callback/route.ts tells a reset link from any other by what the library reports from that mark');
  assert.ok(await visitor.finish() === value,
    'a link was finished with a value other than the newest ask\'s: the service will not accept it (README, "The newest ask wins")');
});

// The tests above ask and finish the way the site does. If the site changes
// how, they are testing something the site no longer does.
test('the site asks for a reset, and finishes a link, the way these tests do', () => {
  const server = read('lib/supabase/server.ts');
  assert.match(server, /return cookieStore\.getAll\(\);/, 'lib/supabase/server.ts no longer hands the library every cookie');
  assert.match(server, /cookieStore\.set\(name, value, options\)/,
    'lib/supabase/server.ts no longer hands each cookie the library writes to Next as it comes');

  assert.match(read('app/forgot-password/actions.ts'),
    /const supabase = await createClient\(\);\s+const \{ error \} = await supabase\.auth\.resetPasswordForEmail\(email, \{/,
    'send() no longer asks with a client of its own for each request');

  // With the code alone the library finishes a link with the fixed cookie. A
  // callback that names the request would be finished with that request's own
  // cookie, and the rules above would need reading again.
  const callback = read('app/auth/callback/route.ts');
  assert.match(callback, /\.auth\.exchangeCodeForSession\(code\);/,
    'the callback no longer finishes a link with the code alone');
  assert.match(callback, /redirectType === 'recovery'/,
    'the callback no longer tells a reset link by the mark the test above reads');
});
