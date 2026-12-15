import assert from 'node:assert/strict';

import { numericExpression } from '../webos/numeric-expression.mjs';

for (const [input, value] of [
    ['2', 2],
    ['0', 0],
    ['-1,25', -1.25],
    ['.5', 0.5],
    ['1e-3', 0.001],
    ['001', 1],
    ['1 + 2 * 3', 7],
    ['10 * (20 + 30)', 500],
    ['8/2/2', 2],
    ['-(4-2) / 2', -1]
]) {
    assert.equal(numericExpression(input), value, input);
}
for (const input of [
    '',
    ' ',
    '1 2',
    '2x',
    '3+',
    '()',
    '1/0',
    '1/(1/0)',
    '2.2.2',
    '1e999',
    '1e',
    '(2',
    '2)',
    '2(3)',
    'NaN',
    'null',
    'alert(1)',
    '1;2',
    '1'.repeat(20)
]) {
    assert.equal(numericExpression(input), null, input);
}
