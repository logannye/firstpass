// The independence sentence (docs/POSITIONING.md, "No affiliation"). Every
// page carries it in its footer (components/site/SiteChrome.tsx) and the
// terms say it again. What travels without a footer reads it from here:
// /llms.txt in full, and the structured data's one line about which firstpass
// this is. test/unit/llms.test.mjs holds this file to the footer's words, so
// the sentence cannot be said two ways.
export const NOT_AFFILIATED = 'not affiliated with, endorsed by, or produced by the FSMB or the NBME';
export const INDEPENDENCE = `firstpass is an independent practice tool. It is ${NOT_AFFILIATED}.`;
