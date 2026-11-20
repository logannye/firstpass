// What a visitor is sent in every place the site now asks who is reading: the
// headers, the footer, the landing page's first box and closing band, the
// guides' closing band and their "An account is free." sentence, the "not
// found" page's two actions, and the two cards of the plans page.
//
// test/unit/visitor-markup.test.mjs compares these, to the byte, with the
// same regions rendered from the source as it was before the site knew a
// signed-in reader (fixtures/visitor-markup.json). A visitor is every
// crawler, so these regions may change only on purpose.
//
// To take the fixture again after a deliberate change to what a visitor sees:
//   node test/unit/visitor-regions.mjs > test/unit/fixtures/visitor-markup.json
// A directory can be given, to render another checkout of the source.
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { loadTypeScript } from '../load-typescript.mjs';
import * as guides from '../../lib/site/guides.ts';
import * as structured from '../../lib/site/structured-data.ts';
import * as pricingCopy from '../../lib/site/pricing-copy.ts';
import * as pageMetadata from '../../lib/site/page-metadata.ts';
import * as dayPlan from '../../lib/site/day-plan.ts';
import * as copy from '../../lib/site/signed-in-copy.ts';
import * as buttons from '../../components/site/buttons.ts';
import { LEGAL } from '../../lib/site/legal.ts';
import { POSITIONING } from '../../lib/site/positioning.ts';
import { planStandIn, viewerStandIn } from './viewer-stand-in.mjs';

const HERE = join(dirname(fileURLToPath(import.meta.url)), '../..');
const Link = ({ children, ...props }) => jsx.jsx('a', { ...props, children });
const empty = () => null;

