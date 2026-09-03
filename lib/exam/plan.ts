import { createRequire } from 'node:module';
import { join } from 'node:path';
import { loadSpec } from './spec';

// js/blockplan.js runs here UNMODIFIED — the same file the browser used to
// load and the same file test/unit/blockplan.test.mjs gates. That is the whole
// point: 191 unit tests now cover production code rather than a copy.
const require = createRequire(join(process.cwd(), 'noop.js'));
const blockplan = require(join(process.cwd(), 'js/blockplan.js'));

export const EXAM_BLOCK_COUNT = 14;
export const EXAM_BLOCK_SIZE = 20;
export const EXAM_BLOCK_SECONDS = 30 * 60;

export function planBlock(bank: any[], size: number): any[] {
  return blockplan.plan(bank, size, loadSpec());
}

export function blockSeconds(size: number): number {
  return blockplan.blockSeconds(size);
}

// Exam Mode is deliberately not caller-configurable. Study Mode can retain its
// 10/20/30/40-item choices, while an exam-day session always asks the planner
// for the current post-May-2026 maximum of 20 items on a 30-minute clock.
export function planExamBlock(bank: any[]): any[] {
  return planBlock(bank, EXAM_BLOCK_SIZE);
}
