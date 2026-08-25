import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // The exam app is read off disk at request time by app/exam/[[...path]]/route.ts.
  // Next cannot see those reads statically, so they must be traced in explicitly
  // or the files will be missing from the deployed function.
  outputFileTracingIncludes: {
    '/exam/[[...path]]': [
      './index.html',
      './css/**',
      './js/**',
      './data/**',
    ],
  },
};

export default nextConfig;
