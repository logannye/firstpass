// How the exam-day report says a length of time, a run of block numbers and
// a count. Plain functions, so test/unit/report-words.test.mjs can hold them.
import type { Tally } from './report-core';

// A block's clock, as the exam screen shows it: minutes and seconds.
export function clockWords(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

// A break, a tutorial, a day: hours and whole minutes. Under a minute is
// said as that, because "0 min" beside a break that was taken reads as none.
export function spanWords(ms: number): string {
  if (ms <= 0) return 'none';
  if (ms < 60_000) return 'under 1 min';
  const minutes = Math.round(ms / 60_000);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

// [3, 6, 7, 8, 9] is "3 and 6 to 9". A run of two is said as two numbers.
export function blockNumbers(numbers: number[]): string {
  const parts: string[] = [];
  for (let i = 0; i < numbers.length; i += 1) {
    let j = i;
    while (j + 1 < numbers.length && numbers[j + 1] === numbers[j] + 1) j += 1;
    if (j - i >= 2) {
      parts.push(`${numbers[i]} to ${numbers[j]}`);
      i = j;
    } else {
      parts.push(String(numbers[i]));
    }
  }
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

// A percent is never printed without the two counts it came from.
export function tallyWords(t: Tally): string {
  const counts = `${t.correct} of ${t.given}`;
  return t.percent === null ? counts : `${counts} (${t.percent}%)`;
}
