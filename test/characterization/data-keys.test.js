'use strict';

// "constructor" and "prototype" are ordinary data keys: JSON config and API
// payloads can contain them, and they merge like any other key. Pinned so
// that no guard against prototype keys ever touches them (docs/QUIRKS.md,
// Q20). Sources come from JSON.parse, the way such data usually arrives.
//
// Mechanism, for the record: a plain target inherits a function at
// "constructor", and a function target value takes the assign branch, so the
// source value is cloned into an own "constructor" property. Nothing reaches
// Object or Object.prototype.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { eachLibrary } = require('../helpers/libraries');

function parse(json) {
  return JSON.parse(json);
}

eachLibrary(function (_) {
  describe('"constructor" as a data key', function () {
    it('copies a "constructor" object onto a target that has no own "constructor"', function () {
      const source = parse('{"constructor":{"x":1}}');
      const result = _.deepExtend({}, source);
      assert.deepEqual(result, { constructor: { x: 1 } });
      assert.ok(Object.prototype.hasOwnProperty.call(result, 'constructor'));
      assert.notEqual(result.constructor, source.constructor);
    });

    it('merges a "constructor" object into an existing own "constructor" object', function () {
      assert.deepEqual(
        _.deepExtend({ constructor: { a: 1 } }, parse('{"constructor":{"x":1}}')),
        { constructor: { a: 1, x: 1 } }
      );
    });

    it('copies a "constructor" string onto a target that has no own "constructor"', function () {
      assert.deepEqual(_.deepExtend({}, parse('{"constructor":"c"}')), { constructor: 'c' });
    });

    it('copies a nested "constructor" object into a nested target object', function () {
      assert.deepEqual(
        _.deepExtend({ a: {} }, parse('{"a":{"constructor":{"x":1}}}')),
        { a: { constructor: { x: 1 } } }
      );
    });

    it('merges a nested "constructor" object into an existing nested "constructor" object', function () {
      assert.deepEqual(
        _.deepExtend({ a: { constructor: { a: 1 } } }, parse('{"a":{"constructor":{"x":1}}}')),
        { a: { constructor: { a: 1, x: 1 } } }
      );
    });

    it('copies {"constructor":{"prototype":...}} as data and leaves Object and Object.prototype alone', function () {
      const result = _.deepExtend({}, parse('{"constructor":{"prototype":{"x":1}}}'));
      assert.deepEqual(result, { constructor: { prototype: { x: 1 } } });
      assert.equal({}.constructor, Object);
      assert.equal({}.x, undefined);
      assert.equal(Object.prototype.x, undefined);
      assert.equal(Object.getPrototypeOf(result), Object.prototype);
    });
  });

  describe('"prototype" as a data key', function () {
    it('copies a "prototype" object onto a target that has no "prototype"', function () {
      const source = parse('{"prototype":{"x":1}}');
      const result = _.deepExtend({}, source);
      assert.deepEqual(result, { prototype: { x: 1 } });
      assert.notEqual(result.prototype, source.prototype);
    });

    it('merges a "prototype" object into an existing "prototype" object', function () {
      assert.deepEqual(
        _.deepExtend({ prototype: { a: 1 } }, parse('{"prototype":{"x":1}}')),
        { prototype: { a: 1, x: 1 } }
      );
    });

    it('copies a "prototype" string onto a target that has no "prototype"', function () {
      assert.deepEqual(_.deepExtend({}, parse('{"prototype":"p"}')), { prototype: 'p' });
    });

    it('copies a nested "prototype" object into a nested target object', function () {
      assert.deepEqual(
        _.deepExtend({ a: {} }, parse('{"a":{"prototype":{"x":1}}}')),
        { a: { prototype: { x: 1 } } }
      );
    });
  });
});
