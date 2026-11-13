'use client';

import { useEffect, useState } from 'react';
import { UNANSWERED, chooseAnswer, toggleStrikeout } from '@/lib/site/preview-answer';

// A working sample of the exam screen for the landing page. The question is
// written for this page and is not in the bank; nothing here reveals a key,
// because the exam does not either.
const OPTIONS = [
  ['A', 'Abductor pollicis brevis'],
  ['B', 'Adductor pollicis'],
  ['C', 'Extensor pollicis longus'],
  ['D', 'First dorsal interosseous'],
  ['E', 'Flexor carpi ulnaris'],
] as const;

const ITEM = 7;
// What the block looked like before the visitor arrived: six answered, one
// of them marked for review.
const MARKED_BEFORE = 4;

const clock = (s: number) =>
  `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

function Flag({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 11 12" aria-hidden="true" className={className}>
      <path d="M1 0v12" stroke="currentColor" strokeWidth="1.4" />
      <path d="M1.7 0.6h8.6L8 3.6l2.3 3H1.7z" fill="#e0001a" />
    </svg>
  );
}

function Tool({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <span className="xp-tool">
      <svg viewBox="0 0 30 30" aria-hidden="true">
        <rect x="1" y="1" width="28" height="28" rx="5" fill="#fff" />
        {children}
      </svg>
      {label}
    </span>
  );
}

// With no props this is a 40-question study block with most of its hour left,
// which is what the landing page shows. The page about the exam screen shows
// a block of test day instead: its length, its place in the day and, under
// the block's clock, the day's (`daySeconds`, as it stood when the block had
// `blockSeconds` left).
export function ExamPreview({ total = 40, block = '1 of 1', blockSeconds = 49 * 60 + 12, daySeconds }: {
  total?: number;
  block?: string;
  blockSeconds?: number;
  daySeconds?: number;
}) {
  // The answer and the strikeouts change together, by the exam's rule: the
  // chosen answer is never struck out (lib/site/preview-answer.ts).
  const [answer, setAnswer] = useState(UNANSWERED);
  const [marked, setMarked] = useState(false);
  const [seconds, setSeconds] = useState(blockSeconds);

  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="xp">
      <div className="xp-rail" aria-hidden="true">
        <div className="xp-rail-head">Question<br />Status</div>
        <ol>
          {Array.from({ length: total }, (_, i) => {
            const n = i + 1;
            const answered = n < ITEM || (n === ITEM && answer.chosen !== null);
            const flagged = n === MARKED_BEFORE || (n === ITEM && marked);
            return (
              <li key={n} data-current={n === ITEM}>
                <span className="xp-dot">{answered ? '' : '•'}</span>
                <span>{n}</span>
                <span>{flagged ? <Flag className="xp-flag" /> : null}</span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="xp-head" aria-hidden="true">
        <span className="xp-box">Item: {ITEM} of {total}<br />Block: {block}</span>
        <span className="xp-nav">
          <span className="xp-wide xp-step">
            <svg viewBox="0 0 28 28" aria-hidden="true">
              <circle cx="14" cy="14" r="13" fill="#fff" />
              <path d="M20 14H9m4.5-4.5L9 14l4.5 4.5" fill="none" stroke="#004976" strokeWidth="2.2" />
            </svg>
            Previous
          </span>
          <span>{ITEM} / {total}</span>
          <span className="xp-wide xp-step">
            <svg viewBox="0 0 28 28" aria-hidden="true">
              <circle cx="14" cy="14" r="13" fill="#fff" />
              <path d="M8 14h11m-4.5-4.5L19 14l-4.5 4.5" fill="none" stroke="#004976" strokeWidth="2.2" />
            </svg>
            Next
          </span>
        </span>
        <span className="xp-tools">
          <Tool label="Lab Values">
            <path d="M12 6h6M13 6v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V6" fill="none" stroke="#004976" strokeWidth="1.8" />
            <path d="M10.4 18h9.2l2 3.6a1 1 0 0 1-.9 1.4H9.3a1 1 0 0 1-.9-1.4z" fill="#004976" />
          </Tool>
          <Tool label="Notes">
            <path d="M8 22l1-4.5L19.5 7l3.5 3.5L12.5 21z" fill="#004976" />
            <path d="M7 24h16" stroke="#004976" strokeWidth="1.8" />
          </Tool>
          <Tool label="Calculator">
            <rect x="8.5" y="5.5" width="13" height="19" rx="2" fill="none" stroke="#004976" strokeWidth="1.8" />
            <path d="M11 9h8v3h-8z" fill="#004976" />
            <path d="M11.5 16h1.6M14.2 16h1.6M16.9 16h1.6M11.5 19h1.6M14.2 19h1.6M16.9 19h1.6M11.5 22h1.6M14.2 22h1.6M16.9 22h1.6" stroke="#004976" strokeWidth="1.6" />
          </Tool>
          <Tool label="Settings">
            <circle cx="15" cy="15" r="3.2" fill="none" stroke="#004976" strokeWidth="1.8" />
            <path d="M15 6.5v3M15 20.5v3M6.5 15h3M20.5 15h3M9 9l2.1 2.1M18.9 18.9L21 21M9 21l2.1-2.1M18.9 11.1L21 9" stroke="#004976" strokeWidth="2" />
          </Tool>
        </span>
      </div>

      <div className="xp-body">
        <label className="xp-mark">
          <input type="checkbox" checked={marked} onChange={(e) => setMarked(e.target.checked)} />
          <Flag className="h-[14px] w-[13px]" />
          Mark Question
        </label>

        <p className="xp-stem">
          A 42-year-old woman comes to the office because of a 3-month history of numbness and tingling of the
          right hand that wake her from sleep. The symptoms involve the thumb, index finger, and middle finger
          and improve when she shakes her hand. She has hypothyroidism treated with levothyroxine. Physical
          examination shows{' '}
          <span className="xp-hl">decreased sensation to light touch over the palmar surface of the first three digits</span>{' '}
          of the right hand. Tapping over the palmar aspect of the wrist reproduces the tingling. Further
          examination is most likely to show weakness of which of the following muscles?
        </p>

        <fieldset className="xp-options">
          <legend className="sr-only">Sample question: choose one answer</legend>
          {OPTIONS.map(([letter, text]) => {
            const isStruck = answer.struck.includes(letter);
            return (
              <div key={letter} className="xp-option" data-struck={isStruck}>
                <label>
                  {/* Never switched off: on the exam a struck-out answer can
                      still be chosen, and choosing it removes the strikeout. */}
                  <input
                    type="radio"
                    name="xp-answer"
                    checked={answer.chosen === letter}
                    onChange={() => setAnswer((a) => chooseAnswer(a, letter))}
                  />
                  <span className="xp-text">{letter}. {text}</span>
                </label>
                <button
                  type="button"
                  className="xp-strike"
                  aria-pressed={isStruck}
                  aria-label={`Strike out option ${letter}`}
                  onClick={() => setAnswer((a) => toggleStrikeout(a, letter))}
                >
                  ab
                </button>
              </div>
            );
          })}
        </fieldset>

        <div aria-hidden="true">
          <span className="xp-proceed">Proceed to Next Item</span>
        </div>
      </div>

      <div className="xp-foot" aria-hidden="true">
        <span className={daySeconds === undefined ? 'xp-box' : 'xp-box xp-two'}>
          Block Time Remaining: <span className="xp-clock" suppressHydrationWarning>{clock(seconds)}</span>
          {daySeconds !== undefined && (
            <>
              <br />
              Day Time Remaining:{' '}
              <span className="xp-clock" suppressHydrationWarning>
                {clock(Math.max(0, daySeconds - (blockSeconds - seconds)))}
              </span>
            </>
          )}
        </span>
        <span className="xp-wide xp-tool">
          <svg viewBox="0 0 30 30" aria-hidden="true">
            <rect x="8" y="14" width="14" height="11" rx="2" fill="#fff" />
            <path d="M11 14v-3.5a4 4 0 0 1 8 0V14" fill="none" stroke="#fff" strokeWidth="2.2" />
          </svg>
          Lock
        </span>
        <span className="xp-tool">
          <svg viewBox="0 0 30 30" aria-hidden="true">
            <circle cx="15" cy="15" r="10" fill="#e0001a" />
            <path d="M11 11l8 8M19 11l-8 8" stroke="#3a0008" strokeWidth="2.2" />
          </svg>
          End Block
        </span>
      </div>
    </div>
  );
}
