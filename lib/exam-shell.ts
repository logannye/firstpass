import { readFile } from 'node:fs/promises';
import { resolveAsset } from './exam-assets.ts';

const STYLE = /<link rel="stylesheet" href="(css\/[\w.-]+\.css)">/g;
const SCRIPT = /<script src="((?:data|js)\/[\w.-]+\.js)"><\/script>/g;
const CSS_BUNDLE = 'css/exam-shell.bundle.css';
const JS_BUNDLE = 'js/exam-shell.bundle.js';
const production = process.env.NODE_ENV === 'production';
let compiled: Promise<Map<string, Buffer>> | undefined;

async function compileShell(): Promise<Map<string, Buffer>> {
  const index = resolveAsset([])!;
  const html = await readFile(index.absPath, 'utf8');
  const bundles = new Map<string, Buffer>();
  async function concatenate(pattern: RegExp, separator: string) {
    const sources = [...html.matchAll(pattern)].map(match => match[1]);
    const files = await Promise.all(sources.map(async path => {
      const asset = resolveAsset(path.split('/'));
      if (!asset) throw new Error('Invalid shell asset: ' + path);
      return readFile(asset.absPath, 'utf8');
    }));
    return Buffer.from(files.join(separator));
  }
  const [css, js] = await Promise.all([concatenate(STYLE, '\n'), concatenate(SCRIPT, '\n;\n')]);
  bundles.set(CSS_BUNDLE, css);
  bundles.set(JS_BUNDLE, js);
  let styled = false, scripted = false;
  const document = html.replace(STYLE, () => {
    if (styled) return '';
    styled = true;
    return '<link rel="stylesheet" href="' + CSS_BUNDLE + '">';
  }).replace(SCRIPT, () => {
    if (scripted) return '';
    scripted = true;
    return '<script src="' + JS_BUNDLE + '"></script>';
  });
  bundles.set('index.html', Buffer.from(document));
  return bundles;
}

// Only checked-in program files and the shell's public reference tables are
// shared in memory. Authentication and private/no-store HTTP responses apply
// to each request, including the bundled paths.
export async function readExamShellFile(path: string, original: string): Promise<Buffer> {
  if (!['index.html', CSS_BUNDLE, JS_BUNDLE].includes(path)) return readFile(original);
  if (!production) return (await compileShell()).get(path)!;
  compiled ??= compileShell().catch(error => { compiled = undefined; throw error; });
  return (await compiled).get(path)!;
}
