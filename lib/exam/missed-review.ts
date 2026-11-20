// The number follows the original block. Its filtered ordinal can change if
// an editor corrects an answer, so never use that ordinal as the bookmark.
export type MissedReviewState = {
  question: number;
  finished: boolean;
  version: number;
  updatedAt: string;
};

type MissedReviewUpdate = {
  question: number;
  finished: boolean;
  version: number;
  writer?: string;
  sequence?: number;
};

const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function integer(value: unknown, min: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min;
}

function fields(value: unknown): value is { question: number; finished: boolean; version: number } & Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return integer(row.question, 1) && row.question <= 40 &&
    typeof row.finished === 'boolean' && integer(row.version, 0);
}

export function missedReviewState(value: unknown): MissedReviewState | null {
  if (!fields(value) || !value.version || typeof value.updatedAt !== 'string' ||
      !timestamp.test(value.updatedAt) || !Number.isFinite(Date.parse(value.updatedAt))) return null;
  // The ordering identifiers are internal to the write protocol.
  const { question, finished, version, updatedAt } = value;
  return { question, finished, version, updatedAt };
}

export function missedReviewUpdate(value: unknown): MissedReviewUpdate | null {
  if (!fields(value) || Object.keys(value).some(key =>
    !['question', 'finished', 'version', 'writer', 'sequence'].includes(key))) return null;
  const { question, finished, version, writer, sequence } = value;
  if (!Object.hasOwn(value, 'writer') && !Object.hasOwn(value, 'sequence')) return { question, finished, version };
  if (typeof writer !== 'string' || !uuid.test(writer) || !integer(sequence, 1)) return null;
  return { question, finished, version, writer, sequence };
}
