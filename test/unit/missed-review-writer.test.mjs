import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadTypeScript } from '../load-typescript.mjs';

const { MissedReviewWriter } = loadTypeScript(
  new URL('../../app/dashboard/blocks/[id]/MissedReviewWriter.ts', import.meta.url), {},
);
const state = (question, version, finished = false) => ({ question, version, finished, updatedAt: '2026-11-20T12:00:00Z' });
const respond = (status, cursor) => new Response(JSON.stringify({ state: cursor }), { status });

function pendingWrites(t) {
  const writes = [];
  t.mock.method(globalThis, 'fetch', (url, options) => {
    const pending = Promise.withResolvers();
    writes.push({ url, options, body: JSON.parse(options.body), ...pending });
    return pending.promise;
  });
  return writes;
}

test('a rapid advance sends the newest original question immediately and a stale acknowledgement cannot move it back', async t => {
  const writes = pendingWrites(t);
  const writer = new MissedReviewWriter('block-123', null);
  const first = writer.move(3);
  const second = writer.move(8);
  assert.equal(writes.length, 2, 'the second keepalive already left before the first response');
  assert.equal(writer.flush(), second, 'exit waits on the latest write');
  assert.match(writes[0].body.writer, /^[a-f\d-]{36}$/);
  assert.equal(writes[1].body.writer, writes[0].body.writer);
  assert.deepEqual(writes.map(w => [w.url, w.options.method, w.options.keepalive, w.body.question, w.body.version, w.body.sequence]),
    [['/api/block/block-123/missed-review', 'PUT', true, 3, 0, 1], ['/api/block/block-123/missed-review', 'PUT', true, 8, 0, 2]]);
  writes[1].resolve(respond(200, state(8, 2)));
  await second;
  writes[0].resolve(respond(200, state(3, 1)));
  await first;
  await writer.move(8);
  assert.equal(writes.length, 2, 'repeat render of the same miss does not write');
  const finish = writer.move(8, true);
  assert.deepEqual([writes[2].body.question, writes[2].body.finished, writes[2].body.version], [8, true, 2]);
  writes[2].resolve(respond(200, state(8, 3, true)));
  await finish;
});

test('an older tab accepts a conflict without silently reopening a finished review; a deliberate later visit can open a new pass', async t => {
  const writes = pendingWrites(t);
  const writer = new MissedReviewWriter('block-123', state(3, 1));
  const visit = writer.move(3);
  writes[0].resolve(respond(200, state(3, 2)));
  await visit;
  const stale = writer.move(8);
  writes[1].resolve(respond(409, state(10, 4, true)));
  assert.equal(await stale, 'conflict');
  await writer.flush();
  assert.equal(writes.length, 2, 'no automatic replay over a newer tab');
  const restart = writer.move(3);
  assert.deepEqual([writes[2].body.question, writes[2].body.finished, writes[2].body.version], [3, false, 4]);
  writes[2].resolve(respond(200, state(3, 5)));
  await restart;
});

test('a failed write is retried with identical sequence and version until acknowledged', async t => {
  const writes = pendingWrites(t);
  const writer = new MissedReviewWriter('block-123', null);
  const failure = writer.move(2);
  writes[0].reject(new TypeError('Offline'));
  await assert.rejects(failure, /Offline/);
  const retry = writer.flush();
  assert.deepEqual(writes[1].body, writes[0].body);
  writes[1].resolve(respond(200, state(2, 1)));
  await retry;
  await writer.flush();
  assert.equal(writes.length, 2);
});

test('hydration adopts a cold document acknowledgement and its next miss uses the same writer sequence', async t => {
  const writes = pendingWrites(t);
  const visit = { question: 3, writer: crypto.randomUUID() };
  const writer = new MissedReviewWriter('some-block', state(3, 5), visit);
  await writer.move(3);
  assert.equal(writes.length, 0, 'the server already saved this actual document');
  const next = writer.move(8);
  assert.deepEqual(writes[0].body, { question: 8, finished: false, version: 5, sequence: 2, writer: visit.writer });
  writes[0].resolve(respond(200, state(8, 6)));
  await next;
});
