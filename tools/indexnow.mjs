#!/usr/bin/env node
// Tells Bing, and the search engines that share the IndexNow protocol, which
// pages the site has. Run by hand after a release that adds or changes a
// public page. Google does not take part: its index is fed through Search
// Console (docs/GO-LIVE.md).
//
//   npm run indexnow              shows what would be sent; sends nothing
//   npm run indexnow -- --send    sends it
//
// It sends the addresses in the site's own sitemap and the site's public key
// (lib/site/indexnow.ts) to api.indexnow.org, and nothing else. That is still
// a message to an outside service in the site's name, so nothing goes out
// unless --send is given, and only the published site can be spoken for.
//
//   --site <address>   the site to speak for. Default: the published site.
//   --sitemap <file>   read the addresses from a saved sitemap, not the site.
//
// The engines read the key file from the site before they accept a notice, so
// with --send the tool first checks that the file is being served. Until the
// release that adds it is live, it is not, and nothing is sent.
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { INDEXNOW_KEY, indexNowRequest, sitemapLocs } from '../lib/site/indexnow.ts';

export const SITE = 'https://firstpassmd.com';

function options(argv) {
  const found = { site: SITE, sitemap: null, send: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--send') {
      found.send = true;
    } else if (arg === '--site' || arg === '--sitemap') {
      const value = argv[i + 1];
      if (!value || value.startsWith('--')) throw new Error(`${arg} needs a value.`);
      found[arg.slice(2)] = value;
      i += 1;
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }
  return found;
}

// Returns the exit code: 0 when nothing was asked to be sent or the notice
// was accepted, 1 when it was not sent or was refused. `fetch` and `log` are
// handed in so the tests can run every path without the network.
export async function run(argv, { fetch = globalThis.fetch, log = console.log } = {}) {
  const { site, sitemap, send } = options(argv);
  const origin = site.replace(/\/+$/, '');
  // Refused before anything is fetched: a site that is not https has no
  // business here, with or without --send.
  indexNowRequest(origin, [`${origin}/`]);

  const xml = sitemap
    ? await readFile(sitemap, 'utf8')
    : await (await fetch(`${origin}/sitemap.xml`)).text();
  const { endpoint, body } = indexNowRequest(origin, sitemapLocs(xml));

  log(`Site: ${body.host}`);
  log(`Key file: ${body.keyLocation}`);
  log(`${body.urlList.length} addresses:`);
  for (const url of body.urlList) log(`  ${url}`);

  if (!send) {
    log(`Nothing was sent. Run again with --send to send these to ${endpoint}.`);
    return 0;
  }

  const served = await fetch(body.keyLocation);
  if (!served.ok || (await served.text()).trim() !== INDEXNOW_KEY) {
    log(`The key file is not being served at ${body.keyLocation}. Nothing was sent.`);
    return 1;
  }

  const answer = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(body),
  });
  // 200: received. 202: received, the key not yet checked. Anything else is
  // a refusal (indexnow.org/documentation, "Response format").
  log(`${endpoint} answered ${answer.status}.`);
  return answer.status === 200 || answer.status === 202 ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run(process.argv.slice(2)).then(
    (code) => { process.exitCode = code; },
    (error) => { console.error(error.message); process.exitCode = 1; },
  );
}
