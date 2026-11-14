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
export function questionHash(q: any): string {
  if (typeof q?.id !== 'string' || typeof q.stem !== 'string' || typeof q.answer !== 'string' || !Array.isArray(q.options)) throw new Error('invalid question revision');
  return createHash('sha256').update(JSON.stringify(canonical({
    id: q.id, stem: q.stem, answer: q.answer, options: q.options,
    stemBlocks: q.stemBlocks ?? q.stem_blocks ?? null,
    optionHeaders: q.optionHeaders ?? q.option_headers ?? null, media: q.media ?? null,
  }))).digest('hex');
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

export function approvedExplanation(row: any): string | null {
  if (!validApproval(row?.explanation)) return null;
  try { return row.explanation.questionHash === questionHash(row) ? row.explanation.text : null; }
  catch { return null; }
}
