// The headers every response carries, and the stricter set for the exam
// shell. next.config.ts applies them; test/web/headers.test.mjs reads them
// off the built site and test/web/csp-browser.test.mjs runs the pages under
// them in a real browser.
//
// Two policies, because the site has two kinds of page:
//
// - Pages rendered by Next (the landing page, sign-in, the dashboard) are
//   built ahead of time and carry small inline scripts that Next writes to
//   start them. Allowing only those would take a fresh random value in every
//   response, which means rendering every page on every request and giving
//   up the cache in front of the site. So scripts written into the page are
//   allowed here, and everything else is closed: no script, style, font,
//   picture or request from another host, no framing, no form posting
//   elsewhere, no plugin content.
//
// - The exam shell (index.html and sample.html) is a fixed document, and it
//   is where question text is written into the page. It gets the strict
//   policy: its own script files plus the one inline line that starts it,
//   named by its hash. Anything else written into that page does not run.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

type Header = { key: string; value: string };

const isDev = process.env.NODE_ENV === 'development';

// The bodies of the inline <script> elements in a shell page.
export function inlineScripts(html: string): string[] {
  return [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
}

export function scriptHash(body: string): string {
  return `'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`;
}

function shellScriptHashes(): string[] {
  const hashes = new Set<string>();
  for (const page of ['index.html', 'sample.html']) {
    for (const body of inlineScripts(readFileSync(join(process.cwd(), page), 'utf8'))) {
      hashes.add(scriptHash(body));
    }
  }
  return [...hashes];
}

function policy(scriptSrc: string[]): string {
  return [
    "default-src 'self'",
    `script-src ${scriptSrc.join(' ')}`,
    // Inline style attributes are used by both kinds of page (the tools'
    // positions in the shell, a few measured sizes on the site).
    "style-src 'self' 'unsafe-inline'",
    // data: and blob: are for pictures the exam's media viewer builds itself.
    "img-src 'self' data: blob:",
    "media-src 'self' data: blob:",
    "font-src 'self'",
    // The browser only ever talks to this site. Supabase is called from the
    // server.
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

const COMMON: Header[] = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
  },
];

export function securityHeaders(): Header[] {
  // The development server evaluates code to rebuild error stacks; a built
  // site never does.
  const scripts = ["'self'", "'unsafe-inline'", ...(isDev ? ["'unsafe-eval'"] : [])];
  return [{ key: 'Content-Security-Policy', value: policy(scripts) }, ...COMMON];
}

export function shellHeaders(): Header[] {
  return [{ key: 'Content-Security-Policy', value: policy(["'self'", ...shellScriptHashes()]) }];
}

export const NOINDEX_HEADER: Header = { key: 'X-Robots-Tag', value: 'noindex, nofollow' };
