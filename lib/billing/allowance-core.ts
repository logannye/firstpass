import { WEEK_MS, WEEKLY_QUESTION_LIMIT } from './terms.ts';

export type StudyAllowanceBlock = {
  size: number;
  started_at: string;
  mode: 'study' | 'exam';
};

export type WeeklyAllowance =
  | { allowed: true; served: number; left: number }
  | { allowed: false; served: number; left: 0; retryAt: string };

// Count questions handed out, including abandoned blocks. The allowance is a
// threshold: a block started below it is served whole. A day already underway
// is unrelated to this allowance and is always allowed to finish.
export function weeklyAllowance(
  blocks: StudyAllowanceBlock[],
  now: number,
  limit: number = WEEKLY_QUESTION_LIMIT,
): WeeklyAllowance {
  if (!Number.isFinite(now)) throw new Error('invalid allowance time');
  if (!Number.isSafeInteger(limit) || limit <= 0) throw new Error('invalid allowance limit');
  const cutoff = now - WEEK_MS;
  const recent = blocks.filter((block) => block.mode === 'study').map((block) => {
    if (!Number.isSafeInteger(block.size) || block.size <= 0) throw new Error('invalid block size');
    return { size: block.size, at: Date.parse(block.started_at) };
  }).filter((block) => Number.isFinite(block.at) && block.at > cutoff && block.at <= now)
    .sort((a, b) => a.at - b.at);
  const served = recent.reduce((sum, block) => sum + block.size, 0);
  if (!Number.isSafeInteger(served)) throw new Error('invalid served size');
  if (served < limit) return { allowed: true, served, left: limit - served };
  let remaining = served;
  for (const block of recent) {
    remaining -= block.size;
    if (remaining < limit) {
      return { allowed: false, served, left: 0, retryAt: new Date(block.at + WEEK_MS).toISOString() };
    }
  }
  throw new Error('allowance cannot resolve its retry time');
}
