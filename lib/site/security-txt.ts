// /.well-known/security.txt: where to report a weakness in the site, in the
// form security researchers and their scanners look for (RFC 9116). The route
// that serves it (app/.well-known/security.txt) writes it once, when the site
// is built.
//
// "Expires" is the date after which a reader should stop trusting the file,
// and a file past it is treated as no file at all. It is set a little under a
// year after the build, the longest the standard recommends, at midnight UTC.
// So every deployment renews it, and a site that nobody has deployed for most
// of a year says so itself.
//
// There is no "Policy" line. The site has no written policy on reports, and
// the terms of use still forbid testing its security; the file says where to
// write and promises nothing more.
const DAY_MS = 24 * 60 * 60 * 1000;

export const SECURITY_TXT_PATH = '/.well-known/security.txt';
export const SECURITY_TXT_DAYS = 330;

export function securityTxt({ contactEmail, siteUrl, now }: { contactEmail: string; siteUrl: string; now: Date }): string {
  const expires = new Date((Math.floor(now.getTime() / DAY_MS) + SECURITY_TXT_DAYS) * DAY_MS);
  return [
    `Contact: mailto:${contactEmail}`,
    `Expires: ${expires.toISOString()}`,
    'Preferred-Languages: en',
    `Canonical: ${siteUrl}${SECURITY_TXT_PATH}`,
    '',
  ].join('\n');
}
