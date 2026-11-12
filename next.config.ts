import type { NextConfig } from 'next';
import { securityHeaders, shellHeaders, NOINDEX_HEADER } from './lib/site/security-headers';

const nextConfig: NextConfig = {
  // Response headers. Rules are applied in order and a later rule replaces an
  // earlier one's header of the same name, so the exam shell's stricter
  // policy is listed after the site-wide one. test/web/headers.test.mjs reads
  // them off the built site.
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders() },
      { source: '/exam/:path*', headers: [...shellHeaders(), NOINDEX_HEADER] },
      { source: '/sample/:path*', headers: shellHeaders() },
      // Nothing behind sign-in, and no step of an emailed link, belongs in a
      // search result. robots.txt asks crawlers not to fetch these; this
      // header covers the ones that fetch anyway.
      { source: '/api/:path*', headers: [NOINDEX_HEADER] },
      { source: '/auth/:path*', headers: [NOINDEX_HEADER] },
      { source: '/dashboard/:path*', headers: [NOINDEX_HEADER] },
      { source: '/account/:path*', headers: [NOINDEX_HEADER] },
    ];
  },
  // The exam app is read off disk at request time by app/exam/[[...path]]/route.ts.
  // Next cannot see those reads statically, so they must be traced in explicitly
  // or the files will be missing from the deployed function.
  outputFileTracingIncludes: {
    // Dynamic-route brackets are escaped because route keys are picomatch
    // globs (Next.js output-file-tracing docs). Without the escapes this key
    // does not match the route trace at all.
    '/exam/\\[\\[\\.\\.\\.path\\]\\]': [
      './index.html',
      './css/**',
      './js/**',
      // Only these answer-free runtime data files are public. In particular,
      // do not ship data/questions.js in the exam route's deployment trace.
      './data/labvalues.js',
      './data/step1-spec.js',
      './img/**',
      './media/**',
    ],
    // The public sample block is the same shell, read off disk the same way,
    // with its own page and questions and without the exhibits.
    '/sample/\\[\\[\\.\\.\\.path\\]\\]': [
      './sample.html',
      './css/**',
      './js/**',
      './data/labvalues.js',
      './data/step1-spec.js',
      './data/sample-items.js',
    ],
    // The API route require()s js/blockplan.js and reads data/step1-spec.js at
    // request time. Next cannot see those reads statically either.
    '/api/block': ['./js/blockplan.js', './data/step1-spec.js'],
  },
};

export default nextConfig;
