// IndexNow: how a site tells Bing, and the search engines that share the
// protocol, which pages it has, without waiting to be crawled
// (indexnow.org/documentation, read 2026-11-16). The site proves it is the
// sender by serving a key file; the notice is one POST with the key and the
// addresses.
//
// lib/site/indexnow.ts builds the notice and tools/indexnow.mjs sends it. It
// goes to an outside service, so it is sent by hand, only with --send, and
// only for the published site: these tests hold that it cannot name another
// host, cannot go out for a site that is not https, and sends nothing unless
// asked. No test here touches the network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { INDEXNOW_ENDPOINT, INDEXNOW_KEY, indexNowRequest, sitemapLocs } from '../../lib/site/indexnow.ts';
import { SITE, run } from '../../tools/indexnow.mjs';

const read = (rel) => readFileSync(new URL(`../../${rel}`, import.meta.url), 'utf8');
const HOST = 'https://firstpass.test';
const PAGES = [`${HOST}/`, `${HOST}/step-1-test-day`, `${HOST}/about`];
const sitemap = (urls) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `<url>\n<loc>${url}</loc>\n<priority>0.8</priority>\n</url>`).join('\n')}
</urlset>
`;
const sitemapFile = (urls) => {
  const file = join(mkdtempSync(join(tmpdir(), 'indexnow-')), 'sitemap.xml');
  writeFileSync(file, sitemap(urls));
  return file;
};
// A stand-in for the network that records what was asked of it.
function network({ keyBody = INDEXNOW_KEY, keyStatus = 200, answer = 200, sitemapBody = sitemap(PAGES) } = {}) {
  const calls = [];
  const fetch = async (url, init = {}) => {
    calls.push({ url: String(url), ...init });
    if (String(url) === INDEXNOW_ENDPOINT) return new Response(null, { status: answer });
    if (String(url).endsWith('/sitemap.xml')) return new Response(sitemapBody, { status: 200 });
    return new Response(keyBody, { status: keyStatus });
  };
  return { calls, fetch };
}
async function tool(argv, net = network()) {
  const said = [];
  const code = await run(argv, { fetch: net.fetch, log: (line) => said.push(line) });
  return { code, said: said.join('\n'), calls: net.calls };
}

test('the key is one the protocol accepts, and the site serves it from its root', () => {
  assert.match(INDEXNOW_KEY, /^[0-9a-f]{32}$/);
  assert.equal(read(`public/${INDEXNOW_KEY}.txt`), INDEXNOW_KEY);
  // One key. An old key file left behind would still prove ownership.
  const keyFiles = readdirSync(new URL('../../public/', import.meta.url)).filter((name) => /^[0-9a-f-]{8,128}\.txt$/i.test(name));
  assert.deepEqual(keyFiles, [`${INDEXNOW_KEY}.txt`]);
  assert.equal(INDEXNOW_ENDPOINT, 'https://api.indexnow.org/indexnow');
});

test('the notice names the host, the key, where the key is served, and the addresses', () => {
  assert.deepEqual(indexNowRequest(HOST, PAGES), {
    endpoint: 'https://api.indexnow.org/indexnow',
    body: {
      host: 'firstpass.test',
      key: INDEXNOW_KEY,
      keyLocation: `https://firstpass.test/${INDEXNOW_KEY}.txt`,
      urlList: PAGES,
    },
  });
  // A trailing slash on the site's address changes nothing.
  assert.deepEqual(indexNowRequest(`${HOST}/`, PAGES), indexNowRequest(HOST, PAGES));
});

test('a notice is refused for a site that is not https, for an address on another host, and for none at all', () => {
  assert.throws(() => indexNowRequest('http://firstpass.test', ['http://firstpass.test/']), /https/);
  assert.throws(() => indexNowRequest('http://localhost:3000', ['http://localhost:3000/']), /https/);
  assert.throws(() => indexNowRequest(HOST, []), /no addresses/i);
  for (const foreign of [
    'https://example.com/', 'https://www.firstpass.test/', 'https://firstpass.test.example.com/',
    'http://firstpass.test/', 'https://firstpass.test:8443/', '/about', 'not an address',
  ]) {
    assert.throws(() => indexNowRequest(HOST, [`${HOST}/`, foreign]), /not on https:\/\/firstpass\.test|not an address/i, foreign);
  }
});