export function visitorRegions(root = HERE) {
  const file = (path) => pathToFileURL(join(resolve(root), path));
  const viewer = viewerStandIn();
  const wordmark = loadTypeScript(file('components/site/Wordmark.tsx'), { 'react/jsx-runtime': jsx, 'next/link': Link });
  // The real header file, with the real buttons, so a class name is compared too.
  const chrome = loadTypeScript(file('components/site/SiteChrome.tsx'), {
    '@/components/site/DashboardLink': { DashboardLink: ({ children, className }) => jsx.jsx('a', { href: '/dashboard', className, children }) },
    'react/jsx-runtime': jsx, 'next/link': Link,
    '@/lib/billing/runtime': { billingOffersLive: () => true },
    '@/lib/site/guides': guides, '@/lib/site/signed-in-copy': copy,
    './buttons': buttons, './Viewer': viewer, './Wordmark': wordmark,
  });
  const { GuidePage } = loadTypeScript(file('components/site/Guide.tsx'), {
    'react/jsx-runtime': jsx, 'next/link': Link,
    './SiteChrome': chrome, './Viewer': viewer, './Wordmark': wordmark, './JsonLd': { JsonLd: empty },
    '@/lib/site/guides': guides, '@/lib/site/signed-in-copy': copy,
    '@/lib/site/structured-data': structured, '@/lib/site/url': { SITE_URL: 'https://firstpass.test' },
  });
  const { LegalPage } = loadTypeScript(file('components/site/Legal.tsx'), {
    'react/jsx-runtime': jsx, 'next/link': Link, '@/lib/site/legal': { LEGAL },
    './SiteChrome': chrome, './Viewer': viewer, './Wordmark': wordmark,
  });
  const { default: NotFound } = loadTypeScript(file('app/not-found.tsx'), {
    'react/jsx-runtime': jsx, 'next/link': Link,
    '@/components/site/SiteChrome': chrome, '@/components/site/Viewer': viewer,
    '@/components/site/Wordmark': wordmark, '@/lib/site/signed-in-copy': copy,
  });
  const { default: Home } = loadTypeScript(file('app/page.tsx'), {
    '@/components/site/DashboardLink': { DashboardLink: ({ children, className }) => jsx.jsx('a', { href: '/dashboard', className, children }) },
    'react/jsx-runtime': jsx, 'next/link': Link,
    '@/lib/billing/runtime': { billingLive: () => true, billingOffersLive: () => true },
    '@/lib/site/pricing-copy': pricingCopy,
    '@/components/site/ExamPreview': { ExamPreview: empty }, '@/components/site/JsonLd': { JsonLd: empty },
    '@/components/site/Charts': { BlueprintChart: empty, DayRuler: empty },
    '@/components/site/SiteChrome': chrome, '@/components/site/Viewer': viewer,
    '@/lib/site/guides': guides, '@/lib/site/positioning': { POSITIONING },
    '@/lib/site/signed-in-copy': copy, '@/lib/site/structured-data': structured,
    '@/lib/site/url': { SITE_URL: 'https://firstpass.test' },
    './signup/SignupForm': { SignupForm: () => jsx.jsx('form', { 'data-signup': '' }) },
  });
  const pricing = (offer) => loadTypeScript(file('app/pricing/page.tsx'), {
    'react/jsx-runtime': jsx, 'next/link': Link, 'next/navigation': { notFound() { throw new Error('unexpected 404'); } },
    '@/lib/billing/runtime': { billingOffersLive: () => true }, '@/lib/site/legal': { LEGAL },
    '@/lib/site/pricing-copy': { ...pricingCopy, shownOffer: () => offer },
    '@/lib/site/page-metadata': pageMetadata, '@/lib/site/signed-in-copy': copy,
    '@/components/site/SiteChrome': chrome, '@/components/site/Wordmark': wordmark,
    './PlanHeld': planStandIn(),
  }).default;
  const body = { GuidePage: ({ sections }) => jsx.jsx('main', { children: sections.map((s) => jsx.jsx('section', { children: s.body }, s.id)) }), guideRow: '', guideTable: '', guideTd: '', guideTh: '' };
  const guide = (path) => loadTypeScript(file(`app${path}/page.tsx`), {
    'react/jsx-runtime': jsx, 'next/link': Link,
    '@/lib/billing/runtime': { billingLive: () => true, billingOffersLive: () => true },
    '@/components/site/Guide': body, '@/components/site/ExamPreview': { ExamPreview: empty },
    '@/components/site/Charts': { DayRuler: empty }, '@/components/site/Viewer': viewer,
    '@/lib/site/day-plan': dayPlan, '@/lib/site/guides': guides, '@/lib/site/pricing-copy': pricingCopy,
  }).default;

  const render = (Component, props = {}) => renderToStaticMarkup(jsx.jsx(Component, props));
  const one = (markup, pattern, what) => {
    const found = markup.match(pattern);
    if (!found) throw new Error(`no ${what}`);
    return found[0];
  };
  const tag = (markup, name) => one(markup, new RegExp(`<${name}\\b[\\s\\S]*?</${name}>`), name);
  const band = (markup) => [...markup.matchAll(/<section class="on-chrome[\s\S]*?<\/section>/g)].at(-1)?.[0] ?? one('', /x/, 'closing band');
  const freeSentence = (markup) => one(markup, /<(li|p)>(?:(?!<\/\1>)[\s\S])*An account is free(?:(?!<\/\1>)[\s\S])*<\/\1>/, '"An account is free"');

  const guidePage = render(GuidePage, {
    guide: guides.GUIDES.testDay, title: 'A title', lede: 'A lede.',
    sections: [{ id: 'one', title: 'One', body: 'Body.' }], close: { title: 'Close', text: 'Closing words.' },
  });
  const legalPage = render(LegalPage, { title: 'A title', intro: 'An intro.', sections: [{ id: 'one', title: 'One', body: 'Body.' }] });
  const home = render(Home);
  const regions = {
    'the header of the landing page and the plans page': render(chrome.SiteHeader),
    'the footer': render(chrome.SiteFooter),
    'a guide: header': tag(guidePage, 'header'),
    'a guide: closing band': band(guidePage),
    'a long-form page: header': tag(legalPage, 'header'),
    'not found: the page': tag(render(NotFound), 'main'),
    'the landing page: first box': one(home, /<div id="create-account"[\s\S]*?(?=<\/div><\/div><div class="mt-14)/, 'first box'),
    'the landing page: closing band': band(home),
    [`${guides.GUIDES.examScreen.path}: the account sentence`]: freeSentence(render(guide(guides.GUIDES.examScreen.path))),
    [`${guides.GUIDES.testDay.path}: the account sentence`]: freeSentence(render(guide(guides.GUIDES.testDay.path))),
  };
  for (const offer of ['one_payment', 'capped']) {
    const page = render(pricing(offer));
    for (const id of ['free-plan', 'full-plan']) {
      regions[`the plans page (${offer}): ${id}`] = one(page, new RegExp(`<section aria-labelledby="${id}"[\\s\\S]*?</section>`), id);
    }
  }
  return regions;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.stdout.write(`${JSON.stringify(visitorRegions(process.argv[2]), null, 2)}\n`);
}
