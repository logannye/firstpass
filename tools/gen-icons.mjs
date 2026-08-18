// Throwaway generator: emits js/icons.js from reference/icons.json.
//
// Why this exists: the path data for 19 Bootstrap Icons must be transcribed
// by machine, not by hand — a single mangled character in an SVG path is
// invisible in code review and wrong forever. This script reads the
// captured reference/icons.json verbatim, strips the "bi-" key prefix,
// appends one hand-specified Font Awesome "flask" entry, and serializes
// the whole PATHS table with JSON.stringify so every character is copied
// programmatically rather than retyped.
//
// Run with: node tools/gen-icons.mjs
// Safe to delete after js/icons.js has been generated and committed.

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "..");

const srcPath = path.join(repoRoot, "reference", "icons.json");
const outPath = path.join(repoRoot, "js", "icons.js");

const src = JSON.parse(readFileSync(srcPath, "utf8"));

const out = {};
for (const [key, value] of Object.entries(src)) {
  const name = key.replace(/^bi-/, "");
  out[name] = { viewBox: value.viewBox, inner: value.inner };
}

// Font Awesome Free "flask" glyph (CC BY 4.0). Path data taken verbatim
// from the task brief — the only hand-specified entry in this table.
out.flask = {
  viewBox: "0 0 448 512",
  inner:
    '<path d="M288 0L160 0 128 0C110.3 0 96 14.3 96 32s14.3 32 32 32l0 132.8c0 11.8-3.3 23.5-9.5 33.5L10.3 406.2C3.6 417.2 0 429.7 0 442.6C0 480.9 31.1 512 69.4 512l309.2 0c38.3 0 69.4-31.1 69.4-69.4c0-12.8-3.6-25.4-10.3-36.4L329.5 230.4c-6.2-10.1-9.5-21.7-9.5-33.5L320 64c17.7 0 32-14.3 32-32s-14.3-32-32-32L288 0zM192 196.8L192 64l64 0 0 132.8c0 23.7 6.6 46.9 19 67.1L309.5 320l-171 0L173 263.9c12.4-20.2 19-43.4 19-67.1z"></path>',
};

const body =
  `// Generated from reference/icons.json by tools/gen-icons.mjs. Do not hand-edit.\n` +
  `// Bootstrap Icons (MIT) and Font Awesome Free (CC BY 4.0) — see NOTICE.\n` +
  `(function (root) {\n` +
  `  "use strict";\n` +
  `  var PATHS = ${JSON.stringify(out, null, 2)};\n\n` +
  `  // extraClass is interpolated unescaped — every call site passes an internal\n` +
  `  // literal. Escape it here first if it ever derives from data or user input.\n` +
  `  function svg(name, extraClass) {\n` +
  `    var icon = PATHS[name];\n` +
  `    if (!icon) throw new Error("unknown icon: " + name);\n` +
  `    var cls = "bi bi-" + name + (extraClass ? " " + extraClass : "");\n` +
  `    return '<svg class="' + cls + '" viewBox="' + icon.viewBox +\n` +
  `           '" aria-hidden="true" focusable="false">' + icon.inner + "</svg>";\n` +
  `  }\n\n` +
  `  var api = { svg: svg, names: Object.keys(PATHS) };\n` +
  `  root.S1 = root.S1 || {};\n` +
  `  root.S1.icons = api;\n` +
  `  if (typeof module !== "undefined" && module.exports) module.exports = api;\n` +
  `})(typeof window !== "undefined" ? window : globalThis);\n`;

writeFileSync(outPath, body);
console.log("wrote js/icons.js —", Object.keys(out).length, "icons");
