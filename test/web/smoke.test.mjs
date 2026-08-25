import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { BASE, startServer, stopServer } from './server.mjs';

before(startServer);
after(stopServer);

test('/ responds 200 and names the product', async () => {
  const res = await fetch(BASE);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /firstpass/i);
});
