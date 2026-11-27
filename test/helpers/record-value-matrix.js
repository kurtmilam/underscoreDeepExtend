'use strict';

// Records the expected outcome of every value-matrix cell by running the code
// (characterization tests pin observed behavior, never behavior inferred from
// reading the source), and writes test/fixtures/value-matrix.json.
//
//   node test/helpers/record-value-matrix.js --write
//
// Run it only to re-record on purpose; the tests then show what changed. A
// cell whose outcome differs between libraries is stored per library.
// `node --test` also runs this file, without arguments; it does nothing then.

const fs = require('node:fs');
const path = require('node:path');
const { libraries } = require('./libraries');
const { VALUES, POSITIONS, describeMerge } = require('./describe-merge');

const FIXTURE = path.join(__dirname, '..', 'fixtures', 'value-matrix.json');

function record() {
  const instances = libraries.map(function (lib) { return { name: lib.name, _: lib.create() }; });
  const lines = [];
  Object.keys(POSITIONS).forEach(function (position) {
    Object.keys(VALUES).forEach(function (targetName) {
      Object.keys(VALUES).forEach(function (sourceName) {
        const byLibrary = {};
        instances.forEach(function (lib) {
          byLibrary[lib.name] = describeMerge(lib._, position, targetName, sourceName);
        });
        const texts = Object.keys(byLibrary).map(function (name) { return JSON.stringify(byLibrary[name]); });
        const same = texts.every(function (t) { return t === texts[0]; });
        const cell = { position: position, target: targetName, source: sourceName };
        if (same) {
          cell.outcome = byLibrary[instances[0].name];
        } else {
          cell.byLibrary = byLibrary;
        }
        lines.push(JSON.stringify(cell));
      });
    });
  });
  fs.mkdirSync(path.dirname(FIXTURE), { recursive: true });
  fs.writeFileSync(FIXTURE, '[\n' + lines.join(',\n') + '\n]\n');
  return lines.length;
}

if (require.main === module && process.argv[2] === '--write') {
  process.stdout.write(record() + ' cells recorded in ' + path.relative(process.cwd(), FIXTURE) + '\n');
}
