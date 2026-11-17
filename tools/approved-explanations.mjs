// Validation only: no database, provider or content generation. Import the
// owner's reviewed text through seed-items after this check passes.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { questionHash, validApproval, validParts, textOf } from '../lib/exam/explanations.ts';
import { loadBank } from './right-answers.mjs';

export const MANIFEST = new URL('../data/approved-explanations.json', import.meta.url);
export function loadExplanations(file = MANIFEST) { return JSON.parse(readFileSync(file, 'utf8')); }
export function validateManifest(bank, manifest, requireComplete = false) {
  if (manifest?.version !== 1 || !Array.isArray(manifest.explanations)) throw Error('invalid explanation manifest');
  const questions = new Map(bank.map(q => [q.id, q])), approved = new Map();
  for (const entry of manifest.explanations) {
    const question = questions.get(entry?.id);
    if (!question || approved.has(entry.id) || !validApproval(entry) || entry.questionHash !== questionHash(question)) throw Error(`unapproved or mismatched explanation: ${entry?.id ?? 'unknown'}`);
    // An entry in parts (docs/APPROVED_EXPLANATIONS.md): the parts are this
    // question's, and the text is the one written from them.
    const inParts = entry.parts !== undefined;
    if (inParts && !(validParts(entry.parts, question) && entry.text === textOf(entry.parts, question))) throw Error(`explanation parts do not fit the question: ${entry.id}`);
    const { status, questionHash: hash, text, reviewedBy, reviewedAt, source } = entry;
    approved.set(entry.id, { status, questionHash: hash, text, ...(inParts ? { parts: entry.parts } : {}), reviewedBy, reviewedAt, source });
  }
  if (requireComplete && approved.size !== questions.size) throw Error(`approved explanations missing for ${questions.size - approved.size} questions`);
  return approved;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    if (process.argv.slice(2).some(arg => arg !== '--require-complete') || process.argv.length > 3) throw Error('Usage: node tools/approved-explanations.mjs [--require-complete]');
    const bank = loadBank(), approved = validateManifest(bank, loadExplanations());
    console.log(JSON.stringify({ questions: bank.length, approved: approved.size, missing: bank.length - approved.size, complete: approved.size === bank.length }));
    if (process.argv.includes('--require-complete') && approved.size !== bank.length) throw Error(`approved explanations missing for ${bank.length - approved.size} questions`);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
