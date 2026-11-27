'use strict';

// A "__proto__" key in a source never reaches a prototype.
//
// Each merge runs in its own child process (test/helpers/prototype-probe.js),
// so if the guard is ever lost, the damage to built-in prototypes stays in
// that process instead of breaking unrelated tests. Every input runs with
// every library in the matrix. One in-process test at the end exercises the
// same code path in this process, so coverage of the guard doesn't depend on
// the test runner collecting it from child processes.

const { test, describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { libraries, eachLibrary } = require('./helpers/libraries');
const { INPUTS } = require('./helpers/prototype-probe');

const PROBE = path.join(__dirname, 'helpers', 'prototype-probe.js');

// What each input pins, and the merge result it gives (as JSON). Values copied
// to a key the target lacks are assigned by reference, so an own "__proto__"
// data key inside them stays where it is, and no prototype changes.
const CASES = {
  top: {
    behavior: 'skips a top-level "__proto__" key',
    result: '{}',
  },
  nestedExisting: {
    behavior: 'skips "__proto__" inside an object the target already has',
    result: '{"a":{}}',
  },
  nestedNew: {
    behavior: 'copies an object with its own "__proto__" key by reference, without touching any prototype',
    result: '{"a":{"__proto__":{"polluted":"yes"}}}',
  },
  ctorTop: {
    behavior: 'copies {"constructor":{"prototype":...}} as data',
    result: '{"constructor":{"prototype":{"polluted":"yes"}}}',
  },
  ctorNested: {
    behavior: 'copies a nested {"constructor":{"prototype":...}} as data',
    result: '{"a":{"constructor":{"prototype":{"polluted":"yes"}}}}',
  },
  arrayExisting: {
    behavior: 'skips "__proto__" inside an array element the target already has',
    result: '{"a":[{}]}',
  },
  arrayNew: {
    behavior: 'copies an array whose element has its own "__proto__" key by reference, without touching any prototype',
    result: '{"a":[{"__proto__":{"polluted":"yes"}}]}',
  },
  arrayTop: {
    behavior: 'skips "__proto__" inside elements of a top-level array',
    result: '[{}]',
  },
  protoCtor: {
    behavior: 'skips {"__proto__":{"constructor":...}}, leaving Object.prototype.constructor alone',
    result: '{}',
  },
  deepExisting: {
    behavior: 'skips "__proto__" two levels down in objects the target already has',
    result: '{"a":{"b":{}}}',
  },
  deepNew: {
    behavior: 'copies an object with its own "__proto__" key one level down by reference, without touching any prototype',
    result: '{"a":{"b":{"__proto__":{"polluted":"yes"}}}}',
  },
  protoOverride: {
    behavior: 'skips {"__proto__":{"toString":...}}, leaving Object.prototype.toString alone',
    result: '{}',
  },
  nullTop: {
    behavior: 'skips a top-level "__proto__": null, keeping the target\'s prototype',
    result: '{}',
  },
  nullExisting: {
    behavior: 'skips "__proto__": null inside an object the target already has',
    result: '{"a":{}}',
  },
  nullNew: {
    behavior: 'copies an object with its own "__proto__": null by reference, keeping its usual prototype',
    result: '{"a":{"__proto__":null,"x":1}}',
  },
  shortArray: {
    behavior: 'copies a new array element with its own "__proto__" key by reference into a shorter existing array',
    result: '{"a":[{"__proto__":{"polluted":"yes"}}]}',
  },
  severalSources: {
    behavior: 'skips "__proto__" inside an object an earlier source created',
    result: '{"a":{}}',
  },
  classTarget: {
    behavior: 'skips a top-level "__proto__" key on a class-instance target, leaving its class\'s prototype alone',
    result: '{"x":1}',
  },
  siblingsTop: {
    behavior: 'still merges the keys before and after a skipped top-level "__proto__"',
    result: '{"a":1,"b":2}',
  },
  siblingsNested: {
    behavior: 'still merges the keys before and after a skipped nested "__proto__"',
    result: '{"x":{"c":0,"a":1,"b":2}}',
  },
  protoString: {
    // Before 0.0.6 this threw the string "Error: Trying to combine an object
    // with a non-object (__proto__)"; the key is now skipped whatever its value.
    behavior: 'skips a top-level "__proto__" with a string value instead of throwing',
    result: '{}',
  },
};

function runProbe(libraryName, inputName) {
  const run = spawnSync(process.execPath, [PROBE, libraryName, inputName], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  return JSON.parse(run.stdout);
}

test('every probe input has a case here, and every case an input', function () {
  assert.deepEqual(Object.keys(CASES).sort(), Object.keys(INPUTS).sort());
});

libraries.forEach(function (lib) {
  describe(lib.name, function () {
    describe('"__proto__" keys in a source (each merge in its own process)', function () {
      Object.keys(CASES).forEach(function (inputName) {
        const c = CASES[inputName];
        it(c.behavior + ' (' + inputName + ')', function () {
          const report = runProbe(lib.name, inputName);
          assert.equal(report.error, null, 'the merge threw');
          assert.deepEqual(report.builtins, [], 'built-ins changed');
          assert.deepEqual(report.model, [], 'the class-instance target\'s prototype changed');
          assert.equal(report.stringify, true, 'String({}) throws');
          assert.deepEqual(report.prototypes, {}, 'an object in the result has an unusual prototype');
          assert.equal(report.result, c.result);
        });
      });
    });
  });
});

// In-process run of the same path, for coverage of the guard. Object's
// built-ins are snapshotted first and restored afterwards, so a lost guard
// fails this test loudly instead of contaminating the rest of the suite.

function snapshotObjectPrototype() {
  return Object.getOwnPropertyNames(Object.prototype).map(function (key) {
    return [key, Object.getOwnPropertyDescriptor(Object.prototype, key)];
  });
}

function restoreObjectPrototype(snapshot) {
  const keys = snapshot.map(function (entry) { return entry[0]; });
  Object.getOwnPropertyNames(Object.prototype).forEach(function (key) {
    if (keys.indexOf(key) === -1) delete Object.prototype[key];
  });
  snapshot.forEach(function (entry) {
    Object.defineProperty(Object.prototype, entry[0], entry[1]);
  });
}

eachLibrary(function (_) {
  describe('"__proto__" keys in a source (in process)', function () {
    it('skips "__proto__" keys at every merged level and keeps the target\'s prototype', function () {
      const saved = snapshotObjectPrototype();
      const toString = Object.prototype.toString;
      const ctor = Object.prototype.constructor;
      try {
        const top = _.deepExtend({}, JSON.parse('{"a":1,"__proto__":{"polluted":"yes","toString":"x"},"b":2}'));
        const nested = _.deepExtend({ a: {} }, JSON.parse('{"a":{"__proto__":{"polluted":"yes"},"x":1}}'));
        const nulled = _.deepExtend({}, JSON.parse('{"__proto__":null}'));

        assert.deepEqual(top, { a: 1, b: 2 });
        assert.equal(Object.getPrototypeOf(top), Object.prototype);
        assert.deepEqual(nested, { a: { x: 1 } });
        assert.equal(Object.getPrototypeOf(nested.a), Object.prototype);
        assert.equal(Object.getPrototypeOf(nulled), Object.prototype);
        assert.equal({}.polluted, undefined);
      } finally {
        const unchanged = Object.prototype.toString === toString &&
          Object.prototype.constructor === ctor &&
          !Object.prototype.hasOwnProperty('polluted');
        restoreObjectPrototype(saved);
        assert.ok(unchanged, 'Object.prototype was changed (and has been restored)');
      }
    });
  });
});
