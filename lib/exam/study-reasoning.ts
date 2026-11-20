// Private to the owner's Study block. Offsets are UTF-16 offsets in a named
// displayed text leaf. A revision binds the exact public item. The reader
// additionally verifies the quote at its offsets before highlighting it.
import { publicQuestionHash } from './explanations.ts';

export type StudyHighlight = { root: string; start: number; end: number; quote: string };
export type StudyReasoning = { note: string; highlights: StudyHighlight[] };
export type StudyReasoningPatch = { revision: string; note?: string; highlights?: StudyHighlight[] };

const revisionPattern = /^[0-9a-f]{64}$/;
const rootPattern = /^(?:stem:\d{1,5}(?::(?:caption|title|x-axis|y-axis|(?:header|list|label|tick):\d{1,5}|cell:\d{1,5}:\d{1,5}))?|option:[A-Z](?::cell:\d{1,5})?|matrix:header:\d{1,5})$/;
const safeText = (text: unknown, limit: number): text is string =>
  typeof text === 'string' && text.length <= limit && !text.includes('\0') && !/[\uD800-\uDFFF]/u.test(text);

function highlightsOf(value: unknown): StudyHighlight[] | null {
  if (!Array.isArray(value) || value.length > 200) return null;
  let total = 0;
  for (const mark of value) {
    if (!mark || typeof mark !== 'object' || Object.keys(mark).length !== 4 ||
        typeof mark.root !== 'string' || !rootPattern.test(mark.root) ||
        !Number.isSafeInteger(mark.start) || !Number.isSafeInteger(mark.end) ||
        mark.start < 0 || mark.end > 1_000_000 || mark.end <= mark.start ||
        !safeText(mark.quote, 20_000) || mark.quote.length !== mark.end - mark.start) return null;
    total += mark.quote.length;
    if (total > 20_000) return null;
  }
  return value;
}

export function reasoningPatch(value: unknown): StudyReasoningPatch | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const patch = value as Record<string, unknown>;
  if (typeof patch.revision !== 'string' || !revisionPattern.test(patch.revision) ||
      (!Object.hasOwn(patch, 'note') && !Object.hasOwn(patch, 'highlights')) ||
      Object.keys(patch).some(key => !['revision', 'note', 'highlights'].includes(key))) return null;
  const clean: StudyReasoningPatch = { revision: patch.revision };
  if (Object.hasOwn(patch, 'note')) {
    if (!safeText(patch.note, 700)) return null;
    clean.note = patch.note;
  }
  if (Object.hasOwn(patch, 'highlights')) {
    const highlights = highlightsOf(patch.highlights);
    if (highlights === null) return null;
    clean.highlights = highlights;
  }
  return clean;
}

export function savedReasoning(stored: unknown, revision: string): StudyReasoning | undefined {
  if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return undefined;
  const row = stored as Record<string, unknown>;
  const note = safeText(row.note, 700) ? row.note : '';
  const highlights = row.revision === revision ? highlightsOf(row.highlights) ?? [] : [];
  return note.trim() || highlights.length ? { note, highlights } : undefined;
}

export function reasoningRevisions(items: { id: string }[]): Record<string, string> {
  return Object.fromEntries(items.map(item => [item.id, publicQuestionHash(item)]));
}
