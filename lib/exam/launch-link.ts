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
// The dashboard's ten-question actions use both settings together. A report
// row adds its system or discipline. A direct visit still opens setup.
// Only actual activation also sets a one-time intent
// in sessionStorage for the authenticated exam shell in this tab.

const SIZE = /^(10|20|30|40)$/;

export function launchQuery(params: URLSearchParams): string {
  const size = params.get('size');
  if (size === '10' && params.get('start') === 'study') {
    const query = new URLSearchParams({ size, start: 'study' });
    // Carry only these fields. The shell validates the key, including rejecting
    // duplicate or ambiguous topics instead of silently broadening practice.
    for (const field of ['system', 'discipline']) {
      for (const key of params.getAll(field)) query.append(field, key);
    }
    return '?' + query.toString();
  }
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

export function reportPracticeHref(kind: 'system' | 'discipline', key: string): string {
  return EXAM_LINKS.quickStudy + '&' + new URLSearchParams({ [kind]: key }).toString();
}
