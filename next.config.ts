import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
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
