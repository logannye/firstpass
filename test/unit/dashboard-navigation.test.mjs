import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadTypeScript } from '../load-typescript.mjs';

const load = (relative, edges) => loadTypeScript(new URL(relative, import.meta.url), edges);
const link = ({ children, href }) => React.createElement('a', { href }, children);

test('dashboard navigation immediately offers a real practice link without guessing account state', () => {
  const { DashboardEntry } = load('../../components/site/DashboardEntry.tsx', {
    'react/jsx-runtime': jsx, '@/components/site/Wordmark': { Wordmark: props => link({...props, children:'FirstPass'}) },
    './buttons': { buttonPrimary: 'primary' }, '@/lib/exam/launch-link': { EXAM_LINKS: { study:'/exam?start=study' } },
  });
  const { default: Loading } = load('../../app/dashboard/(overview)/loading.tsx', {
    'react/jsx-runtime': jsx, '@/components/site/DashboardEntry': { DashboardEntry },
  });
  const html = renderToStaticMarkup(React.createElement(Loading));
  assert.match(html, /<h1[^>]*>Your dashboard<\/h1>/);
  assert.match(html, /<a href="\/exam\?start=study"[^>]*>Open practice<\/a>/);
  assert.match(html, /role="status"/);
  assert.doesNotMatch(html, /Resume your block|Start with 10 questions|Get full access|Your score|Sign out/);
});

test('a deleted account is redirected before the dashboard layout starts streaming', async () => {
  const { default: Layout } = load('../../app/dashboard/(overview)/layout.tsx', {
    '@/lib/supabase/dashboard-user': { dashboardUser: async () => null },
    'next/navigation': { redirect(target) { throw new Error('redirect ' + target); } },
  });
  await assert.rejects(Layout({ children: 'private data' }), /redirect \/login/);
});

test('only published subject labels enter the shared cache, and the remaining bank pages start concurrently', async () => {
  const all = [
    { system:'cv', disciplines:['phys'] }, { system:'cv', disciplines:['pharm'] },
    { system:'cv', disciplines:['phys'] }, { system:'pulm', disciplines:null }, { system:'pulm', disciplines:['phys'] },
  ];
  const pending = [];
  const pages = [];
  const db = {
    from(table) {
      assert.equal(table, 'items');
      return {
        select(columns) { assert.equal(columns,'system, disciplines'); return this; },
        eq(key,value) { assert.equal(key,'status'); assert.equal(value,'live'); return this; },
        order(key) { assert.equal(key,'id'); return this; },
        range(from,to) {
          pages.push(from);
          const page = { data: all.slice(from, Math.min(from+2,to+1)), count: all.length };
          if (!from) return Promise.resolve(page);
          return new Promise(resolve => pending.push(() => resolve(page)));
        },
      };
    },
  };
  const { liveSubjects } = load('../../lib/exam/live-subjects.ts', {
    'next/cache': { unstable_cache(fn, keys, options) {
      assert.equal(keys[0],'dashboard-live-subjects');
      assert.equal(options.revalidate,60);
      return fn;
    } },
    './db': { serviceClient: () => db },
  });
  const finished = liveSubjects();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(pages,[0,2,4]);
  pending.forEach(done => done());
  assert.deepEqual(await finished, [
    { system:'cv', disciplines:['pharm','phys'] }, { system:'pulm', disciplines:['phys'] },
  ]);
});

test('student dashboard reads start together only after the authoritative sign-in check', async () => {
  const events = [];
  let resolveUser;
  const account = new Promise(resolve => { resolveUser = resolve; });
  const hold = [];
  const pending = name => { events.push(name); return new Promise(resolve => { hold.push(resolve); }); };
  const { default: Page } = load('../../app/dashboard/(overview)/page.tsx', {
    'react/jsx-runtime': jsx, 'next/link': { default:link }, 'next/navigation': {},
    '@/components/site/FormControls': {}, '@/components/site/LocalTime': {}, '@/components/site/SiteChrome': {}, '@/components/site/Wordmark': {},
    '@/lib/exam/db': { serviceClient: () => ({}) },
    '@/lib/exam/progress': { loadProgress: () => pending('progress') }, '@/lib/exam/report': { listExamDays: () => pending('days') },
    '@/lib/supabase/dashboard-user': { dashboardUser: () => account },
    '../Progress': {}, '../Plan': {}, '@/lib/billing/runtime': { annualReferralOffered: () => false, billingLive: () => true, billingOffersLive: () => true, serviceConfigured: () => true },
    '@/lib/billing/membership': { planFor: () => pending('plan') },
  });
  const finished = Page({ searchParams: Promise.resolve({}) });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(events, []);
  resolveUser({id:'owner'});
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(events,['days','progress','plan']);
  hold[0]({days:[],more:false}); hold[1]({progress:null,open:null}); hold[2](null);
  assert.ok(await finished);
});

test('only a pending client navigation replaces the current page; cancelling releases it', () => {
  let pending = false, visits = 0, cleanup;
  const activatingLink = {};
  const begin = element => {
    assert.equal(element, activatingLink);
    visits++;
    return () => { visits--; };
  };
  const { DashboardLink } = load('../../components/site/DashboardLink.tsx', {
    react: { useRef: () => ({ current:activatingLink }), useLayoutEffect: effect => { cleanup = effect(); } },
    'react/jsx-runtime': jsx, 'next/link': { __esModule:true, default:link, useLinkStatus: () => ({ pending }) },
    './DashboardTransition': { useDashboardTransition: () => begin },
  });
  const render = () => renderToStaticMarkup(React.createElement(DashboardLink, { className:'primary' }, 'Go to your dashboard'));
  assert.match(render(), /href="\/dashboard"/);
  assert.equal(visits, 0);
  pending = true; render();
  assert.equal(visits, 1);
  cleanup();
  assert.equal(visits, 0);
});
