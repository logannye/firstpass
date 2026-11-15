// Private completed-day answers. Keep separate from the totals-only report.
// Authenticate first at the page; scope the parent and every block to its owner
// before reading responses, keys or explanations. Never expose a running day.
import { upToDate, pageOf } from './report';
import { readAll, inPieces, REPORTS_START, isOver } from './report-core';
import { approvedExplanation } from './explanations';

export type ReviewQuestion = { number: number; chosen: string | null; chosenText: string | null;
  answer: string; answerText: string; explanation: string | null };
export type ExamReview = { startedAt: string; blocks: { number: number; questions: ReviewQuestion[] }[] };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const option = (row: any, label: string | null) => row.options?.find((o: any) => o.label === label)?.text;

export async function loadExamReview(db: any, userId: string, dayId: string, now = Date.now()): Promise<ExamReview | null> {
  if (!UUID.test(dayId)) return null;
  const { data, error } = await db.from('exam_sessions').select('*').eq('id', dayId).eq('user_id', userId).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const day = await upToDate(db, data, now);
  if (!isOver(day) || Date.parse(day.started_at) < Date.parse(REPORTS_START)) return null;
  const blocks = await readAll<any>((from, to) => pageOf(db.from('blocks')
    .select('id, block_index, item_ids', { count: 'exact' }).eq('user_id', userId)
    .eq('exam_session_id', dayId).eq('status', 'ended').order('block_index').range(from, to)));
  if (!blocks.length) return null;
  const ids = [...new Set<string>(blocks.flatMap(b => b.item_ids))];
  const [items, responses] = await Promise.all([
    inPieces<any>(ids, 200, piece => readAll<any>((from, to) => pageOf(db.from('items')
      .select('id, answer, options, stem, stem_blocks, option_headers, media, explanation', { count: 'exact' })
      .in('id', piece).order('id').range(from, to)))),
    inPieces<any>(blocks.map(b => b.id), 50, piece => readAll<any>((from, to) => pageOf(db.from('responses')
      .select('block_id, item_id, chosen', { count: 'exact' }).in('block_id', piece)
      .order('block_id').order('item_id').range(from, to)))),
  ]);
  const byId = new Map(items.map(row => [row.id, row]));
  if (ids.some(id => !byId.has(id) || typeof option(byId.get(id), byId.get(id).answer) !== 'string')) throw new Error('review key is incomplete');
  const chosen = new Map(responses.map(row => [`${row.block_id}/${row.item_id}`, row.chosen]));
  return { startedAt: day.started_at, blocks: blocks.sort((a,b) => a.block_index-b.block_index).map(block => ({
    number: block.block_index + 1,
    questions: block.item_ids.map((id: string, index: number) => {
      const row = byId.get(id), answer = chosen.get(`${block.id}/${id}`) ?? null;
      return { number: index + 1, chosen: answer, chosenText: option(row, answer) ?? null,
        answer: row.answer, answerText: option(row, row.answer), explanation: approvedExplanation(row) };
    }),
  })) };
}
