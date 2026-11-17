// What a link into the exam may ask of its start screen.
//
// /exam answers with a redirect to the exam's page (app/exam/[[...path]]/route.ts),
// and the exam's own script reads the address it lands on (js/app.js). Two
// things are carried across that redirect, and nothing else:
//
//   ?size=10      one of the four block sizes: the start screen opens with
//                 Study Mode first and that size chosen
//   ?start=study  a study block, size not said: Study Mode first, at the size
//                 last used
//
// Neither starts anything. The start screen is where a block is begun.

const SIZE = /^(10|20|30|40)$/;

export function launchQuery(params: URLSearchParams): string {
  const size = params.get('size');
  if (size !== null && SIZE.test(size)) return `?size=${size}`;
  if (params.get('start') === 'study') return '?start=study';
  return '';
}

// The dashboard's ways in. Each is an address launchQuery carries whole.
export const EXAM_LINKS = {
  // Exam Mode first: a full exam day, or an exam day already running.
  day: '/exam',
  // Study Mode first.
  study: '/exam?start=study',
  // A new account's first block: Study Mode first, ten questions chosen.
  firstBlock: '/exam?size=10',
} as const;
