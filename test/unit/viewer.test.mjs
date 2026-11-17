// Who is reading a public page: lib/site/viewer.ts, the words a signed-in
// reader is shown (lib/site/signed-in-copy.ts), and the two server components
// that draw from them (components/site/Viewer.tsx).
//
// The reading decides only what a page draws, so its one hard rule is that it
// can never break a page: whatever goes wrong, the answer is "signed out".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadTypeScript } from '../load-typescript.mjs';
import * as copy from '../../lib/site/signed-in-copy.ts';

const { SIGNED_IN } = copy;

function viewerModule(createClient = async () => { throw new Error('not used'); }) {
  let wrapped = 0;
  const module = loadTypeScript(new URL('../../lib/site/viewer.ts', import.meta.url), {
    react: { cache: (fn) => { wrapped += 1; return fn; } },
    '@/lib/supabase/server': { createClient },
  });
  return { ...module, wrapped: () => wrapped };
}
const client = (answer) => async () => ({ auth: { getClaims: async () => answer } });

test('a session with an account id is a viewer, with its email when it has one', async () => {
  const { readViewer } = viewerModule();
  assert.deepEqual(await readViewer(client({ data: { claims: { sub: 'u1', email: 'a@b.c' } } })), { id: 'u1', email: 'a@b.c' });
  assert.deepEqual(await readViewer(client({ data: { claims: { sub: 'u1' } } })), { id: 'u1', email: null });
  assert.deepEqual(await readViewer(client({ data: { claims: { sub: 'u1', email: 7 } } })), { id: 'u1', email: null });
  assert.deepEqual(await readViewer(client({ data: { claims: { sub: 'u1', email: '' } } })), { id: 'u1', email: null });
});

test('no session, an anonymous one, or one with no account id is nobody', async () => {
  const { readViewer } = viewerModule();
  for (const answer of [
    { data: null, error: null },
    { data: { claims: undefined } },
    { data: { claims: {} } },
    { data: { claims: { sub: '' } } },
    { data: { claims: { sub: 7 } } },
    { data: { claims: { sub: 'u1', email: 'a@b.c', is_anonymous: true } } },
    undefined,
    null,
  ]) {
    assert.equal(await readViewer(client(answer)), null, JSON.stringify(answer));
  }
});

test('a session that cannot be read is nobody, and nothing is thrown', async () => {
  const { readViewer } = viewerModule();
  assert.equal(await readViewer(async () => { throw new Error('no cookies here'); }), null);
  assert.equal(await readViewer(async () => ({ auth: { getClaims: async () => { throw new Error('sign-in service down'); } } })), null);
  assert.equal(await readViewer(async () => ({})), null);
});

test('one request reads the session once: currentViewer is the cached reading of the server client', async () => {
  let made = 0;
  const { currentViewer, wrapped } = viewerModule(async () => {
    made += 1;
    return { auth: { getClaims: async () => ({ data: { claims: { sub: 'u9', email: 'x@y.z' } } }) } };
  });
  assert.equal(wrapped(), 1, 'currentViewer is not wrapped in cache()');
  assert.deepEqual(await currentViewer(), { id: 'u9', email: 'x@y.z' });
  assert.equal(made, 1);
});

test('the words: plain, with no exclamation mark and no number', () => {
  assert.equal(copy.signedInAs('a@b.c'), 'You are signed in as a@b.c.');
  assert.equal(copy.signedInAs(null), 'You are signed in.');
  assert.deepEqual(SIGNED_IN, {
    nav: 'Dashboard',
    go: 'Go to your dashboard',
    signOut: 'Sign out',
    notYou: 'Not you?',
    welcome: 'Welcome back',
    nextBlock: 'Your next block starts from your dashboard.',
    currentPlan: 'Your current plan',
    haveFull: 'You have full access.',
    seePlan: 'See your plan',
  });
  for (const [key, words] of Object.entries(SIGNED_IN)) {
    assert.doesNotMatch(words, /[!\d]/, key);
    assert.doesNotMatch(words, /\b(best|only|leading|official|beta)\b/i, key);
  }
});

function components(viewer) {
  return loadTypeScript(new URL('../../components/site/Viewer.tsx', import.meta.url), {
    'react/jsx-runtime': jsx,
    '@/lib/site/viewer': { currentViewer: async () => viewer },
    '@/lib/site/signed-in-copy': copy,
  });
}
const html = async (element) => renderToStaticMarkup(await element);

