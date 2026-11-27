'use strict';

// Every target value against every source value, in five positions, on every
// library in the matrix: 26 x 26 values x 5 positions = 3,380 cells per
// library (test/helpers/describe-merge.js). Each cell's expected outcome was
// recorded by running the code (test/helpers/record-value-matrix.js) into
// test/fixtures/value-matrix.json; each test's name states that outcome.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { eachLibrary } = require('../helpers/libraries');
const { VALUES, POSITIONS, describeMerge, outcomeText } = require('../helpers/describe-merge');
const cells = require('../fixtures/value-matrix.json');

it('the fixture has one cell for every position, target value and source value', function () {
  const expected = [];
  Object.keys(POSITIONS).forEach(function (p) {
    Object.keys(VALUES).forEach(function (t) {
      Object.keys(VALUES).forEach(function (s) { expected.push(p + ' | ' + t + ' | ' + s); });
    });
  });
  assert.deepEqual(cells.map(function (c) { return c.position + ' | ' + c.target + ' | ' + c.source; }), expected);
});

eachLibrary(function (_, lib) {
  Object.keys(POSITIONS).forEach(function (position) {
    describe('value matrix: ' + position, function () {
      cells.filter(function (c) { return c.position === position; }).forEach(function (c) {
        const expected = c.byLibrary ? c.byLibrary[lib] : c.outcome;
        it(c.target + ' <- ' + c.source + ': ' + outcomeText(expected), function () {
          assert.deepEqual(describeMerge(_, position, c.target, c.source), expected);
        });
      });
    });
  });
});
