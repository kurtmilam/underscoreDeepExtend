'use strict';

// Every example from README.md, pinned to what the code actually returns.
//
// The tests marked "README DISCREPANCY" pin examples from the README up to
// 1.1.6, which claimed output the code doesn't produce (quirk Q19). The README
// now shows the examples further down, with their real output.

const { it } = require('node:test');
const assert = require('node:assert/strict');
const { eachLibrary } = require('../helpers/libraries');

eachLibrary(function (_) {
  it('concatenates strings with the #{_} placeholder', function () {
    const obj = _.deepExtend(
      { url: 'www.example.com' },
      { url: 'http://#{_}/path/to/file.html' }
    );
    assert.equal(obj.url, 'http://www.example.com/path/to/file.html');
  });

  it('README DISCREPANCY: #{_} placeholders stringify non-string parent values', function () {
    // The README up to 1.1.6 claimed: [ 100, { id: 1234 }, false, "foo", [ 250, 500 ] ]
    const arr = _.deepExtend(
      [100, { id: 1234 }, true, 'foo', [250, 500]],
      ['#{_}', '#{_}', false, '#{_}', '#{_}']
    );
    assert.deepEqual(arr, ['100', '[object Object]', false, 'foo', '250,500']);
  });

  it('README DISCREPANCY: {} and [] keep the parent object/array, but #{_} still stringifies the number', function () {
    // The README up to 1.1.6 claimed: [ 100, { id: 1234 }, false, "foo", [ 250, 500 ] ]
    const arr = _.deepExtend(
      [100, { id: 1234 }, true, 'foo', [250, 500]],
      ['#{_}', {}, false, '#{_}', []]
    );
    assert.deepEqual(arr, ['100', { id: 1234 }, false, 'foo', [250, 500]]);
  });

  it('README DISCREPANCY: a shorter child array leaves trailing parent elements untouched', function () {
    // The README up to 1.1.6 claimed: [ 100, { id: 1234 }, false, "foo", [ 250, 500 ] ]
    const arr = _.deepExtend(
      [100, { id: 1234 }, true, 'foo', [250, 500]],
      ['#{_}', {}, false]
    );
    assert.deepEqual(arr, ['100', { id: 1234 }, false, 'foo', [250, 500]]);
  });

  it('merges arrays index by index, so order matters', function () {
    assert.deepEqual(_.deepExtend([1, 2, 3, 4], [1, 4, 3, 2]), [1, 4, 3, 2]);
  });

  it('README DISCREPANCY: null removes a nested array element, but #{_} stringifies the kept number', function () {
    // The README up to 1.1.6 claimed: [ 1, 3, 4 ]
    const obj = _.deepExtend(
      { arr: [1, 2, 3, 4] },
      { arr: ['#{_}', null] }
    );
    assert.deepEqual(obj.arr, ['1', 3, 4]);
  });

  it('returns the first argument when called as _.deepExtend(myObj, child, ...)', function () {
    const myObj = { a: 1 };
    const result = _.deepExtend(myObj, { b: 2 }, { c: 3 }, { d: 4 });
    assert.equal(result, myObj);
    assert.deepEqual(myObj, { a: 1, b: 2, c: 3, d: 4 });
  });

  it('keeps parent elements with "#{_}" for a string, {} for an object, [] for an array and a shorter child array', function () {
    const arr = _.deepExtend(
      ['foo', { id: 1234 }, true, [250, 500], 100],
      ['#{_}', {}, false, []]
    );
    assert.deepEqual(arr, ['foo', { id: 1234 }, false, [250, 500], 100]);
  });

  it('README caution: #{_} turns a number, object or array parent into its string form', function () {
    const arr = _.deepExtend(
      [100, { id: 1234 }, [250, 500]],
      ['#{_}', '#{_}', '#{_}']
    );
    assert.deepEqual(arr, ['100', '[object Object]', '250,500']);
  });

  it('removes a nested array element set to null, moving later elements down', function () {
    const obj = _.deepExtend(
      { arr: ['a', 'b', 'c', 'd'] },
      { arr: ['#{_}', null] }
    );
    assert.deepEqual(obj.arr, ['a', 'c', 'd']);
  });
});
