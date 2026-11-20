// What a link into the exam may ask of its start screen (lib/exam/launch-link.ts).
// app/exam/[[...path]]/route.ts answers /exam with a redirect to the exam's
// page, and this is all of the address it carries over.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { launchQuery, EXAM_LINKS, reportPracticeHref } from '../../lib/exam/launch-link.ts';
import { loadTypeScript } from '../load-typescript.mjs';

const ask = (query) => launchQuery(new URLSearchParams(query));

test('one of the four block sizes is carried over', () => {
  for (const size of [10, 20, 30, 40]) assert.equal(ask(`size=${size}`), `?size=${size}`);
});

test('a reader who came for a study block, with no size, is carried over as that', () => {
  assert.equal(ask('start=study'), '?start=study');
});

test('the quick-study address is preserved only for the ten-question size', () => {
  assert.equal(ask('size=10&start=study'), '?size=10&start=study');
  assert.equal(ask('start=study&size=10&unused=1'), '?size=10&start=study');
  assert.equal(ask('start=study&size=30'), '?size=30');
});

test('a report link preserves its one selected topic across the exam redirect', () => {
  for (const [kind, key] of [['system', 'cardiovascular'], ['discipline', 'physiology']]) {
    const href = reportPracticeHref(kind, key);
    const url = new URL(href, 'https://example.test');
    assert.equal(url.pathname, '/exam/index.html');
    assert.deepEqual([...url.searchParams], [['size', '10'], ['start', 'study'], [kind, key]]);
    assert.equal(launchQuery(url.searchParams), url.search);
  }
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
  assert.deepEqual(EXAM_LINKS, { day: '/exam', study: '/exam?start=study', quickStudy: '/exam/index.html?size=10&start=study' });
  for (const href of Object.values(EXAM_LINKS)) {
    const query = href.includes('?') ? href.slice(href.indexOf('?')) : '';
    assert.equal(launchQuery(new URLSearchParams(query)), query, href);
  }
});

test('an exam GET or prefetch only redirects to the exam document', async () => {
  const { GET } = loadTypeScript(new URL('../../app/exam/[[...path]]/route.ts', import.meta.url), {
    '@/lib/exam-shell': { readExamShellFile: () => assert.fail('A redirect must not read the exam shell') },
    'next/server': { NextResponse: Response },
    '@/lib/exam-assets': {},
    '@/lib/exam/launch-link': { launchQuery },
  });
  for (const headers of [{}, { purpose: 'prefetch' }]) {
    const request = new Request('https://example.test/exam?size=10&start=study', { headers });
    const response = await GET(request, { params: Promise.resolve({}) });
    assert.equal(response.status, 307);
    assert.equal(response.headers.get('Location'), '/exam/index.html?size=10&start=study');
  }
});
