'use strict';

// Describes everything a caller can observe about one merge, for the
// value-matrix tests (test/characterization/value-matrix.test.js).
//
// The matrix crosses every target value with every source value (VALUES) in
// five positions (POSITIONS). describeMerge() runs one such cell and reports
// what was thrown, the target afterwards (also after a throw), whether the
// target itself was returned, the returned value, whether a source changed,
// and which objects in the result are the very same objects as in a source.
// Values are described with their types, key order and prototypes (canon()),
// not as JSON, so differences JSON would hide still show.

function Foo() { this.own = 1; }
Foo.prototype.inherited = function () {};

function functionWithProps() {
  const f = function named(a, b) {};
  f.p = 1;
  return f;
}

function inheritedEnumerable() {
  const o = Object.create({ inh: { deep: 1 } });
  o.own = 1;
  return o;
}

// Name -> factory, so every run gets fresh values. ABSENT means the key (or
// argument, or array element) isn't there at all.
const ABSENT = {};
const VALUES = {
  'absent': function () { return ABSENT; },
  'undefined': function () { return undefined; },
  'null': function () { return null; },
  'true': function () { return true; },
  'false': function () { return false; },
  '0': function () { return 0; },
  '7': function () { return 7; },
  'NaN': function () { return NaN; },
  '""': function () { return ''; },
  '"str"': function () { return 'str'; },
  '"#{_}"': function () { return '#{_}'; },
  '"a #{_} b"': function () { return 'a #{_} b'; },
  '[]': function () { return []; },
  '[1,2]': function () { return [1, 2]; },
  '[null,1]': function () { return [null, 1]; },
  '[{a:1}]': function () { return [{ a: 1 }]; },
  '{}': function () { return {}; },
  '{a:1}': function () { return { a: 1 }; },
  '{a:{b:1}}': function () { return { a: { b: 1 } }; },
  '{b:[1]}': function () { return { b: [1] }; },
  'function': function () { return function () {}; },
  'function with properties': functionWithProps,
  'Date': function () { return new Date(Date.UTC(2020, 0, 2)); },
  'RegExp': function () { return /re/g; },
  'class instance': function () { return new Foo(); },
  'object with an inherited enumerable property': inheritedEnumerable,
};

// Name -> builder of { target, sources } for a target value t and source value s.
const POSITIONS = {
  // deepExtend({k: t}, {k: s})
  'key': function (t, s) {
    const target = {};
    const source = {};
    if (t !== ABSENT) target.k = t;
    if (s !== ABSENT) source.k = s;
    return { target: target, sources: [source] };
  },
  // deepExtend({k: [t]}, {k: [s]})
  'array element': function (t, s) {
    return {
      target: { k: t === ABSENT ? [] : [t] },
      sources: [{ k: s === ABSENT ? [] : [s] }],
    };
  },
  // deepExtend(t, s)
  'top level': function (t, s) {
    return { target: t === ABSENT ? undefined : t, sources: s === ABSENT ? [] : [s] };
  },
  // deepExtend({}, {k: t}, {k: s}): the "defaults, options" pattern
  'two sources': function (t, s) {
    const a = {};
    const b = {};
    if (t !== ABSENT) a.k = t;
    if (s !== ABSENT) b.k = s;
    return { target: {}, sources: [a, b] };
  },
  // deepExtend({}, {n: {k: t}}, {n: {k: s}}): the same, one level down
  'two sources, nested': function (t, s) {
    const a = {};
    const b = {};
    if (t !== ABSENT) a.k = t;
    if (s !== ABSENT) b.k = s;
    return { target: {}, sources: [{ n: a }, { n: b }] };
  },
};

function ownKeys(v, seen) {
  const keys = Object.keys(v);
  return keys.length
    ? ' {' + keys.map(function (k) { return JSON.stringify(k) + ':' + canon(v[k], seen); }).join(',') + '}'
    : '';
}

