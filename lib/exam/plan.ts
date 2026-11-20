import { createRequire } from 'node:module';
import { join } from 'node:path';
import { loadSpec } from './spec';
import { hasShownExplanation } from './explanations';
import reference from '../../reference/step1-specifications.json' with { type: 'json' };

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

// The published discipline ranges. data/step1-spec.js, the copy the browser is
// sent, deliberately has none (tools/gen-spec.mjs says why), and nothing under
// reference/ is ever served. The planner runs only here, so the table is read
// here, the way lib/exam/report-labels.ts reads its names. The table's notes
// about itself are under keys that start with "_".
function disciplineRanges(): Record<string, { min: number; max: number }> {
  return Object.fromEntries(
    Object.entries(reference.disciplines)
      .filter(([key]) => !key.startsWith('_'))
      .map(([key, row]) => {
        const { min, max } = row as { min: number; max: number };
        return [key, { min, max }];
      }),
  );
}

// The questions a study block may deal: those whose explanation the review
// page would show. Logan decided on 2026-11-17 that a question is used in a
// study block only once it has an explanation, so that every question of a
// finished block can be studied afterwards. The test is the review page's own
// (lib/exam/explanations.ts), so a question with a draft, a damaged record, or
// an explanation reviewed against an earlier wording is left out. The exam day
// is not narrowed: it needs 280 questions and deals from the whole bank.
// Design: docs/superpowers/specs/2026-11-17-study-blocks-explained-only-design.md.
export function studyBank(bank: any[]): any[] {
  return bank.filter(hasShownExplanation);
}

// A Study Mode block. `bank` is every live question as stored, explanation
// included; only those in studyBank() are dealt. `history` is the item ids of
// every block this student has already been given, oldest first
// (lib/exam/history.ts): the planner gives questions not yet met before any
// repeat, and carries each block's rounding into the next. See "A study
// block, planned for one student" in js/blockplan.js.
export function planBlock(bank: any[], size: number, history: string[][] = []): any[] {
  return planEligibleStudyBlock(studyBank(bank), size, history);
}

// The same allocator accepts the compact metadata once the database roster's
// verdict has been established with hasShownExplanation.
export function planEligibleStudyBlock(bank: any[], size: number, history: string[][]): any[] {
  return blockplan.planStudyBlock(bank, history, size, { ...loadSpec(), disciplines: disciplineRanges() });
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
