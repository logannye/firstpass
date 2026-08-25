import { createRequire } from 'node:module';
import { join } from 'node:path';
import { loadSpec } from './spec';

// js/blockplan.js runs here UNMODIFIED — the same file the browser used to
// load and the same file test/unit/blockplan.test.mjs gates. That is the whole
// point: 191 unit tests now cover production code rather than a copy.
const require = createRequire(join(process.cwd(), 'noop.js'));
const blockplan = require(join(process.cwd(), 'js/blockplan.js'));

export function planBlock(bank: any[], size: number): any[] {
  return blockplan.plan(bank, size, loadSpec());
}

export function blockSeconds(size: number): number {
  return blockplan.blockSeconds(size);
}
