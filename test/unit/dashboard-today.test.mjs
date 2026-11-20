// Native dashboard links, including the one that can request a block in this tab.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadTypeScript } from '../load-typescript.mjs';
import * as launchLink from '../../lib/exam/launch-link.ts';

const quick = loadTypeScript(new URL('../../app/dashboard/StartTenQuestions.tsx', import.meta.url), {
  'react/jsx-runtime': jsxRuntime,
  '@/components/site/buttons': { buttonPrimary: 'primary' },
  '@/lib/exam/launch-link': launchLink,
});
const { Today } = loadTypeScript(new URL('../../app/dashboard/Progress.tsx', import.meta.url), {
  'react/jsx-runtime': jsxRuntime,
  'next/link': { default: ({ children }) => React.createElement('a', null, children) },
  '@/components/site/LocalTime': { LocalTime: () => null },
  '@/components/site/SiteChrome': { buttonPrimary: 'primary', buttonQuiet: 'quiet' },
  '@/lib/exam/launch-link': launchLink,
  '@/lib/exam/report-core': { percentOf: () => null },
  '@/lib/exam/report-labels': { LABELS: {} },
  '@/lib/exam/report-words': { tallyWords: () => '0 of 0' },
  './StartTenQuestions': quick,
});
const render = (props) => renderToStaticMarkup(React.createElement(Today, { running: null, open: null, started: true, ...props }));
const links = (props) => [...render(props).matchAll(/<a href="([^"]*)"[^>]*>([^<]*)<\/a>/g)]
  .map((m) => [m[2], m[1].replaceAll('&amp;', '&')]);

test('new and returning students get the ten-question action, timing, review and other study options', () => {
  for (const started of [true, false, null]) {
    assert.deepEqual(links({ started }), [
      ['Start 10 questions', '/exam?size=10&start=study'],
      ['Customize block', '/exam?start=study'],
      ['Sit a full exam day', '/exam'],
    ]);
    const html = render({ started });
    assert.match(html, /id="study-block-timing"[^>]*>The 15-minute timer starts when you begin\. Review your answers and explanations after you submit\./);
    assert.match(html, /aria-describedby="study-block-timing"/);
  }
});

test('only an ordinary same-tab activation requests an immediate start', (t) => {
  const writes = [];
  const replacement = { sessionStorage: { setItem: (key, value) => writes.push([key, value]) } };
  const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: replacement });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'window', original);
    else delete globalThis.window;
  });
  const { onClick } = quick.StartTenQuestions().props;
  render({});
  for (const event of [
    { button: 1 }, { button: 2 }, { defaultPrevented: true },
    { metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { altKey: true },
  ]) {
    onClick({ button: 0, ...event });
  }
  assert.deepEqual(writes, []);
  onClick({ button: 0, detail: 0 }); // A keyboard activation dispatches a click.
  assert.deepEqual(writes, [['firstpass.quick-study', '10']]);
  replacement.sessionStorage = { setItem: () => { throw Error('storage unavailable'); } };
  assert.doesNotThrow(() => onClick({ button: 0 }));
});

test('an open study block is resumed, and the start screen after it leads with Study Mode', () => {
  const open = { size: 20, answered: 3, startedAt: '2026-11-16T10:00:00Z' };
  assert.deepEqual(links({ open }), [['Resume your block', '/exam?start=study']]);
});

test('a running exam day opens the exam as it is', () => {
  const running = { kind: 'running', phase: 'tutorial', blockIndex: 1, blockCount: 14, phaseDeadlineAt: null };
  assert.deepEqual(links({ running }), [['Open the exam', '/exam']]);
});
