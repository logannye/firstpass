import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE } from './server.mjs';


test('/ responds 200 and names the product', async () => {
  const res = await fetch(BASE);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /firstpass/i);
});
