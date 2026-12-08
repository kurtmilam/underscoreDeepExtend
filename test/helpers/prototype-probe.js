'use strict';

// Runs one merge whose sources contain a "__proto__" key, in a fresh process,
// and reports what it did (docs/QUIRKS.md, Q20). Used by
// test/prototype-keys.test.js, one child process per input and library, so a
// merge that does reach a prototype can't leak into other tests.
//
//   node test/helpers/prototype-probe.js "<library name>" <input name> [<module path>]
//
// Prints one line of JSON:
//   error      the thrown value (an error's message, or a thrown string), or null
//   builtins   built-ins that changed: an added, removed or replaced own
//              property of Object, Object.prototype, Array.prototype or
//              Function.prototype, e.g. "Object.prototype.polluted"
//   model      own properties added to, removed from or replaced on
//              Model.prototype, the prototype of the class-instance target
//   stringify  whether String({}) still works afterwards
//   result     the merge result as JSON (own enumerable keys, including an own
//              "__proto__" key)
//   prototypes every object in the result whose prototype is not the usual
//              one (Object.prototype, Array.prototype for arrays, or
//              Model.prototype for the class-instance target), by path
//
// The optional module path loads another copy of the code: a path ending in
// ".js" that defines a global deepExtend (the gist) is run as a script with
// the library as the global "_"; any other path is loaded as the package.

const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const POLLUTED = '{"polluted":"yes"}';

// Every input is a target and one or more sources, as JSON strings parsed in
// the probe, because "__proto__" is an own property only on objects from
// JSON.parse. `model: true` makes the target an instance of Model, with the
// parsed target's properties copied onto it.
const INPUTS = {
  // Merged and copied paths: at the top level, nested, in arrays, and through "constructor"
  top: { target: '{}', sources: ['{"__proto__":' + POLLUTED + '}'] },
  nestedExisting: { target: '{"a":{}}', sources: ['{"a":{"__proto__":' + POLLUTED + '}}'] },
  nestedNew: { target: '{}', sources: ['{"a":{"__proto__":' + POLLUTED + '}}'] },
  ctorTop: { target: '{}', sources: ['{"constructor":{"prototype":' + POLLUTED + '}}'] },
  ctorNested: { target: '{"a":{}}', sources: ['{"a":{"constructor":{"prototype":' + POLLUTED + '}}}'] },
  arrayExisting: { target: '{"a":[{}]}', sources: ['{"a":[{"__proto__":' + POLLUTED + '}]}'] },
  arrayNew: { target: '{}', sources: ['{"a":[{"__proto__":' + POLLUTED + '}]}'] },
  arrayTop: { target: '[{}]', sources: ['[{"__proto__":' + POLLUTED + '}]'] },
  protoCtor: { target: '{}', sources: ['{"__proto__":{"constructor":' + POLLUTED + '}}'] },
  // Deeper paths
  deepExisting: { target: '{"a":{"b":{}}}', sources: ['{"a":{"b":{"__proto__":' + POLLUTED + '}}}'] },
  deepNew: { target: '{"a":{}}', sources: ['{"a":{"b":{"__proto__":' + POLLUTED + '}}}'] },
  // Overriding an existing built-in
  protoOverride: { target: '{}', sources: ['{"__proto__":{"toString":"evil-string"}}'] },
  // A null value under "__proto__"
  nullTop: { target: '{}', sources: ['{"__proto__":null}'] },
  nullExisting: { target: '{"a":{}}', sources: ['{"a":{"__proto__":null}}'] },
  nullNew: { target: '{}', sources: ['{"a":{"__proto__":null,"x":1}}'] },
  // An existing array shorter than the source's
  shortArray: { target: '{"a":[]}', sources: ['{"a":[{"__proto__":' + POLLUTED + '}]}'] },
  // Several sources: the second one creates the object the third one merges into
  severalSources: { target: '{}', sources: ['{"a":{}}', '{"a":{"__proto__":' + POLLUTED + '}}'] },
  // A class-instance target, whose prototype is its class's
  classTarget: { model: true, target: '{"x":1}', sources: ['{"__proto__":' + POLLUTED + '}'] },
  // Ordinary keys around "__proto__" still merge
  siblingsTop: { target: '{}', sources: ['{"a":1,"__proto__":' + POLLUTED + ',"b":2}'] },
  siblingsNested: { target: '{"x":{"c":0}}', sources: ['{"x":{"a":1,"__proto__":' + POLLUTED + ',"b":2}}'] },
  // A primitive value under "__proto__"
  protoString: { target: '{}', sources: ['{"__proto__":"x"}'] },
};

