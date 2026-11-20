// What a link into the exam may ask of its start screen.
//
// /exam answers with a redirect to the exam's page (app/exam/[[...path]]/route.ts),
// and the exam's own script reads the address it lands on (js/app.js). Two
// settings are carried across that redirect:
//
//   ?size=10      one of the four block sizes: the start screen opens with
//                 Study Mode first and that size chosen
//   ?start=study  a study block, size not said: Study Mode first, at the size
//                 last used
//
// The dashboard's ten-question action uses both settings together. A direct
// visit still opens setup. Only actual activation also sets a one-time intent
// in sessionStorage for the authenticated exam shell in this tab.

const SIZE = /^(10|20|30|40)$/;

export function launchQuery(params: URLSearchParams): string {
  const size = params.get('size');
  if (size === '10' && params.get('start') === 'study') return '?size=10&start=study';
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
  quickStudy: '/exam/index.html?size=10&start=study',
} as const;