test('the addresses are read out of the sitemap as it is served', () => {
  assert.deepEqual(sitemapLocs(sitemap(PAGES)), PAGES);
  assert.deepEqual(sitemapLocs('<urlset><url><loc> https://a.test/?x=1&amp;y=2 </loc></url></urlset>'), ['https://a.test/?x=1&y=2']);
  assert.deepEqual(sitemapLocs('<urlset></urlset>'), []);
});

test('run without --send, the tool says what it would send and sends nothing', async () => {
  const { code, said, calls } = await tool(['--site', HOST, '--sitemap', sitemapFile(PAGES)]);
  assert.equal(code, 0);
  for (const page of PAGES) assert.ok(said.includes(page), `${page} was not shown`);
  assert.match(said, /firstpass\.test/);
  assert.match(said, /Nothing was sent\./);
  assert.deepEqual(calls, [], 'the tool touched the network');

  // Without a file it reads the site's own sitemap, and still sends nothing.
  const live = await tool(['--site', HOST]);
  assert.equal(live.code, 0);
  assert.deepEqual(live.calls.map((c) => c.url), [`${HOST}/sitemap.xml`]);
  assert.match(live.said, /Nothing was sent\./);
});

test('run with --send, it checks the key file is being served, then posts the notice once', async () => {
  const { code, said, calls } = await tool(['--site', HOST, '--sitemap', sitemapFile(PAGES), '--send']);
  assert.equal(code, 0);
  assert.deepEqual(calls.map((c) => c.url), [`${HOST}/${INDEXNOW_KEY}.txt`, INDEXNOW_ENDPOINT]);
  const post = calls[1];
  assert.equal(post.method, 'POST');
  assert.equal(post.headers['Content-Type'], 'application/json; charset=utf-8');
  assert.deepEqual(JSON.parse(post.body), indexNowRequest(HOST, PAGES).body);
  assert.match(said, /answered 200/);
  assert.doesNotMatch(said, /Nothing was sent/);

  // 202: received, the key not yet checked. The protocol counts it as accepted.
  const pending = await tool(['--site', HOST, '--sitemap', sitemapFile(PAGES), '--send'], network({ answer: 202 }));
  assert.equal(pending.code, 0);
});

test('it sends nothing when the key file is not being served, and fails when the notice is refused', async () => {
  for (const net of [network({ keyStatus: 404 }), network({ keyBody: 'another key' }), network({ keyBody: '<html>not found</html>' })]) {
    const { code, said, calls } = await tool(['--site', HOST, '--sitemap', sitemapFile(PAGES), '--send'], net);
    assert.equal(code, 1);
    assert.deepEqual(calls.map((c) => c.url), [`${HOST}/${INDEXNOW_KEY}.txt`]);
    assert.match(said, /Nothing was sent\./);
  }
  for (const answer of [400, 403, 422, 429, 500]) {
    const { code, said } = await tool(['--site', HOST, '--sitemap', sitemapFile(PAGES), '--send'], network({ answer }));
    assert.equal(code, 1, `${answer} was taken as accepted`);
    assert.match(said, new RegExp(`answered ${answer}`));
  }
});

test('it refuses a site that is not https, a sitemap that names another host, and an option it does not know', async () => {
  for (const argv of [
    ['--site', 'http://localhost:3000', '--sitemap', sitemapFile(['http://localhost:3000/']), '--send'],
    ['--site', HOST, '--sitemap', sitemapFile([`${HOST}/`, 'https://example.com/']), '--send'],
    ['--site', HOST, '--sitemap', sitemapFile([]), '--send'],
  ]) {
    const net = network();
    await assert.rejects(() => tool(argv, net), /https|not on|no addresses/i);
    assert.deepEqual(net.calls, [], 'the tool touched the network');
  }
  await assert.rejects(() => tool(['--site', HOST, '--sned']), /--sned/);
  await assert.rejects(() => tool(['--site']), /--site/);
});

test('with no --site, the tool speaks for the published site and no other', () => {
  assert.equal(SITE, 'https://firstpassmd.com');
  assert.equal(JSON.parse(read('package.json')).scripts.indexnow, 'node tools/indexnow.mjs');
});