// Deterministic description of a value: types, key order, prototypes.
function canon(v, seen) {
  seen = seen || [];
  if (v === undefined) return '<undefined>';
  if (v === null) return 'null';
  const t = typeof v;
  if (t === 'number') return Object.is(v, -0) ? '-0' : String(v);
  if (t === 'string') return JSON.stringify(v);
  if (t === 'boolean') return String(v);
  if (t === 'function') return '<function ' + (v.name || 'anonymous') + '/' + v.length + ownKeys(v, seen) + '>';
  if (seen.indexOf(v) !== -1) return '<cycle>';
  seen = seen.concat([v]);
  if (v instanceof Date) return '<Date ' + (isNaN(v) ? 'invalid' : v.toISOString()) + ownKeys(v, seen) + '>';
  if (v instanceof RegExp) return '<RegExp ' + String(v) + ownKeys(v, seen) + '>';
  const proto = Object.getPrototypeOf(v);
  if (Array.isArray(v)) {
    const items = [];
    for (let i = 0; i < v.length; i++) items.push(i in v ? canon(v[i], seen) : '<hole>');
    const extra = Object.keys(v).filter(function (k) { return !/^(0|[1-9]\d*)$/.test(k); });
    return (proto === Array.prototype ? '' : '<proto!>') + '[' + items.join(',') + ']' +
      (extra.length ? '+{' + extra.map(function (k) { return JSON.stringify(k) + ':' + canon(v[k], seen); }).join(',') + '}' : '');
  }
  const tag = proto === Object.prototype ? ''
    : proto === null ? '<proto null>'
      : '<proto ' + ((proto.constructor && proto.constructor.name) || '?') + '>';
  return tag + '{' + Object.keys(v).map(function (k) { return JSON.stringify(k) + ':' + canon(v[k], seen); }).join(',') + '}';
}

// Paths in `result` whose object is the very same object as one inside a source.
function sharedWithSource(result, sources) {
  const inSource = new Set();
  (function walk(v) {
    if (v === null || (typeof v !== 'object' && typeof v !== 'function') || inSource.has(v)) return;
    inSource.add(v);
    if (typeof v === 'object') Object.keys(v).forEach(function (k) { walk(v[k]); });
  })(sources);
  inSource.delete(sources);
  const found = [];
  const seen = new Set();
  (function walk(v, at) {
    if (v === null || typeof v !== 'object' || seen.has(v)) return;
    seen.add(v);
    if (inSource.has(v)) {
      found.push(at === '' ? '(the result)' : at);
      return;
    }
    Object.keys(v).forEach(function (k) { walk(v[k], at === '' ? k : at + '.' + k); });
  })(result, '');
  return found;
}

// Runs the cell (position, target value, source value) with `_` and describes it.
function describeMerge(_, position, targetName, sourceName) {
  const made = POSITIONS[position](VALUES[targetName](), VALUES[sourceName]());
  const before = canon(made.sources);
  let threw = null;
  let returned;
  try {
    returned = _.deepExtend.apply(_, [made.target].concat(made.sources));
  } catch (e) {
    threw = typeof e === 'string'
      ? 'the string ' + JSON.stringify(e)
      : ((e && e.constructor && e.constructor.name) || typeof e) + ' ' + JSON.stringify(String(e && e.message));
  }
  return {
    threw: threw,
    target: canon(made.target),
    returnsTarget: threw === null ? returned === made.target : null,
    returned: threw === null ? canon(returned) : null,
    sourceChanged: canon(made.sources) !== before,
    shared: threw === null ? sharedWithSource(returned, made.sources) : [],
  };
}

// A test name stating the pinned outcome.
function outcomeText(o) {
  if (o.threw !== null) {
    return 'throws ' + o.threw + ', leaving the target ' + o.target;
  }
  return (o.returnsTarget ? 'returns the target as ' : 'returns ') + o.returned +
    (o.shared.length ? ', sharing ' + o.shared.join(', ') + ' with a source' : '') +
    (o.sourceChanged ? ', and changes a source' : '');
}

module.exports = { VALUES, POSITIONS, canon, describeMerge, outcomeText };
