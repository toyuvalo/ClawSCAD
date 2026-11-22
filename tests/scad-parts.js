#!/usr/bin/env node
/**
 * Standalone harness for main/scad-parts.js — the multi-part export convention.
 *
 * Load-bearing rules:
 *  1. `@parts` decides which parts are split out; views (assembly, plate) are not.
 *  2. A file with no part selector has NO parts, so export stays one file.
 *  3. A part name becomes a path fragment and a `-D` string, so an unsafe name
 *     (quote, slash, dot-dot) is dropped, never passed on.
 *
 * Run: node tests/scad-parts.js
 */

const assert = require('assert');
const { parseParts, partDefine, partFileName } = require('../main/scad-parts.js');

let passed = 0;
let failed = 0;
function check(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ok — ${name}`);
  } catch (err) {
    failed++;
    console.log(`FAIL — ${name}`);
    console.log(`  ${err.message}`);
  }
}

check('@parts lists the separate parts; the views stay out', () => {
  const r = parseParts('// @parts frame pegs\npart = "assembly"; // [assembly, frame, pegs, plate]\nmodule a() {}\n');
  assert.deepStrictEqual(r.parts, ['frame', 'pegs']);
  assert.deepStrictEqual(r.options, ['assembly', 'frame', 'pegs', 'plate']);
  assert.strictEqual(r.variable, 'part');
  assert.strictEqual(r.current, 'assembly');
});

check('without @parts, the options minus the view names are the parts', () => {
  const r = parseParts('part = "plate"; // [assembled, body, lid, print, all]\n');
  assert.deepStrictEqual(r.parts, ['body', 'lid']);
});

check('labelled options use the value, not the label', () => {
  const r = parseParts('part = "assembly"; // [assembly:In use, body:Main body, lid:Lid]\n');
  assert.deepStrictEqual(r.parts, ['body', 'lid']);
});

check('a file with no part selector has no parts', () => {
  assert.strictEqual(parseParts('w = 10;\ncube(w);\n'), null);
  assert.strictEqual(parseParts(''), null);
  assert.strictEqual(parseParts(null), null);
});

check('a selector with only views has no parts', () => {
  assert.strictEqual(parseParts('part = "assembly"; // [assembly, plate]\n'), null);
});

check('a selector inside a module does not count (past the -D cutoff)', () => {
  assert.strictEqual(parseParts('w = 1;\nmodule m() {\n  part = "a"; // [a, b]\n}\n'), null);
});

check('a commented-out selector does not count', () => {
  assert.strictEqual(parseParts('// part = "a"; // [assembly, a, b]\n'), null);
});

check('@parts-var renames the selector variable', () => {
  const r = parseParts('// @parts-var piece\n// @parts top bottom\npiece = "top"; // [top, bottom]\n');
  assert.strictEqual(r.variable, 'piece');
  assert.deepStrictEqual(r.parts, ['top', 'bottom']);
});

check('unsafe part names are dropped', () => {
  const r = parseParts('// @parts ok ../evil a"b x/y\npart = "ok";\n');
  assert.deepStrictEqual(r.parts, ['ok']);
});

check('partDefine quotes the name and refuses an unsafe one', () => {
  assert.strictEqual(partDefine('part', 'pegs'), 'part="pegs"');
  assert.strictEqual(partDefine('part', 'a"; cube(9); //'), null);
  assert.strictEqual(partDefine('2bad', 'pegs'), null);
});

check('partFileName strips the folder and the .scad', () => {
  assert.strictEqual(partFileName('sub/stand.scad', 'pegs', '.stl'), 'stand-pegs.stl');
  assert.strictEqual(partFileName('C:\\w\\stand.SCAD', 'frame', '.3mf'), 'stand-frame.3mf');
});

console.log(`\n  ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
