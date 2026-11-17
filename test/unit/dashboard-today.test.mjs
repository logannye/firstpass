// The top of the dashboard (Today, app/dashboard/Progress.tsx): each button
// opens the exam's start screen on the half it names. "Start a ... block"
// arrives with Study Mode first and its button focused; "Sit a full exam day"
// arrives with Exam Mode first. Before, both went to the same address.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadTypeScript } from '../load-typescript.mjs';
import * as launchLink from '../../lib/exam/launch-link.ts';

const { Today } = loadTypeScript(new URL('../../app/dashboard/Progress.tsx', import.meta.url), {
  'react/jsx-runtime': jsxRuntime,
  'next/link': { default: ({ children }) => React.createElement('a', null, children) },
  '@/components/site/LocalTime': { LocalTime: () => null },
  '@/components/site/SiteChrome': { buttonPrimary: 'primary', buttonQuiet: 'quiet' },
  '@/lib/exam/launch-link': launchLink,
  '@/lib/exam/report-core': { percentOf: () => null },
  '@/lib/exam/report-labels': { LABELS: {} },
  '@/lib/exam/report-words': { tallyWords: () => '0 of 0' },
});
const links = (props) => [...renderToStaticMarkup(React.createElement(Today, { running: null, open: null, started: true, ...props }))
  .matchAll(/<a href="([^"]*)"[^>]*>([^<]*)<\/a>/g)].map((m) => [m[2], m[1]]);

test('a new account: the first block opens at ten questions, the exam day on its own half', () => {
  assert.deepEqual(links({ started: false }), [['Start a 10-question block', '/exam?size=10'], ['Sit a full exam day', '/exam']]);
});

test('everyone else: a study block and an exam day open on different halves of the start screen', () => {
  for (const started of [true, null]) {
    assert.deepEqual(links({ started }), [['Start a study block', '/exam?start=study'], ['Sit a full exam day', '/exam']]);
  }
});

test('an open study block is resumed, and the start screen after it leads with Study Mode', () => {
  const open = { size: 20, answered: 3, startedAt: '2026-11-16T10:00:00Z' };
  assert.deepEqual(links({ open }), [['Resume your block', '/exam?start=study']]);
});

test('a running exam day opens the exam as it is', () => {
  const running = { kind: 'running', phase: 'tutorial', blockIndex: 1, blockCount: 14, phaseDeadlineAt: null };
  assert.deepEqual(links({ running }), [['Open the exam', '/exam']]);
});
