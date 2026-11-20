// All offsets refer to text nodes in a specific part of the original exam
// display. Verify the selected words there, including which occurrence they
// were, before placing a mark in the completed question.
import type { StudyHighlight } from '@/lib/exam/study-reasoning';
type Span = { start: number; end: number };

function rangesFor(text: string, root: string, highlights: StudyHighlight[], breaks: number[] = []): Span[] {
  const saved = highlights.filter(mark => mark.root === root);
  if (!saved.length) return [];
  // An exam <br> contributes zero characters to a Range. The review preserves
  // its line break with a newline, which moves offsets after it by one.
  const excluded = new Set(breaks);
  const positions: number[] = [];
  let source = text;
  if (excluded.size) {
    source = '';
    for (let position = 0; position < text.length; position++) {
      if (excluded.has(position)) continue;
      source += text[position];
      positions.push(position);
    }
  }
  return saved.flatMap(({ start, end, quote }) => {
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start >= end ||
        end > source.length || source.slice(start, end) !== quote) return [];
    return [{ start: positions.length ? positions[start] : start, end: positions.length ? positions[end - 1] + 1 : end }];
  });
}

function paint(text: string, ranges: Span[], finding?: Span) {
  const sorted = ranges.sort((a, b) => a.start - b.start);
  function segment(start: number, end: number) {
    if (!sorted.length) return text.slice(start, end);
    const content = [];
    let at = start;
    for (const range of sorted) {
      const from = Math.max(at, range.start), to = Math.min(end, range.end);
      if (from >= to) continue;
      if (from > at) content.push(text.slice(at, from));
      content.push(<mark key={from} className="student-highlight" title="Your highlight">{text.slice(from, to)}</mark>);
      at = to;
    }
    if (end > at) content.push(text.slice(at, end));
    return content;
  }
  if (!finding) return segment(0, text.length);
  return <>{segment(0, finding.start)}<span data-finding-mark>{segment(finding.start, finding.end)}</span>{segment(finding.end, text.length)}</>;
}

export function reviewText(text: string, root: string, highlights: StudyHighlight[], breaks?: number[]) {
  return paint(text, rangesFor(text, root, highlights, breaks));
}

export function reviewParagraph(text: string, root: string, highlights: StudyHighlight[], plain: boolean,
    breaks: number[] | undefined, finding?: Span) {
  // The exam turns a plain multiline lab paragraph into label/value cells.
  // Review prints its original punctuation, so each cell maps back to the
  // precise substring on its own line, including repeated values in other rows.
  const lines = plain && highlights.length ? text.split('\n') : [];
  const matches = lines.map(line => /^([^:\n]{2,70})(:[ \t]+)(\S.*)$/.exec(line));
  if (matches.length > 1 && matches.every(match => match !== null)) {
    const ranges: Span[] = [];
    let lineStart = 0;
    for (const [row, match] of matches.entries()) {
      const [, label, separator, value] = match;
      for (const [col, cell] of [label, value].entries()) {
        const offset = lineStart + (col ? label.length + separator.length : 0);
        for (const span of rangesFor(cell, root + ':cell:' + row + ':' + col, highlights)) {
          ranges.push({ start: offset + span.start, end: offset + span.end });
        }
      }
      lineStart += lines[row].length + 1;
    }
    return paint(text, ranges, finding);
  }
  const lineBreaks = plain && highlights.length ? Array.from(text.matchAll(/\n/g), match => match.index) : breaks;
  return paint(text, rangesFor(text, root, highlights, lineBreaks), finding);
}
