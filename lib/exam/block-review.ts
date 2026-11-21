// Reading what one finished study block's review is made of. The rules are
// in block-review-core.ts. This file decides only which rows are read, and
// whose.
//
// Like review.ts, it is given the service client, which can read every
// account's rows and the answer key. So:
//   - the caller has already asked the sign-in service who this is;
//   - the block is read by its id AND that student's id, and nothing else is
//     read until it has been found;
//   - answers, records and questions are read only for that one block.
//
// What it returns holds the key and the explanations, which is why it is
// given for a finished block only: a block that is still open, an exam
// block (its day has its own pages and its own rules about when), a block
// that was abandoned and a block of another account are all "no such block".
// test/web/block-review.test.mjs holds that against the real database.
//
// Design: docs/superpowers/specs/2026-11-15-student-analytics-design.md.
import { pageOf } from './report';
import { REPORTS_START, inPieces, readAll } from './report-core';
import { approvedExplanation, approvedParts, publicQuestionHash } from './explanations';
import { missedReviewState } from './missed-review';
import { savedReasoning } from './study-reasoning';
import { reviewOptionLabels } from './review-option-labels';
import { reviewDistinction } from './review-findings';
import { buildBlockReview, type BlockReview, type ReviewItem } from './block-review-core';

type Db = any;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function loadBlockReview(db: Db, userId: string, blockId: string): Promise<BlockReview | null> {
  if (!UUID.test(blockId)) return null;
  const { data: block, error } = await db
    .from('blocks')
    .select('id, mode, status, size, item_ids, started_at, ended_at, missed_review')
    .eq('id', blockId)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  if (!block || block.mode !== 'study' || block.status !== 'ended') return null;
  // The dashboard's rule 10: a block from before reports began is not shown.
  if (Date.parse(block.started_at) < Date.parse(REPORTS_START)) return null;

  const itemIds: string[] = block.item_ids ?? [];
  const [rows, responses, activity] = await Promise.all([
    // The columns review.ts reads: the check on an explanation needs them.
    // And the question's system and disciplines, which the page names.
    inPieces<any>([...new Set(itemIds)], 200, (piece) => readAll<any>((from, to) => pageOf(db
      .from('items')
      .select('id, answer, options, stem, stem_blocks, option_headers, media, explanation, system, disciplines', { count: 'exact' })
      .in('id', piece)
      .order('id')
      .range(from, to)))),
    readAll<any>((from, to) => pageOf(db
      .from('responses')
      .select('item_id, chosen, marked, study_check, study_reasoning', { count: 'exact' })
      .eq('block_id', block.id)
      .order('item_id')
      .range(from, to))),
    readAll<any>((from, to) => pageOf(db
      .from('block_item_activity')
      .select('item_id, seconds_open, answers', { count: 'exact' })
      .eq('block_id', block.id)
      .order('item_id')
      .range(from, to))),
  ]);

  const checks = new Map(responses.map(row => [row.item_id, row.study_check]));
  const items = rows.map((row): ReviewItem => {
    const checked = checks.get(row.id);
    if (checked) {
      return { ...checked.question, answer: checked.feedback.answer, explanation: checked.text,
        parts: checked.parts, system: row.system, disciplines: row.disciplines };
    }
    return {
      id: row.id, answer: row.answer, stem: typeof row.stem === 'string' ? row.stem : '',
      options: Array.isArray(row.options) ? row.options : [], stemBlocks: row.stem_blocks,
      optionHeaders: row.option_headers, media: row.media, explanation: approvedExplanation(row),
      parts: approvedParts(row), system: row.system, disciplines: row.disciplines,
    };
  });

  const displayed = new Map(items.map(item => [item.id, item]));
  const review = buildBlockReview({
    // A block the server closed without a stamp ended, as far as anyone can
    // say, when it began: the dashboard's list says the same (rule 5).
    block: {
      item_ids: itemIds, size: Number(block.size),
      started_at: block.started_at, ended_at: block.ended_at ?? block.started_at,
    },
    items: items.map(item => ({ ...item, reviewLabels: reviewOptionLabels(item) })),
    responses: responses.map(row => {
      const item = displayed.get(row.item_id);
      const reasoning = row.study_reasoning && item ? savedReasoning(row.study_reasoning, publicQuestionHash(item)) : undefined;
      return { item_id: row.item_id, chosen: row.chosen ?? null, marked: !!row.marked, reasoning };
    }),
    activity: activity.map((row) => ({
      item_id: row.item_id,
      seconds_open: Number(row.seconds_open),
      answers: Array.isArray(row.answers) ? row.answers : [],
    })),
  }, reviewDistinction);
  return { ...review, missedReview: missedReviewState(block.missed_review) };
}
