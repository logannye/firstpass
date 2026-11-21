import type { BlockQuestion, ReviewDistinction, ReviewItem } from './block-review-core';
import { questionHash } from './explanations.ts';
import { reviewFindings } from './review-findings-data.ts';

export type FindingRecord = {
  questionHash: string;
  assetHash?: string;
  finding: ReviewDistinction['finding'];
  findingsByChoice?: Record<string, ReviewDistinction['finding']>;
  counterfactuals: Record<string, string>;
};

function hasTarget(question: BlockQuestion, target: ReviewDistinction['finding']['target']): boolean {
  if (target.kind === 'phrase') {
    const part = question.parts[target.partIndex];
    if (!Number.isInteger(target.partIndex) || part?.kind !== 'text' || !target.quote.trim()) return false;
    const first = part.text.indexOf(target.quote);
    return first >= 0 && part.text.indexOf(target.quote, first + 1) === -1;
  }
  if (target.kind === 'table') {
    const table = question.parts[target.partIndex];
    if (!Number.isInteger(target.partIndex) || table?.kind !== 'table' ||
        !table.rowHeaders || table.caption !== target.caption) return false;

    const labels = target.rows.map(row => row.label);
    if (!labels.length || new Set(labels).size !== labels.length ||
        !target.columns.length || new Set(target.columns).size !== target.columns.length) return false;
    const columns = target.columns.map(header => table.headers.indexOf(header));
    if (columns.some((column, i) => column < 1 || table.headers.lastIndexOf(target.columns[i]) !== column)) return false;

    return target.rows.every(({ label, values }) => {
      const matches = table.rows.filter(row => row[0] === label);
      return matches.length === 1 && values.length === columns.length &&
        columns.every((column, i) => matches[0][column] === values[i]);
    });
  }
  if (target.kind === 'matrix') {
    const matrix = question.matrix;
    const column = target.columnIndex;
    if (!matrix || !Number.isInteger(column) || column < 0 || column >= matrix.headers.length ||
        !matrix.rows.some(row => row.label === target.rowLabel)) return false;
    if (question.chosen === null || question.correct) return true;
    const chosen = matrix.rows.find(row => row.label === question.chosen);
    const key = matrix.rows.find(row => row.label === question.answer);
    return !!chosen && !!key && (target.rowLabel === key.label || target.rowLabel === chosen.label) &&
      chosen.cells[column].trim() !== key.cells[column].trim();
  }
  const { x, y, width, height } = target.region;
  return Number.isInteger(target.figureIndex) && !!question.figures[target.figureIndex] &&
    [x, y, width, height].every(Number.isFinite) && x >= 0 && y >= 0 &&
    width > 0 && height > 0 && x + width <= 100 && y + height <= 100;
}

export function reviewDistinction(item: ReviewItem, question: BlockQuestion): ReviewDistinction | undefined {
  const record = Object.hasOwn(reviewFindings, item.id) ? reviewFindings[item.id] : undefined;
  if (!record || !question.teaching || record.questionHash !== questionHash(item)) return undefined;
  const choice = question.teaching.given?.label;
  const overrides = record.findingsByChoice;
  const finding = choice && overrides && Object.hasOwn(overrides, choice) ? overrides[choice] : record.finding;
  if (!hasTarget(question, finding.target)) return undefined;
  const counterfactual = choice && Object.hasOwn(record.counterfactuals, choice) ? record.counterfactuals[choice] : null;
  return { finding, counterfactual };
}
