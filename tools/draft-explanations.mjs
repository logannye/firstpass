// Draft explanations: written, and read by no one yet. They live in
// data/draft-explanations.json, apart from the manifest of approved ones
// (data/approved-explanations.json), and nothing reads that file but this
// tool: it is not seeded and it is not a file the site serves.
//
// A draft is the parts of one question's explanation (lib/exam/explanations.ts)
// and, for every statement of fact in them, the page of the book it was
// checked on. Wherever a page is shown it is shown with the book's name
// (the file's `citeAs`): a page number alone names no book. A draft carries
// no approval. `approve` moves drafts into the manifest, and is given the
// reviewer's name, the time of the review and its source: it writes none of
// them itself (docs/APPROVED_EXPLANATIONS.md).
//
// Run:  node tools/draft-explanations.mjs                 check the drafts, count them
//       node tools/draft-explanations.mjs sheet [file]    write the page the drafts are read on
//       node tools/draft-explanations.mjs approve --reviewed-by <name> --reviewed-at <UTC time>
//            --source <the review's reference> <id> [<id> ...]
import { readFileSync, writeFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { questionHash, validApproval, validParts, textOf } from '../lib/exam/explanations.ts';
import { stemPartsOf } from '../lib/exam/block-review-core.ts';
import { loadBank } from './right-answers.mjs';
import { loadExplanations, validateManifest, MANIFEST } from './approved-explanations.mjs';

export const DRAFTS = new URL('../data/draft-explanations.json', import.meta.url);
export const SHEET = new URL('../explanation-drafts.html', import.meta.url);
// A page is always the page printed in the physical book. This is the last
// one the book has.
export const LAST_BOOK_PAGE = 847;

export function loadDrafts(file = DRAFTS) { return JSON.parse(readFileSync(file, 'utf8')); }

const words = (value) => typeof value === 'string' && value.trim().length > 0 && value.length <= 2000;
const only = (value, keys) => value && typeof value === 'object' && !Array.isArray(value)
  && Object.keys(value).every((key) => keys.includes(key));

// Why a check is not one, or null.
function checkFault(check, parts) {
  if (!only(check, ['part', 'statement', 'page', 'note'])) return 'a check has a field it should not';
  if (!parts.includes(check.part)) return `a check is on "${check.part}", which is not a part of the draft`;
  if (!words(check.statement)) return 'a check has no statement';
  if (check.page === null) return words(check.note) ? null : 'a check has no page and does not say why';
  if (!Number.isInteger(check.page) || check.page < 1 || check.page > LAST_BOOK_PAGE) return `${JSON.stringify(check.page)} is not a page of the book`;
  return check.note === undefined || words(check.note) ? null : 'a check has an empty note';
}

// Every draft against the bank as it is today. Throws on the first that is
// not a draft, naming it; returns them by id.
export function validateDrafts(bank, file, manifest = { version: 1, explanations: [] }) {
  if (file?.version !== 1 || !Array.isArray(file.drafts)) throw Error('invalid file of draft explanations');
  if (!words(file.pagesOf)) throw Error('the file of drafts does not say which book its pages are pages of (pagesOf)');
  // A page number alone names no book: every reference is shown with this.
  if (!words(file.citeAs)) throw Error('the file of drafts does not say what to call that book beside each page (citeAs)');
  const questions = new Map(bank.map((q) => [q.id, q]));
  const approved = new Set((manifest?.explanations ?? []).map((entry) => entry?.id));
  const drafts = new Map();
  for (const draft of file.drafts) {
    const id = draft?.id ?? 'unknown';
    const stop = (why) => { throw Error(`draft explanation ${id}: ${why}`); };
    const question = questions.get(id);
    if (!question) stop('the bank has no such question');
    if (drafts.has(id)) stop('it is in the file twice');
    if (approved.has(id)) stop('the question already has an approved explanation');
    // Nothing of a review rides on a draft: no status, no name, no time.
    if (!only(draft, ['id', 'questionHash', 'parts', 'checks'])) stop('it has a field a draft does not have; a draft carries no approval');
    if (draft.questionHash !== questionHash(question)) stop('the question has changed since the draft was written');
    if (!validParts(draft.parts, question)) stop('its parts are not this question\'s: a point, a reason for the key, and one for every other option');
    const parts = ['point', 'right', ...Object.keys(draft.parts.wrong).map((label) => `wrong.${label}`)];
    if (!Array.isArray(draft.checks)) stop('it has no checks');
    for (const check of draft.checks) { const fault = checkFault(check, parts); if (fault) stop(fault); }
    const unchecked = parts.filter((part) => !draft.checks.some((check) => check.part === part));
    if (unchecked.length) stop(`no check for ${unchecked.join(', ')}`);
    drafts.set(id, draft);
  }
  return drafts;
}

// The drafts named, moved into the manifest as approved entries. The name,
// the time and the source are the review's, given by whoever ran this:
// nothing here supplies one. Returns the two files; changes neither.
export function approveDrafts({ bank, drafts, manifest, ids, reviewedBy, reviewedAt, source }) {
  const known = validateDrafts(bank, drafts, manifest);
  validateManifest(bank, manifest);
  if (!Array.isArray(ids) || !ids.length) throw Error('name the questions whose drafts were read');
  if (new Set(ids).size !== ids.length) throw Error('a question is named twice');
  const questions = new Map(bank.map((q) => [q.id, q]));
  const entries = ids.map((id) => {
    const draft = known.get(id);
    if (!draft) throw Error(`${id} has no draft`);
    const entry = {
      id, status: 'approved', questionHash: draft.questionHash,
      text: textOf(draft.parts, questions.get(id)), parts: draft.parts,
      reviewedBy, reviewedAt, source, pagesOf: drafts.pagesOf, checks: draft.checks,
    };
    if (!validApproval(entry)) throw Error('an approval needs the reviewer\'s name (--reviewed-by), the UTC time of the review (--reviewed-at, as 2026-11-17T20:00:00Z) and its source (--source)');
    return entry;
  });
  const out = {
    drafts: { ...drafts, drafts: drafts.drafts.filter((draft) => !ids.includes(draft.id)) },
    manifest: { ...manifest, explanations: [...manifest.explanations, ...entries] },
  };
  validateManifest(bank, out.manifest);
  return out;
}

// --- The page the drafts are read on ---------------------------------------

const esc = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const FIGURE_TYPES = { '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
function figureData(src) {
  const type = FIGURE_TYPES[extname(src).toLowerCase()];
  try { return type ? `data:${type};base64,${readFileSync(new URL(`../${src}`, import.meta.url)).toString('base64')}` : src; }
  catch { return src; }
}

function tableMarkup(part) {
  const caption = part.caption ? `<caption>${esc(part.caption)}</caption>` : '';
  const headers = part.headers.map((header) => `<th scope="col">${esc(header)}</th>`).join('');
  const rows = part.rows.map((row) => '<tr>' + row.map((cell, index) => index === 0 && part.rowHeaders
    ? `<th scope="row">${esc(cell)}</th>` : `<td>${esc(cell)}</td>`).join('') + '</tr>').join('');
  return `<table class="chart">${caption}<thead><tr>${headers}</tr></thead><tbody>${rows}</tbody></table>`;
}

function questionMarkup(q) {
  const stem = stemPartsOf(q.stem, q.stemBlocks).map((part) => part.kind === 'text'
    ? part.text.split(/\n\s*\n/).map((text) => `<p>${esc(text)}</p>`).join('')
    : part.kind === 'heading' ? `<h3>${esc(part.text)}</h3>`
    : part.kind === 'table' ? tableMarkup(part)
    : `<table class="chart"><caption>${esc(part.title)}</caption>${part.points.map((point) => `<tr><th>${esc(point.label)}</th><td>${esc(point.value)}</td></tr>`).join('')}</table>`
      + (part.caption ? `<p class="quiet">${esc(part.caption)}</p>` : '')).join('');
  // A figure is the bank's own file, written into the page so that the page
  // is whole wherever it is opened.
  const figures = (q.media ? [q.media] : []).filter((figure) => /^img\/[A-Za-z0-9._-]+$/.test(figure.src ?? ''))
    .map((figure) => `<figure><img src="${esc(figureData(figure.src))}" alt="${esc(figure.alt ?? '')}"><figcaption class="quiet">${esc(figure.alt ?? '')}</figcaption></figure>`).join('');
  const headers = Array.isArray(q.optionHeaders) ? `<p class="quiet">Columns: ${esc(q.optionHeaders.join(', '))}</p>` : '';
  const options = q.options.map((option) => `<li${option.label === q.answer ? ' class="key"' : ''}>${esc(`${option.label}. ${option.text}`)}`
    + `${option.label === q.answer ? ' <span class="mark">Correct answer</span>' : ''}</li>`).join('');
  return `${stem}${figures}${headers}<ul class="options">${options}</ul>`;
}

function partMarkup(heading, text, checks, book) {
  const list = checks.map((check) => `<li${check.page === null ? ' class="nopage"' : ''}>${esc(check.statement)} <span class="page">`
    + (check.page === null
      ? `Not in ${esc(book)}: ${esc(check.note)}`
      : `${esc(book)}, p. ${check.page}`)
    + `</span>${check.page !== null && check.note ? ` <span class="note">${esc(check.note)}</span>` : ''}</li>`).join('');
  return `<section class="part"><h3>${esc(heading)}</h3><p class="words">${esc(text)}</p><ul class="checks">${list}</ul></section>`;
}

function draftMarkup(q, draft, book) {
  const of = (part) => draft.checks.filter((check) => check.part === part);
  const wrong = q.options.filter((option) => option.label !== q.answer)
    .map((option) => partMarkup(`Why ${option.label} is not correct`, draft.parts.wrong[option.label], of(`wrong.${option.label}`), book)).join('');
  const id = esc(q.id);
  return `<article id="${id}" data-id="${id}">
<h2>${id} <span class="quiet">${esc(q.system ?? '')}</span></h2>
<div class="question">${questionMarkup(q)}</div>
${partMarkup('The point', draft.parts.point, of('point'), book)}
${partMarkup(`Why ${q.answer} is correct`, draft.parts.right, of('right'), book)}
${wrong}
<fieldset class="marks"><legend>${id}: your reading</legend>
<label><input type="radio" name="mark-${id}" value="approve"> Approve as written</label>
<label><input type="radio" name="mark-${id}" value="change"> Needs a change</label>
<label><input type="radio" name="mark-${id}" value="" checked> Not read yet</label>
<textarea name="note-${id}" rows="2" placeholder="What to change (any part, or the question itself)"></textarea>
</fieldset>
</article>`;
}

const SHEET_STYLE = `
:root{--ink:#1a1f24;--quiet:#5b6670;--rule:#d5dbe0;--paper:#fff;--tint:#f2f6f9;--key:#0b5cab;--warn:#a23b12;--warnbg:#fff3ea}
@media (prefers-color-scheme:dark){:root{--ink:#e6eaed;--quiet:#9aa5ae;--rule:#3a444d;--paper:#14181c;--tint:#1d2329;--key:#7cb8f2;--warn:#f0a070;--warnbg:#33231a}}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.55 system-ui,sans-serif}
main{max-width:76ch;margin:0 auto;padding:16px 16px 220px}h1{font-size:1.4rem}h2{font-size:1.15rem;margin:0 0 .5rem}h3{font-size:1rem;margin:1rem 0 .25rem}
.quiet{color:var(--quiet);font-weight:400;font-size:.9rem}article{border-top:2px solid var(--rule);padding:24px 0}
.question{background:var(--tint);padding:12px 16px;border-radius:6px}.question img{max-width:100%;background:#fff}figure{margin:8px 0}
.options{list-style:none;padding:0;margin:.5rem 0 0}.options li{padding:2px 0}.options .key{font-weight:600;color:var(--key)}.mark{font-size:.85rem}
.chart th{text-align:left;padding-right:2rem;font-weight:400}.words{margin:.25rem 0}
.checks{margin:.25rem 0 0;padding-left:1.2rem;font-size:.88rem;color:var(--quiet)}.page{white-space:nowrap;color:var(--key);font-weight:600}
.note{font-style:italic}
.nopage{color:var(--warn);background:var(--warnbg)}.nopage .page{color:var(--warn);white-space:normal}
.marks{margin-top:1rem;border:1px solid var(--rule);border-radius:6px;padding:8px 12px}.marks label{margin-right:1.5rem;white-space:nowrap}
textarea{display:block;width:100%;margin-top:.5rem;font:inherit;color:inherit;background:var(--paper);border:1px solid var(--rule);border-radius:4px;padding:6px}
#bar{position:fixed;left:0;right:0;bottom:0;background:var(--tint);border-top:1px solid var(--rule);padding:10px 16px}
#bar div{max-width:76ch;margin:0 auto}#bar textarea{height:4.2rem;font:13px/1.4 ui-monospace,monospace}button{font:inherit;padding:4px 12px}`;

// One page, with nothing fetched: each draft under its question, each
// statement with its page, and a place to mark it. The marks are kept in the
// browser that made them and written out as a few lines to send back; the
// page approves nothing.
export function sheetOf(bank, file) {
  const drafts = validateDrafts(bank, file);
  const questions = new Map(bank.map((q) => [q.id, q]));
  const ids = [...drafts.keys()];
  const checks = ids.flatMap((id) => drafts.get(id).checks);
  const without = checks.filter((check) => check.page === null).length;
  const script = `
var ids=${JSON.stringify(ids).replace(/</g, '\\u003c')},KEY='firstpass-explanation-drafts';
var saved={};try{saved=JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){}
function field(id,kind){return document.querySelector(kind==='note'?'[name="note-'+id+'"]':'[name="mark-'+id+'"]:checked')}
function read(){var out={};ids.forEach(function(id){out[id]={mark:field(id,'mark').value,note:field(id,'note').value.trim()}});return out}
function lines(marks){var yes=ids.filter(function(id){return marks[id].mark==='approve'}),no=ids.filter(function(id){return marks[id].mark===''});
return ['FirstPass explanation drafts, as I read them:','approve: '+(yes.join(' ')||'none')]
.concat(ids.filter(function(id){return marks[id].mark==='change'}).map(function(id){return 'change '+id+': '+(marks[id].note||'(no note)')}))
.concat(yes.filter(function(id){return marks[id].note}).map(function(id){return 'note on '+id+': '+marks[id].note}))
.concat(no.length?['not read: '+no.join(' ')]:[]).join('\\n')}
function show(){var marks=read();try{localStorage.setItem(KEY,JSON.stringify(marks))}catch(e){}
document.getElementById('out').value=lines(marks);
document.getElementById('count').textContent=ids.filter(function(id){return marks[id].mark!==''}).length+' of '+ids.length+' read'}
ids.forEach(function(id){var was=saved[id];if(!was)return;var radio=document.querySelector('[name="mark-'+id+'"][value="'+was.mark+'"]');
if(radio)radio.checked=true;field(id,'note').value=was.note||''});
document.addEventListener('input',show);show();
document.getElementById('copy').addEventListener('click',function(){var out=document.getElementById('out');out.select();
try{navigator.clipboard.writeText(out.value)}catch(e){document.execCommand('copy')}});`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Explanation drafts</title><style>${SHEET_STYLE}</style></head><body><main>
<h1>Explanation drafts: ${ids.length} questions</h1>
<p>Each draft is shown under its question, in the parts a student would read. Under every part are the statements of fact in it and the page of <strong>${esc(file.pagesOf)}</strong> each was checked on, written as “${esc(file.citeAs)}, p. 296”: the page printed in the book. ${without} of the ${checks.length} statements are not in the book; they are marked. Nothing here is approved, and no student sees any of it, until you have read it.</p>
<p class="quiet">Mark each one, then send back the lines in the box at the foot of the page. Your marks are kept in this browser only.</p>
${ids.map((id) => draftMarkup(questions.get(id), drafts.get(id), file.citeAs)).join('\n')}
</main>
<div id="bar"><div><strong id="count"></strong> <button id="copy" type="button">Copy my marks</button>
<textarea id="out" readonly aria-label="Your marks, to send back"></textarea></div></div>
<script>${script}</script></body></html>
`;
}

// --- Run from the command line ---------------------------------------------

const write = (url, value) => writeFileSync(url, `${JSON.stringify(value, null, 2)}\n`);

function run(args) {
  const bank = loadBank(), file = loadDrafts(), manifest = loadExplanations();
  if (!args.length) {
    const drafts = validateDrafts(bank, file, manifest);
    const checks = [...drafts.values()].flatMap((draft) => draft.checks);
    return console.log(JSON.stringify({ drafts: drafts.size, statements: checks.length, withoutPage: checks.filter((check) => check.page === null).length }));
  }
  if (args[0] === 'sheet' && args.length <= 2) {
    validateDrafts(bank, file, manifest);
    const out = args[1] ? resolve(args[1]) : fileURLToPath(SHEET);
    writeFileSync(out, sheetOf(bank, file));
    return console.log(out);
  }
  if (args[0] === 'approve') {
    const review = {}, ids = [];
    const flags = { '--reviewed-by': 'reviewedBy', '--reviewed-at': 'reviewedAt', '--source': 'source' };
    for (let i = 1; i < args.length; i += 1) {
      if (Object.hasOwn(flags, args[i])) { review[flags[args[i]]] = args[i + 1]; i += 1; }
      else if (args[i].startsWith('--')) throw Error(`unknown argument ${args[i]}`);
      else ids.push(args[i]);
    }
    const out = approveDrafts({ bank, drafts: file, manifest, ids, ...review });
    write(MANIFEST, out.manifest);
    write(DRAFTS, out.drafts);
    return console.log(JSON.stringify({ approved: ids, drafts: out.drafts.drafts.length, manifest: out.manifest.explanations.length }));
  }
  throw Error('Usage: node tools/draft-explanations.mjs [sheet [file] | approve --reviewed-by <name> --reviewed-at <UTC time> --source <reference> <id> ...]');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { run(process.argv.slice(2)); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
