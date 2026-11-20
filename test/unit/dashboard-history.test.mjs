import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadTypeScript } from '../load-typescript.mjs';
import { reviewHref } from '../../lib/exam/block-review-core.ts';

const { HowYouAreDoing } = loadTypeScript(new URL('../../app/dashboard/Progress.tsx', import.meta.url), {
  'react/jsx-runtime': jsxRuntime,
  'next/link': { default: ({ children }) => React.createElement('a', null, children) },
  '@/components/site/LocalTime': { LocalTime: () => null },
  '@/lib/exam/launch-link': { EXAM_LINKS: { day: '/exam', study: '/exam?start=study', firstBlock: '/exam?size=10' } },
  '@/lib/exam/block-review-core': { reviewHref },
  '@/components/site/SiteChrome': {},
  '@/lib/exam/report-core': { percentOf: () => null },
  '@/lib/exam/report-labels': { LABELS: {} },
  '@/lib/exam/report-words': { tallyWords: () => '0 of 0' },
  './ReportPractice': {},
  './StartTenQuestions': { StartTenQuestions: () => null },
});
const progress = { started: true, allTime: { given: 0 }, last7Days: { given: 0 }, weeks: [] };
function render(more) {
  const examDays = { more, days: Array.from({ length: 12 }, (_, i) => ({ kind: 'empty', id: String(i), opened: 0 })) };
  return renderToStaticMarkup(React.createElement(HowYouAreDoing, { progress, examDays }));
}

test('a capped list of partial days says nothing about older full days', () => {
  const html = render(true);
  assert.doesNotMatch(html, /You have not sat a full exam day yet/);
  assert.match(html, /None of your most recent exam days was a full day/);
});

test('a complete history with no full day may still say not yet', () => {
  assert.match(render(false), /You have not sat a full exam day yet/);
});
