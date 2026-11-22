#!/usr/bin/env node
/**
 * Harness for main/fix-3mf-colors.js — OpenSCAD's lazy-union 3MF writes one
 * object per part but tags every object with colour 1 (and alpha 00).
 *
 * Load-bearing rules:
 *  1. The broken shape is fixed: object k gets base k + 1, and alpha is opaque.
 *  2. Anything else is left byte-for-byte alone (null), so a correct file from
 *     a future OpenSCAD is never re-indexed wrong.
 *  3. The file round-trip keeps the zip valid and is idempotent.
 *
 * Run: node tests/fix-3mf-colors.js
 */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { fixModelXml, fix3mfFile } = require('../main/fix-3mf-colors.js');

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

const obj = (id, p1s, pindex = 0) =>
  `<object id="${id}" name="OpenSCAD Model ${id}" type="model" pid="1" pindex="${pindex}"><mesh><vertices><vertex x="0" y="0" z="0" /></vertices><triangles>` +
  p1s.map((p) => `<triangle v1="0" v2="0" v3="0" pid="1" p1="${p}" />`).join('') +
  `</triangles></mesh></object>`;
const model = (bases, objects) =>
  `<model><resources><basematerials id="1">` +
  bases.map((c, i) => `<base name="C${i}" displaycolor="${c}" />`).join('') +
  `</basematerials>${objects.join('')}</resources><build /></model>`;

const BROKEN = model(['#F9D72C00', '#4682B400', '#FF8C0000', '#FFD70000'], [obj(2, [1, 1]), obj(3, [1]), obj(4, [1, 1, 1])]);

check('the OpenSCAD shape gets one base per object', () => {
  const out = fixModelXml(BROKEN);
  assert.ok(out);
  const objs = [...out.matchAll(/<object\b([^>]*)>([\s\S]*?)<\/object>/g)];
  objs.forEach((o, k) => {
    assert.match(o[1], new RegExp(`pindex="${k + 1}"`));
    const p1 = new Set([...o[2].matchAll(/p1="(\d+)"/g)].map((m) => m[1]));
    assert.deepStrictEqual([...p1], [String(k + 1)]);
  });
});

check('alpha 00 becomes opaque FF', () => {
  const out = fixModelXml(BROKEN);
  assert.ok(!/displaycolor="#[0-9A-F]{6}00"/i.test(out));
  assert.match(out, /displaycolor="#4682B4FF"/);
});

check('correct indices are left alone', () => {
  assert.strictEqual(fixModelXml(model(['#F9D72C', '#4682B4', '#FF8C00'], [obj(2, [1]), obj(3, [2])])), null);
});

check('a single object is left alone', () => {
  assert.strictEqual(fixModelXml(model(['#F9D72C', '#4682B4'], [obj(2, [1])])), null);
});

check('a base count that does not match the objects is left alone', () => {
  assert.strictEqual(fixModelXml(model(['#F9D72C', '#4682B4'], [obj(2, [1]), obj(3, [1])])), null);
});

check('non-XML input is refused', () => {
  assert.strictEqual(fixModelXml(null), null);
  assert.strictEqual(fixModelXml('not xml'), null);
});

check('file round-trip: fixed once, then unchanged, zip still readable', () => {
  const { zipSync, unzipSync, strToU8, strFromU8 } = require('three/addons/libs/fflate.module.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fix3mf-'));
  const file = path.join(dir, 'm.3mf');
  fs.writeFileSync(file, zipSync({ '3D/3dmodel.model': strToU8(BROKEN), '[Content_Types].xml': strToU8('<x/>') }));
  assert.strictEqual(fix3mfFile(file), 'fixed');
  assert.strictEqual(fix3mfFile(file), 'unchanged');
  const entries = unzipSync(new Uint8Array(fs.readFileSync(file)));
  assert.ok(entries['[Content_Types].xml']);
  assert.match(strFromU8(entries['3D/3dmodel.model']), /p1="3"/);
  fs.rmSync(dir, { recursive: true, force: true });
});

check('a missing file reports an error instead of throwing', () => {
  assert.match(fix3mfFile(path.join(os.tmpdir(), 'no-such-file-3mf.3mf')), /^error:/);
});

console.log(`\n  ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
