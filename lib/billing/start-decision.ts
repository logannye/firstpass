import { WEEKLY_QUESTION_LIMIT } from './terms.ts';
import type { WeeklyAllowance } from './allowance-core.ts';

type Decision = { allowed: true } | {
  allowed: false; status: number; headers: Record<string, string>; body: Record<string, string | number>;
};

export function startDecision(input: {
  live: boolean; offersLive?: boolean; mode: 'study' | 'exam'; full: boolean; resuming: boolean;
  weekly?: WeeklyAllowance; now?: number;
}): Decision {
  if (!input.live || input.resuming || input.full) return { allowed: true as const };
  if (input.mode === 'exam') {
    return { allowed: false as const, status: 402, headers: {},
      body: { error: 'full access needed', code: 'plan', ...(input.offersLive === false ? {} : { pricing: '/pricing' }) } };
  }
  if (!input.weekly) throw new Error('study allowance was not checked');
  if (input.weekly && !input.weekly.allowed) {
    const retryAt = input.weekly.retryAt;
    return { allowed: false as const, status: 429,
      headers: { 'Retry-After': String(Math.max(1, Math.ceil((Date.parse(retryAt) - (input.now ?? Date.now())) / 1000))) },
      // `pricing` tells the launcher that full access is on sale, as it does
      // for an exam day above. Here it is said only when the caller knows.
      body: { error: 'weekly allowance used', code: 'weekly_allowance', limit: WEEKLY_QUESTION_LIMIT, retryAt,
        ...(input.offersLive === true ? { pricing: '/pricing' } : {}) } };
  }
  return { allowed: true as const };
}
