// How many questions one account may draw in any 24 hours.
//
// A block hands its questions to the browser the moment it is created, so an
// account that creates and abandons blocks in a loop collects the bank
// without sitting anything. This puts a ceiling on that. It is a ceiling on
// speed and not a wall: a patient script still gets there over days, and an
// answer is only ever returned for a block that was ended.
//
// The number is set where no person reaches it. A full exam day is 280
// questions; 600 is fifteen hours of timed work at the exam's own pace.
//
// Where it is checked: starting a study block, and starting an exam day. NOT
// at each block inside an exam day. A day that was allowed to start is
// allowed to finish, so the most an account can be served in a window is the
// limit plus one exam day.
export const DAILY_QUESTION_LIMIT = 600;
export const WINDOW_MS = 24 * 60 * 60 * 1000;

export type ServedBlock = { size: number; started_at: string };

export type Allowance =
  | { allowed: true; served: number }
  | { allowed: false; served: number; retryAt: string };

// Pure, so the arithmetic can be tested without a database. `blocks` may
// include rows older than the window; they are ignored.
export function dailyAllowance(
  blocks: ServedBlock[],
  now: number,
  limit: number = DAILY_QUESTION_LIMIT,
): Allowance {
  const cutoff = now - WINDOW_MS;
  const recent = blocks
    .map((b) => ({ size: b.size, at: Date.parse(b.started_at) }))
    .filter((b) => Number.isFinite(b.at) && b.at > cutoff)
    .sort((a, b) => a.at - b.at);
  const served = recent.reduce((sum, b) => sum + b.size, 0);
  if (served < limit) return { allowed: true, served };

  // The window slides: the account is under the limit again once enough of
  // its oldest blocks are more than 24 hours old.
  let remaining = served;
  for (const b of recent) {
    remaining -= b.size;
    if (remaining < limit) {
      return { allowed: false, served, retryAt: new Date(b.at + WINDOW_MS).toISOString() };
    }
  }
  // Unreachable while limit > 0: removing every block leaves 0 < limit.
  return { allowed: false, served, retryAt: new Date(now + WINDOW_MS).toISOString() };
}

// Reads what the account was served in the window. Every block counts,
// whatever became of it: ended, abandoned or still active, study or exam.
export async function allowanceFor(db: any, userId: string, now: number = Date.now()): Promise<Allowance> {
  const { data, error } = await db
    .from('blocks')
    .select('size, started_at')
    .eq('user_id', userId)
    .gt('started_at', new Date(now - WINDOW_MS).toISOString());
  if (error) throw error;
  return dailyAllowance(data ?? [], now);
}

// The refusal, in one shape for both routes that give it. 429 is "too many
// requests"; Retry-After is the same moment in seconds, for anything that
// reads headers and not bodies.
export function limitRefusal(allowance: Extract<Allowance, { allowed: false }>, now: number = Date.now()) {
  const seconds = Math.max(1, Math.ceil((Date.parse(allowance.retryAt) - now) / 1000));
  return {
    status: 429,
    headers: { 'Retry-After': String(seconds) },
    body: { error: 'daily question limit reached', code: 'daily_limit', limit: DAILY_QUESTION_LIMIT, retryAt: allowance.retryAt },
  };
}
