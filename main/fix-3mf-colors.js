// main/fix-3mf-colors.js — repair OpenSCAD's multi-object 3MF colours.
//
// With --enable=lazy-union, OpenSCAD (2025.09 – 2026.03 Nightly at least)
// writes one <object> per top-level part and one <base> colour per object,
// in the same order — but it tags EVERY object's triangles with p1="1", so
// every part gets the first part's colour, and it writes each colour with
// alpha 00 (fully transparent by the 3MF spec). The viewer then showed a
// frame + sliders + pins as one single-colour piece.
//
// The fix is deliberately narrow. It rewrites a file only when the file has
// exactly that shape: N >= 2 objects, N + 1 bases ("Default" + one per object),
// and every triangle of every object on p1="1". Anything else is left alone,
// so a future OpenSCAD that writes correct indices is never "fixed" wrong.
//
// fixModelXml is pure (string in, string or null out); fix3mfFile does the zip
// I/O with fflate, which three.js already ships.

const fs = require('fs');

function fixModelXml(xml) {
  if (typeof xml !== 'string') return null;
  const bm = /<basematerials\s+id="(\d+)"\s*>([\s\S]*?)<\/basematerials>/.exec(xml);
  if (!bm) return null;
  const pid = bm[1];
  const bases = bm[2].match(/<base\b[^>]*\/>/g) || [];
  const objects = [...xml.matchAll(/<object\b[^>]*>[\s\S]*?<\/object>/g)];
  if (objects.length < 2 || bases.length !== objects.length + 1) return null;

  for (const o of objects) {
    const tri = o[0].match(/<triangle\b[^>]*\/>/g) || [];
    if (!tri.length) return null;
    for (const t of tri) {
      const p = /\bpid="(\d+)"/.exec(t);
      const p1 = /\bp1="(\d+)"/.exec(t);
      if (!p || p[1] !== pid || !p1 || p1[1] !== '1') return null;
    }
  }

  // Object k (0-based) owns base k + 1.
  let k = 0;
  let out = xml.replace(/<object\b[^>]*>[\s\S]*?<\/object>/g, (obj) => {
    const idx = String(++k);
    return obj
      .replace(/(<object\b[^>]*\bpindex=")\d+(")/, `$1${idx}$2`)
      .replace(/(<triangle\b[^>]*\bp1=")1(")/g, `$1${idx}$2`);
  });
  // Alpha 00 means invisible; OpenSCAD means opaque.
  out = out.replace(/(<base\b[^>]*\bdisplaycolor="#[0-9A-Fa-f]{6})00(")/g, '$1FF$2');
  return out;
}

let fflate = null;
function loadFflate() {
  if (!fflate) fflate = require('three/addons/libs/fflate.module.js');
  return fflate;
}

/** Rewrite the 3MF at `file` in place when it needs the fix. Never throws:
 *  returns 'fixed', 'unchanged', or 'error: ...'. A failed repair leaves the
 *  original file exactly as OpenSCAD wrote it. */
function fix3mfFile(file) {
  try {
    const { unzipSync, zipSync, strFromU8, strToU8 } = loadFflate();
    const entries = unzipSync(new Uint8Array(fs.readFileSync(file)));
    const name = Object.keys(entries).find((n) => /\.model$/i.test(n));
    if (!name) return 'unchanged';
    const fixed = fixModelXml(strFromU8(entries[name]));
    if (!fixed) return 'unchanged';
    entries[name] = strToU8(fixed);
    const tmp = `${file}.fix-${process.pid}`;
    fs.writeFileSync(tmp, zipSync(entries, { level: 6 }));
    fs.renameSync(tmp, file);
    return 'fixed';
  } catch (err) {
    return `error: ${(err && err.message) || err}`;
  }
}

module.exports = { fixModelXml, fix3mfFile };
