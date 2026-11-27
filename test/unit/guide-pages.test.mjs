// The four guides, rendered as they are served, in each state of the billing
// switches. test/unit/guides.test.mjs holds their data and their source; this
// file reads what a reader gets from the page's own column. The footer is
// stood in for, so a link counted here is one the guide itself makes.
//
// Three things are held: a guide sends its reader to the plans only while a
// plan is on sale; every guide leads to every other; and the two guides
// dated 2026-11-16 say no more about the exam than the pages read that day.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadTypeScript } from '../load-typescript.mjs';
import * as signedInCopy from '../../lib/site/signed-in-copy.ts';
import { viewerStandIn } from './viewer-stand-in.mjs';
import * as guides from '../../lib/site/guides.ts';
import * as pricingCopy from '../../lib/site/pricing-copy.ts';
import * as structured from '../../lib/site/structured-data.ts';
import * as dayPlan from '../../lib/site/day-plan.ts';

const { GUIDES } = guides;
const Link = ({ children, ...props }) => jsx.jsx('a', { ...props, children });
const empty = () => null;

// The real frame. Its footer, wordmark and data block are stood in for.
const frame = loadTypeScript(new URL('../../components/site/Guide.tsx', import.meta.url), {
  'react/jsx-runtime': jsx, 'next/link': Link,
  './SiteChrome': { SiteFooter: empty, SignedInLinks: empty, buttonPrimary: '', buttonQuiet: '' },
  './Viewer': viewerStandIn(),
  './Wordmark': { Wordmark: empty },
  './JsonLd': { JsonLd: empty },
  '@/lib/site/guides': guides,
  '@/lib/site/signed-in-copy': signedInCopy,
  '@/lib/site/structured-data': structured,
  '@/lib/site/url': { SITE_URL: 'https://firstpass.test' },
});

function page(key, { live = true, offers = true } = {}) {
  const { default: Page } = loadTypeScript(new URL(`../../app${GUIDES[key].path}/page.tsx`, import.meta.url), {
    'react/jsx-runtime': jsx, 'next/link': Link,
    '@/lib/billing/runtime': { billingLive: () => live, billingOffersLive: () => live && offers },
    '@/components/site/Guide': frame,
    '@/components/site/ExamPreview': { ExamPreview: empty },
    '@/components/site/Charts': { DayRuler: empty },
    '@/components/site/Viewer': viewerStandIn(),
    '@/lib/site/day-plan': dayPlan,
    '@/lib/site/guides': guides,
    '@/lib/site/pricing-copy': pricingCopy,
  });
  return renderToStaticMarkup(jsx.jsx(Page, {}));
}
// What a reader sees, without the tags.
const words = (markup) => markup
  .replace(/<[^>]+>/g, ' ').replace(/&#x27;|&rsquo;/g, '’').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ').replace(/ ([.,:])/g, '$1');

const STATES = {
  'a plan on sale': { live: true, offers: true },
  'purchases paused': { live: true, offers: false },
  'billing off': { live: false },
};

// docs/superpowers/plans/2026-11-16-findability.md, "Review Focus": /pricing
// answers "not found" unless a plan is on sale, so a guide may link to it
// only then.
test('a guide sends its reader to the plans only while a plan is on sale', () => {
  for (const [key, guide] of Object.entries(GUIDES)) {
    const on = page(key, STATES['a plan on sale']);
    assert.match(on, /Full exam days require <a href="\/pricing">full access<\/a>\./, `${guide.path}, a plan on sale`);
    for (const name of ['purchases paused', 'billing off']) {
      const off = page(key, STATES[name]);
      assert.doesNotMatch(off, /href="\/pricing"|US\$/, `${guide.path}, ${name}`);
      if (name === 'purchases paused') assert.match(off, /Full exam days require full access/, guide.path);
      else assert.doesNotMatch(off, /Full exam days require/, guide.path);
    }
  }
});

// The design's eighth item: the guides link to each other. The frame lists
// the others under every guide's last section, in the words every link to
// them uses, so a fifth guide is linked from the other four the day it is
// added to GUIDES.
test('each guide lists every other guide in its own column, and not itself', () => {
  for (const [key, guide] of Object.entries(GUIDES)) {
    const html = page(key);
    const list = html.match(/<nav aria-label="More guides"[\s\S]*?<\/nav>/);
    assert.ok(list, `${guide.path} has no list of the other guides`);
    const links = [...list[0].matchAll(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map(([, href, said]) => [href, said]);
    assert.deepEqual(links, Object.values(GUIDES).filter((g) => g !== guide).map((g) => [g.path, g.link]), guide.path);
    // Before the closing band, so the page still ends at the sample block
    // and at account creation.
    assert.ok(html.indexOf('aria-label="More guides"') < html.lastIndexOf('<section'), guide.path);
  }
});

// What the USMLE's pages said on 2026-11-16, and no more. Each sentence here
// was reworded after a review found it said more than its source; the pull
// request that added these guides lists the source of each.
test('the guide to the 2026 changes says no more than the notices it was read from', () => {
  const text = words(page('changes2026'));
  for (const said of [
    // The notices say the exams have more, shorter blocks with the new
    // software. They do not say one caused the other.
    'The blocks changed along with the software.',
    // The table's own numbers, with no claim that time was moved.
    'The tutorial is ten minutes shorter and the minimum break time is ten minutes longer.',
    // "examinees can only review items within the current block and are
    // unable to return to previous blocks once closed"
    'You can review its questions while it is open. Once a block is closed, it cannot be opened again.',
    // The notice of May 14 says the software is in place "as previously
    // announced"; the announcements were earlier.
    'The USMLE states the current format on its Step 1 page, and said the new software was in place in a notice of May 14, 2026.',
    'The USMLE publishes a tutorial and sample test questions in the new software',
  ]) {
    assert.ok(text.includes(said), `expected: ${said}`);
  }
  assert.doesNotMatch(text, /because the software did|moved from the tutorial|change your answers|you marked|announced the change|written before May 2026|practice blocks/);
});

test('the rehearsal guide says of each kind of practice what its own page says', () => {
  const text = words(page('fullRehearsal'));
  for (const said of [
    // "sample test questions", "interactive testing experience".
    'The USMLE’s own sample test questions, in its own test software, on its site.',
    // "registered examinees who want the opportunity to become familiar with
    // the Prometric test center environment may take a practice exam at the
    // test center, for a fee"
    'The USMLE offers registered examinees a practice session at a Prometric test center, for a fee, to become familiar with the place.',
    // The table above it, in one line: neither the sample questions nor the
    // practice session teaches or measures the medicine.
    'A question bank is for learning the medicine, and the self-assessment is for judging your readiness.',
    // "the block and daytime clocks"; "any time you spend between test
    // blocks"; "your total break time".
    'The question list, both clocks and every tool, where the exam has them.',
    'spent between blocks. It grows when you finish early.',
  ]) {
    assert.ok(text.includes(said), `expected: ${said}`);
  }
  assert.doesNotMatch(text, /The exam’s own questions|check-in, the locker|the proctor|teach you the medicine|free on its site|closest look/);
});
