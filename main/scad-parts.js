// main/scad-parts.js — find the printable parts a .scad declares. PURE.
//
// No fs, no Electron — tests/scad-parts.js runs it under plain node, and both
// main.js (desktop export) and web/server.js (Customize export) require it.
//
// THE CONVENTION. A multi-part model keeps every part in one file and selects
// one with a top-level string variable, offered to OpenSCAD's Customizer as a
// dropdown:
//
//     // @parts frame pegs
//     part = "assembly"; // [assembly, frame, pegs, plate]
//
// `part` (or the name after `@parts-var`) picks what the file draws. The
// `@parts` line lists the parts that are printed as SEPARATE files; each one is
// exported with `-D part="<name>"` to `<model>-<name>.<ext>`. Options that are
// not in the list ("assembly" = the object in use, "plate" = every part laid
// out on one bed) stay in the dropdown but are not split out.
//
// Without an `@parts` line, the separate parts are the dropdown options minus
// the views every multi-part file has: assembly / assembled / plate / print /
// all. A file with no such variable has no parts, and export stays one file.

const VIEW_NAMES = new Set(['assembly', 'assembled', 'plate', 'print', 'all', 'exploded']);
const NAME_RE = /^[A-Za-z0-9_-]+$/;

/** The top-level region OpenSCAD lets `-D` override: before the first module or function. */
function customizableRegion(src) {
  const m = /(^|\n)\s*(module|function)\s+[A-Za-z_$][\w$]*\s*\(/.exec(src);
  return m ? src.slice(0, m.index) : src;
}

/**
 * parseParts(src) -> null | { variable, parts: [name...], options: [name...], current }
 *
 * `parts` is never empty when the result is non-null, and every name is a safe
 * file-name fragment (letters, digits, `_`, `-`), because it becomes part of an
 * output path and a `-D` string value.
 */
function parseParts(src) {
  if (typeof src !== 'string' || !src) return null;
  const region = customizableRegion(src);
  const lines = region.split(/\r?\n/);

  let variable = 'part';
  let listed = null;
  for (const line of lines) {
    const v = /^\s*\/\/\s*@parts-var\s+([A-Za-z_$][\w$]*)\s*$/.exec(line);
    if (v) {
      variable = v[1];
      continue;
    }
    const p = /^\s*\/\/\s*@parts\s*:?\s+(.+?)\s*$/.exec(line);
    if (p) listed = p[1].split(/[\s,]+/).filter(Boolean);
  }

  // The selector assignment: `part = "x"; // [a, b, c]`. Last one wins, as in OpenSCAD.
  let current = null;
  let options = null;
  const assignRe = new RegExp(`^\\s*${variable.replace(/\$/g, '\\$')}\\s*=\\s*"([^"]*)"\\s*;?\\s*(?://\\s*\\[([^\\]]*)\\])?`);
  for (const line of lines) {
    if (/^\s*\/\//.test(line)) continue;
    const m = assignRe.exec(line);
    if (!m) continue;
    current = m[1];
    options = m[2]
      ? m[2].split(',').map((s) => s.trim().split(':')[0].trim()).filter(Boolean)
      : null;
  }
  if (current === null) return null; // the file has no part selector: nothing to split

  const known = options || [];
  let parts;
  if (listed) {
    parts = listed;
  } else {
    parts = known.filter((o) => !VIEW_NAMES.has(o.toLowerCase()));
  }
  parts = [...new Set(parts)].filter((n) => NAME_RE.test(n));
  if (!parts.length) return null;
  return { variable, parts, options: known, current };
}

/** The `-D` value that selects one part. Names are pre-validated by parseParts. */
function partDefine(variable, name) {
  if (!/^[A-Za-z_$][\w$]*$/.test(variable) || !NAME_RE.test(name)) return null;
  return `${variable}="${name}"`;
}

/** `stand.scad` + `pegs` + `.stl` -> `stand-pegs.stl`. */
function partFileName(scadFile, name, ext) {
  const base = String(scadFile).replace(/\\/g, '/').split('/').pop().replace(/\.scad$/i, '');
  return `${base}-${name}${ext}`;
}

module.exports = { parseParts, partDefine, partFileName, _internal: { VIEW_NAMES } };