test('ForViewer draws one branch and adds nothing of its own', async () => {
  const branches = { signedIn: jsx.jsx('a', { href: '/dashboard', children: 'in' }), signedOut: jsx.jsx('a', { href: '/login', children: 'out' }) };
  assert.equal(await html(components({ id: 'u1', email: 'a@b.c' }).ForViewer(branches)), '<a href="/dashboard">in</a>');
  assert.equal(await html(components(null).ForViewer(branches)), '<a href="/login">out</a>');
  assert.equal(await html(components(null).ForViewer({ signedIn: 'in' })), '', 'a signed-out branch that is left out draws nothing');
});

test('SignedInAs is one sentence, with the email when there is one, and nothing for a visitor', async () => {
  assert.equal(await html(components({ id: 'u1', email: 'a@b.c' }).SignedInAs({ className: 'k' })), '<p class="k">You are signed in as a@b.c.</p>');
  assert.equal(await html(components({ id: 'u1', email: null }).SignedInAs({})), '<p>You are signed in.</p>');
  assert.equal(await html(components(null).SignedInAs({})), '');
});

test('ViewerEmail is the email alone, and nothing when there is none', async () => {
  assert.equal(await html(components({ id: 'u1', email: 'a<b>@c.d' }).ViewerEmail({ className: 'k' })), '<span class="k">a&lt;b&gt;@c.d</span>');
  assert.equal(await html(components({ id: 'u1', email: null }).ViewerEmail({})), '');
  assert.equal(await html(components(null).ViewerEmail({})), '');
});

// The reading of the session is server code: it opens the request's cookies.
// A file that runs in the browser ('use client') is bundled with everything it
// imports, so one import of the shared header file from such a file would pull
// the cookie reader into the browser's bundle and stop the build. The unit
// tier renders components with stand-ins and cannot see that, so this walks
// the real imports.
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const SERVER_ONLY = ['lib/supabase/server.ts', 'lib/site/viewer.ts', 'components/site/Viewer.tsx', 'app/pricing/PlanHeld.tsx', 'lib/exam/db.ts'];

function sources(dir) {
  return readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return sources(path);
    return /\.(ts|tsx)$/.test(entry.name) ? [path] : [];
  });
}
function resolve(from, name) {
  const base = name.startsWith('@/') ? name.slice(2) : name.startsWith('.') ? relative(ROOT, join(ROOT, dirname(from), name)) : null;
  if (base === null) return null;
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`]) {
    const full = join(ROOT, candidate);
    if (existsSync(full) && statSync(full).isFile()) return candidate;
  }
  return null;
}
// Imports that bring code along: a type-only import is erased before bundling.
const importsOf = (file) => [...readFileSync(join(ROOT, file), 'utf8').matchAll(/^import\s+(?!type\b)[^'"]*?['"]([^'"]+)['"]/gm)]
  .map((m) => resolve(file, m[1])).filter(Boolean);
function reach(file, seen = new Map(), trail = [file]) {
  for (const next of importsOf(file)) {
    if (seen.has(next)) continue;
    seen.set(next, [...trail, next]);
    // A server action is called from the browser, not bundled into it.
    if (/^['"]use server['"]/.test(readFileSync(join(ROOT, next), 'utf8'))) continue;
    reach(next, seen, [...trail, next]);
  }
  return seen;
}

test('no file that runs in the browser imports, at any remove, the code that reads the session', () => {
  const clients = [...sources('app'), ...sources('components')]
    .filter((file) => /^['"]use client['"]/.test(readFileSync(join(ROOT, file), 'utf8')));
  assert.ok(clients.includes('app/error.tsx') && clients.includes('components/site/FormControls.tsx'), 'the walk found no client files');
  for (const client of clients) {
    const reached = reach(client);
    for (const target of SERVER_ONLY) {
      assert.ok(!reached.has(target), `${client} reaches ${target}: ${(reached.get(target) ?? []).join(' -> ')}`);
    }
  }
  // The walk can see the chain it is here for.
  assert.ok(reach('components/site/SiteChrome.tsx').has('lib/supabase/server.ts'), 'the walk no longer follows the header to the cookie reader');
});
