// Server-side only: revision checks require the private answer and never belong
// in the active-item payload. JSONB key ordering must not change the digest.
import { createHash } from 'node:crypto';

export type ApprovedExplanation = {
  status: 'approved'; questionHash: string; text: string;
  reviewedBy: string; reviewedAt: string; source: string;
};

function canonical(value: any): any {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  return value;
}

// Bind all displayed content, option ordering, the answer key and media
// references. Tags/status do not change what was reviewed. Media bytes must
// retain immutable filenames; changing an exhibit requires a new reference.
function displayedContent(q: any) {
  return {
    id: q.id, stem: q.stem, options: q.options, stemBlocks: q.stemBlocks ?? q.stem_blocks ?? null,
    optionHeaders: q.optionHeaders ?? q.option_headers ?? null, media: q.media ?? null,
  };
}

function digest(value: unknown): string {
  return createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');
}

export function questionHash(q: any): string {
  if (typeof q?.id !== 'string' || typeof q.stem !== 'string' || typeof q.answer !== 'string' || !Array.isArray(q.options)) throw new Error('invalid question revision');
  return digest({ ...displayedContent(q), answer: q.answer });
}

// The pre-submit browser may receive this digest. It includes only fields it
// already sees. Never send questionHash, which would allow testing answer keys.
export function publicQuestionHash(q: any): string {
  return digest(displayedContent(q));
}

function validReviewTimestamp(value: unknown): boolean {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)) return false;
  const timestamp = Date.parse(value);
  const canonicalValue = value.includes('.') ? value : value.replace('Z', '.000Z');
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString() === canonicalValue;
}

export function validApproval(value: any): value is ApprovedExplanation {
  return value?.status === 'approved' && /^[a-f0-9]{64}$/.test(value.questionHash ?? '') &&
    typeof value.text === 'string' && value.text.trim().length > 0 && value.text.length <= 20000 &&
    ['reviewedBy', 'source'].every(key => typeof value[key] === 'string' && value[key].trim().length > 0 && value[key].length <= 500) &&
    validReviewTimestamp(value.reviewedAt);
}

// An explanation in parts, in the order a student is shown them: the point
// of the question, why the answer they gave is wrong, why the key is right,
// the other options. `wrong` has one entry for every option that is not the
// key, by its letter: the options are never reordered for a student, and the
// hash above binds their order. Each part is one paragraph of plain words.
// Design: docs/superpowers/specs/2026-11-17-explanations-in-parts-design.md.
export type ExplanationParts = { point: string; right: string; wrong: Record<string, string> };

const PART_LIMIT = 2000;
const paragraph = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= PART_LIMIT && !/\n\s*\n/.test(value);
const sameKeys = (value: object, keys: string[]) =>
  JSON.stringify(Object.keys(value).sort()) === JSON.stringify([...keys].sort());

// Whether the parts are those of this question: nothing but a point, a
// reason for the key and a reason against every other option.
export function validParts(parts: any, q: any): parts is ExplanationParts {
  if (!parts || typeof parts !== 'object' || Array.isArray(parts) || !sameKeys(parts, ['point', 'right', 'wrong'])) return false;
  if (!Array.isArray(q?.options) || typeof q.answer !== 'string') return false;
  const labels: unknown[] = q.options.map((option: any) => option?.label);
  if (!labels.every((label) => typeof label === 'string') || !labels.includes(q.answer)) return false;
  const { wrong } = parts;
  if (!wrong || typeof wrong !== 'object' || Array.isArray(wrong)) return false;
  return paragraph(parts.point) && paragraph(parts.right) &&
    sameKeys(wrong, (labels as string[]).filter((label) => label !== q.answer)) && Object.values(wrong).every(paragraph);
}

// The parts as plain text, for the places that print an explanation whole
// (the exam-day review). A record in parts stores this beside them, and is
// shown only while the two agree.
export function textOf(parts: ExplanationParts, q: any): string {
  return [
    parts.point,
    `Why ${q.answer} is correct: ${parts.right}`,
    ...q.options.filter((option: any) => option.label !== q.answer)
      .map((option: any) => `Why ${option.label} is not correct: ${parts.wrong[option.label]}`),
  ].join('\n\n');
}

// What a row's explanation shows: nothing unless it is approved and the
// question is still the one that was reviewed. A record that carries parts
// shows nothing unless they fit the question and its text is theirs: half
// of a damaged record would be worse than none.
function approved(row: any): { text: string; parts: ExplanationParts | null } | null {
  const stored = row?.explanation;
  if (!validApproval(stored)) return null;
  try {
    if (stored.questionHash !== questionHash(row)) return null;
    const parts = (stored as any).parts;
    if (parts === undefined) return { text: stored.text, parts: null };
    return validParts(parts, row) && stored.text === textOf(parts, row) ? { text: stored.text, parts } : null;
  } catch { return null; }
}

export function approvedExplanation(row: any): string | null { return approved(row)?.text ?? null; }
// Whether a stored question has an explanation a student would be shown.
// The study-block planner asks this of every question (lib/exam/plan.ts), so
// it is the same judgment the review page makes, and never a second one.
export function hasShownExplanation(row: any): boolean { return approved(row) !== null; }
export function approvedParts(row: any): ExplanationParts | null { return approved(row)?.parts ?? null; }

// What the end of a study block prints under a question: the point, when the
// explanation is in parts (the rest is read on the block's review page), and
// all of it otherwise.
export function approvedPoint(row: any): string | null {
  const shown = approved(row);
  return shown ? shown.parts?.point ?? shown.text : null;
}
