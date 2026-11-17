// A visitor, and so every crawler, is sent what they were sent before the
// site knew a signed-in reader. Each invitation on a public page is now the
// `signedOut` branch of a ForViewer (components/site/Viewer.tsx), and an edit
// to one of those branches changes what a search engine reads while every
// test of the signed-in page stays green.
//
// So the regions that were wrapped are held here to the byte: class names,
// wrappers, order and spacing. fixtures/visitor-markup.json was rendered from
// the source as it stood at 3576aea, the commit before the change, by
// visitor-regions.mjs. A deliberate change to what a visitor sees is made by
// taking the fixture again (the command is in that file) and reading the diff.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { visitorRegions } from './visitor-regions.mjs';

const before = JSON.parse(readFileSync(new URL('./fixtures/visitor-markup.json', import.meta.url), 'utf8'));
const now = visitorRegions();

test('every region that asks who is reading is in the fixture, and the fixture has no other', () => {
  assert.deepEqual(Object.keys(now), Object.keys(before));
  assert.equal(Object.keys(before).length, 14);
});

for (const name of Object.keys(before)) {
  test(`a visitor is sent the same markup as before: ${name}`, () => {
    assert.equal(now[name], before[name]);
    assert.doesNotMatch(now[name], /href="\/dashboard|auth\/signout/, 'a visitor is shown nothing of a signed-in page');
  });
}

test('the regions hold the invitations, so the comparison is of something', () => {
  const all = Object.values(before).join('\n');
  for (const words of ['Sign in', 'Create account', 'Create your account', 'Already have an account?', 'Create a free account',
    'Get full access', 'An account is free', 'Try a sample block', 'Create an account and take your first block today.']) {
    assert.ok(all.includes(words), words);
  }
  // Real class names are compared, not stand-ins.
  assert.match(before['a guide: header'], /class="inline-flex items-center justify-center whitespace-nowrap rounded-md bg-chrome /);
});
