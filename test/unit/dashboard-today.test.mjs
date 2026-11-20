// Native dashboard links, including the one that can request a block in this tab.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadTypeScript } from '../load-typescript.mjs';
import * as launchLink from '../../lib/exam/launch-link.ts';
import { reviewHref } from '../../lib/exam/block-review-core.ts';

const quick = loadTypeScript(new URL('../../app/dashboard/StartTenQuestions.tsx', import.meta.url), {
  react: React,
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
  '@/lib/exam/block-review-core': { reviewHref },
  '@/lib/exam/report-labels': { LABELS: {} },
  '@/lib/exam/report-words': { tallyWords: () => '0 of 0' },
  './ReportPractice': {},
  './StartTenQuestions': quick,
});
const render = (props) => renderToStaticMarkup(React.createElement(Today, { running: null, open: null, started: true, latest: null, latestMarked: 0, ...props }));
const links = (props) => [...render(props).matchAll(/<a href="([^"]*)"[^>]*>([^<]*)<\/a>/g)]
  .map((m) => [m[2], m[1].replaceAll('&amp;', '&')]);

test('new and returning students get the ten-question action, timing, review and other study options', () => {
  for (const started of [true, false, null]) {
    assert.deepEqual(links({ started }), [
      ['Start 10 questions', '/exam/index.html?size=10&start=study'],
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
  let onClick;
  const { StartTenQuestions } = loadTypeScript(new URL('../../app/dashboard/StartTenQuestions.tsx', import.meta.url), {
    react: React,
    'react/jsx-runtime': { jsx(type, props) { onClick = props.onClick; return jsxRuntime.jsx(type, props); } },
    '@/components/site/buttons': { buttonPrimary: 'primary' },
    '@/lib/exam/launch-link': launchLink,
  });
  renderToStaticMarkup(React.createElement(StartTenQuestions));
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

const latest = { id: 'b1', endedAt: '2026-11-19T11:00:00Z', size: 10, given: 10, correct: 7 };

test('the latest completed block opens at its first missed question beside either study action', () => {
  const open = { size: 20, answered: 3, startedAt: '2026-11-20T10:00:00Z' };
  for (const props of [{ latest, latestMarked: 1 }, { latest, latestMarked: 1, open }]) {
    const html = render(props);
    assert.match(html, /Last study block/);
    assert.match(html, /7 of 10 correct/);
    const actions = links(props);
    assert.equal(actions[0][0], props.open ? 'Resume your block' : 'Start 10 questions');
    assert.deepEqual(actions.filter(([, href]) => href.startsWith('/dashboard/blocks/')), [
      ['Review 3 missed questions', '/dashboard/blocks/b1?show=wrong#question'],
    ]);
  }
  assert.ok(links({ latest: { ...latest, correct: 9 } }).some(([label]) => label === 'Review 1 missed question'));
});

test('an interrupted review names the filtered position and opens the original question in one link', () => {
  const saved = { ...latest, review: { question: 6, position: 2, finished: false, updatedAt: latest.endedAt } };
  for (const open of [null, { size: 10, answered: 4, startedAt: latest.endedAt }]) {
    const props = { latest: saved, open };
    assert.match(render(props), /7 of 10 correct/);
    assert.match(render(props), /Missed question 2 of 3/);
    assert.ok(links(props).some(([label, href]) => label === 'Resume missed review' && href === '/dashboard/blocks/b1?show=wrong&q=6#question'));
  }
});

test('a finished review keeps its score and miss count and starts another pass on the first miss', () => {
  const props = { latest: { ...latest, review: { question: 9, position: 3, finished: true, updatedAt: latest.endedAt } } };
  assert.match(render(props), /7 of 10 correct/);
  assert.match(render(props), /Review finished · 3 missed questions/);
  assert.ok(links(props).some(([label, href]) => label === 'Review misses again' && href === '/dashboard/blocks/b1?show=wrong#question'));
});

test('an interrupted older block has a single unambiguous resume action alongside the latest block', () => {
  const interrupted = { ...latest, id: 'old', correct: 6, review: { question: 5, position: 2, finished: false, updatedAt: latest.endedAt } };
  const props = { latest: { ...latest, review: { question: 4, position: 1, finished: false, updatedAt: latest.endedAt } }, earlierReview: interrupted };
  assert.match(render(props), /Earlier study block/);
  assert.match(render(props), /6 of 10 correct/);
  assert.match(render(props), /7 of 10 correct/);
  assert.deepEqual(links(props).filter(([label]) => label === 'Resume missed review'), [
    ['Resume missed review', '/dashboard/blocks/old?show=wrong&q=5#question'],
  ]);
  assert.ok(links(props).some(([label, href]) => label === 'Review last block' && href === '/dashboard/blocks/b1?show=wrong&q=4#question'));
});

test('a perfect latest block opens its marked questions or all questions directly', () => {
  const perfect = { ...latest, correct: 10 };
  for (const [latestMarked, label, href] of [
    [2, 'Review 2 marked questions', '/dashboard/blocks/b1?show=marked#question'],
    [1, 'Review 1 marked question', '/dashboard/blocks/b1?show=marked#question'],
    [0, 'Review block', '/dashboard/blocks/b1#question'],
  ]) {
    const props = { latest: perfect, latestMarked };
    assert.deepEqual(links(props).filter(([, target]) => target.startsWith('/dashboard/blocks/')), [[label, href]]);
    assert.doesNotMatch(render(props), /missed questions?/);
  }
  const empty = { ...latest, correct: 0, given: 0 };
  assert.ok(links({ latest: empty }).some(([, href]) => href === '/dashboard/blocks/b1?view=summary'));
});

test('no review action appears without a finished study block, when progress fails, or during an exam day', () => {
  const running = { kind: 'running', phase: 'tutorial', blockIndex: 1, blockCount: 14, phaseDeadlineAt: null };
  for (const props of [{ latest: null, started: false }, { latest: null, started: null }, { latest, running }]) {
    assert.doesNotMatch(render(props), /Last study block|href="\/dashboard\/blocks\//);
  }
});

test('report actions start only from verified inventory and carry the exact row focus on ordinary activation', (t) => {
  const writes = [];
  const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { sessionStorage: { setItem: (key, value) => writes.push([key, value]) } } });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'window', original);
    else delete globalThis.window;
  });
  let counts = null;
  let onClick;
  const { ReportPracticeAction } = loadTypeScript(new URL('../../app/dashboard/ReportPractice.tsx', import.meta.url), {
    react: { ...React, useContext: () => counts },
    'next/navigation': {},
    '@/lib/exam/launch-link': launchLink,
    'react/jsx-runtime': { ...jsxRuntime, jsx(type, props) {
      if (type === 'a') onClick = props.onClick;
      return jsxRuntime.jsx(type, props);
    } },
  });
  const renderAction = (dimension, topic, name) => renderToStaticMarkup(React.createElement(ReportPracticeAction, { dimension, topic, name }));
  assert.doesNotMatch(renderAction('system', 'cardiovascular', 'Cardiovascular System'), /href=|remaining/);
  counts = { system: new Map([['cardiovascular', 6]]), discipline: new Map([['physiology', 10]]) };
  assert.match(renderAction('system', 'cardiovascular', 'Cardiovascular System'), />6 unseen remaining</);
  assert.doesNotMatch(renderAction('system', 'cardiovascular', 'Cardiovascular System'), /href=/);
  const eligible = renderAction('discipline', 'physiology', 'Physiology');
  assert.match(eligible, /aria-label="Practice 10 new questions in Physiology"/);
  assert.match(eligible, /href="\/exam\/index.html\?size=10&amp;start=study&amp;discipline=physiology"/);
  onClick({ button: 0, ctrlKey: true });
  assert.equal(writes.length, 0);
  onClick({ button: 0 });
  assert.deepEqual(writes, [['firstpass.quick-study', launchLink.reportPracticeHref('discipline', 'physiology')]]);
});
