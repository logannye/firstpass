// What the site's own reset email carries, read out of the email as an inbox
// shows it. Text in, facts out: no browser and no network, so
// test/unit/reset-email-read.test.mjs can hold it to
// supabase/templates/recovery.html without an email being sent.
// tools/reset-email-check.mjs runs it on a real one.

// {{ .SiteURL }} in the email is site_url in supabase/config.toml, and
// test/unit/password-reset.test.mjs holds that to this address. The link in a
// real email goes there whichever build asked for the email.
export const SITE = 'https://firstpassmd.com';

// html: the email's markup. text: its words, as a reader sees them.
//
// The email is meant to carry exactly one eight-digit code, exactly one link,
// to /forgot-password?token_hash=… on the domain, and no picture. Anything
// else is listed in `problems`, and a code or link that is not the only one of
// its kind is not handed back at all. Two of the problems are worth their own
// words, because a mail sender can cause them without the email changing: set
// to follow clicks, it points every link at itself; set to follow opens, it
// adds a picture nobody sees. Either puts a tracker in an email that is meant
// to have none.
export function readResetEmail(html, text, site = SITE) {
  const links = [...String(html).matchAll(/<a\b[^>]*?\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)]
    .map((found) => (found[1] ?? found[2]).replace(/&amp;/g, '&').trim())
    .flatMap((href) => {
      try {
        const url = new URL(href);
        return /^https?:$/.test(url.protocol) ? [url] : [];
      } catch { return []; }
    });
  const reset = links.filter((url) => url.origin === site && url.pathname === '/forgot-password' && url.hash === ''
    && [...url.searchParams.keys()].join(',') === 'token_hash' && url.searchParams.get('token_hash') !== '');
  const codes = [...new Set(String(text).match(/(?<!\d)\d{8}(?!\d)/g) ?? [])];
  const images = (String(html).match(/<img\b/gi) ?? []).length;
  const linkHosts = [...new Set(links.map((url) => url.host))].sort();
  const elsewhere = linkHosts.filter((host) => host !== new URL(site).host);

  const problems = [];
  if (codes.length !== 1) problems.push(`${codes.length} eight-digit codes in the email, not 1`);
  if (reset.length !== 1) {
    problems.push(reset.length ? `${reset.length} links to the reset page, not 1` : `no link to /forgot-password?token_hash= on ${site}`);
  }
  if (elsewhere.length) problems.push(`links to ${elsewhere.join(', ')}: is click tracking on at the sender?`);
  if (images) {
    problems.push(`${images} picture${images === 1 ? '' : 's'} in the email, and the site's own has none: is open tracking on at the sender?`);
  }

  return {
    code: codes.length === 1 ? codes[0] : null,
    link: reset.length === 1 ? reset[0].href : null,
    tokenHash: reset.length === 1 ? reset[0].searchParams.get('token_hash') : null,
    linkHosts,
    images,
    problems,
  };
}
