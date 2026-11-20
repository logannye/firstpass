import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as jsx from 'react/jsx-runtime';
import { loadTypeScript } from '../load-typescript.mjs';
import { indexedPaths } from '../../lib/site/url.ts';
import { sitemapEntries } from '../../lib/site/sitemap.ts';
import { searchDescription } from '../../lib/site/pricing-copy.ts';

test('the sitemap evaluates the current offer when it is requested', () => {
  let live = false;
  const route = loadTypeScript(new URL('../../app/sitemap.ts', import.meta.url), {
    '@/lib/site/url': { SITE_URL: 'https://example.test', INDEXED_PATHS: indexedPaths(false), indexedPaths },
    // The real list (lib/site/sitemap.ts): the route only asks it, each time.
    '@/lib/site/sitemap': { sitemapEntries },
    '@/lib/billing/runtime': { billingOffersLive: () => live },
  });
  assert.equal(route.default().some((entry) => entry.url.endsWith('/pricing')), false);
  assert.ok(route.default().every((entry) => entry.url.startsWith('https://example.test')));
  live = true;
  assert.equal(route.default().some((entry) => entry.url.endsWith('/pricing')), true);
  assert.equal(route.dynamic, 'force-dynamic');
});

test('layout metadata and all footer pages use the current offer, not build-time copy', () => {
  let live = false;
  const route = loadTypeScript(new URL('../../app/layout.tsx', import.meta.url), {
    '@/components/site/DashboardTransition': { DashboardTransition: ({ children }) => children },
    'react/jsx-runtime': jsx,
    'next/font/google': { Public_Sans: () => ({ variable: 'sans' }), Spectral: () => ({ variable: 'serif' }) },
    './globals.css': {},
    '@/lib/site/positioning': { POSITIONING: { title: 'firstpass', get description() { return searchDescription(live); } } },
    '@/lib/site/url': { SITE_URL: 'https://example.test' },
  });
  assert.equal(route.dynamic, 'force-dynamic');
  assert.equal(route.generateMetadata().description, searchDescription(false));
  live = true;
  const metadata = route.generateMetadata();
  for (const description of [metadata.description, metadata.openGraph.description, metadata.twitter.description]) {
    assert.equal(description, searchDescription(true));
  }
});
