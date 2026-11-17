// /llms.txt: a short plain-text index of the pages worth reading, in the form
// proposed at llmstxt.org for assistants that fetch a site while answering.
// No assistant has said it reads the file, so it is kept small and it says
// nothing the pages do not: every line is read from the page it points at.
// lib/site/llms.ts builds it and app/llms.txt/route.ts serves it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadTypeScript } from '../load-typescript.mjs';
import { ABOUT } from '../../lib/site/about.ts';
import { GUIDES, longDate } from '../../lib/site/guides.ts';
import { POSITIONING } from '../../lib/site/positioning.ts';
import { onePaymentPriceSentence, priceSentence } from '../../lib/site/pricing-copy.ts';
import { ALTERNATE_NAMES } from '../../lib/site/structured-data.ts';
import { CRAWL_DISALLOWED } from '../../lib/site/url.ts';
import { llmsText } from '../../lib/site/llms.ts';
import { INDEPENDENCE, NOT_AFFILIATED } from '../../lib/site/independence.ts';

const SITE = 'https://firstpass.test';
const read = (rel) => readFileSync(new URL(`../../${rel}`, import.meta.url), 'utf8');
const OFFERS = ['none', 'one_payment', 'capped'];
const links = (text) => [...text.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)].map(([, label, url]) => ({ label, url }));

test('the file opens with the name, the one-line form, and which firstpass this is', () => {
  for (const offer of OFFERS) {
    const lines = llmsText(SITE, offer).split('\n');
    assert.equal(lines[0], '# firstpass', offer);
    assert.equal(lines[1], '', offer);
    assert.equal(lines[2], `> ${POSITIONING.tagline}`, offer);
    const text = llmsText(SITE, offer);
    assert.ok(text.includes(
      `firstpass (also written ${ALTERNATE_NAMES.join(' or ')}) is a practice tool for medical students ` +
      'preparing for USMLE Step 1, at firstpass.test.'), offer);
    assert.ok(text.includes(POSITIONING.promise), offer);
    // The independence sentence in full, as the footer of every page has it
    // (docs/POSITIONING.md, "No affiliation"): this file travels without one.
    assert.ok(text.split('\n').includes(INDEPENDENCE), `${offer}: the independence sentence is not on a line of its own`);
    assert.ok(text.endsWith('\n') && !text.endsWith('\n\n'), `${offer}: the file does not end on one line break`);
  }
});

// One sentence, said the same way wherever there is no footer to say it.
test('the independence sentence is the footer’s, word for word, and is typed in one place', () => {
  assert.equal(INDEPENDENCE, `firstpass is an independent practice tool. It is ${NOT_AFFILIATED}.`);
  assert.equal(NOT_AFFILIATED, 'not affiliated with, endorsed by, or produced by the FSMB or the NBME');
  const flat = (rel) => read(rel).replace(/\s+/g, ' ');
  assert.ok(flat('components/site/SiteChrome.tsx').includes(INDEPENDENCE), 'the footer says something else');
  assert.ok(flat('app/terms/page.tsx').includes(`It is ${NOT_AFFILIATED}`), 'the terms say something else');
  for (const file of ['lib/site/llms.ts', 'lib/site/structured-data.ts']) {
    assert.doesNotMatch(read(file), /affiliated with|endorsed by/, `${file} types the sentence instead of reading it`);
  }
});

test('each guide has one line: its title, its address, its description and the day it was checked', () => {
  const text = llmsText(SITE, 'none');
  for (const guide of Object.values(GUIDES)) {
    const line = `- [${guide.title}](${SITE}${guide.path}): ${guide.description} Checked ${longDate(guide.checked)}.`;
    assert.equal(text.split('\n').filter((l) => l === line).length, 1, `expected once: ${line}`);
  }
  assert.ok(text.indexOf('## Guides to the exam') < text.indexOf(GUIDES.examScreen.path));
});

test('the About page and the sample block each have a line', () => {
  const text = llmsText(SITE, 'none');
  assert.ok(text.includes(`- [${ABOUT.heading}](${SITE}${ABOUT.path}): ${ABOUT.description}`));
  assert.ok(text.includes(`- [Sample block](${SITE}/sample): Five questions on the exam screen, open without an account.`));
  assert.ok(text.includes(`- [Create an account](${SITE}/signup): An account is free and needs no card.`));
});

// docs/superpowers/plans/2026-11-16-findability.md, "Review Focus".
test('a price is stated only for an offer that is on sale, and the plans are linked only then', () => {
  const none = llmsText(SITE, 'none');
  assert.doesNotMatch(none, /US\$|\$\d|\/pricing|[Ff]ull access/);
  const once = llmsText(SITE, 'one_payment');
  assert.ok(once.includes(`- [Plans](${SITE}/pricing): ${onePaymentPriceSentence()}`));
  assert.ok(!once.includes(priceSentence()));
  const monthly = llmsText(SITE, 'capped');
  assert.ok(monthly.includes(`- [Plans](${SITE}/pricing): ${priceSentence()}`));
  assert.ok(!monthly.includes(onePaymentPriceSentence()));
});

test('every address is on the one host, is a page a crawler may read, and is listed once', () => {
  for (const offer of OFFERS) {
    const found = links(llmsText('https://firstpassmd.example', offer));
    assert.ok(found.length >= Object.keys(GUIDES).length + 3, offer);
    for (const { url } of found) {
      const parsed = new URL(url);
      assert.equal(parsed.origin, 'https://firstpassmd.example', url);
      for (const closed of CRAWL_DISALLOWED) {
        assert.ok(!parsed.pathname.startsWith(closed), `${url} is closed to crawlers in robots.txt`);
      }
    }
    assert.equal(new Set(found.map((l) => l.url)).size, found.length, `${offer}: an address is listed twice`);
  }
});

test('the file is plain text: no markup, and nothing but headings, one quote, list lines and sentences', () => {
  for (const offer of OFFERS) {
    const text = llmsText(SITE, offer);
    assert.doesNotMatch(text, /<[a-z/]|&[a-z]+;|\t/i, offer);
    assert.equal(text.split('\n').filter((l) => l.startsWith('# ')).length, 1, `${offer}: one title`);
    assert.equal(text.split('\n').filter((l) => l.startsWith('> ')).length, 1, `${offer}: one summary`);
  }
});

test('the route serves the file as plain text, and follows the billing switch when it is asked', async () => {
  const route = (offersLive, offer) => loadTypeScript(new URL('../../app/llms.txt/route.ts', import.meta.url), {
    '@/lib/billing/runtime': { billingOffersLive: () => offersLive },
    '@/lib/site/llms': { llmsText },
    '@/lib/site/pricing-copy': { shownOffer: () => offer },
    '@/lib/site/url': { SITE_URL: SITE },
  });
  for (const offer of ['one_payment', 'capped']) {
    const on = route(true, offer);
    // Read when it is asked for, so a build cannot freeze yesterday's offer.
    assert.equal(on.dynamic, 'force-dynamic');
    const response = on.GET();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'text/plain; charset=utf-8');
    assert.equal(await response.text(), llmsText(SITE, offer));
    assert.equal(await route(false, offer).GET().text(), llmsText(SITE, 'none'));
  }
  assert.ok(read('app/llms.txt/route.ts').includes("billingOffersLive() ? shownOffer() : 'none'"));
});
