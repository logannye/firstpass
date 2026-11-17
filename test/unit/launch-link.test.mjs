// What a link into the exam may ask of its start screen (lib/exam/launch-link.ts).
// app/exam/[[...path]]/route.ts answers /exam with a redirect to the exam's
// page, and this is all of the address it carries over.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { launchQuery, EXAM_LINKS } from '../../lib/exam/launch-link.ts';

const ask = (query) => launchQuery(new URLSearchParams(query));

test('one of the four block sizes is carried over', () => {
  for (const size of [10, 20, 30, 40]) assert.equal(ask(`size=${size}`), `?size=${size}`);
});

test('a reader who came for a study block, with no size, is carried over as that', () => {
  assert.equal(ask('start=study'), '?start=study');
});

test('a size already says "a study block", so it is carried alone', () => {
  assert.equal(ask('size=10&start=study'), '?size=10');
  assert.equal(ask('start=study&size=30'), '?size=30');
});

test('nothing else is carried over', () => {
  for (const query of ['', 'size=15', 'size=', 'size=ten', 'size=10.5', 'size=100', 'start=exam', 'start=', 'start=Study', 'other=10',
    'next=//elsewhere.example', 'size=10%0d%0aSet-Cookie:x=1', 'start=study%0d%0aSet-Cookie:x=1']) {
    assert.equal(ask(query), '', query);
  }
  assert.equal(ask('size=10&next=//elsewhere.example'), '?size=10');
  assert.equal(ask('start=study&next=//elsewhere.example'), '?start=study');
  // A size that is not offered does not cancel a plain request for a study block.
  assert.equal(ask('size=15&start=study'), '?start=study');
});

test('the links the dashboard uses are ones the redirect carries whole', () => {
  assert.deepEqual(EXAM_LINKS, { day: '/exam', study: '/exam?start=study', firstBlock: '/exam?size=10' });
  for (const href of Object.values(EXAM_LINKS)) {
    const query = href.includes('?') ? href.slice(href.indexOf('?')) : '';
    assert.equal(launchQuery(new URLSearchParams(query)), query, href);
  }
});
