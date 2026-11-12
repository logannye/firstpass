// One way to spend a Step 1 test day, as /step-1-test-day shows it: a short
// break after every second block and a longer one in the middle.
//
// The plan is steps and their lengths, and the times in the table are added
// up from them, so a time cannot be typed wrong. test/unit/guides.test.mjs
// holds the plan to the exam day firstpass runs (lib/exam/session-core.js):
// every block, all of the break time, the tutorial, and eight hours exactly.
export type DayStep =
  | { kind: 'tutorial'; minutes: number }
  | { kind: 'blocks'; count: number }
  | { kind: 'break'; minutes: number };

export const BLOCK_MINUTES = 30;

export const DAY_PLAN: readonly DayStep[] = [
  { kind: 'tutorial', minutes: 5 },
  { kind: 'blocks', count: 2 },
  { kind: 'break', minutes: 5 },
  { kind: 'blocks', count: 2 },
  { kind: 'break', minutes: 5 },
  { kind: 'blocks', count: 2 },
  { kind: 'break', minutes: 5 },
  { kind: 'blocks', count: 1 },
  { kind: 'break', minutes: 25 },
  { kind: 'blocks', count: 2 },
  { kind: 'break', minutes: 5 },
  { kind: 'blocks', count: 2 },
  { kind: 'break', minutes: 5 },
  { kind: 'blocks', count: 2 },
  { kind: 'break', minutes: 5 },
  { kind: 'blocks', count: 1 },
];

export type DayRow = {
  kind: DayStep['kind'] | 'end';
  // Hours and minutes into the day at which the step starts, as "3:20".
  start: string;
  what: string;
  // How long the step lasts, in words. Empty on the last row.
  length: string;
  minutes: number;
};

const clock = (minutes: number) => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;

const inWords = (minutes: number) =>
  minutes % 60 === 0 ? `${minutes / 60} hour${minutes === 60 ? '' : 's'}` : `${minutes} minutes`;

// A break this long or longer is the one to eat in.
const LONG_BREAK_MINUTES = 20;

export function dayRows(plan: readonly DayStep[] = DAY_PLAN): DayRow[] {
  const rows: DayRow[] = [];
  let at = 0;
  let block = 1;
  for (const step of plan) {
    const minutes = step.kind === 'blocks' ? step.count * BLOCK_MINUTES : step.minutes;
    let what: string;
    if (step.kind === 'tutorial') {
      what = 'Tutorial, optional';
    } else if (step.kind === 'break') {
      what = minutes >= LONG_BREAK_MINUTES ? 'Long break' : 'Break';
    } else {
      const last = block + step.count - 1;
      what = step.count === 1 ? `Block ${block}` : step.count === 2 ? `Blocks ${block} and ${last}` : `Blocks ${block} to ${last}`;
      block = last + 1;
    }
    rows.push({ kind: step.kind, start: clock(at), what, length: inWords(minutes), minutes });
    at += minutes;
  }
  rows.push({ kind: 'end', start: clock(at), what: 'The day ends', length: '', minutes: 0 });
  return rows;
}