function Model() {}
Model.prototype.kind = 'model';

const BUILTINS = {
  'Object': Object,
  'Object.prototype': Object.prototype,
  'Array.prototype': Array.prototype,
  'Function.prototype': Function.prototype,
};

// Snapshots are Maps, not plain objects: a plain object would inherit any
// property added to Object.prototype, and the change would go unnoticed.
function snapshotOf(target) {
  return new Map(Object.getOwnPropertyNames(target).map(function (key) {
    const d = Object.getOwnPropertyDescriptor(target, key);
    return [key, 'value' in d ? d.value : d.get];
  }));
}

function changedKeys(before, after) {
  const keys = Array.from(new Set(Array.from(before.keys()).concat(Array.from(after.keys()))));
  return keys.filter(function (key) {
    return before.has(key) !== after.has(key) || before.get(key) !== after.get(key);
  });
}

function snapshot() {
  return Object.keys(BUILTINS).map(function (name) { return snapshotOf(BUILTINS[name]); });
}

function changedBuiltins(before, after) {
  return Object.keys(BUILTINS).reduce(function (acc, name, i) {
    return acc.concat(changedKeys(before[i], after[i]).map(function (key) {
      return name + '.' + key;
    }));
  }, []);
}

// Unusual prototypes anywhere in the result, keyed by path ("" is the result).
function unusualPrototypes(value, rootPrototype) {
  const seen = [];
  const found = Object.create(null);
  (function walk(v, at) {
    if (v === null || typeof v !== 'object' || seen.indexOf(v) !== -1) return;
    seen.push(v);
    const proto = Object.getPrototypeOf(v);
    const usual = at === '' && rootPrototype ? rootPrototype
      : Array.isArray(v) ? Array.prototype : Object.prototype;
    if (proto !== usual) {
      found[at] = proto === null ? 'null' : 'other';
    }
    Object.getOwnPropertyNames(v).forEach(function (key) {
      walk(Object.getOwnPropertyDescriptor(v, key).value, at === '' ? key : at + '.' + key);
    });
  })(value, '');
  return found;
}

function load(libraryName, modulePath) {
  const { libraries, libraryByName } = require('./libraries');
  if (!modulePath) {
    return libraryByName(libraryName).create();
  }
  const lib = libraries.filter(function (l) { return l.name === libraryName; })[0];
  if (!lib) throw new Error('unknown library "' + libraryName + '"');
  // A fresh, unmixed instance of the same library version.
  const pkg = lib.package;
  const raw = require(pkg);
  const _ = raw.runInContext ? raw.runInContext() : raw;
  const resolved = path.resolve(modulePath);
  if (/\.js$/.test(resolved) && !/index\.js$/.test(resolved)) {
    global._ = _;
    vm.runInThisContext(fs.readFileSync(resolved, 'utf8'), { filename: resolved });
  } else {
    _.mixin({ deepExtend: require(resolved)(_) });
  }
  return _;
}

function makeTarget(input) {
  const parsed = JSON.parse(input.target);
  if (!input.model) return parsed;
  const target = new Model();
  Object.keys(parsed).forEach(function (key) { target[key] = parsed[key]; });
  return target;
}

function probe(libraryName, inputName, modulePath) {
  const input = INPUTS[inputName];
  if (!input) throw new Error('unknown input "' + inputName + '"');
  const _ = load(libraryName, modulePath);
  const target = makeTarget(input);
  const sources = input.sources.map(function (s) { return JSON.parse(s); });
  const before = snapshot();
  const modelBefore = snapshotOf(Model.prototype);
  let error = null;
  let result;
  try {
    result = _.deepExtend.apply(_, [target].concat(sources));
  } catch (err) {
    error = typeof err === 'string' ? err : err.message;
  }
  const after = snapshot();
  const model = changedKeys(modelBefore, snapshotOf(Model.prototype));
  let stringify = true;
  try {
    String({});
  } catch (err) {
    stringify = false;
  }
  return {
    error: error,
    builtins: changedBuiltins(before, after),
    model: model,
    stringify: stringify,
    result: error === null ? JSON.stringify(result) : null,
    prototypes: error === null ? unusualPrototypes(result, input.model ? Model.prototype : null) : {},
  };
}

module.exports = { INPUTS, probe };

// `node --test` also runs this file, without arguments; it does nothing then.
if (require.main === module && process.argv.length > 2) {
  process.stdout.write(JSON.stringify(probe(process.argv[2], process.argv[3], process.argv[4])) + '\n');
}
