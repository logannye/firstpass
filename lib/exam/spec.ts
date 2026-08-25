import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// data/step1-spec.js assigns to `window` and has no module.exports, so it
// cannot be require()d — require() throws ReferenceError: window is not
// defined. This is the same shim test/unit/questions.test.mjs uses.
export function loadSpec(): any {
  const src = readFileSync(join(process.cwd(), 'data/step1-spec.js'), 'utf8');
  const win: any = {};
  new Function('window', src)(win);
  return win.STEP1_SPEC;
}
