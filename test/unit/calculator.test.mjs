import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const calc = require('../../js/calculator.js');

function run(keys) {
  const e = calc.engine();
  for (const k of keys) e.press(k);
  return e.display();
}

test('digits accumulate', () => assert.equal(run(['1','2','3']), '123'));
test('addition', () => assert.equal(run(['2','+','3','=']), '5'));
test('subtraction', () => assert.equal(run(['9','-','4','=']), '5'));
test('multiplication', () => assert.equal(run(['6','x','7','=']), '42'));
test('division', () => assert.equal(run(['8','/','2','=']), '4'));
test('decimal point', () => assert.equal(run(['1','.','5','+','1','=']), '2.5'));
test('a second point is ignored', () => assert.equal(run(['1','.','5','.','2']), '1.52'));
test('sign flip', () => assert.equal(run(['5','±']), '-5'));
test('square root', () => assert.equal(run(['9','√']), '3'));
test('reciprocal', () => assert.equal(run(['4','1/x']), '0.25'));
test('C clears everything', () => assert.equal(run(['1','2','+','5','C']), '0'));
test('divide by zero shows an error rather than Infinity', () => {
  assert.equal(run(['5','/','0','=']), 'Error');
});
test('memory add, recall and clear', () => {
  const e = calc.engine();
  ['7','M+'].forEach(k => e.press(k));
  e.press('C');
  e.press('MR');
  assert.equal(e.display(), '7');
  e.press('MC'); e.press('C'); e.press('MR');
  assert.equal(e.display(), '0');
});
test('chained operators evaluate left to right', () => {
  assert.equal(run(['2','+','3','x','4','=']), '20');
});
