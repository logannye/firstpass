import { ABOUT } from './about.ts';
import { GUIDES, longDate } from './guides.ts';
import { INDEPENDENCE } from './independence.ts';
import { POSITIONING } from './positioning.ts';
import { offerPriceSentence } from './pricing-copy.ts';
import { ALTERNATE_NAMES, type ShownOffer } from './structured-data.ts';

// /llms.txt: a short plain-text index of the pages worth reading, in the form
// proposed at llmstxt.org for an assistant that fetches a site while it
// answers. No assistant has said that it reads the file. It costs nearly
// nothing, so it is here, and it is kept to what the pages already say: a
// guide's line and the About page's are that page's own title and
// description, and the tagline, the promise, the independence sentence and
// the price are read from where the site keeps them. Three lines are typed
// here: the sentence that says which firstpass this is, and what the sample
// block and an account are. app/llms.txt/route.ts serves the file;
// test/unit/llms.test.mjs holds it.
//
// A price is given only for an offer that is on sale, and the plans page is
// listed only then, as everywhere else. A guide's line carries the search
// words its description carries (lib/site/guides.ts).
export function llmsText(siteUrl: string, offer: ShownOffer): string {
  const host = new URL(siteUrl).host;
  const line = (label: string, path: string, says: string) => `- [${label}](${siteUrl}${path}): ${says}`;
  const price = offer === 'none' ? null : offerPriceSentence(offer);
  return [
    '# firstpass',
    '',
    `> ${POSITIONING.tagline}`,
    '',
    `firstpass (also written ${ALTERNATE_NAMES.join(' or ')}) is a practice tool for medical students ` +
      `preparing for USMLE Step 1, at ${host}. ${POSITIONING.promise}`,
    '',
    INDEPENDENCE,
    '',
    '## Guides to the exam',
    '',
    ...Object.values(GUIDES).map((guide) =>
      line(guide.title, guide.path, `${guide.description} Checked ${longDate(guide.checked)}.`)),
    '',
    '## firstpass',
    '',
    line(ABOUT.heading, ABOUT.path, ABOUT.description),
    line('Sample block', '/sample', 'Five questions on the exam screen, open without an account.'),
    line('Create an account', '/signup', 'An account is free and needs no card.'),
    ...(price ? [line('Plans', '/pricing', price + ' The free plan includes 100 study questions a week. Full access includes the full exam day.')] : []),
    '',
  ].join('\n');
}
