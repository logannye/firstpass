import { createRequire } from 'node:module';
import { join } from 'node:path';
import { loadSpec } from './spec';

// js/blockplan.js runs here UNMODIFIED — the same file the browser used to
// load and the same file test/unit/blockplan.test.mjs gates. That is the whole
// point: 191 unit tests now cover production code rather than a copy.
const require = createRequire(join(process.cwd(), 'noop.js'));
const blockplan = require(join(process.cwd(), 'js/blockplan.js'));

// The shape of the day is js/blockplan.js's, so the route, the planner and
// test/unit/examday.test.mjs cannot disagree about it.
export const EXAM_BLOCK_COUNT: number = blockplan.EXAM_DAY.blocks;
export const EXAM_BLOCK_SIZE: number = blockplan.EXAM_DAY.blockSize;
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
//
// It is planned as a DAY, not a block: `priorBlocks` is the item ids of every
// block this session has already been served, oldest first, and the planner
// deals the next block out of what the 280-item day still owes each system.
// See "The exam day" in js/blockplan.js for why plan() cannot do this.
export function planExamBlock(bank: any[], priorBlocks: string[][]): any[] {
  return blockplan.planExamBlock(bank, priorBlocks, loadSpec());
}
