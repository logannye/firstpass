// Draws the bank’s original SVG exhibits into img/.
//
// The figures are original artwork made by this script from numbers written
// here. Nothing is traced, scanned or adapted from a published image, an exam
// item or reference/. Each one is drawn the way the exam draws a figure: black
// on white, labelled axes, and no title or caption that names the finding the
// item asks about.
//
//   node tools/gen-figures.mjs          write img/*.svg
//   node tools/gen-figures.mjs --check  exit 1 if a committed file differs
//
// test/unit/figures.test.mjs runs the check, so a figure can only change by
// changing this file. Output is deterministic: no dates, no Math.random.

import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'img');

// ---------------------------------------------------------------------------
// Drawing primitives
// ---------------------------------------------------------------------------
const n = (v) => (Math.round(v * 10) / 10).toString();
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const FONT = 'font-family="Arial, Helvetica, sans-serif"';

function doc(w, h, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" ${FONT} font-size="13">\n` +
    `<rect width="${w}" height="${h}" fill="#fff"/>\n${body.filter(Boolean).join('\n')}\n</svg>\n`;
}
const line = (x1, y1, x2, y2, o = {}) =>
  `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${o.stroke || '#000'}" stroke-width="${o.w || 1.5}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>`;
const path = (pts, o = {}) =>
  `<path d="${pts.map(([x, y], i) => (i ? 'L' : 'M') + n(x) + ' ' + n(y)).join('')}${o.close ? 'Z' : ''}" fill="${o.fill || 'none'}" stroke="${o.stroke || '#000'}" stroke-width="${o.w || 2}" stroke-linejoin="round"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>`;
const smooth = (pts, o = {}) => {
  let d = 'M' + n(pts[0][0]) + ' ' + n(pts[0][1]);
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    d += 'C' + [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]].map(n).join(' ');
  }
  return `<path d="${d}" fill="none" stroke="#000" stroke-width="${o.w || 2}" stroke-linejoin="round"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>`;
};
const text = (x, y, s, o = {}) =>
  `<text x="${n(x)}" y="${n(y)}" text-anchor="${o.anchor || 'middle'}"${o.size ? ` font-size="${o.size}"` : ''}${o.bold ? ' font-weight="bold"' : ''}${o.rotate ? ` transform="rotate(${o.rotate} ${n(x)} ${n(y)})"` : ''}>${esc(s)}</text>`;
const circle = (x, y, r, o = {}) =>
  `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="${o.fill || '#fff'}" stroke="${o.stroke || '#000'}" stroke-width="${o.w || 1.5}"/>`;
const rect = (x, y, w, h, o = {}) =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${o.fill || '#fff'}" stroke="${o.stroke || '#000'}" stroke-width="${o.w ?? 1.5}"/>`;
const range = (a, b, step) => { const out = []; for (let v = a; v <= b + 1e-9; v += step) out.push(Math.round(v * 1e6) / 1e6); return out; };

// A set of axes with ticks and labels; returns the two scale functions and
// the SVG for the frame. `flipY` puts larger values lower (an audiogram).
function axes({ w = 520, h = 360, x, y, xLabel, yLabel, left = 64, right = 24, top = 20, bottom = 54, logX = false, flipY = false, xTickLabels, yTickLabels }) {
  const pw = w - left - right, ph = h - top - bottom;
  const tx = logX
    ? (v) => left + (Math.log10(v) - Math.log10(x.min)) / (Math.log10(x.max) - Math.log10(x.min)) * pw
    : (v) => left + (v - x.min) / (x.max - x.min) * pw;
  const ty = flipY
    ? (v) => top + (v - y.min) / (y.max - y.min) * ph
    : (v) => top + ph - (v - y.min) / (y.max - y.min) * ph;
  const out = [];
  out.push(line(left, top, left, top + ph), line(left, top + ph, left + pw, top + ph));
  (x.ticks || []).forEach((v, i) => {
    out.push(line(tx(v), top + ph, tx(v), top + ph + 5, { w: 1 }));
    out.push(text(tx(v), top + ph + 19, xTickLabels ? xTickLabels[i] : v));
  });
  (y.ticks || []).forEach((v, i) => {
    out.push(line(left - 5, ty(v), left, ty(v), { w: 1 }));
    out.push(text(left - 9, ty(v) + 4, yTickLabels ? yTickLabels[i] : v, { anchor: 'end' }));
  });
  if (xLabel) out.push(text(left + pw / 2, h - 12, xLabel));
  if (yLabel) out.push(text(16, top + ph / 2, yLabel, { rotate: -90 }));
  return { tx, ty, frame: out, left, top, pw, ph };
}
const curve = (ax, fn, a, b, steps, o) =>
  path(range(0, steps, 1).map((i) => { const v = a + (b - a) * i / steps; return [ax.tx(v), ax.ty(fn(v))]; }), o);
// A small solid/dashed key drawn inside the plot.
function key(x, y, rows) {
  return rows.map(([label, dash], i) =>
    line(x, y + i * 20, x + 34, y + i * 20, { w: 2, dash }) + text(x + 42, y + i * 20 + 4, label, { anchor: 'start' })).join('\n');
}

// ---------------------------------------------------------------------------
// Electrocardiogram rhythm strips: 25 mm/s and 10 mm/mV on a standard grid,
// 4 px to the millimetre.
// ---------------------------------------------------------------------------
const MM = 4;
const bump = (t, at, amp, sd) => amp * Math.exp(-((t - at) ** 2) / (2 * sd * sd));
// One sinus-conducted complex starting at `t0` (the onset of the P wave).
function complex(t, t0, { p = 0.12, qt = 0.38, tAmp = 0.28 } = {}) {
  const r = t0 + 0.16;
  return bump(t, t0 + 0.05, p, 0.022) + bump(t, r - 0.022, -0.09, 0.008) + bump(t, r, 1.05, 0.011) +
    bump(t, r + 0.024, -0.2, 0.01) + bump(t, r - 0.04 + qt - 0.09, tAmp, qt * 0.13);
}
function strip(seconds, signal, note) {
  const w = seconds * 25 * MM + 2, h = 40 * MM + 2 + (note ? 22 : 0), base = 24 * MM + 1;
  const out = [];
  for (let x = 0; x <= seconds * 25; x++) out.push(line(1 + x * MM, 1, 1 + x * MM, 1 + 40 * MM, { stroke: x % 5 ? '#f3c4c4' : '#e08a8a', w: x % 5 ? 0.5 : 1 }));
  for (let y = 0; y <= 40; y++) out.push(line(1, 1 + y * MM, 1 + seconds * 25 * MM, 1 + y * MM, { stroke: y % 5 ? '#f3c4c4' : '#e08a8a', w: y % 5 ? 0.5 : 1 }));
  const pts = [];
  for (let t = 0; t <= seconds; t += 0.004) pts.push([1 + t * 25 * MM, base - signal(t) * 10 * MM]);
  out.push(path(pts, { w: 1.6 }));
  if (note) out.push(text(4, h - 6, note, { anchor: 'start', size: 12 }));
  return doc(w, h, out);
}

// Irregular R-R intervals, no P waves, a fine irregular baseline.
function ecgIrregular() {
  const rr = [0.40, 0.52, 0.36, 0.60, 0.44, 0.34, 0.56, 0.42, 0.50, 0.38, 0.62, 0.40, 0.46, 0.54];
  const beats = []; let t = 0.22;
  for (const d of rr) { beats.push(t); t += d; }
  const waves = [[7.4, 0.028, 0.4], [9.1, 0.026, 1.9], [11.2, 0.020, 4.1], [6.1, 0.012, 2.6], [13.0, 0.012, 0.9]];
  return strip(6, (s) => {
    let v = waves.reduce((a, [f, amp, ph]) => a + amp * Math.sin(2 * Math.PI * f * s + ph), 0);
    for (const b of beats) v += complex(s, b - 0.16, { p: 0, qt: 0.30, tAmp: 0.09 });
    return v;
  }, '25 mm/s, 10 mm/mV');
}

// ---------------------------------------------------------------------------
// Physiology and pharmacology plots
// ---------------------------------------------------------------------------
function pressureVolume() {
  const ax = axes({ x: { min: 0, max: 200, ticks: range(0, 200, 50) }, y: { min: 0, max: 200, ticks: range(0, 200, 50) },
    xLabel: 'Left ventricular volume (mL)', yLabel: 'Left ventricular pressure (mm Hg)' });
  const edp = (v) => 3 + 0.00045 * v * v;
  const loop = (edv, esv, open, pes, peak, o) => {
    const pts = [[edv, edp(edv)], [edv, open]];
    for (let i = 1; i <= 24; i++) {                    // ejection: an arc from valve opening to end systole
      const u = i / 24, v = edv + (esv - edv) * u;
      pts.push([v, open + (pes - open) * u + (peak - Math.max(open, pes)) * 1.6 * Math.sin(Math.PI * u) * (1 - 0.35 * u)]);
    }
    pts.push([esv, edp(esv)]);
    for (let i = 1; i <= 20; i++) { const v = esv + (edv - esv) * i / 20; pts.push([v, edp(v)]); }
    return path(pts.map(([v, p]) => [ax.tx(v), ax.ty(p)]), o);
  };
  return doc(520, 360, [...ax.frame,
    loop(140, 60, 80, 100, 118, { w: 2.2 }),
    loop(140, 90, 112, 160, 168, { w: 2.2, dash: '7 5' }),
    key(ax.left + 18, ax.top + 14, [['Before', null], ['After', '7 5']])]);
}

function flowVolume() {
  const ax = axes({ h: 400, x: { min: 0, max: 5, ticks: range(0, 5, 1) }, y: { min: -8, max: 10, ticks: range(-8, 10, 2) },
    xLabel: 'Volume exhaled from total lung capacity (L)', yLabel: 'Flow (L/s)' });
  const P = (pts, o) => smooth(pts.map(([v, f]) => [ax.tx(v), ax.ty(f)]), o);
  const predicted = [[0, 0], [0.1, 4.2], [0.22, 7.4], [0.36, 8.6], [0.55, 8.2]];
  for (const v of range(0.9, 4.2, 0.3)) predicted.push([v, 8.2 * (4.2 - v) / (4.2 - 0.55)]);
  for (const u of range(0.05, 1, 0.05)) predicted.push([4.2 - 4.2 * u, -6 * Math.sin(Math.PI * u) ** 0.8]);
  const patient = [[0, 0], [0.1, 1.9], [0.25, 2.8], [0.5, 3.0], [1.2, 3.0], [2.0, 3.0], [2.7, 2.9], [3.2, 2.3], [3.7, 1.0], [4.0, 0],
    [3.9, -1.6], [3.65, -2.6], [3.2, -2.9], [2.4, -3.0], [1.6, -3.0], [0.9, -2.95], [0.45, -2.6], [0.15, -1.5], [0, 0]];
  return doc(520, 400, [...ax.frame, line(ax.tx(0), ax.ty(0), ax.tx(5), ax.ty(0), { w: 1 }),
    P(predicted, { w: 1.8, dash: '6 5' }), P(patient, { w: 2.4 }),
    text(ax.tx(4.6), ax.ty(7.8), 'Expiration', { size: 12 }), text(ax.tx(4.6), ax.ty(-6.6), 'Inspiration', { size: 12 }),
    key(ax.tx(2.5), ax.ty(9.2), [['Predicted', '6 5'], ['Patient', null]])]);
}

function lungVolumes() {
  const ax = axes({ w: 560, x: { min: 0, max: 44, ticks: [] }, y: { min: 0, max: 6.2, ticks: range(0, 6, 1) },
    xLabel: 'Time', yLabel: 'Lung volume (L)', right: 150 });
  const tidal = (t) => 2.65 - 0.25 * Math.cos(2 * Math.PI * t / 4);
  const trace = (t) => {
    if (t < 12) return tidal(t);
    if (t < 16) return 2.4 + (5.8 - 2.4) * (1 - Math.cos(Math.PI * (t - 12) / 4)) / 2;
    if (t < 22) return 5.8 + (1.2 - 5.8) * (1 - Math.cos(Math.PI * (t - 16) / 6)) / 2;
    if (t < 24) return 1.2 + (2.4 - 1.2) * (1 - Math.cos(Math.PI * (t - 22) / 2)) / 2;
    return tidal(t);
  };
  const x0 = ax.left + ax.pw + 18;
  const bracket = (lo, hi, label, col) => {
    const x = x0 + col * 32;
    return [line(x, ax.ty(lo) - 1, x, ax.ty(hi) + 1, { w: 1.3 }), line(x - 5, ax.ty(lo) - 1, x + 5, ax.ty(lo) - 1, { w: 1.3 }),
      line(x - 5, ax.ty(hi) + 1, x + 5, ax.ty(hi) + 1, { w: 1.3 }), text(x + 13, (ax.ty(lo) + ax.ty(hi)) / 2 + 5, label, { bold: true, size: 15 })].join('\n');
  };
  const guide = (v) => line(ax.left, ax.ty(v), x0 + 110, ax.ty(v), { w: 0.7, dash: '2 4', stroke: '#666' });
  return doc(560, 360, [...ax.frame, ...[5.8, 2.9, 2.4, 1.2].map(guide), curve(ax, trace, 0, 44, 440, { w: 2 }),
    bracket(2.9, 5.8, 'A', 0), bracket(2.4, 2.9, 'B', 0), bracket(1.2, 2.4, 'C', 0), bracket(0, 1.2, 'D', 0), bracket(1.2, 5.8, 'E', 2)]);
}

function glucoseTitration() {
  const ax = axes({ x: { min: 0, max: 600, ticks: range(0, 600, 100) }, y: { min: 0, max: 600, ticks: range(0, 600, 100) },
    xLabel: 'Plasma glucose concentration (mg/dL)', yLabel: 'Glucose (mg/min)' });
  const filtered = (p) => 1.25 * p;
  // Reabsorption follows the filtered load, then bends over to its maximum.
  const reab = (tm) => (p) => { const f = filtered(p), k = 0.035; return f - Math.log(1 + Math.exp(k * (f - tm))) / k; };
  const before = reab(375), after = reab(170);
  const lab = (p, v, s) => text(ax.tx(p), ax.ty(v), s, { size: 12, anchor: 'start' });
  return doc(520, 360, [...ax.frame,
    curve(ax, filtered, 0, 480, 40, { w: 1.6 }),
    curve(ax, before, 0, 600, 120, { w: 2.2 }), curve(ax, (p) => filtered(p) - before(p), 0, 600, 120, { w: 2.2 }),
    curve(ax, after, 0, 600, 120, { w: 2.2, dash: '7 5' }), curve(ax, (p) => filtered(p) - after(p), 0, 600, 120, { w: 2.2, dash: '7 5' }),
    lab(352, 540, 'Filtered'), lab(505, 396, 'Reabsorbed'), lab(505, 192, 'Reabsorbed'), lab(455, 318, 'Excreted'), lab(505, 478, 'Excreted'),
    key(ax.left + 18, ax.top + 14, [['Before treatment', null], ['After treatment', '7 5']])]);
}

function oxygenContent() {
  const ax = axes({ x: { min: 0, max: 100, ticks: range(0, 100, 20) }, y: { min: 0, max: 30, ticks: range(0, 30, 5) },
    xLabel: 'Partial pressure of oxygen (mm Hg)', yLabel: 'Oxygen content (mL/dL)' });
  const sat = (p50, hill) => (p) => (p ** hill) / (p50 ** hill + p ** hill);
  const curves = [['A', 20, sat(27, 2.7), 74], ['B', 15, sat(27, 2.7), 74], ['C', 7.5, sat(27, 2.7), 46], ['D', 7.5, sat(11, 1.9), 13]];
  const out = [...ax.frame];
  for (const [label, hb, s, at] of curves) {
    const f = (p) => 1.34 * hb * s(p);
    out.push(curve(ax, f, 0, 100, 100, { w: 2.2 }));
    out.push(text(ax.tx(at), ax.ty(f(at)) + (label === 'C' ? 20 : -9), label, { bold: true, size: 15 }));
  }
  return doc(520, 360, out);
}

function audiogram() {
  const freqs = [250, 500, 1000, 2000, 4000, 8000];
  const ax = axes({ x: { min: 177, max: 11314, ticks: freqs }, y: { min: -10, max: 110, ticks: range(0, 100, 20) },
    xLabel: 'Frequency (Hz)', yLabel: 'Hearing level (dB)', logX: true, flipY: true, top: 34 });
  const air = [10, 10, 15, 30, 55, 70], bone = [10, 10, 15, 30, 55, null];
  const out = [...ax.frame];
  for (const v of range(0, 100, 20)) out.push(line(ax.left, ax.ty(v), ax.left + ax.pw, ax.ty(v), { w: 0.6, stroke: '#bbb' }));
  for (const f of freqs) out.push(line(ax.tx(f), ax.top, ax.tx(f), ax.top + ax.ph, { w: 0.6, stroke: '#bbb' }));
  out.push(path(freqs.map((f, i) => [ax.tx(f), ax.ty(air[i])]), { w: 1.8 }));
  freqs.forEach((f, i) => {
    out.push(circle(ax.tx(f), ax.ty(air[i]), 6));
    if (bone[i] != null) out.push(text(ax.tx(f) - 17, ax.ty(bone[i]) + 5, '<', { bold: true, size: 15 }));
  });
  out.push(circle(ax.left + 24, 16, 6), text(ax.left + 36, 20, 'Air conduction', { anchor: 'start', size: 12 }),
    text(ax.left + 172, 21, '<', { bold: true, size: 15 }), text(ax.left + 184, 20, 'Bone conduction', { anchor: 'start', size: 12 }));
  return doc(520, 360, out);
}

function manometry() {
  const w = 540, h = 350, left = 190, pw = 320, rowH = 92, top = 34;
  const tx = (t) => left + t / 20 * pw;
  const rows = [
    ['Proximal esophagus', (t) => 6 + bump(t, 5.6, 70, 0.55), 100],
    ['Distal esophagus', (t) => 8 + 1.4 * Math.sin(t * 2.1) + 0.9 * Math.sin(t * 5.3), 100],
    ['Lower esophageal sphincter', (t) => 56 + 3 * Math.sin(t * 1.3) + 1.5 * Math.sin(t * 3.7), 100],
  ];
  const out = [];
  rows.forEach(([label, fn, max], r) => {
    const y0 = top + (r + 1) * rowH - 12, ty = (p) => y0 - p / max * (rowH - 22);
    out.push(line(left, y0, left + pw, y0, { w: 1 }), line(left, y0, left, ty(max), { w: 1 }));
    for (const p of [0, 50, 100]) out.push(line(left - 4, ty(p), left, ty(p), { w: 1 }), text(left - 8, ty(p) + 4, p, { anchor: 'end', size: 11 }));
    const words = label.split(' ');
    const lines = words.length > 2 ? [words.slice(0, 2).join(' '), words.slice(2).join(' ')] : [label];
    lines.forEach((s, i) => out.push(text(12, ty(50) + 4 + (i - (lines.length - 1) / 2) * 15, s, { anchor: 'start', size: 12 })));
    out.push(path(range(0, 200, 1).map((i) => [tx(i / 10), ty(fn(i / 10))]), { w: 1.8 }));
  });
  const yb = top + 3 * rowH - 12;
  for (const t of range(0, 20, 5)) out.push(line(tx(t), yb, tx(t), yb + 5, { w: 1 }), text(tx(t), yb + 19, t));
  out.push(text(left + pw / 2, h - 12, 'Time (seconds)'), text(146, top + 1.5 * rowH, 'Pressure (mm Hg)', { size: 12, rotate: -90 }));
  out.push(line(tx(4), top - 2, tx(4), top + 16, { w: 1.5 }), path([[tx(4) - 5, top + 9], [tx(4), top + 18], [tx(4) + 5, top + 9]], { w: 1.5 }),
    text(tx(4), top - 8, 'Swallow', { size: 12 }));
  return doc(w, h, out);
}

function calciumPth() {
  const ax = axes({ x: { min: 7, max: 13, ticks: range(7, 13, 1) }, y: { min: 0, max: 100, ticks: range(0, 100, 25) },
    xLabel: 'Serum calcium concentration (mg/dL)', yLabel: 'Parathyroid hormone secretion (% of maximum)' });
  const sig = (set) => (ca) => 5 + 95 / (1 + Math.exp((ca - set) / 0.28));
  return doc(520, 360, [...ax.frame, curve(ax, sig(9.3), 7, 13, 120, { w: 2.2 }), curve(ax, sig(10.9), 7, 13, 120, { w: 2.2, dash: '7 5' }),
    key(ax.tx(11.2), ax.top + 14, [['Healthy persons', null], ['Patient', '7 5']])]);
}

function doseResponse() {
  const ax = axes({ x: { min: 0.01, max: 1000, ticks: [0.01, 0.1, 1, 10, 100, 1000] }, y: { min: 0, max: 100, ticks: range(0, 100, 25) },
    xLabel: 'Concentration of drug X (nM)', yLabel: 'Contraction (% of maximum)', logX: true });
  const hill = (max, ec50) => (c) => max * c / (ec50 + c);
  const pts = (fn, o) => path(range(-2, 3, 0.05).map((e) => [ax.tx(10 ** e), ax.ty(fn(10 ** e))]), o);
  return doc(520, 360, [...ax.frame, pts(hill(100, 1), { w: 2.2 }), pts(hill(45, 1), { w: 2.2, dash: '7 5' }),
    key(ax.left + 18, ax.top + 14, [['Drug X alone', null], ['Drug X with drug Y', '7 5']])]);
}

function doubleReciprocal() {
  const w = 520, h = 360, ox = 200, oy = 290, sx = 62, sy = 46;   // origin sits inside the plot: the x-intercepts are negative
  const tx = (v) => ox + v * sx, ty = (v) => oy - v * sy;
  const out = [line(tx(-2.6), oy, tx(4.6), oy), line(ox, ty(-0.3), ox, ty(5.6))];
  const drawn = (slope, o) => path([[tx(-1 / slope), ty(0)], [tx(4.3), ty(1 + slope * 4.3)]], o);
  out.push(drawn(0.5, { w: 2.2 }), drawn(1.0, { w: 2.2, dash: '7 5' }));
  out.push(text(tx(4.6), oy + 22, '1/[S]', { anchor: 'end' }), text(ox - 10, ty(5.5), '1/V', { anchor: 'end' }), text(ox - 8, oy + 16, '0', { anchor: 'end', size: 12 }));
  out.push(key(tx(1.6), ty(0.75), [['Without drug', null], ['With drug', '7 5']]));
  return doc(w, h, out);
}

function survival() {
  const ax = axes({ x: { min: 0, max: 36, ticks: range(0, 36, 4) }, y: { min: 0, max: 100, ticks: range(0, 100, 10) },
    xLabel: 'Months after randomization', yLabel: 'Patients alive (%)' });
  const steps = (pairs, o) => {
    const pts = [[0, 100]]; let last = 100;
    for (const [t, v] of pairs) { pts.push([t, last], [t, v]); last = v; }
    pts.push([36, last]);
    return path(pts.map(([t, v]) => [ax.tx(t), ax.ty(v)]), o);
  };
  const out = [...ax.frame];
  for (const v of range(10, 100, 10)) out.push(line(ax.left, ax.ty(v), ax.left + ax.pw, ax.ty(v), { w: 0.6, stroke: '#ccc' }));
  out.push(steps([[2, 92], [4, 84], [6, 76], [8, 68], [10, 58], [12, 46], [14, 38], [16, 31], [20, 24], [24, 18], [28, 14], [32, 11]], { w: 2.2, dash: '7 5' }));
  out.push(steps([[2, 96], [4, 91], [6, 86], [8, 80], [10, 74], [12, 68], [14, 63], [16, 58], [20, 47], [24, 39], [28, 32], [32, 27]], { w: 2.2 }));
  out.push(key(ax.tx(22), ax.top + 14, [['New drug', null], ['Placebo', '7 5']]));
  return doc(520, 360, out);
}

function forest() {
  const w = 540, h = 350, left = 120, pw = 380, top = 30, rowH = 40;
  const tx = (v) => left + (Math.log2(v) + 2) / 4 * pw;                     // 0.25 to 4 on a log scale
  const studies = [['Study A', 0.70, 0.38, 1.29, 7], ['Study B', 1.10, 0.52, 2.33, 6], ['Study C', 0.62, 0.30, 1.28, 6],
    ['Study D', 0.79, 0.69, 0.90, 14], ['Study E', 0.90, 0.55, 1.47, 9]];
  const out = [];
  studies.forEach(([name, rr, lo, hi, size], i) => {
    const y = top + (i + 0.5) * rowH;
    out.push(text(12, y + 4, name, { anchor: 'start' }), line(tx(lo), y, tx(hi), y, { w: 1.5 }),
      rect(tx(rr) - size / 2, y - size / 2, size, size, { fill: '#000', w: 0 }));
  });
  const yp = top + 5.6 * rowH, pooled = [0.81, 0.71, 0.92];
  out.push(text(12, yp + 4, 'Pooled', { anchor: 'start' }),
    path([[tx(pooled[1]), yp], [tx(pooled[0]), yp - 8], [tx(pooled[2]), yp], [tx(pooled[0]), yp + 8]], { fill: '#000', close: true, w: 1 }));
  const yb = top + 6.3 * rowH;
  out.push(line(left, yb, left + pw, yb), line(tx(1), top - 6, tx(1), yb, { w: 1, dash: '4 4' }));
  for (const v of [0.25, 0.5, 1, 2, 4]) out.push(line(tx(v), yb, tx(v), yb + 5, { w: 1 }), text(tx(v), yb + 19, v));
  out.push(text(tx(0.5), yb + 37, 'Favors new anticoagulant', { size: 12 }), text(tx(2), yb + 37, 'Favors warfarin', { size: 12 }));
  out.push(text(left + pw / 2, h - 10, 'Relative risk for stroke (95% confidence interval)'));
  return doc(w, h, out);
}

// ---------------------------------------------------------------------------
// Pedigrees. `people` are [id, generation row, column, sex, affected, extras].
// ---------------------------------------------------------------------------
function pedigree({ people, couples, w = 520, h = 330, colW = 62, rowH = 104, x0 = 70, y0 = 46, legend = 'Affected' }) {
  const S = 15, pos = {};
  for (const [id, row, col] of people) pos[id] = [x0 + col * colW, y0 + row * rowH];
  const out = [];
  for (const [a, b, kids] of couples) {
    const [ax, ay] = pos[a], [bx] = pos[b], mid = (ax + bx) / 2;
    out.push(line(ax, ay, bx, ay));
    if (!kids.length) continue;
    const ky = pos[kids[0]][1], bar = ky - 42, xs = kids.map((k) => pos[k][0]);
    out.push(line(mid, ay, mid, bar), line(Math.min(...xs, mid), bar, Math.max(...xs, mid), bar));
    for (const x of xs) out.push(line(x, bar, x, ky));
  }
  for (const [id, row, , sex, affected, extra = {}] of people) {
    const [x, y] = pos[id], fill = affected ? '#000' : '#fff';
    out.push(sex === 'M' ? rect(x - S, y - S, 2 * S, 2 * S, { fill }) : circle(x, y, S, { fill }));
    if (extra.dead) out.push(line(x - S - 6, y + S + 6, x + S + 6, y - S - 6, { w: 1.5 }));
    if (extra.proband) out.push(line(x - 40, y + 34, x - S - 4, y + S + 2, { w: 1.5 }),
      path([[x - S - 13, y + S + 4], [x - S - 3, y + S + 1], [x - S - 6, y + S + 11]], { fill: '#000', close: true, w: 1 }));
    out.push(text(x, y + S + 18 + (extra.proband || extra.dead ? 4 : 0), id.split('-')[1], { size: 12 }));
    void row;
  }
  const rows = [...new Set(people.map((p) => p[1]))];
  rows.forEach((r) => out.push(text(22, y0 + r * rowH + 5, ['I', 'II', 'III', 'IV'][r], { bold: true })));
  out.push(rect(w - 150, h - 30, 16, 16, { fill: '#000' }), circle(w - 118, h - 22, 8, { fill: '#000' }), text(w - 102, h - 17, legend, { anchor: 'start', size: 12 }));
  return doc(w, h, out);
}

// Only males are affected, and they are related through unaffected women.
function pedigreeMalesThroughMothers() {
  return pedigree({
    people: [['I-1', 0, 2, 'M', 0], ['I-2', 0, 3, 'F', 0],
      ['II-1', 1, 0, 'M', 0], ['II-2', 1, 1, 'F', 0], ['II-3', 1, 3, 'M', 1, { dead: true }], ['II-4', 1, 5, 'F', 0], ['II-5', 1, 6, 'M', 0],
      ['III-1', 2, 0, 'F', 0], ['III-2', 2, 1, 'M', 1, { proband: true }], ['III-3', 2, 2, 'M', 0], ['III-4', 2, 5, 'M', 1], ['III-5', 2, 6, 'F', 0]],
    couples: [['I-1', 'I-2', ['II-2', 'II-3', 'II-4']], ['II-1', 'II-2', ['III-1', 'III-2', 'III-3']], ['II-4', 'II-5', ['III-4', 'III-5']]],
    colW: 64,
  });
}
// Every child of an affected woman is affected; no child of an affected man is.
function pedigreeMaternalLine() {
  return pedigree({
    people: [['I-1', 0, 2, 'M', 0], ['I-2', 0, 3, 'F', 1],
      ['II-1', 1, 0, 'M', 0], ['II-2', 1, 1, 'F', 1], ['II-3', 1, 5, 'M', 1], ['II-4', 1, 6, 'F', 0],
      ['III-1', 2, 0, 'M', 1, { proband: true }], ['III-2', 2, 1, 'F', 1], ['III-3', 2, 2, 'M', 1],
      ['III-4', 2, 4, 'F', 0], ['III-5', 2, 5, 'M', 0], ['III-6', 2, 6, 'F', 0]],
    couples: [['I-1', 'I-2', ['II-2', 'II-3']], ['II-1', 'II-2', ['III-1', 'III-2', 'III-3']], ['II-3', 'II-4', ['III-4', 'III-5', 'III-6']]],
    colW: 64,
  });
}

// ---------------------------------------------------------------------------
// A schematic transverse section of the cervical spinal cord with five
// lettered areas. Posterior is at the top.
// ---------------------------------------------------------------------------
function spinalCord() {
  const w = 480, h = 380, cx = 240, cy = 196;
  const out = [];
  // White matter outline: a rounded oval with a shallow anterior fissure.
  out.push(`<path d="M${cx} ${cy - 132} C${cx + 150} ${cy - 132} ${cx + 190} ${cy - 40} ${cx + 176} ${cy + 30} C${cx + 160} ${cy + 108} ${cx + 70} ${cy + 136} ${cx + 12} ${cy + 130} L${cx} ${cy + 78} L${cx - 12} ${cy + 130} C${cx - 70} ${cy + 136} ${cx - 160} ${cy + 108} ${cx - 176} ${cy + 30} C${cx - 190} ${cy - 40} ${cx - 150} ${cy - 132} ${cx} ${cy - 132} Z" fill="#fff" stroke="#000" stroke-width="2"/>`);
  // Gray matter: a butterfly, drawn as one half and mirrored.
  const half = (s) => `M${cx} ${cy - 14} C${cx + s * 22} ${cy - 16} ${cx + s * 34} ${cy - 40} ${cx + s * 52} ${cy - 104} C${cx + s * 58} ${cy - 122} ${cx + s * 80} ${cy - 112} ${cx + s * 76} ${cy - 92} C${cx + s * 68} ${cy - 50} ${cx + s * 74} ${cy - 20} ${cx + s * 96} ${cy + 6} C${cx + s * 124} ${cy + 40} ${cx + s * 110} ${cy + 92} ${cx + s * 74} ${cy + 88} C${cx + s * 44} ${cy + 86} ${cx + s * 36} ${cy + 44} ${cx + s * 24} ${cy + 22} C${cx + s * 18} ${cy + 14} ${cx + s * 8} ${cy + 14} ${cx} ${cy + 14}`;
  out.push(`<path d="${half(1)}" fill="#cfcfcf" stroke="#000" stroke-width="1.5"/>`, `<path d="${half(-1)}" fill="#cfcfcf" stroke="#000" stroke-width="1.5"/>`);
  out.push(circle(cx, cy, 3.5, { fill: '#fff', w: 1.2 }));
  // Lettered areas: a hatched patch, a leader line and a letter outside.
  const area = (d, lx, ly, px, py, label) => [
    `<path d="${d}" fill="#000" fill-opacity="0.32" stroke="#000" stroke-width="1" stroke-dasharray="3 2"/>`,
    line(px, py, lx, ly, { w: 1.2 }), text(lx + (lx < cx ? -12 : 12), ly + 6, label, { bold: true, size: 17 })].join('\n');
  out.push(area(`M${cx - 34} ${cy - 118} C${cx - 14} ${cy - 124} ${cx + 14} ${cy - 124} ${cx + 34} ${cy - 118} L${cx + 22} ${cy - 44} L${cx - 22} ${cy - 44} Z`, cx + 150, cy - 150, cx + 16, cy - 96, 'A'));
  out.push(area(`M${cx - 150} ${cy - 62} C${cx - 132} ${cy - 84} ${cx - 104} ${cy - 84} ${cx - 92} ${cy - 62} C${cx - 86} ${cy - 40} ${cx - 104} ${cy - 22} ${cx - 126} ${cy - 24} C${cx - 146} ${cy - 28} ${cx - 158} ${cy - 44} ${cx - 150} ${cy - 62} Z`, cx - 214, cy - 96, cx - 140, cy - 60, 'B'));
  out.push(area(`M${cx - 20} ${cy + 16} L${cx + 20} ${cy + 16} L${cx + 12} ${cy + 34} L${cx - 12} ${cy + 34} Z`, cx + 48, cy + 158, cx + 4, cy + 30, 'C'));
  out.push(area(`M${cx + 58} ${cy + 34} C${cx + 78} ${cy + 22} ${cx + 104} ${cy + 40} ${cx + 100} ${cy + 62} C${cx + 96} ${cy + 80} ${cx + 70} ${cy + 82} ${cx + 58} ${cy + 66} C${cx + 52} ${cy + 54} ${cx + 52} ${cy + 42} ${cx + 58} ${cy + 34} Z`, cx + 214, cy + 20, cx + 96, cy + 52, 'D'));
  out.push(area(`M${cx - 152} ${cy + 44} C${cx - 132} ${cy + 34} ${cx - 116} ${cy + 50} ${cx - 104} ${cy + 78} C${cx - 96} ${cy + 100} ${cx - 104} ${cy + 114} ${cx - 122} ${cy + 104} C${cx - 142} ${cy + 92} ${cx - 160} ${cy + 66} ${cx - 152} ${cy + 44} Z`, cx - 214, cy + 130, cx - 140, cy + 84, 'E'));
  out.push(text(cx, 20, 'Posterior', { size: 12 }), text(cx, h - 10, 'Anterior', { size: 12 }));
  return doc(w, h, out);
}

// ---------------------------------------------------------------------------
// Second set (q321 onward). A few more primitives first: a spline as a path
// string so it can be stroked more than once, and a seeded generator so that
// scattered points are the same on every run.
// ---------------------------------------------------------------------------
const splineD = (pts) => {
  let d = 'M' + n(pts[0][0]) + ' ' + n(pts[0][1]);
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    d += 'C' + [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]].map(n).join(' ');
  }
  return d;
};
const stroke = (d, o = {}) =>
  `<path d="${d}" fill="${o.fill || 'none'}" stroke="${o.stroke || '#000'}" stroke-width="${o.w || 2}" stroke-linecap="${o.cap || 'butt'}" stroke-linejoin="round"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>`;
const dot = (x, y, r = 3) => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="#000"/>`;
const ellipse = (cx, cy, rx, ry, o = {}) =>
  `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${rx}" ry="${ry}" fill="${o.fill || '#fff'}" stroke="${o.stroke || '#000'}" stroke-width="${o.w ?? 1.5}"/>`;
const rounded = (x, y, w, h, r, o = {}) =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}" fill="${o.fill || '#fff'}" stroke="#000" stroke-width="${o.w ?? 1.2}"/>`;
const letter = (x, y, s) => text(x, y, s, { bold: true, size: 17 });
const random = (seed) => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
const gaussian = (u) => () => { const a = Math.sqrt(-2 * Math.log(1 - u())); return a * Math.cos(2 * Math.PI * u()); };

// Simultaneous left ventricular and aortic pressures over two beats.
function pressureTracings() {
  const ax = axes({ x: { min: 0, max: 1.6, ticks: range(0, 1.6, 0.4) }, y: { min: 0, max: 180, ticks: range(0, 180, 20) },
    xLabel: 'Time (seconds)', yLabel: 'Pressure (mm Hg)' });
  const lv = [[0, 22], [0.03, 32], [0.05, 47], [0.09, 110], [0.13, 146], [0.18, 158], [0.23, 152], [0.29, 128], [0.33, 106], [0.36, 60], [0.39, 24], [0.42, 9], [0.46, 8], [0.55, 12], [0.65, 16], [0.74, 20]];
  const ao = [[0, 47], [0.05, 47], [0.09, 108], [0.13, 144], [0.18, 157], [0.23, 151], [0.29, 127], [0.33, 106], [0.36, 98], [0.4, 89], [0.48, 74], [0.56, 62], [0.66, 53], [0.74, 49]];
  const two = (beat, end) => [...beat, ...beat.map(([t, p]) => [t + 0.8, p]), [1.6, end]].map(([t, p]) => [ax.tx(t), ax.ty(p)]);
  return doc(520, 360, [...ax.frame, stroke(splineD(two(ao, 47)), { w: 2, dash: '7 5' }), stroke(splineD(two(lv, 22)), { w: 2.2 }),
    key(ax.tx(0.4), ax.ty(172), [['Left ventricle', null], ['Aorta', '7 5']])]);
}

// Pacemaker potentials at two rates: the same action potential, with the slow
// diastolic depolarization taking 0.6 s in one recording and 0.3 s in the other.
function nodalPotentials() {
  const w = 540, h = 390, left = 74, pw = 440, top = 30, panelH = 130, gap = 46;
  const tx = (t) => left + t / 3 * pw;
  const cycle = (T) => (t) => {
    const u = t % T, rise = T - 0.2;
    if (u < rise) return -60 + 20 * (u / rise) ** 1.15;
    if (u < rise + 0.07) { const x = (u - rise) / 0.07; return -40 + 50 * x * x * (3 - 2 * x); }
    return -25 + 35 * Math.cos(Math.PI * (u - rise - 0.07) / 0.13);
  };
  const out = [];
  [['Before', 0.8], ['After', 0.5]].forEach(([label, T], i) => {
    const y0 = top + i * (panelH + gap), ty = (v) => y0 + (20 - v) / 100 * panelH, fn = cycle(T);
    out.push(line(left, y0, left, y0 + panelH), line(left, y0 + panelH, left + pw, y0 + panelH));
    for (const v of [0, -30, -60]) out.push(line(left - 5, ty(v), left, ty(v), { w: 1 }), text(left - 9, ty(v) + 4, v < 0 ? '−' + -v : v, { anchor: 'end' }));
    out.push(text(left + 8, y0 - 10, label, { anchor: 'start' }));
    out.push(path(range(0, 600, 1).map((k) => [tx(k / 200), ty(fn(k / 200))]), { w: 1.8 }));
    for (const t of range(0, 3, 1)) out.push(line(tx(t), y0 + panelH, tx(t), y0 + panelH + 5, { w: 1 }), text(tx(t), y0 + panelH + 19, t));
  });
  out.push(text(left + pw / 2, h - 10, 'Time (seconds)'), text(18, top + panelH + gap / 2, 'Membrane potential (mV)', { rotate: -90 }));
  return doc(w, h, out);
}

// Bicarbonate against pH with three PCO2 isobars from the Henderson-Hasselbalch
// equation, a normal point and five lettered points.
function acidBase() {
  const phs = range(7.0, 7.8, 0.1);
  const ax = axes({ w: 540, h: 400, x: { min: 7.0, max: 7.8, ticks: phs }, y: { min: 0, max: 48, ticks: range(0, 48, 8) },
    xLabel: 'Arterial pH', yLabel: 'Plasma bicarbonate concentration (mEq/L)', xTickLabels: phs.map((v) => v.toFixed(1)) });
  const iso = (p) => (ph) => 0.03 * p * 10 ** (ph - 6.1);
  const out = [...ax.frame];
  for (const [p, to, lx, ly] of [[80, 7.4, 7.33, 46.6], [40, 7.7, 7.635, 46.6], [20, 7.8, 7.79, 32.6]]) {
    out.push(curve(ax, iso(p), 7.0, to, 60, { w: 1.6 }), text(ax.tx(lx), ax.ty(ly), `PCO₂ = ${p} mm Hg`, { anchor: 'end', size: 12 }));
  }
  const points = [['N', 7.40, 24, 12, 16], ['A', 7.21, 27, 11, 16], ['B', 7.38, 34, 13, 5], ['C', 7.29, 12, 13, 5], ['D', 7.55, 21, 13, 5], ['E', 7.50, 36, 13, 5]];
  for (const [label, ph, hco3, dx, dy] of points) out.push(dot(ax.tx(ph), ax.ty(hco3), 4.5), letter(ax.tx(ph) + dx, ax.ty(hco3) + dy, label));
  return doc(540, 400, out);
}

// A schematic nephron and collecting duct with five lettered sites.
function nephron() {
  const w = 470, h = 420;
  const thick = [10, 6], thin = [5, 2];
  const parts = [
    [[[390, 52], [390, 402]], [15, 10]],
    [[[136, 80], [160, 64], [184, 84], [204, 62], [226, 80], [240, 106], [218, 122], [198, 142], [214, 162], [214, 200], [214, 252]], thick],
    [[[214, 252], [214, 300], [214, 350], [226, 370], [242, 378], [258, 370], [270, 350], [270, 290]], thin],
    [[[270, 290], [270, 200], [270, 112]], thick],
    [[[270, 112], [280, 92], [300, 84], [314, 104], [332, 112], [344, 92], [360, 86], [372, 104], [388, 132]], thick],
  ];
  const out = [line(30, 232, 440, 232, { w: 1, dash: '3 5', stroke: '#666' }),
    text(34, 224, 'Cortex', { anchor: 'start', size: 12 }), text(34, 248, 'Medulla', { anchor: 'start', size: 12 }),
    line(58, 64, 96, 74, { w: 3 }), line(58, 96, 96, 86, { w: 3 }), circle(110, 80, 27, { w: 2 }), circle(110, 80, 17, { fill: '#bbb', w: 1.2 })];
  for (const [pts, [outer]] of parts) out.push(stroke(splineD(pts), { w: outer, cap: 'round' }));
  for (const [pts, [, inner]] of parts) out.push(stroke(splineD(pts), { w: inner, stroke: '#fff', cap: 'round' }));
  const site = (px, py, lx, ly, tx, ty, s) => [line(px, py, lx, ly, { w: 1.2 }), letter(tx, ty, s)].join('\n');
  out.push(site(204, 55, 204, 30, 204, 24, 'A'), site(210, 310, 178, 310, 166, 316, 'B'), site(277, 200, 308, 200, 320, 206, 'C'),
    site(352, 79, 352, 50, 352, 44, 'D'), site(399, 320, 428, 320, 440, 326, 'E'));
  return doc(w, h, out);
}

// Clearance of a secreted substance falls toward the filtration rate as its
// carrier saturates; inulin clearance does not change.
function renalClearance() {
  const ax = axes({ x: { min: 0, max: 100, ticks: range(0, 100, 20) }, y: { min: 0, max: 700, ticks: range(0, 700, 100) },
    xLabel: 'Plasma concentration of substance X (mg/dL)', yLabel: 'Renal clearance (mL/min)' });
  const x = (p) => 125 + 1 / ((1 / 525) ** 4 + (p / 5250) ** 4) ** 0.25;
  return doc(520, 360, [...ax.frame, curve(ax, () => 125, 1, 100, 2, { w: 2, dash: '7 5' }), curve(ax, x, 1, 100, 198, { w: 2.2 }),
    key(ax.tx(52), ax.ty(660), [['Substance X', null], ['Inulin', '7 5']])]);
}

// A blot: lanes of bands placed by size on a logarithmic scale, with a marker
// lane and its sizes written beside it.
function blot({ lanes, markers, unit, min, max, w = 400, gw = 290 }) {
  const h = 380, gx = 96, top = 60, gh = 300;
  const ty = (s) => top + 26 + (Math.log(max) - Math.log(s)) / (Math.log(max) - Math.log(min)) * (gh - 44);
  const lx = (i) => gx + 50 + i * 95;
  const out = [rect(gx, top, gw, gh, { fill: '#f1f1f1', w: 1.2 }), text(gx - 8, top - 6, unit, { anchor: 'end', size: 12 })];
  for (const s of markers) out.push(text(gx - 8, ty(s) + 4, s, { anchor: 'end', size: 12 }));
  [['Size markers', markers.map((s) => [s, '#555', 3])], ...lanes].forEach(([label, bands], i) => {
    const words = label.split(' ');
    words.forEach((s, k) => out.push(text(lx(i), top - 8 - (words.length - 1 - k) * 15, s, { size: 12 })));
    out.push(rect(lx(i) - 26, top + 5, 52, 6, { w: 1 }));
    for (const [size, shade, thickness] of bands) out.push(rect(lx(i) - 26, ty(size) - thickness / 2, 52, thickness, { fill: shade, w: 0 }));
  });
  return doc(w, h, out);
}
function southernBlot() {
  return blot({ unit: 'kb', min: 1.8, max: 26, markers: [23, 9.4, 6.6, 4.4, 2.3],
    lanes: [['Granulocytes', [[18, '#000', 7]]], ['Lymph node', [[18, '#555', 6], [7.5, '#000', 7]]]] });
}
function northernBlot() {
  return blot({ unit: 'kb', min: 0.4, max: 5, markers: [4, 3, 2, 1.5, 1, 0.5],
    lanes: [['Thyroid', [[1.0, '#000', 7]]], ['Brain', [[1.3, '#000', 7]]]] });
}

// Two dot plots on four-decade logarithmic axes. The control has one
// population; the other sample has that population and a second one that is
// low on both axes.
function flowCytometry() {
  const w = 570, h = 320, size = 200, top = 44;
  const u = random(331), g = gaussian(u);
  const pow = (x, y, d, anchor) => `<text x="${n(x)}" y="${n(y)}" text-anchor="${anchor}" font-size="12">10<tspan dy="-5" font-size="9">${d}</tspan></text>`;
  const panel = (left, title, clusters) => {
    const tx = (v) => left + v / 4 * size, ty = (v) => top + size - v / 4 * size;
    const out = [rect(left, top, size, size, { w: 1.5 }), text(left + size / 2, top - 14, title)];
    for (let d = 0; d <= 4; d++) {
      out.push(line(tx(d), top + size, tx(d), top + size + 5, { w: 1 }), pow(tx(d), top + size + 20, d, 'middle'));
      out.push(line(left - 5, ty(d), left, ty(d), { w: 1 }), pow(left - 12, ty(d) + 5, d, 'end'));
    }
    out.push(line(tx(1.8), top, tx(1.8), top + size, { w: 1, dash: '4 4' }), line(left, ty(1.8), left + size, ty(1.8), { w: 1, dash: '4 4' }));
    for (const [count, cx, cy] of clusters) {
      for (let i = 0; i < count; i++) {
        const x = Math.min(3.95, Math.max(0.05, cx + 0.2 * g())), y = Math.min(3.95, Math.max(0.05, cy + 0.2 * g()));
        out.push(dot(tx(x), ty(y), 1.2));
      }
    }
    out.push(text(left + size / 2, top + size + 42, 'CD59'), text(left - 46, top + size / 2, 'CD55', { rotate: -90 }));
    return out;
  };
  return doc(w, h, [...panel(72, 'Healthy control', [[320, 3.0, 3.0]]), ...panel(350, 'Patient', [[150, 3.0, 3.0], [190, 0.75, 0.75]])]);
}

// The visual pathway from above, anterior at the top, with five lettered
// sites on the right side: nerve, chiasm, tract, the loop of the radiation
// through the temporal lobe, and the direct radiation.
function visualPathway() {
  // Each optic nerve is drawn as two fibers. The one from the temporal half of
  // the retina stays on its own side; the one from the nasal half crosses in
  // the chiasm. Fibers from the left eye are dashed so each can be followed.
  const w = 470, h = 462, mirror = (pts) => pts.map(([x, y]) => [w - x, y]);
  const uncrossed = [[318, 82], [284, 120], [262, 158], [284, 196], [316, 232]];
  const crossed = [[306, 80], [248, 144], [235, 158], [222, 172], [168, 240]];
  const direct = [[318, 254], [322, 300], [310, 350], [288, 398]];
  const loop = [[326, 240], [366, 214], [398, 236], [406, 284], [386, 342], [340, 388], [300, 404]];
  const out = [rounded(168, 398, 64, 38, 14, { fill: '#e6e6e6' }), rounded(238, 398, 64, 38, 14, { fill: '#e6e6e6' })];
  for (const pts of [uncrossed, crossed]) {
    out.push(stroke(splineD(pts), { w: 2.6, cap: 'round' }), stroke(splineD(mirror(pts)), { w: 2.6, dash: '6 4' }));
  }
  for (const pts of [direct, loop]) {
    out.push(stroke(splineD(pts), { w: 4, cap: 'round' }), stroke(splineD(mirror(pts)), { w: 4, cap: 'round' }));
  }
  out.push(circle(150, 56, 24, { w: 2 }), circle(320, 56, 24, { w: 2 }), ellipse(156, 244, 15, 10, { fill: '#ddd' }), ellipse(314, 244, 15, 10, { fill: '#ddd' }));
  out.push(text(70, 60, 'Left'), text(400, 60, 'Right'), text(235, 454, 'Occipital cortex', { size: 12 }));
  const bar = (x, y, dx, dy, lx, ly, s) => [line(x - dx, y - dy, x + dx, y + dy, { w: 6 }), letter(lx, ly, s)].join('\n');
  out.push(bar(283.5, 113, 11, 10, 312, 132, 'A'), bar(235, 158, 0, 12, 235, 198, 'B'), bar(283, 205, 11, -9.5, 310, 196, 'C'),
    bar(406, 284, 11, 0, 432, 290, 'D'), bar(322, 300, 11, 0, 347, 306, 'E'));
  return doc(w, h, out);
}

// Ten successive compound muscle action potentials whose amplitude grows.
function nerveStimulation() {
  const w = 520, h = 250, base = 190, x0 = 70, step = 42, mv = 24;
  const amps = [1.2, 1.5, 2.0, 2.6, 3.2, 3.8, 4.3, 4.7, 5.0, 5.2];
  const pts = [];
  for (let x = 30; x <= 500; x += 0.5) {
    let v = 0;
    amps.forEach((a, i) => { const t = x - (x0 + i * step); v += a * (bump(t, 8, 1, 3.2) - 0.32 * bump(t, 19, 1, 5)); });
    pts.push([x, base - v * mv]);
  }
  const out = [path(pts, { w: 1.8 })];
  amps.forEach((_, i) => out.push(line(x0 + i * step, base + 12, x0 + i * step, base + 20, { w: 1.5 })));
  out.push(line(40, 28, 40, 28 + 2 * mv, { w: 1.5 }), line(40, 28 + 2 * mv, 40 + step * 0.6, 28 + 2 * mv, { w: 1.5 }),
    text(46, 54, '2 mV', { anchor: 'start', size: 12 }), text(40, 92, '20 ms', { anchor: 'start', size: 12 }),
    text(x0, h - 10, 'Stimulation rate: 30 per second', { anchor: 'start', size: 12 }));
  return doc(w, h, out);
}

// A schematic section of skin: cornified sheets, flat granular cells, four
// rows of polygonal cells, one row of tall basal cells on a basement
// membrane, and dermis. Five lettered levels are marked at the right.
function skinSection() {
  const w = 470, h = 430, x0 = 50, x1 = 330, out = [];
  const row = (y, cellW, cellH, r, shift, draw) => {
    for (let x = x0 - shift; x < x1; x += cellW + 2) {
      const cx = Math.max(x, x0), cw = Math.min(x + cellW, x1) - cx;
      if (cw < 10) continue;
      out.push(rounded(cx, y, cw, cellH, r));
      if (cw > cellW * 0.6) out.push(draw(cx + cw / 2, y + cellH / 2));
    }
  };
  for (let i = 0; i < 6; i++) out.push(stroke(splineD(range(x0, x1, 28).map((x, k) => [x, 38 + i * 9 + ((k + i) % 2 ? 2 : -2)])), { w: 1.1 }));
  for (let r = 0; r < 2; r++) {
    row(92 + r * 17, 54, 15, 6, r ? 28 : 0, (cx, cy) => ellipse(cx, cy, 7, 2.5, { fill: '#555', w: 0 }) + dot(cx - 16, cy - 2, 1.2) + dot(cx + 15, cy + 2, 1.2) + dot(cx - 11, cy + 3, 1.2) + dot(cx + 19, cy - 3, 1.2));
  }
  for (let r = 0; r < 4; r++) row(128 + r * 29, 44, 27, 9, r % 2 ? 23 : 0, (cx, cy) => circle(cx, cy, 6, { fill: '#555', w: 0 }));
  row(246, 26, 44, 7, 0, (cx, cy) => ellipse(cx, cy + 4, 5, 9, { fill: '#555', w: 0 }));
  out.push(line(x0 - 6, 293, x1 + 6, 293, { w: 2.5 }));
  for (let i = 0; i < 18; i++) {
    const x = x0 + 8 + (i * 53) % 230, y = 308 + (i * 37) % 96;
    out.push(stroke(splineD([[x, y], [x + 13, y - 4], [x + 27, y + 3], [x + 40, y - 2]]), { w: 1, stroke: '#777' }));
  }
  out.push(ellipse(112, 332, 7, 2.5, { fill: '#555', w: 0 }), ellipse(252, 374, 7, 2.5, { fill: '#555', w: 0 }), ellipse(182, 398, 7, 2.5, { fill: '#555', w: 0 }));
  for (const [s, y] of [['A', 88], ['B', 185], ['C', 244], ['D', 293], ['E', 348]]) {
    out.push(line(x1 + 54, y, x1 + 18, y, { w: 1.5 }), path([[x1 + 22, y - 5], [x1 + 12, y], [x1 + 22, y + 5]], { fill: '#000', close: true, w: 1 }), letter(x1 + 68, y + 6, s));
  }
  return doc(w, h, out);
}

// A hepatic lobule: a hexagon with a vessel at its centre, a triad of three
// small profiles at each corner, and cords running between them.
function hepaticLobule() {
  const w = 470, h = 420, cx = 230, cy = 212, R = 170, rad = Math.PI / 180;
  const at = (deg, r) => [cx + r * Math.cos(deg * rad), cy + r * Math.sin(deg * rad)];
  const edge = (deg) => R * Math.cos(30 * rad) / Math.cos((((deg % 60) + 60) % 60 - 30) * rad);
  const out = [];
  for (let deg = 0; deg < 360; deg += 15) out.push(line(...at(deg, 24), ...at(deg, edge(deg) - 20), { w: 1, stroke: '#999' }));
  out.push(path(range(0, 300, 60).map((deg) => at(deg, R)), { close: true, w: 1, dash: '5 4', stroke: '#555' }));
  for (const deg of range(0, 300, 60)) {
    const [vx, vy] = at(deg, R);
    out.push(circle(vx, vy, 9, { w: 1.5 }), circle(vx + 13, vy - 8, 4, { w: 2 }), circle(vx - 12, vy - 9, 4.5, { w: 2.6 }));
  }
  out.push(circle(cx, cy, 16, { w: 2 }));
  const patch = (x, s) => [`<circle cx="${x}" cy="${cy}" r="15" fill="#000" fill-opacity="0.32" stroke="#000" stroke-width="1" stroke-dasharray="3 2"/>`,
    rect(x - 12, cy - 46, 24, 25, { w: 0 }), letter(x, cy - 27, s)].join('\n');
  const [ax, ay] = at(300, R);
  out.push(line(ax + 12, ay - 16, ax + 34, ay - 36, { w: 1.2 }), letter(ax + 44, ay - 38, 'A'), patch(358, 'B'), patch(315, 'C'), patch(268, 'D'));
  return doc(w, h, out);
}

// Four hormone curves across a 28-day cycle, each with its own line style.
function cycleHormones() {
  const ax = axes({ w: 540, h: 380, x: { min: 1, max: 28, ticks: [1, 7, 14, 21, 28] }, y: { min: 0, max: 110, ticks: [] },
    xLabel: 'Day of menstrual cycle', yLabel: 'Serum concentration (relative)' });
  const curves = [
    ['A', (d) => 14 + 10 * Math.exp(-((d - 3) ** 2) / 18) + bump(d, 14, 34, 1.0) - bump(d, 21, 6, 4) + 9 * Math.exp(-((28 - d) ** 2) / 6), null, 3.2, 31],
    ['B', (d) => 6 + bump(d, 12.6, 66, 1.9) + bump(d, 21, 34, 3.4), '7 5', 9.4, 52],
    ['C', (d) => 3 + bump(d, 21.5, 74, 3.2), '2 4', 23.4, 80],
    ['D', (d) => 8 + bump(d, 14, 92, 0.9), '11 4 2 4', 15.5, 96],
  ];
  const out = [...ax.frame];
  for (const [label, fn, dash, day, level] of curves) out.push(curve(ax, fn, 1, 28, 270, { w: 2, dash }), letter(ax.tx(day), ax.ty(level), label));
  out.push(line(ax.tx(9.95), ax.ty(54), ax.tx(10.85), ax.ty(50.5), { w: 1.2 }));
  return doc(540, 380, out);
}

// Height for age, girls aged 2 to 12 years. The three reference curves are
// rounded approximations of population percentiles, drawn for orientation.
function growthChart() {
  const ages = range(2, 16, 1);
  const ax = axes({ w: 540, h: 420, right: 56, x: { min: 2, max: 16, ticks: range(2, 16, 2) }, y: { min: 70, max: 190, ticks: range(70, 190, 10) },
    xLabel: 'Age (years)', yLabel: 'Height (cm)' });
  const ref = { '95th': [92.5, 102, 109.5, 117, 124, 131, 137.5, 144, 150, 156.5, 163.5, 170.5, 177, 182, 185],
    '50th': [87, 95, 102.5, 109, 115.5, 122, 128, 133.5, 138.5, 143.5, 149, 156, 163.5, 170, 173.5],
    '5th': [82, 89, 95.5, 101.5, 107.5, 113, 118.5, 123.5, 128, 132.5, 137.5, 143.5, 150, 156, 160.5] };
  const out = [];
  for (const v of range(70, 190, 10)) out.push(line(ax.left, ax.ty(v), ax.left + ax.pw, ax.ty(v), { w: 0.6, stroke: '#ddd' }));
  for (const a of ages) out.push(line(ax.tx(a), ax.top, ax.tx(a), ax.top + ax.ph, { w: 0.6, stroke: '#ddd' }));
  out.push(...ax.frame);
  for (const [label, values] of Object.entries(ref)) {
    out.push(smooth(values.map((v, i) => [ax.tx(ages[i]), ax.ty(v)]), { w: 1.4 }), text(ax.tx(16) + 6, ax.ty(values[14]) + 4, label, { anchor: 'start', size: 12 }));
  }
  // The patient: about 2 cm under the 5th percentile from early childhood, at a
  // steady 4.5 to 6.5 cm each year, and further under it once his peers begin
  // their growth spurt.
  const patient = [80, 86.5, 92.5, 98.5, 104.5, 110, 115.5, 121, 126, 131, 135.5, 140, 144.5].map((v, i) => [ax.tx(ages[i]), ax.ty(v)]);
  out.push(path(patient, { w: 1.8 }), ...patient.map(([x, y]) => dot(x, y, 3.5)));
  return doc(540, 420, out);
}

// Plasma concentration on a logarithmic axis: 50 mg/L at time zero by
// extrapolation, halving every 3 hours.
function plasmaConcentration() {
  const w = 520, h = 360, left = 64, top = 20, pw = 432, ph = 286;
  const tx = (t) => left + t / 12 * pw, ty = (c) => top + ph - Math.log10(c) / 2 * ph;
  const conc = (t) => 50 * 2 ** (-t / 3), out = [];
  for (const c of [1, 2, 5, 10, 20, 50, 100]) {
    out.push(line(left, ty(c), left + pw, ty(c), { w: 0.6, stroke: '#ccc' }), line(left - 5, ty(c), left, ty(c), { w: 1 }), text(left - 9, ty(c) + 4, c, { anchor: 'end' }));
  }
  for (const t of range(0, 12, 2)) out.push(line(tx(t), top + ph, tx(t), top + ph + 5, { w: 1 }), text(tx(t), top + ph + 19, t));
  out.push(line(left, top, left, top + ph), line(left, top + ph, left + pw, top + ph));
  out.push(line(tx(0), ty(50), tx(1), ty(conc(1)), { w: 1.6, dash: '5 4' }), line(tx(1), ty(conc(1)), tx(12), ty(conc(12)), { w: 2 }));
  for (const t of [1, 2, 3, 4, 6, 8, 12]) out.push(dot(tx(t), ty(conc(t)), 4.5));
  out.push(text(left + pw / 2, h - 12, 'Time after dose (hours)'), text(16, top + ph / 2, 'Plasma concentration (mg/L)', { rotate: -90 }));
  return doc(w, h, out);
}

// Forty points about a falling line. The correlation coefficient of the points
// as drawn is −0.89 (test/unit/figures.test.mjs does not check it; rerun the
// arithmetic if the seed or the noise changes).
function scatterPlot() {
  const ax = axes({ x: { min: 0, max: 10, ticks: range(0, 10, 2) }, y: { min: 40, max: 100, ticks: range(40, 100, 10) },
    xLabel: 'Exercise (hours per week)', yLabel: 'Resting heart rate (beats/min)' });
  const u = random(356), g = gaussian(u), out = [...ax.frame];
  for (const [x, y] of scatterPoints(u, g)) out.push(dot(ax.tx(x), ax.ty(y), 3.2));
  return doc(520, 360, out);
}
export function scatterPoints(u = random(356), g = gaussian(u)) {
  const pts = [];
  for (let i = 0; i < 40; i++) { const x = 0.4 + 9.2 * u(); pts.push([x, 86 - 3.1 * x + 3.4 * g()]); }
  return pts;
}

// Incidence stays level for twenty years; prevalence is level for ten and
// then climbs.
function incidencePrevalence() {
  const ax = axes({ x: { min: 0, max: 20, ticks: range(0, 20, 5) }, y: { min: 0, max: 500, ticks: range(0, 500, 100) },
    xLabel: 'Year', yLabel: 'Cases per 100,000 population' });
  const incidence = [40, 41, 39, 40, 42, 40, 39, 41, 40, 40, 41, 39, 40, 41, 40, 39, 41, 40, 40, 41, 40];
  const prevalence = [200, 202, 199, 201, 200, 198, 201, 200, 202, 199, 200, 236, 268, 296, 321, 343, 362, 379, 394, 407, 418];
  const series = (values, o) => [path(values.map((v, t) => [ax.tx(t), ax.ty(v)]), o), ...values.map((v, t) => dot(ax.tx(t), ax.ty(v), 2.6))];
  return doc(520, 360, [...ax.frame, ...series(incidence, { w: 1.8, dash: '7 5' }), ...series(prevalence, { w: 2 }),
    key(ax.left + 18, ax.top + 14, [['Prevalence', null], ['Annual incidence', '7 5']])]);
}

// ---------------------------------------------------------------------------
// Third set (q361 to q400).
// ---------------------------------------------------------------------------
const blobD = (pts) => {
  const k = pts.length;
  let d = 'M' + n(pts[0][0]) + ' ' + n(pts[0][1]);
  for (let i = 0; i < k; i++) {
    const p0 = pts[(i - 1 + k) % k], p1 = pts[i], p2 = pts[(i + 1) % k], p3 = pts[(i + 2) % k];
    d += 'C' + [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]].map(n).join(' ');
  }
  return d + 'Z';
};
const minus = (v) => (v < 0 ? '−' + -v : String(v));
// Hollow vessels and ducts: every outline first, then every lumen, so that
// branches open into one another.
const tubes = (parts, cap = 'round') => [
  ...parts.map(([pts, [outer]]) => stroke(splineD(pts), { w: outer, cap })),
  ...parts.map(([pts, [, inner]]) => stroke(splineD(pts), { w: inner, stroke: '#fff', cap })),
];
const site = (px, py, lx, ly, tx, ty, s) => [line(px, py, lx, ly, { w: 1.2 }), letter(tx, ty, s)].join('\n');

// The arteries at the base of the brain seen from below, so the patient's
// right is at the left of the drawing. Five lettered sites.
function cerebralArteries() {
  const w = 470, h = 480, cx = 235;
  const big = [13, 8], mid = [9, 5], small = [7, 3];
  const side = (s) => [
    [[[cx + s * 58, 190], [cx + s * 36, 166], [cx + s * 14, 150]], big],
    [[[cx + s * 14, 150], [cx + s * 11, 100], [cx + s * 15, 46]], big],
    [[[cx + s * 58, 190], [cx + s * 110, 180], [cx + s * 168, 166]], big],
    [[[cx + s * 168, 166], [cx + s * 198, 144]], mid],
    [[[cx + s * 168, 166], [cx + s * 202, 184]], mid],
    [[[cx + s * 58, 190], [cx + s * 57, 224], [cx + s * 50, 256]], mid],
    [[[cx, 262], [cx + s * 24, 259], [cx + s * 50, 256], [cx + s * 108, 268], [cx + s * 150, 304], [cx + s * 166, 350]], big],
    [[[cx, 292], [cx + s * 46, 292], [cx + s * 96, 308], [cx + s * 128, 348]], small],
    [[[cx, 366], [cx + s * 50, 372], [cx + s * 108, 396]], small],
    [[[cx + s * 42, 470], [cx + s * 32, 436], [cx, 398]], big],
  ];
  const out = tubes([...side(-1), ...side(1), [[[cx - 14, 150], [cx + 14, 150]], mid], [[[cx, 398], [cx, 262]], [15, 10]]]);
  out.push(circle(cx - 58, 190, 10, { w: 2.5, fill: '#ccc' }), circle(cx + 58, 190, 10, { w: 2.5, fill: '#ccc' }));
  out.push(text(cx, 24, 'Anterior', { size: 12 }), text(48, 96, 'Right', { size: 12 }), text(w - 48, 96, 'Left', { size: 12 }));
  out.push(line(cx + 68, 196, cx + 104, 212, { w: 1 }), text(cx + 108, 217, 'Internal carotid', { anchor: 'start', size: 12 }), text(cx + 108, 232, 'artery (cut)', { anchor: 'start', size: 12 }));
  out.push(site(cx, 156, cx, 184, cx, 203, 'A'), site(cx - 63, 224, cx - 98, 224, cx - 110, 230, 'B'),
    site(cx - 115, 171, cx - 115, 140, cx - 115, 134, 'C'), site(cx + 9, 330, cx + 42, 330, cx + 54, 336, 'D'),
    site(cx - 41, 442, cx - 74, 442, cx - 86, 448, 'E'));
  return doc(w, h, out);
}

// Cardiac output and venous return against right atrial pressure: three pump
// curves and three return lines. The lettered points are where they cross,
// found by bisection so the dots sit exactly on both curves.
function cardiacOutput() {
  const W = 560, H = 420, top = 12;
  const xs = range(-4, 10, 2);
  const ax = axes({ w: W, h: H, x: { min: -4, max: 10, ticks: xs }, y: { min: 0, max: top, ticks: range(0, top, 2) },
    xLabel: 'Right atrial pressure (mm Hg)', yLabel: 'Cardiac output or venous return (L/min)', xTickLabels: xs.map(minus) });
  const pump = (max) => (p) => max / (1 + Math.exp(-(p - 0.33) / 1.8));
  const back = (pms) => (p) => (pms - Math.max(p, -2)) / 1.4;
  const cross = (f, g) => { let lo = -4, hi = 10; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (f(m) < g(m)) lo = m; else hi = m; } return [lo, f(lo)]; };
  const out = [...ax.frame];
  for (const [max, base] of [[18, false], [11, true], [6, false]]) {
    const f = pump(max), pts = range(0, 280, 1).map((i) => -4 + i / 20).filter((p) => f(p) <= top).map((p) => [ax.tx(p), ax.ty(f(p))]);
    out.push(path(pts, base ? { w: 2.4 } : { w: 1.6, dash: '7 5' }));
  }
  for (const [pms, base] of [[11, false], [7, true], [3.5, false]]) {
    out.push(curve(ax, back(pms), -4, Math.min(pms, 10), 150, base ? { w: 2.4 } : { w: 1.6, dash: '7 5' }));
  }
  const points = [['N', 11, 7, -2, -12], ['A', 11, 3.5, -4, 22], ['B', 18, 7, -11, -15], ['C', 11, 11, 4, -12], ['D', 6, 7, 2, 23], ['E', 6, 11, 14, -8]];
  for (const [label, max, pms, dx, dy] of points) {
    const [p, q] = cross(pump(max), back(pms));
    out.push(dot(ax.tx(p), ax.ty(q), 4.5), letter(ax.tx(p) + dx, ax.ty(q) + dy, label));
  }
  return doc(W, H, out);
}

// Volume exhaled against time in a forced expiration: each curve rises toward
// its own total at its own rate.
function forcedExpiration() {
  const ax = axes({ right: 44, x: { min: 0, max: 6, ticks: range(0, 6, 1) }, y: { min: 0, max: 4, ticks: range(0, 4, 1) },
    xLabel: 'Time (seconds)', yLabel: 'Volume exhaled (L)' });
  const out = [];
  for (const v of range(1, 4, 1)) out.push(line(ax.left, ax.ty(v), ax.left + ax.pw, ax.ty(v), { w: 0.6, stroke: '#ddd' }));
  for (const t of range(1, 6, 1)) out.push(line(ax.tx(t), ax.top, ax.tx(t), ax.top + ax.ph, { w: 0.6, stroke: '#ddd' }));
  out.push(...ax.frame);
  for (const [label, total, tau] of [['A', 3.0, 0.7], ['B', 2.6, 2.0], ['C', 1.7, 0.35], ['D', 1.3, 2.6]]) {
    const v = (t) => total * (1 - Math.exp(-t / tau));
    out.push(curve(ax, v, 0, 6, 240, { w: 2 }), letter(ax.tx(6) + 16, ax.ty(v(6)) + 6, label));
  }
  return doc(520, 360, out);
}

// The liver, gallbladder, bile ducts, pancreas and duodenum from the front,
// with five lettered sites along the ducts.
function biliaryTract() {
  const w = 500, h = 480, duct = [11, 6], fine = [8, 4];
  const out = [];
  out.push(stroke(blobD([[36, 96], [70, 46], [150, 26], [250, 26], [350, 40], [430, 62], [452, 84], [420, 100], [350, 104], [290, 112], [240, 118], [200, 116], [150, 128], [100, 150], [56, 150]]), { w: 1.8, fill: '#e6e6e6' }));
  out.push(stroke(blobD([[176, 302], [210, 290], [260, 292], [320, 278], [390, 254], [450, 242], [468, 258], [452, 282], [400, 302], [340, 328], [290, 350], [250, 370], [214, 388], [184, 384], [168, 358], [166, 326]]), { w: 1.5, fill: '#f0f0f0' }));
  const ducts = tubes([
    [[[178, 90], [210, 116], [232, 142]], duct], [[[292, 86], [258, 112], [236, 142]], duct], [[[234, 142], [234, 206]], duct],
    [[[152, 160], [178, 166], [200, 186], [232, 208]], fine],
    [[[234, 206], [238, 252], [232, 300], [212, 336], [186, 352]], duct],
    [[[454, 262], [400, 282], [340, 304], [280, 324], [228, 342], [186, 352]], fine],
    [[[186, 352], [150, 357]], duct],
  ]);
  out.push(...ducts.slice(0, ducts.length / 2));
  out.push(...tubes([[[[210, 264], [176, 258], [146, 274], [136, 318], [138, 372], [150, 420], [186, 448], [250, 456], [300, 452]], [42, 37]]], 'butt'));
  out.push(line(213, 243.5, 207, 284.5, { w: 2.5 }), line(298.5, 431, 301.5, 473, { w: 2.5 }));
  out.push(stroke(blobD([[164, 160], [156, 186], [136, 220], [110, 248], [86, 254], [70, 238], [72, 210], [90, 184], [118, 162], [148, 150]]), { w: 1.8, fill: '#fff' }));
  out.push(...ducts.slice(ducts.length / 2));
  out.push(text(110, 84, 'Liver', { size: 12 }), text(8, 184, 'Gallbladder', { anchor: 'start', size: 12 }), text(74, 344, 'Duodenum', { size: 12 }), text(418, 326, 'Pancreas', { size: 12 }));
  out.push(site(241, 172, 272, 172, 284, 178, 'A'), site(199, 179, 204, 162, 204, 156, 'B'), site(245, 252, 276, 252, 288, 258, 'C'),
    site(340, 309, 340, 352, 340, 370, 'D'), dot(172, 354.5, 2.6), site(173, 356, 206, 404, 210, 422, 'E'));
  return doc(w, h, out);
}

// Urine osmolality each hour while water is withheld and for two hours after
// desmopressin, which is marked by an arrow.
function urineOsmolality() {
  const ax = axes({ left: 72, x: { min: 0, max: 10, ticks: range(0, 10, 2) }, y: { min: 0, max: 1200, ticks: range(0, 1200, 200) },
    xLabel: 'Time (hours)', yLabel: 'Urine osmolality (mOsmol/kg H₂O)' });
  const values = [142, 146, 149, 153, 156, 158, 161, 163, 165, 167, 168].map((v, t) => [ax.tx(t), ax.ty(v)]);
  const x = ax.tx(8), tip = ax.ty(250);
  return doc(520, 360, [...ax.frame, path(values, { w: 2 }), ...values.map(([px, py]) => dot(px, py, 3.5)),
    line(x, ax.ty(640), x, tip - 8, { w: 1.8 }), path([[x - 6, tip - 10], [x, tip], [x + 6, tip - 10]], { fill: '#000', close: true, w: 1 }),
    text(x, ax.ty(690), 'Desmopressin')]);
}

// A receiver operating characteristic curve with four lettered thresholds and
// the line of no discrimination.
function rocCurve() {
  const ticks = range(0, 1, 0.2), labels = ticks.map((v) => v.toFixed(1));
  const ax = axes({ w: 460, h: 440, x: { min: 0, max: 1, ticks }, y: { min: 0, max: 1, ticks }, xLabel: '1 − Specificity', yLabel: 'Sensitivity',
    xTickLabels: labels, yTickLabels: labels });
  const pts = [[0, 0], [0.02, 0.25], [0.05, 0.45], [0.1, 0.64], [0.15, 0.75], [0.2, 0.808], [0.25, 0.848], [0.35, 0.9], [0.5, 0.95], [0.65, 0.98], [0.85, 0.995], [1, 1]];
  const out = [...ax.frame, line(ax.tx(0), ax.ty(0), ax.tx(1), ax.ty(1), { w: 1.2, dash: '5 5', stroke: '#666' }),
    stroke(splineD(pts.map(([x, y]) => [ax.tx(x), ax.ty(y)])), { w: 2.2 })];
  for (const [label, x, y] of [['A', 0.05, 0.45], ['B', 0.15, 0.75], ['C', 0.35, 0.9], ['D', 0.65, 0.98]]) {
    out.push(dot(ax.tx(x), ax.ty(y), 4.5), letter(ax.tx(x) + 15, ax.ty(y) + 21, label));
  }
  return doc(460, 440, out);
}

// An electroencephalogram: six channels over six seconds. The first second and
// the last are low-voltage background; the four between are the same complex
// repeated three times a second in every channel at once. A one-second bar
// gives the time scale. The background is a fixed sum of sines, not noise.
function electroencephalogram() {
  const W = 640, H = 400, left = 78, right = 20, top = 22, rowH = 56, seconds = 6;
  const pw = W - left - right, tx = (t) => left + (t / seconds) * pw;
  const channels = ['Fp1–F3', 'F3–C3', 'C3–P3', 'Fp2–F4', 'F4–C4', 'C4–P4'];
  const out = [];
  channels.forEach((name, c) => {
    const mid = top + rowH * c + rowH / 2, gain = [1, 0.9, 0.7, 1, 0.9, 0.7][c];
    const background = (t) => 3.2 * Math.sin(2 * Math.PI * (9.5 + c * 0.4) * t + c) + 2 * Math.sin(2 * Math.PI * (17 + c) * t + 2 * c) + 1.4 * Math.sin(2 * Math.PI * 4.3 * t + c * 1.7);
    // One complex every third of a second: a sharp spike lasting about 60 ms,
    // then a rounded slow wave filling the rest.
    const complex = (t) => {
      const u = ((t - 1) * 3) % 1;                       // position inside one complex
      const spike = u < 0.18 ? -40 * Math.sin(Math.PI * u / 0.18) : 0;
      const wave = u >= 0.18 ? 26 * Math.sin(Math.PI * (u - 0.18) / 0.82) : 0;
      return gain * (spike + wave);
    };
    const pts = range(0, seconds * 200, 1).map((i) => {
      const t = i / 200;
      const v = t >= 1 && t < 5 ? complex(t) + 0.1 * background(t) : background(t);
      return [tx(t), mid + v];
    });
    out.push(text(left - 10, mid + 4, name, { anchor: 'end', size: 12 }), path(pts, { w: 1.2 }));
  });
  const y = top + rowH * channels.length + 14;
  out.push(line(tx(0), y, tx(1), y, { w: 2 }), line(tx(0), y - 5, tx(0), y + 5, { w: 2 }), line(tx(1), y - 5, tx(1), y + 5, { w: 2 }),
    text(tx(0.5), y + 19, '1 second'));
  return doc(W, H, out);
}

// A frequency curve with a long right tail and three lettered vertical lines,
// at the value seen most often, the value that halves the area, and the
// average. The curve is x·e^(−x/4); its three values are 4, about 6.71 and 8.
function frequencyCurve() {
  const ax = axes({ w: 540, h: 360, x: { min: 0, max: 28, ticks: range(0, 28, 4) }, y: { min: 0, max: 1.2 },
    xLabel: 'Length of stay (days)', yLabel: 'Number of patients' });
  const f = (x) => (x * Math.exp(-x / 4)) / (4 * Math.exp(-1));
  const out = [...ax.frame, curve(ax, f, 0, 28, 280, { w: 2.2 })];
  for (const [label, x] of [['X', 4], ['Y', 6.71], ['Z', 8]]) {
    out.push(line(ax.tx(x), ax.ty(0), ax.tx(x), ax.ty(1.08), { w: 1.3, dash: '5 4' }), letter(ax.tx(x), ax.ty(1.08) - 8, label));
  }
  return doc(540, 360, out);
}

// Active and passive tension against sarcomere length, with five lettered
// points on the active curve. Active tension is zero at 1.27 μm, rises
// steeply to 80% at 1.67 μm (where thick filaments reach the Z discs), then
// more gently to full tension at 2.0 μm; it is full to 2.25 μm and falls to
// zero at 3.65 μm. Passive tension rises past 2.6 μm.
function lengthTension() {
  const ax = axes({ w: 540, h: 380, x: { min: 1, max: 4, ticks: range(1, 4, 0.5) }, y: { min: 0, max: 110, ticks: range(0, 100, 20) },
    xLabel: 'Sarcomere length (μm)', yLabel: 'Tension (% of maximum)', xTickLabels: range(1, 4, 0.5).map((v) => v.toFixed(1)) });
  const knots = [[1.27, 0], [1.67, 80], [2.0, 100], [2.25, 100], [3.65, 0]];
  const active = (l) => { for (let i = 1; i < knots.length; i++) { const [x0, y0] = knots[i - 1], [x1, y1] = knots[i]; if (l <= x1) return l < x0 ? 0 : y0 + (y1 - y0) * (l - x0) / (x1 - x0); } return 0; };
  const passive = (l) => (l <= 2.6 ? 0 : 60 * Math.pow((l - 2.6) / 1.4, 2.2));
  const out = [...ax.frame,
    path(knots.map(([x, y]) => [ax.tx(x), ax.ty(y)]), { w: 2.4 }),
    curve(ax, passive, 2.6, 4, 70, { w: 2, dash: '7 5' }),
    key(ax.tx(3.05), ax.ty(102), [['Active', ''], ['Passive', '7 5']])];
  for (const [label, l, dx, dy] of [['A', 1.5, -16, -6], ['B', 1.85, -16, -8], ['C', 2.12, 0, -14], ['D', 2.8, 14, -8], ['E', 3.55, 12, -12]]) {
    out.push(dot(ax.tx(l), ax.ty(active(l)), 4.5), letter(ax.tx(l) + dx, ax.ty(active(l)) + dy, label));
  }
  return doc(540, 380, out);
}

// Tubular fluid to plasma concentration ratios along the proximal tubule,
// five substances lettered at the right-hand end of each line.
function tubularFluid() {
  const ax = axes({ w: 540, h: 380, x: { min: 0, max: 100, ticks: range(0, 100, 20) }, y: { min: 0, max: 4, ticks: range(0, 4, 0.5) },
    xLabel: 'Proximal tubule length (%)', yLabel: 'Tubular fluid/plasma concentration', right: 44,
    yTickLabels: range(0, 4, 0.5).map((v) => v.toFixed(1)) });
  const lines = [
    ['A', (x) => 1 + 2.8 * Math.pow(x / 100, 1.05)],
    ['B', (x) => 1 + 2.0 * Math.pow(x / 100, 1.1)],
    ['C', (x) => 1 + 0.3 * Math.pow(x / 100, 0.8)],
    ['D', () => 1],
    ['E', (x) => (x >= 25 ? 0.03 : 0.03 + 0.97 * Math.pow(1 - x / 25, 1.6))],
  ];
  const out = [...ax.frame];
  for (const [label, f] of lines) {
    out.push(curve(ax, f, 0, 100, 100, { w: 2 }), letter(ax.tx(100) + 16, ax.ty(f(100)) + 6, label));
  }
  return doc(540, 380, out);
}

// Plasma insulin after oral glucose and after an intravenous infusion that
// gives the same plasma glucose. Two smooth curves through fixed points.
function insulinCurves() {
  const ax = axes({ w: 540, h: 360, x: { min: 0, max: 180, ticks: range(0, 180, 30) }, y: { min: 0, max: 100, ticks: range(0, 100, 20) },
    xLabel: 'Time (min)', yLabel: 'Plasma insulin (μU/mL)' });
  const oral = [[0, 8], [15, 38], [30, 68], [45, 80], [60, 74], [90, 52], [120, 33], [150, 19], [180, 11]];
  const iv = [[0, 8], [15, 18], [30, 30], [45, 35], [60, 33], [90, 25], [120, 17], [150, 12], [180, 9]];
  const pts = (arr) => arr.map(([x, y]) => [ax.tx(x), ax.ty(y)]);
  return doc(540, 360, [...ax.frame, smooth(pts(oral), { w: 2.4 }), smooth(pts(iv), { w: 2.2, dash: '7 5' }),
    key(ax.tx(105), ax.ty(94), [['Oral glucose', ''], ['Intravenous glucose', '7 5']])]);
}

// Two quantal dose-response curves on a logarithmic dose axis, one for the
// desired effect (50% at 5 mg) and one for the toxic effect (50% at 100 mg),
// with a dashed line at 50%. Each is a log-normal curve of the same slope.
function quantalDoseResponse() {
  const ticks = [1, 2, 5, 10, 20, 50, 100, 200, 500];
  const ax = axes({ w: 560, h: 360, x: { min: 1, max: 500, ticks }, y: { min: 0, max: 100, ticks: range(0, 100, 20) }, logX: true,
    xLabel: 'Dose (mg)', yLabel: 'Patients responding (%)' });
  // A logistic in log10(dose): 50% at the median dose, 10% to 90% over a 4.4-fold range.
  const sig = (median) => (d) => 100 / (1 + Math.exp(-(Math.log10(d) - Math.log10(median)) * 6.8));
  const out = [...ax.frame, line(ax.tx(1), ax.ty(50), ax.tx(500), ax.ty(50), { w: 1, dash: '4 4', stroke: '#555' })];
  const trace = (f, o) => path(range(0, 200, 1).map((i) => { const d = Math.pow(10, Math.log10(1) + (Math.log10(500) * i) / 200); return [ax.tx(d), ax.ty(f(d))]; }), o);
  out.push(trace(sig(5), { w: 2.4 }), trace(sig(100), { w: 2.2, dash: '7 5' }),
    key(ax.tx(1.25), ax.ty(94), [['Pain relief', ''], ['Respiratory depression', '7 5']]));
  return doc(560, 360, out);
}

// An epidemic curve: new cases by hour after a shared meal.
function epidemicCurve() {
  const counts = [0, 3, 14, 22, 16, 7, 2, 1, 0, 0];
  const ax = axes({ w: 540, h: 340, x: { min: 0, max: 10, ticks: range(0, 10, 1) }, y: { min: 0, max: 25, ticks: range(0, 25, 5) },
    xLabel: 'Hours after the supper', yLabel: 'Number of new cases' });
  const out = [...ax.frame];
  counts.forEach((c, h) => { if (c) out.push(rect(ax.tx(h), ax.ty(c), ax.tx(h + 1) - ax.tx(h), ax.ty(0) - ax.ty(c), { fill: '#bbb', w: 1.2 })); });
  return doc(540, 340, out);
}

// ---------------------------------------------------------------------------
// Third set (q528 onward).
// ---------------------------------------------------------------------------
// An arrow from (x1, y1) to (x2, y2) with a filled head at the second point.
const arrow = (x1, y1, x2, y2, o = {}) => {
  const a = Math.atan2(y2 - y1, x2 - x1), L = o.head || 9, W = L * 0.42;
  const bx = x2 - L * Math.cos(a), by = y2 - L * Math.sin(a);
  return [line(x1, y1, bx, by, { w: o.w || 1.5 }),
    path([[x2, y2], [bx + W * Math.sin(a), by - W * Math.cos(a)], [bx - W * Math.sin(a), by + W * Math.cos(a)]], { fill: '#000', close: true, w: 1 })].join('\n');
};

// The clotting cascade drawn as a waterfall. Every factor is named in a box;
// an arrow runs from each precursor to its active form, and from each active
// enzyme to the step it drives. Five active enzymes are lettered.
function coagulationCascade() {
  const W = 580, H = 460, out = [], half = {};
  const box = (id, cx, cy, s) => {
    const bw = s.length * 8.4 + 18;
    half[id] = [cx, cy, bw / 2];
    out.push(rounded(cx - bw / 2, cy - 14, bw, 28, 6), text(cx, cy + 5, s, { size: 14 }));
  };
  box('XII', 70, 46, 'XII'); box('XIIa', 180, 46, 'XIIa');
  box('XI', 150, 116, 'XI'); box('XIa', 260, 116, 'XIa');
  box('IX', 230, 186, 'IX'); box('IXa', 340, 186, 'IXa');
  box('TF', 470, 116, 'Tissue factor'); box('VII', 420, 186, 'VII'); box('VIIa', 520, 186, 'VIIa');
  box('X', 300, 276, 'X'); box('Xa', 420, 276, 'Xa');
  box('II', 300, 356, 'Prothrombin'); box('IIa', 450, 356, 'Thrombin');
  box('I', 360, 426, 'Fibrinogen'); box('Ia', 510, 426, 'Fibrin');
  // Precursor to active form; returns the middle of the arrow.
  const convert = (a, b) => {
    const [ax, ay, ah] = half[a], [bx, , bh] = half[b], x1 = ax + ah + 4, x2 = bx - bh - 4;
    out.push(arrow(x1, ay, x2, ay));
    return [(x1 + x2) / 2, ay];
  };
  const drive = (from, [mx, my], dx = 0) => { const [fx, fy] = half[from]; out.push(arrow(fx, fy + 14, mx + dx, my - 6)); };
  drive('XIIa', convert('XI', 'XIa'));
  drive('XIa', convert('IX', 'IXa'));
  drive('TF', convert('VII', 'VIIa'));
  const toXa = convert('X', 'Xa');
  drive('IXa', toXa, -4); drive('VIIa', toXa, 4);
  drive('Xa', convert('II', 'IIa'));
  drive('IIa', convert('I', 'Ia'));
  convert('XII', 'XIIa');
  for (const [id, s] of [['XIa', 'A'], ['IXa', 'B'], ['VIIa', 'C'], ['Xa', 'D'], ['IIa', 'E']]) {
    const [cx, cy, h] = half[id];
    out.push(letter(cx + h + 10, cy - 14, s));
  }
  return doc(W, H, out);
}

// The brachial plexus as a schematic from the front: five roots, three
// trunks, their divisions, three cords and the terminal nerves. Only the
// roots are named. Six parts are lettered.
function brachialPlexus() {
  const W = 560, H = 380, out = [];
  const nerve = (pts, w = 3) => out.push(path(pts, { w }));
  for (const [s, y] of [['C5', 50], ['C6', 110], ['C7', 175], ['C8', 245], ['T1', 300]]) out.push(text(44, y + 5, s, { anchor: 'end', bold: true }));
  nerve([[56, 50], [140, 86]]); nerve([[56, 110], [140, 86]]); nerve([[140, 86], [220, 86]]);
  nerve([[56, 175], [220, 175]]);
  nerve([[56, 245], [140, 272]]); nerve([[56, 300], [140, 272]]); nerve([[140, 272], [220, 272]]);
  for (const [x, y] of [[220, 86], [220, 175]]) { nerve([[x, y], [290, 100]], 2.4); nerve([[x, y], [290, 186]], 2.4); }
  nerve([[220, 272], [290, 280]], 2.4); nerve([[220, 272], [290, 186]], 2.4);
  nerve([[290, 100], [380, 100]]); nerve([[290, 186], [380, 186]]); nerve([[290, 280], [380, 280]]);
  // Terminal nerves. The posterior cord's branches go first so the two roots
  // of the nerve formed from the lateral and medial cords pass over them.
  nerve([[380, 186], [530, 168]], 2.4); nerve([[380, 186], [530, 204]], 2.4);
  for (const pts of [[[380, 100], [440, 226]], [[380, 280], [440, 226]]]) out.push(path(pts, { w: 8, stroke: '#fff' }));
  nerve([[380, 100], [530, 60]], 2.4); nerve([[380, 100], [440, 226]], 2.4); nerve([[380, 280], [440, 226]], 2.4);
  nerve([[440, 226], [530, 226]], 2.4); nerve([[380, 280], [530, 300]], 2.4);
  out.push(site(180, 86, 180, 66, 180, 60, 'A'), site(335, 100, 335, 80, 335, 74, 'B'), site(180, 175, 180, 155, 180, 149, 'C'),
    site(335, 186, 335, 166, 335, 160, 'D'), site(180, 272, 180, 292, 180, 310, 'E'), site(470, 292, 470, 314, 470, 332, 'F'));
  return doc(W, H, out);
}

// Regular P waves at 75 per minute. The PR interval lengthens over three
// beats (0.20, 0.30 and 0.35 s) and the fourth P wave is not followed by a
// QRS complex; then the cycle repeats.
function ecgLengthening() {
  const pr = [0.20, 0.30, 0.35, null];
  const qrst = (t, r) => bump(t, r - 0.022, -0.09, 0.008) + bump(t, r, 1.05, 0.011) + bump(t, r + 0.024, -0.2, 0.01) + bump(t, r + 0.25, 0.28, 0.049);
  return strip(6.4, (s) => {
    let v = 0;
    for (let i = 0; i < 8; i++) {
      const at = 0.2 + 0.8 * i, d = pr[i % 4];
      v += bump(s, at + 0.05, 0.16, 0.022);
      if (d !== null) v += qrst(s, at + d + 0.03);
    }
    return v;
  }, '25 mm/s, 10 mm/mV');
}

// Heart sounds at the left upper sternal border, two beats during inspiration
// and two during expiration. Each beat has a first sound, a diamond-shaped
// sound through midsystole, and a second sound in two parts 0.08 s apart in
// both rows. Only the first beat of each row is labelled.
function phonocardiogram() {
  const W = 620, H = 340, left = 120, pw = 470, T = 1.7, out = [];
  const tx = (t) => left + (t / T) * pw;
  const burst = (t, at, amp, sd, f) => amp * Math.exp(-((t - at) ** 2) / (2 * sd * sd)) * Math.sin(2 * Math.PI * f * (t - at));
  const sound = (t) => {
    let v = 0;
    for (const k of [0, 0.85]) {
      v += burst(t, 0.10 + k, 1.0, 0.014, 42);
      const u = t - (0.18 + k);
      if (u > 0 && u < 0.22) v += 0.34 * (1 - Math.abs(u - 0.11) / 0.11) * (Math.sin(2 * Math.PI * 118 * u) + 0.55 * Math.sin(2 * Math.PI * 181 * u + 1.3)) / 1.55;
      v += burst(t, 0.45 + k, 0.8, 0.01, 50) + burst(t, 0.53 + k, 0.55, 0.01, 46);
    }
    return v;
  };
  [['Inspiration', 96], ['Expiration', 232]].forEach(([label, mid]) => {
    out.push(text(16, mid + 5, label, { anchor: 'start' }), line(left, mid, left + pw, mid, { w: 0.6, stroke: '#999' }));
    out.push(path(range(0, T * 1200, 1).map((i) => { const t = i / 1200; return [tx(t), mid - 46 * sound(t)]; }), { w: 1.1 }));
    for (const [s, t] of [['S₁', 0.10], ['A₂', 0.45], ['P₂', 0.53]]) out.push(text(tx(t), mid + 68, s, { size: 12 }));
  });
  out.push(line(tx(1.5), H - 22, tx(1.6), H - 22, { w: 2 }), text(tx(1.55), H - 6, '0.1 s', { size: 12 }));
  return doc(W, H, out);
}

// What becomes of bilirubin: taken up from the blood, conjugated in the
// hepatocyte, secreted into the bile canaliculus, changed by gut bacteria,
// and passed by the kidney into the urine. Five lettered arrows.
function bilirubinPathway() {
  const W = 580, H = 430, out = [];
  out.push(rounded(16, 40, 128, 210, 10, { fill: '#f2f2f2' }), text(80, 64, 'Blood', { bold: true }),
    text(80, 112, 'Unconjugated', { size: 12 }), text(80, 127, 'bilirubin bound', { size: 12 }), text(80, 142, 'to albumin', { size: 12 }));
  out.push(rounded(180, 40, 224, 210, 18), text(292, 64, 'Hepatocyte', { bold: true }),
    text(292, 122, 'Unconjugated bilirubin', { size: 12 }), text(292, 200, 'Conjugated bilirubin', { size: 12 }));
  out.push(rounded(250, 310, 314, 100, 14, { fill: '#f2f2f2' }), text(264, 332, 'Intestine', { anchor: 'start', bold: true }),
    text(326, 376, 'Conjugated bilirubin', { size: 12 }), text(508, 376, 'Urobilinogen', { size: 12 }));
  out.push(rect(424, 40, 24, 272, { fill: '#e2e2e2', w: 1.2 }), text(458, 60, 'Bile', { anchor: 'start', size: 12 }), text(458, 75, 'canaliculus', { anchor: 'start', size: 12 }));
  out.push(arrow(436, 214, 436, 300), rounded(476, 226, 88, 36, 8), text(520, 249, 'Kidney', { size: 12 }), arrow(520, 226, 520, 202), text(520, 192, 'Urine', { size: 12 }));
  out.push(arrow(146, 118, 214, 118), letter(161, 104, 'A'));
  out.push(arrow(292, 132, 292, 184), letter(312, 164, 'B'));
  out.push(arrow(362, 196, 430, 196), letter(394, 182, 'C'));
  out.push(arrow(396, 372, 462, 372), letter(429, 358, 'D'));
  out.push(arrow(520, 358, 520, 264), letter(540, 300, 'E'));
  return doc(W, H, out);
}

// A thyroid follicular cell between the blood and the colloid, with a
// peripheral tissue below. Four lettered steps: iodide entering the cell,
// iodide joined to thyroglobulin in the colloid and coupled there into T4 and
// T3, thyroglobulin taken back into the cell, and T4 made into T3 outside the
// thyroid.
function thyroidFollicle() {
  const W = 580, H = 420, out = [];
  out.push(rounded(16, 30, 116, 244, 10, { fill: '#f2f2f2' }), text(74, 54, 'Blood', { bold: true }));
  out.push(rounded(160, 30, 200, 244, 18), text(260, 54, 'Follicular cell', { bold: true }));
  out.push(rounded(390, 30, 174, 244, 10, { fill: '#e2e2e2' }), text(477, 54, 'Colloid', { bold: true }));
  out.push(rounded(16, 316, 300, 90, 10, { fill: '#f2f2f2' }), text(30, 340, 'Peripheral tissue', { anchor: 'start', bold: true }));
  out.push(text(74, 111, 'Iodide'), arrow(98, 106, 184, 106), text(210, 111, 'Iodide'), letter(141, 94, 'A'));
  out.push(arrow(236, 106, 400, 106));
  out.push(text(478, 111, 'Iodide + thyroglobulin', { size: 12 }), arrow(477, 120, 477, 162), letter(497, 146, 'B'),
    text(477, 180, 'Thyroglobulin', { size: 12 }), text(477, 195, 'with T₄ and T₃', { size: 12 }));
  out.push(arrow(440, 212, 296, 228), letter(368, 206, 'C'));
  out.push(text(256, 235, 'T₄, T₃', { size: 14 }), arrow(226, 230, 100, 230), text(66, 235, 'T₄, T₃', { size: 14 }));
  out.push(arrow(66, 246, 66, 312));
  out.push(text(110, 382, 'T₄', { size: 14 }), arrow(130, 376, 204, 376), text(224, 382, 'T₃', { size: 14 }), letter(167, 364, 'D'));
  return doc(W, H, out);
}

// The cell cycle as a ring read clockwise from the top: G1, S, G2 and M, with
// G0 off G1. Four lettered points: the end of G1, the middle of S, the end of
// G2 and a point late in M.
function cellCycle() {
  const W = 480, H = 450, cx = 236, cy = 225, R = 140, r = 108, rad = Math.PI / 180;
  const at = (deg, rr) => [cx + rr * Math.sin(deg * rad), cy - rr * Math.cos(deg * rad)];
  const sector = (a, b, fill) => {
    const [x1, y1] = at(a, R), [x2, y2] = at(b, R), [x3, y3] = at(b, r), [x4, y4] = at(a, r), large = b - a > 180 ? 1 : 0;
    return `<path d="M${n(x1)} ${n(y1)}A${R} ${R} 0 ${large} 1 ${n(x2)} ${n(y2)}L${n(x3)} ${n(y3)}A${r} ${r} 0 ${large} 0 ${n(x4)} ${n(y4)}Z" fill="${fill}" stroke="#000" stroke-width="1.5"/>`;
  };
  const out = [sector(0, 150, '#ededed'), sector(150, 250, '#c8c8c8'), sector(250, 330, '#ededed'), sector(330, 360, '#9a9a9a')];
  for (const [s, deg] of [['G₁', 75], ['S', 200], ['G₂', 290], ['M', 345]]) { const [x, y] = at(deg, 124); out.push(text(x, y + 6, s, { size: 17, bold: true })); }
  const [gx, gy] = at(95, 200);
  out.push(circle(gx, gy, 22, { fill: '#ededed' }), text(gx, gy + 6, 'G₀', { size: 16, bold: true }));
  out.push(arrow(...at(92, R + 4), gx - 23, gy - 5), arrow(gx - 23, gy + 6, ...at(99, R + 4)));
  const arc = range(18, 52, 2).map((deg) => at(deg, R + 14));
  out.push(path(arc, { w: 1.5 }), arrow(...arc[arc.length - 2], ...at(56, R + 14)));
  for (const [s, deg] of [['A', 150], ['B', 200], ['C', 330], ['D', 347]]) {
    const [x1, y1] = at(deg, R), [x2, y2] = at(deg, R + 18), [lx, ly] = at(deg, R + 32);
    out.push(line(x1, y1, x2, y2, { w: 1.5 }), letter(lx, ly + 6, s));
  }
  return doc(W, H, out);
}

// Follow-up of ten participants in a cohort study. Each line runs from
// enrollment to the end of that person's follow-up: a filled circle where the
// disease was diagnosed, an open circle where the person was lost to
// follow-up, and no mark where the person was followed for all 4 years
// without the disease.
function followUp() {
  const rows = [[4, ''], [2, 'case'], [4, ''], [2, 'lost'], [3, 'case'], [4, ''], [3, 'lost'], [4, ''], [1, 'lost'], [3, 'case']];
  const W = 560, H = 420, left = 110, right = 40, top = 30, rowH = 28;
  const pw = W - left - right, tx = (yrs) => left + (yrs / 4) * pw, axisY = top + rows.length * rowH + 12;
  const out = [];
  for (const v of [1, 2, 3, 4]) out.push(line(tx(v), top, tx(v), axisY, { w: 0.8, stroke: '#ccc', dash: '4 4' }));
  rows.forEach(([end, kind], i) => {
    const y = top + 14 + i * rowH;
    out.push(text(left - 16, y + 5, String(i + 1), { anchor: 'end' }), line(tx(0), y, tx(end), y, { w: 2.2 }));
    if (kind) out.push(circle(tx(end), y, 6.5, { fill: kind === 'case' ? '#000' : '#fff', w: 2 }));
  });
  out.push(line(left, axisY, left + pw, axisY));
  for (const v of [0, 1, 2, 3, 4]) out.push(line(tx(v), axisY, tx(v), axisY + 5, { w: 1 }), text(tx(v), axisY + 20, v));
  out.push(text(left + pw / 2, axisY + 44, 'Years since enrollment'), text(34, top + 14 + 4.5 * rowH, 'Participant', { rotate: -90 }));
  const ly = axisY + 76;
  out.push(circle(left + 10, ly - 4, 6.5, { fill: '#000', w: 2 }), text(left + 26, ly + 1, 'Disease diagnosed', { anchor: 'start' }),
    circle(left + 230, ly - 4, 6.5, { fill: '#fff', w: 2 }), text(left + 246, ly + 1, 'Lost to follow-up', { anchor: 'start' }));
  return doc(W, H, out);
}

// ---------------------------------------------------------------------------
// Fourth set (q578 onward).
// ---------------------------------------------------------------------------
// A rhythm strip at twice the size of strip(), 8 px to the millimetre, for a
// tracing whose point is the shape of one complex.
function stripLarge(seconds, signal, note) {
  const mm = 8, rows = 24, w = seconds * 25 * mm + 2, h = rows * mm + 2 + 22, base = 16 * mm + 1;
  const out = [];
  for (let x = 0; x <= seconds * 25; x++) out.push(line(1 + x * mm, 1, 1 + x * mm, 1 + rows * mm, { stroke: x % 5 ? '#f3c4c4' : '#e08a8a', w: x % 5 ? 0.5 : 1 }));
  for (let y = 0; y <= rows; y++) out.push(line(1, 1 + y * mm, 1 + seconds * 25 * mm, 1 + y * mm, { stroke: y % 5 ? '#f3c4c4' : '#e08a8a', w: y % 5 ? 0.5 : 1 }));
  const pts = [];
  for (let t = 0; t <= seconds; t += 0.002) pts.push([1 + t * 25 * mm, base - signal(t) * 10 * mm]);
  out.push(path(pts, { w: 1.8 }), text(4, h - 6, note, { anchor: 'start', size: 12 }));
  return doc(w, h, out);
}

// Sinus rhythm at 72 per minute. Each P wave runs straight into a slow, slurred
// upstroke that then steepens into the R wave, so the interval from the start
// of the P wave to the start of the QRS complex is 0.10 s and the complex is
// 0.12 s wide.
function ecgPreexcitation() {
  const beat = (t, t0) => {
    const u = t - (t0 + 0.10), r = t0 + 0.172;
    // A straight shallow ramp for 0.05 s, then the steep upstroke: the corner between them is the point of the strip.
    const slur = u < 0 ? 0 : u < 0.05 ? 0.25 * (u / 0.05) : 0.25 * Math.exp(-(u - 0.05) / 0.01);
    return bump(t, t0 + 0.05, 0.14, 0.02) + slur + bump(t, r, 0.85, 0.009) + bump(t, r + 0.028, -0.22, 0.01) + bump(t, r + 0.21, 0.2, 0.04);
  };
  return stripLarge(3.2, (s) => {
    let v = 0;
    for (let i = 0; i < 4; i++) v += beat(s, 0.1 + 0.83 * i);
    return v;
  }, '25 mm/s, 10 mm/mV');
}

// Left ventricular, aortic and left atrial pressures through one cardiac
// cycle. The four lettered dots are the four crossings: ventricular pressure
// rising above atrial, then above aortic, then falling below aortic, then
// below atrial.
function cardiacCycle() {
  const ax = axes({ x: { min: 0, max: 0.9, ticks: range(0, 0.8, 0.2) }, y: { min: 0, max: 140, ticks: range(0, 140, 20) },
    xLabel: 'Time (seconds)', yLabel: 'Pressure (mm Hg)' });
  const d = 0.08;
  const lv = [[-0.08, 6], [0, 6], [0.03, 8], [0.05, 10], [0.075, 40], [0.10, 80], [0.14, 104], [0.20, 118], [0.26, 120], [0.32, 112], [0.38, 98],
    [0.41, 60], [0.44, 24], [0.455, 12], [0.475, 6], [0.50, 4], [0.56, 4], [0.66, 5], [0.76, 6], [0.82, 6]];
  const ao = [[-0.08, 88], [0, 84], [0.05, 82], [0.10, 80], [0.14, 103], [0.20, 117], [0.26, 119], [0.32, 111], [0.38, 98], [0.395, 93], [0.415, 99],
    [0.46, 96], [0.56, 91], [0.66, 87], [0.76, 83], [0.82, 81]];
  const la = [[-0.08, 6], [-0.03, 7], [0.01, 10], [0.05, 10], [0.08, 7], [0.12, 5], [0.20, 6], [0.30, 8], [0.40, 11], [0.455, 12], [0.48, 7], [0.51, 5], [0.56, 5],
    [0.66, 6], [0.76, 7], [0.82, 7]];
  const px = (pts) => pts.map(([t, p]) => [ax.tx(t + d), ax.ty(p)]);
  const out = [...ax.frame, stroke(splineD(px(la)), { w: 1.8, dash: '2 4' }), stroke(splineD(px(ao)), { w: 2, dash: '7 5' }), stroke(splineD(px(lv)), { w: 2.2 }),
    key(ax.tx(0.6), ax.ty(134), [['Left ventricle', null], ['Aorta', '7 5'], ['Left atrium', '2 4']])];
  for (const [s, t, p, dx, dy] of [['A', 0.05, 10, -9, -15], ['B', 0.10, 80, 17, 20], ['C', 0.38, 98, 4, -14], ['D', 0.455, 12, 17, -6]]) {
    out.push(dot(ax.tx(t + d), ax.ty(p), 4.5), letter(ax.tx(t + d) + dx, ax.ty(p) + dy, s));
  }
  return doc(520, 360, out);
}

// Minute ventilation against arterial carbon dioxide tension, before and after
// a drug: the second line starts at a higher tension and is half as steep.
function ventilationResponse() {
  const ax = axes({ x: { min: 35, max: 60, ticks: range(35, 60, 5) }, y: { min: 0, max: 50, ticks: range(0, 50, 10) },
    xLabel: 'Arterial PCO₂ (mm Hg)', yLabel: 'Minute ventilation (L/min)' });
  const seg = (x1, y1, x2, y2, dash) => line(ax.tx(x1), ax.ty(y1), ax.tx(x2), ax.ty(y2), { w: 2.2, dash });
  return doc(520, 360, [...ax.frame, seg(38, 5, 52, 47), seg(44, 4, 60, 28, '7 5'),
    key(ax.tx(36.5), ax.ty(46), [['Before the drug', null], ['After the drug', '7 5']])]);
}

// The right groin from the front: the inguinal ligament between its two bony
// attachments, with a nerve, an artery and a vein passing beneath it, each
// named at its lower end. Six lettered sites are all drawn alike, as a dot
// with its letter: two above the ligament and four below it, beside and
// between the three structures.
function groinRegion() {
  const W = 560, H = 410, out = [];
  const P = (s) => [80 + 380 * s, 90 + 210 * s];
  const cols = { nerve: P(0.40), artery: P(0.53), vein: P(0.66) };
  // Structures that pass under the ligament, drawn first so the ligament covers their upper ends.
  // The white lumen runs a little past the wall so that each vessel is open at its cut end.
  const down = ([x, y], w, colour, extra = 0) => stroke(`M${n(x)} ${n(y + 1)}L${n(x)} ${n(y + 118 + extra)}`, { w, stroke: colour, cap: 'butt' });
  out.push(down(cols.nerve, 7, '#777'), down(cols.artery, 24, '#000'), down(cols.vein, 27, '#000'), down(cols.artery, 12, '#fff', 2), down(cols.vein, 22, '#fff', 2));
  for (const [k, s] of [['nerve', 'Nerve'], ['artery', 'Artery'], ['vein', 'Vein']]) out.push(text(cols[k][0], cols[k][1] + 136, s, { size: 12 }));
  // The ligament and its attachments.
  const [x1, y1] = P(0), [x2, y2] = P(1);
  out.push(line(x1, y1, x2, y2, { w: 15 }), line(x1, y1, x2, y2, { w: 12, stroke: '#c8c8c8' }));
  out.push(circle(x1, y1, 9, { fill: '#fff', w: 2 }), circle(x2, y2, 9, { fill: '#fff', w: 2 }));
  out.push(text(x1 - 10, y1 - 34, 'Anterior superior', { anchor: 'start', size: 12 }), text(x1 - 10, y1 - 19, 'iliac spine', { anchor: 'start', size: 12 }),
    text(x2 + 4, y2 + 28, 'Pubic tubercle', { size: 12 }));
  const [lx, ly] = P(0.12);
  out.push(line(lx - 4, ly + 9, lx - 22, ly + 40, { w: 1 }), text(lx - 26, ly + 55, 'Inguinal ligament', { size: 12 }));
  // Four sites just below the ligament, from lateral to medial.
  for (const [s, c] of [[0.325, 'B'], [0.455, 'C'], [0.593, 'D'], [0.755, 'E']]) {
    const [x, y] = P(s);
    out.push(dot(x, y + 27, 4), letter(x, y + 52, c));
  }
  // Two sites above the ligament: over its middle and over its medial end.
  for (const [s, c] of [[0.5, 'A'], [0.9, 'F']]) {
    const [x, y] = P(s);
    out.push(dot(x + 14.5, y - 26, 4), letter(x + 14.5, y - 37, c));
  }
  out.push(text(34, H - 14, 'Lateral', { size: 12 }), text(W - 34, H - 14, 'Medial', { size: 12 }));
  return doc(W, H, out);
}

// Adrenal steroid synthesis as a grid: mineralocorticoids down the left,
// glucocorticoids down the middle, androgens down the right. Every steroid is
// named in a box. Five enzymes are lettered; an enzyme that acts in two
// columns carries its letter on both arrows.
function steroidSynthesis() {
  const W = 640, H = 430, out = [], cx = [115, 320, 525], cy = [34, 104, 174, 244, 314, 384], half = {};
  const box = (id, c, r, s) => {
    const bw = s.length * 6.7 + 16;
    half[id] = [cx[c], cy[r], bw / 2];
    out.push(rounded(cx[c] - bw / 2, cy[r] - 14, bw, 28, 6), text(cx[c], cy[r] + 4, s, { size: 12 }));
  };
  box('chol', 0, 0, 'Cholesterol');
  box('preg', 0, 1, 'Pregnenolone'); box('17preg', 1, 1, '17-Hydroxypregnenolone'); box('dhea', 2, 1, 'Dehydroepiandrosterone');
  box('prog', 0, 2, 'Progesterone'); box('17prog', 1, 2, '17-Hydroxyprogesterone'); box('andro', 2, 2, 'Androstenedione');
  box('doc', 0, 3, '11-Deoxycorticosterone'); box('dcort', 1, 3, '11-Deoxycortisol'); box('testo', 2, 3, 'Testosterone');
  box('cortico', 0, 4, 'Corticosterone'); box('cortisol', 1, 4, 'Cortisol');
  box('aldo', 0, 5, 'Aldosterone');
  const down = (a, b, s) => {
    const [x, y] = half[a], [, y2] = half[b];
    out.push(arrow(x, y + 16, x, y2 - 16));
    if (s) out.push(letter(x + 16, (y + y2) / 2 + 6, s));
  };
  const across = (a, b, s) => {
    const [x, y, h] = half[a], [x2, , h2] = half[b];
    out.push(arrow(x + h + 3, y, x2 - h2 - 3, y));
    if (s) out.push(letter((x + h + x2 - h2) / 2 - 2, y - 8, s));
  };
  down('chol', 'preg', 'A');
  across('preg', '17preg', 'B'); across('prog', '17prog', 'B');
  across('17preg', 'dhea'); across('17prog', 'andro');
  down('preg', 'prog'); down('17preg', '17prog'); down('dhea', 'andro');
  down('prog', 'doc', 'C'); down('17prog', 'dcort', 'C'); down('andro', 'testo');
  down('doc', 'cortico', 'D'); down('dcort', 'cortisol', 'D');
  down('cortico', 'aldo', 'E');
  return doc(W, H, out);
}

// Arterial pressure and heart rate before, during and after a 5-minute
// infusion: systolic pressure barely changes, diastolic pressure falls by
// about 25 mm Hg, and heart rate rises by about 45 per minute.
function infusionResponse() {
  const w = 540, h = 420, left = 74, pw = 440, top = 56, panelH = 130, gap = 46;
  const tx = (t) => left + t / 10 * pw;
  const step = (t, a, b) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
  const during = (t) => step(t, 3, 4.4) - step(t, 8, 9.6);
  const out = [];
  const panel = (i, lo, hi, ticks, label, series) => {
    const y0 = top + i * (panelH + gap), ty = (v) => y0 + (hi - v) / (hi - lo) * panelH;
    out.push(line(left, y0, left, y0 + panelH), line(left, y0 + panelH, left + pw, y0 + panelH));
    for (const v of ticks) out.push(line(left - 5, ty(v), left, ty(v), { w: 1 }), text(left - 9, ty(v) + 4, v, { anchor: 'end' }));
    for (const t of range(0, 10, 2)) out.push(line(tx(t), y0 + panelH, tx(t), y0 + panelH + 5, { w: 1 }), text(tx(t), y0 + panelH + 19, t));
    out.push(text(18, y0 + panelH / 2, label, { rotate: -90 }));
    for (const [fn, name] of series) {
      out.push(path(range(0, 500, 1).map((k) => [tx(k / 50), ty(fn(k / 50))]), { w: 2 }));
      if (name) out.push(text(tx(0.25), ty(fn(0)) - 7, name, { anchor: 'start', size: 12 }));
    }
  };
  panel(0, 40, 140, range(40, 140, 20), 'Blood pressure (mm Hg)', [[(t) => 120 - 2 * during(t), 'Systolic'], [(t) => 80 - 26 * during(t), 'Diastolic']]);
  panel(1, 40, 140, range(40, 140, 20), 'Heart rate (/min)', [[(t) => 70 + 46 * during(t), null]]);
  out.push(rect(tx(3), top - 30, tx(8) - tx(3), 9, { fill: '#000' }), text((tx(3) + tx(8)) / 2, top - 37, 'Infusion of drug X', { size: 12 }));
  out.push(text(left + pw / 2, h - 10, 'Time (minutes)'));
  return doc(w, h, out);
}

// A child's temperature twice a day for five days: high for three and a half
// days, then normal. An arrow marks the first day the temperature is normal.
function temperatureChart() {
  const ax = axes({ x: { min: 0.5, max: 5.5, ticks: range(1, 5, 1) }, y: { min: 36, max: 41, ticks: range(36, 41, 1) },
    xLabel: 'Day of illness', yLabel: 'Temperature (°C)' });
  const temps = [[1, 39.6], [1.5, 40.1], [2, 39.8], [2.5, 40.2], [3, 39.7], [3.5, 39.5], [4, 37.2], [4.5, 37.0], [5, 36.9]];
  const pts = temps.map(([d, t]) => [ax.tx(d), ax.ty(t)]);
  return doc(520, 360, [...ax.frame, path(pts, { w: 2 }), ...pts.map(([x, y]) => dot(x, y, 4)),
    arrow(ax.tx(4), ax.ty(38.9), ax.tx(4), ax.ty(37.45)), text(ax.tx(4) + 8, ax.ty(39.05), 'Rash first seen', { anchor: 'start', size: 12 })]);
}

// Four targets with ten marks each: close together at the centre, close
// together away from the centre, spread widely about the centre, and spread
// widely away from the centre.
function targets() {
  const W = 430, H = 470, out = [], u = random(60031), g = gaussian(u);
  const draw = (s, cx, cy, sd, ox, oy) => {
    for (const r of [78, 52, 26]) out.push(circle(cx, cy, r, { w: 1.2 }));
    out.push(line(cx - 6, cy, cx + 6, cy, { w: 1 }), line(cx, cy - 6, cx, cy + 6, { w: 1 }));
    // An off-centre pattern is redrawn until no mark sits on the bull's-eye.
    let marks;
    do {
      marks = [];
      while (marks.length < 10) { const x = g() * sd, y = g() * sd; if (Math.hypot(x, y) < 2.2 * sd) marks.push([x, y]); }
      const mx = marks.reduce((a, m) => a + m[0], 0) / 10, my = marks.reduce((a, m) => a + m[1], 0) / 10;
      marks = marks.map(([x, y]) => [cx + ox + x - mx, cy + oy + y - my]);
    } while ((ox || oy) && marks.some(([x, y]) => Math.hypot(x - cx, y - cy) < 16));
    for (const [x, y] of marks) out.push(dot(x, y, 3.5));
    out.push(letter(cx, cy + 104, s));
  };
  draw('A', 112, 100, 8, 0, 0); draw('B', 318, 100, 8, 34, -30);
  draw('C', 112, 330, 27, 0, 0); draw('D', 318, 330, 21, -28, 26);
  return doc(W, H, out);
}

// ---------------------------------------------------------------------------
// Sixth set (q605 to q644).
// ---------------------------------------------------------------------------
// A leader line that ends in a small ringed dot on the structure it names.
const lead = (px, py, lx, ly, tx, ty, s) =>
  [line(px, py, lx, ly, { w: 1.2 }), circle(px, py, 3, { fill: '#fff', w: 1.2 }), letter(tx, ty, s)].join('\n');

// A lymph node cut through its hilum (at the right). Follicles with a dark
// rim and a pale centre lie under the capsule, a stippled zone lies beneath
// them, and grey cords run toward the hilum. Six lettered regions.
function lymphNode() {
  const W = 540, H = 450, cx = 250, cy = 228, rx = 190, ry = 160, out = [], u = random(60931);
  const P = (deg, f = 1) => [cx + f * rx * Math.cos(deg * Math.PI / 180), cy - f * ry * Math.sin(deg * Math.PI / 180)];
  const ring = (f) => [...range(30, 330, 20).map((d) => P(d, f)),
    [cx + f * rx * 0.93, cy + 42 * f], [cx + f * rx - 52, cy], [cx + f * rx * 0.93, cy - 42 * f]];
  for (const d of [120, 180, 240]) out.push(...tubes([[[P(d, 1.2), P(d, 1.0)], [10, 6]]], 'butt'));
  out.push(...tubes([[[[cx + rx - 56, cy + 2], [cx + rx - 12, cy + 30], [cx + rx + 40, cy + 70]], [13, 8]]], 'butt'));
  out.push(stroke(blobD(ring(1)), { w: 3, fill: '#fff' }), stroke(blobD(ring(0.93)), { w: 1.2 }));
  for (let i = 0; i < 330; i++) {
    const [x, y] = P(32 + 296 * u(), 0.4 + 0.21 * u());
    out.push(dot(x, y, 1.2));
  }
  for (const [d, f] of [[60, 0.5], [118, 0.5], [178, 0.52], [246, 0.5], [300, 0.52]]) { const [x, y] = P(d, f); out.push(circle(x, y, 5, { w: 2 })); }
  const cords = [[196, 238], [218, 216], [242, 216], [264, 238]];
  for (const [y0, x0] of cords) {
    const pts = range(0, 6, 1).map((k) => { const x = x0 + (356 - x0) * k / 6; return [x, cy + (y0 - cy) * (1 - 0.22 * k / 6) + (k % 2 ? 3 : -3)]; });
    out.push(stroke(splineD(pts), { w: 8, stroke: '#9a9a9a', cap: 'round' }));
  }
  const follicle = (d) => P(d, 0.72);
  for (const d of [45, 75, 105, 135, 165, 195, 255, 285]) {
    const [x, y] = follicle(d);
    out.push(circle(x, y, 26, { fill: '#858585', w: 1.2 }), circle(x, y, 14, { fill: '#f2f2f2', w: 1 }));
  }
  const at = (p, q, s, dx = 0, dy = 0) => lead(p[0], p[1], q[0], q[1], q[0] + dx, q[1] + dy, s);
  const b = follicle(75), c = follicle(105);
  out.push(at(P(150, 0.965), P(150, 1.2), 'A', -13, 3));
  out.push(at(b, P(75, 1.2), 'B', 5, -8));
  out.push(at([c[0] - 12, c[1] - 16], P(105, 1.2), 'C', -5, -8));
  out.push(at(P(223, 0.5), P(223, 1.2), 'D', -12, 14));
  out.push(at([300, 260], [418, 362], 'E', 12, 16));
  out.push(at([338, cy], [478, cy], 'F', 15, 6));
  return doc(W, H, out);
}

// Steady-state serum concentration of a drug at three daily doses: each
// equal step in dose raises the concentration by more than the last.
function doseConcentration() {
  const ax = axes({ x: { min: 0, max: 500, ticks: range(0, 500, 100) }, y: { min: 0, max: 30, ticks: range(0, 30, 5) },
    xLabel: 'Daily dose (mg)', yLabel: 'Steady-state serum concentration (μg/mL)' });
  const css = (d) => 6 * d / (500 - d);
  return doc(520, 360, [...ax.frame, curve(ax, css, 200, 400, 80, { w: 2 }),
    ...[200, 300, 400].map((d) => dot(ax.tx(d), ax.ty(css(d)), 4.5))]);
}

// The flexed right knee from the front with the patella removed, so the
// fibula is at the left of the drawing. Two bands cross in the notch between
// the femoral condyles, a pad lies on each side of the tibial surface, and a
// band runs down each side of the joint. Five lettered structures.
function kneeFront() {
  const W = 500, H = 500, out = [];
  const band = (pts, w, fill = '#fff') => [stroke(splineD(pts), { w, cap: 'butt' }), stroke(splineD(pts), { w: w - 3, stroke: fill, cap: 'butt' })].join('\n');
  // femur: shaft above, two condyles and the notch between them
  out.push(stroke(splineD([[178, 14], [176, 96], [150, 150], [128, 196], [132, 238], [160, 258], [196, 252], [212, 226], [222, 190], [250, 166], [278, 190], [288, 226], [304, 252], [340, 258], [368, 238], [372, 196], [350, 150], [324, 96], [322, 14]]), { w: 2.4 }));
  // tibia: its upper surface with the central eminence, and the two sides
  out.push(stroke(splineD([[150, 486], [140, 400], [124, 340], [122, 300], [150, 292], [222, 292], [240, 282], [250, 290], [260, 282], [278, 292], [350, 292], [378, 300], [376, 340], [360, 400], [350, 486]]), { w: 2.4 }));
  // fibula
  out.push(stroke(splineD([[96, 486], [92, 400], [80, 350], [84, 322], [100, 312], [114, 324], [116, 350], [112, 400], [116, 486]]), { w: 2.4 }));
  // the two pads on the tibial surface
  out.push(stroke(blobD([[126, 278], [160, 268], [196, 272], [214, 288], [170, 290], [128, 290]]), { w: 1.5, fill: '#bdbdbd' }));
  out.push(stroke(blobD([[374, 278], [340, 268], [304, 272], [286, 288], [330, 290], [372, 290]]), { w: 1.5, fill: '#bdbdbd' }));
  // the band at the back of the notch, then the band in front of it
  out.push(band([[274, 206], [262, 236], [244, 268], [236, 284]], 15));
  out.push(band([[226, 208], [234, 238], [248, 266], [256, 286]], 15, '#e4e4e4'));
  // the cord at the outer side and the broad band at the inner side
  out.push(band([[134, 184], [122, 240], [106, 290], [100, 314]], 9));
  out.push(band([[366, 180], [372, 240], [370, 300], [362, 352]], 18));
  out.push(lead(120, 246, 62, 236, 46, 242, 'A'));
  out.push(lead(184, 280, 184, 452, 184, 474, 'B'));
  out.push(lead(270, 216, 420, 104, 434, 104, 'C'));
  out.push(lead(229, 218, 80, 104, 66, 104, 'D'));
  out.push(lead(371, 262, 436, 262, 452, 268, 'E'));
  return doc(W, H, out);
}

// The heart from the front with the aorta and the coronary arteries drawn on
// it. Five lettered sites along the arteries: two on the artery at the left
// of the drawing, above and below its branch, and three on the other.
function coronaryArteries() {
  const W = 500, H = 480, out = [];
  out.push(stroke(blobD([[150, 168], [120, 240], [128, 320], [176, 388], [258, 436], [338, 452], [372, 430], [408, 356], [420, 276], [398, 208], [350, 170], [296, 150], [214, 148]]), { w: 1.6, fill: '#f3f3f3' }));
  out.push(...tubes([[[[250, 196], [250, 120], [252, 44]], [50, 46]]], 'butt'));
  out.push(line(226, 44, 278, 44, { w: 2 }));
  const artery = (pts, w) => stroke(splineD(pts), { w, cap: 'round' });
  // right coronary artery in the groove at the left of the drawing, with a branch along the lower border
  out.push(artery([[230, 186], [198, 196], [166, 236], [150, 296], [160, 350], [182, 380], [208, 398]], 6));
  out.push(artery([[152, 318], [200, 346], [258, 388]], 3.5));
  // left main artery and its two branches
  out.push(artery([[272, 184], [296, 180], [316, 184]], 6));
  out.push(artery([[316, 184], [318, 240], [326, 310], [346, 380], [364, 432]], 5.5));
  out.push(artery([[316, 184], [356, 180], [394, 192], [416, 218]], 5));
  out.push(artery([[321, 262], [352, 300], [384, 334]], 3.5));
  out.push(artery([[328, 322], [352, 356], [372, 380]], 3));
  out.push(lead(180, 214, 88, 176, 72, 180, 'A'));
  out.push(lead(170, 365, 92, 404, 76, 412, 'B'));
  out.push(lead(294, 180, 340, 106, 350, 98, 'C'));
  out.push(lead(390, 190, 438, 150, 452, 148, 'D'));
  out.push(lead(318, 224, 452, 252, 468, 258, 'E'));
  return doc(W, H, out);
}

// Lung volume against transpulmonary pressure with no airflow, for a patient
// and a healthy person: the patient's curve is steeper and lies above.
function lungPressureVolume() {
  const ax = axes({ x: { min: 0, max: 30, ticks: range(0, 30, 10) }, y: { min: 0, max: 10, ticks: range(0, 10, 2) },
    xLabel: 'Transpulmonary pressure (cm H₂O)', yLabel: 'Lung volume (L)' });
  const healthy = (p) => 0.8 + 5.4 * (1 - Math.exp(-p / 8));
  const patient = (p) => 1.5 + 6.9 * (1 - Math.exp(-p / 4.5));
  return doc(520, 360, [...ax.frame,
    curve(ax, patient, 0, 30, 120, { w: 2.2 }), curve(ax, healthy, 0, 30, 120, { w: 2.2, dash: '7 5' }),
    key(ax.left + ax.pw - 170, ax.top + ax.ph - 52, [['Patient', null], ['Healthy person', '7 5']])]);
}

// Acid is infused into the duodenum for 30 minutes. The plasma concentration
// of one hormone and the pancreatic output of bicarbonate, measured every
// 10 minutes, rise during the infusion and fall after it.
function duodenalInfusion() {
  const w = 540, h = 440, left = 62, pw = 452, top = 70, panelH = 126, gap = 62, out = [];
  const tx = (t) => left + (t + 20) / 80 * pw;
  const step = (t, a, b) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
  const panel = (i, hi, ticks, label, fn) => {
    const y0 = top + i * (panelH + gap), ty = (v) => y0 + (hi - v) / hi * panelH;
    out.push(line(left, y0, left, y0 + panelH), line(left, y0 + panelH, left + pw, y0 + panelH));
    for (const v of ticks) out.push(line(left - 5, ty(v), left, ty(v), { w: 1 }), text(left - 9, ty(v) + 4, v, { anchor: 'end' }));
    for (const t of range(-20, 60, 10)) out.push(line(tx(t), y0 + panelH, tx(t), y0 + panelH + 5, { w: 1 }), text(tx(t), y0 + panelH + 19, minus(t)));
    out.push(text(left, y0 - 12, label, { anchor: 'start' }));
    const pts = range(-20, 60, 10).map((t) => [tx(t), ty(fn(t))]);
    out.push(path(pts, { w: 2 }), ...pts.map(([x, y]) => dot(x, y, 3.5)));
  };
  panel(0, 30, range(0, 30, 10), 'Plasma hormone concentration (pg/mL)', (t) => 4 + 22 * (step(t, 0, 20) - step(t, 30, 55)));
  panel(1, 30, range(0, 30, 10), 'Pancreatic bicarbonate output (mEq/h)', (t) => 2 + 23 * (step(t, 0, 24) - step(t, 30, 60)));
  out.push(rect(tx(0), 26, tx(30) - tx(0), 9, { fill: '#000' }), text((tx(0) + tx(30)) / 2, 19, 'Acid infused into the duodenum', { size: 12 }));
  out.push(text(left + pw / 2, h - 10, 'Time (minutes)'));
  return doc(w, h, out);
}

// The breakdown of several sphingolipids to ceramide. Every compound is
// named in a box; six of the steps are lettered and two are not.
function lipidPathway() {
  const W = 600, H = 440, out = [], bw = 164, bh = 32;
  const box = (x, y, s) => out.push(rounded(x - bw / 2, y - bh / 2, bw, bh, 6), text(x, y + 5, s));
  const down = (x, y1, y2, s) => { out.push(arrow(x, y1 + bh / 2, x, y2 - bh / 2 - 2)); if (s) out.push(letter(x + 18, (y1 + y2) / 2 + 6, s)); };
  const x1 = 102, x2 = 300, x3 = 498;
  box(x1, 40, 'GM1 ganglioside'); box(x1, 130, 'GM2 ganglioside'); box(x1, 220, 'GM3 ganglioside');
  box(x2, 130, 'Ceramide trihexoside'); box(x2, 220, 'Lactosylceramide'); box(x2, 310, 'Glucocerebroside'); box(x2, 400, 'Ceramide');
  box(x1, 400, 'Sphingomyelin'); box(x3, 400, 'Galactocerebroside');
  down(x1, 40, 130, 'D'); down(x1, 130, 220, 'E');
  down(x2, 130, 220, 'A'); down(x2, 220, 310, null); down(x2, 310, 400, 'C');
  out.push(arrow(x1 + bw / 2, 220, x2 - bw / 2 - 2, 220));
  out.push(arrow(x1 + bw / 2, 400, x2 - bw / 2 - 2, 400), letter((x1 + x2) / 2, 390, 'F'));
  out.push(arrow(x3 - bw / 2, 400, x2 + bw / 2 + 2, 400), letter((x2 + x3) / 2, 390, 'B'));
  return doc(W, H, out);
}

// ---------------------------------------------------------------------------
// Seventh set (q645 to q684).
// ---------------------------------------------------------------------------
// The brainstem from the front (ventral surface), rostral at the top: the two
// cerebral peduncles, the pons, the medulla with its pyramids and olives, and
// the cerebellum behind. Six lettered nerves; each nerve is drawn on both
// sides and lettered on one.
function brainstemVentral() {
  const W = 580, H = 520, cx = 290, out = [];
  const band = (pts, w, fill = '#fff') => [stroke(splineD(pts), { w, cap: 'round' }), stroke(splineD(pts), { w: w - 3, stroke: fill, cap: 'round' })].join('\n');
  const both = (f) => { out.push(f(-1), f(1)); };
  // cerebellum, behind everything else
  both((s) => stroke(blobD([[cx + s * 118, 236], [cx + s * 196, 232], [cx + s * 240, 290], [cx + s * 236, 372], [cx + s * 188, 432], [cx + s * 112, 446], [cx + s * 62, 410], [cx + s * 58, 320]]), { w: 1.6, fill: '#d9d9d9' }));
  both((s) => [0, 1, 2, 3, 4].map((k) => stroke(splineD([[cx + s * (86 + k * 6), 300 + k * 30], [cx + s * (150 + k * 4), 284 + k * 32], [cx + s * (226 - k * 8), 300 + k * 30]]), { w: 1, stroke: '#8a8a8a' })).join('\n'));
  // medulla with the pyramids and the olives
  out.push(stroke(blobD([[cx - 76, 280], [cx - 74, 340], [cx - 56, 420], [cx - 42, 500], [cx + 42, 500], [cx + 56, 420], [cx + 74, 340], [cx + 76, 280]]), { w: 2, fill: '#fff' }));
  both((s) => ellipse(cx + s * 20, 356, 15, 56, { w: 1.4 }));
  both((s) => ellipse(cx + s * 55, 350, 12, 34, { w: 1.4, fill: '#ececec' }));
  // cerebral peduncles
  both((s) => stroke(blobD([[cx + s * 128, 22], [cx + s * 64, 22], [cx + s * 16, 150], [cx + s * 86, 158]]), { w: 2, fill: '#fff' }));
  // pons
  out.push(stroke(blobD([[cx, 148], [cx - 100, 160], [cx - 130, 200], [cx - 134, 242], [cx - 106, 284], [cx, 294], [cx + 106, 284], [cx + 134, 242], [cx + 130, 200], [cx + 100, 160]]), { w: 2, fill: '#fff' }));
  out.push(line(cx, 158, cx, 286, { w: 1, stroke: '#9a9a9a' }));
  for (const y of [186, 216, 246]) both((s) => stroke(splineD([[cx + s * 14, y], [cx + s * 62, y - 5], [cx + s * 112, y + 4]]), { w: 1, stroke: '#9a9a9a' }));
  // the nerves: from the fossa between the peduncles, from the side of the pons, three at the lower border of the pons, and rootlets between pyramid and olive
  both((s) => band([[cx + s * 15, 136], [cx + s * 36, 96], [cx + s * 66, 52]], 9));
  both((s) => band([[cx + s * 126, 222], [cx + s * 152, 208], [cx + s * 180, 198]], 17));
  both((s) => band([[cx + s * 22, 294], [cx + s * 27, 262], [cx + s * 36, 228]], 6));
  both((s) => band([[cx + s * 54, 291], [cx + s * 96, 275], [cx + s * 140, 261]], 8));
  both((s) => band([[cx + s * 80, 290], [cx + s * 122, 300], [cx + s * 164, 313]], 13));
  both((s) => [[322, 0], [340, 1], [358, 2], [376, 3]].map(([y]) => line(cx + s * 38, y, cx + s * 88, 372, { w: 1.3 })).join('\n') + '\n' + band([[cx + s * 88, 372], [cx + s * 108, 378], [cx + s * 126, 380]], 7));
  out.push(text(cx, 14, 'Rostral', { size: 12 }));
  out.push(lead(cx - 46, 80, cx - 150, 58, cx - 164, 64, 'A'));
  out.push(lead(cx - 166, 203, cx - 224, 176, cx - 238, 176, 'B'));
  out.push(lead(cx + 30, 250, cx + 196, 132, cx + 210, 132, 'C'));
  out.push(lead(cx - 124, 265, cx - 250, 226, cx - 264, 228, 'D'));
  out.push(lead(cx - 150, 308, cx - 256, 322, cx - 270, 330, 'E'));
  out.push(lead(cx + 114, 379, cx + 246, 452, cx + 260, 462, 'F'));
  return doc(W, H, out);
}

// The alveolar partial pressure of two inhaled drugs as a fraction of the
// inspired partial pressure: one rises quickly toward 1, the other slowly.
function alveolarInspiredRatio() {
  const ax = axes({ x: { min: 0, max: 30, ticks: range(0, 30, 10) }, y: { min: 0, max: 1, ticks: range(0, 1, 0.2) },
    xLabel: 'Time (minutes)', yLabel: 'Alveolar ÷ inspired partial pressure', yTickLabels: ['0', '0.2', '0.4', '0.6', '0.8', '1.0'] });
  const x = (t) => 1 - 0.7 * Math.exp(-t / 1.5) - 0.3 * Math.exp(-t / 20);
  const y = (t) => 1 - 0.2 * Math.exp(-t / 2) - 0.8 * Math.exp(-t / 140);
  return doc(520, 360, [...ax.frame, curve(ax, x, 0, 30, 150, { w: 2.2 }), curve(ax, y, 0, 30, 150, { w: 2.2 }),
    text(ax.tx(21), ax.ty(x(21)) - 12, 'Drug X'), text(ax.tx(21), ax.ty(y(21)) - 12, 'Drug Y')]);
}

// Two cross-sections of a cilium: nine outer doublets joined by links, with
// spokes toward a central pair. In the first each doublet carries two short
// arms; in the second it carries none.
function ciliumSections() {
  const W = 600, H = 330, out = [];
  const one = (cx, cy, arms, label) => {
    out.push(circle(cx, cy, 116, { w: 2.2 }), circle(cx, cy, 111, { w: 1 }));
    for (let i = 0; i < 9; i++) {
      const th = (i * 40 - 90) * Math.PI / 180, r = [Math.cos(th), Math.sin(th)], t = [-Math.sin(th), Math.cos(th)];
      const A = [cx + 78 * r[0], cy + 78 * r[1]];
      const B = [A[0] - 15 * t[0] + 3 * r[0], A[1] - 15 * t[1] + 3 * r[1]];
      const nx = (i + 1) * 40 - 90, th2 = nx * Math.PI / 180;
      const B2 = [cx + 81 * Math.cos(th2) + 15 * Math.sin(th2), cy + 81 * Math.sin(th2) - 15 * Math.cos(th2)];
      // link to the next doublet, spoke toward the centre
      out.push(stroke(splineD([[A[0] - 9 * r[0] + 6 * t[0], A[1] - 9 * r[1] + 6 * t[1]], [(A[0] + B2[0]) / 2 - 14 * r[0], (A[1] + B2[1]) / 2 - 14 * r[1]], [B2[0] - 10 * r[0], B2[1] - 10 * r[1]]]), { w: 1, stroke: '#8a8a8a' }));
      out.push(line(A[0] - 11 * r[0], A[1] - 11 * r[1], cx + 36 * r[0], cy + 36 * r[1], { w: 1.2 }), dot(cx + 34 * r[0], cy + 34 * r[1], 2.6));
      if (arms) for (const [k0, k1] of [[9, 15], [-8, -13]]) {
        const p = [A[0] + k0 * r[0] + 8 * t[0], A[1] + k0 * r[1] + 8 * t[1]];
        const q = [A[0] + k1 * r[0] + 19 * t[0], A[1] + k1 * r[1] + 19 * t[1]];
        out.push(stroke(`M${n(p[0])} ${n(p[1])}L${n(q[0])} ${n(q[1])}`, { w: 3.4, cap: 'round' }));
      }
      out.push(circle(B[0], B[1], 10.5, { w: 1.6 }), circle(A[0], A[1], 10.5, { w: 1.6 }));
    }
    out.push(ellipse(cx, cy, 27, 17, { w: 1, stroke: '#8a8a8a' }), circle(cx - 12, cy, 10.5, { w: 1.6 }), circle(cx + 12, cy, 10.5, { w: 1.6 }));
    out.push(text(cx, cy + 148, label, { size: 14 }));
  };
  one(152, 136, true, 'Model A');
  one(448, 136, false, 'Model B');
  return doc(W, H, out);
}

// A Southern blot of one segment of DNA from a boy and his parents: one band
// in the father, that band and a slightly larger one in the mother, and a
// single much larger, broad band in the boy.
function familyBlot() {
  return blot({ unit: 'kb', min: 1.8, max: 12, markers: [9.4, 6.6, 4.4, 2.3], w: 495, gw: 385,
    lanes: [['Father', [[2.8, '#000', 7]]], ['Mother', [[2.8, '#000', 7], [3.3, '#000', 7]]], ['Patient', [[6.0, '#2b2b2b', 20]]]] });
}

// ---------------------------------------------------------------------------
// The figures, by the item that shows them. The file name says what kind of
// figure it is and never what it shows.
// ---------------------------------------------------------------------------
// Designed for the existing FirstPass generator's doc, text, line, circle, and rect primitives.
function heparinResponse() {
  const w = 570, h = 370, x0 = 82, x1 = 536, y0 = 302, y1 = 55;
  const x = (value) => x0 + value * (x1 - x0);
  const y = (value) => y0 - value * (y0 - y1) / 100;
  const pieces = [line(x0, y0, x1, y0), line(x0, y0, x0, y1)];
  for (let k = 0; k <= 4; k++) {
    const v = 0.25 * k;
    pieces.push(line(x(v), y0, x(v), y0 + 5), text(x(v), y0 + 22, String(v)));
  }
  for (const v of [0, 25, 50, 75, 100]) {
    pieces.push(line(x0 - 5, y(v), x0, y(v)), text(x0 - 10, y(v) + 5, String(v), { anchor: 'end' }));
  }
  pieces.push(text((x0+x1)/2, 352, 'Heparin concentration (U/mL)'),
    text(20, (y0+y1)/2, 'Residual thrombin activity (%)', {rotate: -90}));
  for (const [decay, dashed] of [[0.84, false],[3.2, true]]) {
    const points = [];
    for (let k = 0; k <= 80; k++) {
      const v = k / 80;
      points.push(x(v).toFixed(2) + ',' + y(100*Math.exp(-decay*v)).toFixed(2));
    }
    pieces.push('<polyline points="' + points.join(' ') + '" fill="none" stroke="#111" stroke-width="2.7"' + (dashed ? ' stroke-dasharray="8 5"' : '') + '/>');
  }
  pieces.push(line(90, 24, 129, 24, {w:2.7}), text(138, 29, 'No added protein', {anchor:'start'}),
    line(321, 24, 360, 24, {w:2.7,dash:'8 5'}),text(370,29,'With added protein',{anchor:'start'}));
  return doc(w, h, pieces);
}
function monocularGridPerception() {
  const pieces = [];
  for (const [left, rightEye] of [[22, false], [280, true]]) {
    const top = 50, edge = 202;
    const project = (u, v) => {
      const r = Math.exp(-((u - 0.53)**2 + (v - 0.47)**2)/0.021);
      const shiftX = rightEye ? 0.095*r*Math.sin(v*14) : 0;
      const shiftY = rightEye ? 0.070*r*Math.cos(u*13) : 0;
      return [(left + edge*(u + shiftX)).toFixed(2), (top + edge*(v + shiftY)).toFixed(2)];
    };
    pieces.push(text(left + edge/2, 29, rightEye ? 'Right eye' : 'Left eye'));
    for (let i = 0; i <= 12; i++) {
      for (const horizontal of [true, false]) {
        const points = [];
        for(let j=0;j<=72;j++) {
          const t = j/72, f = i/12;
          points.push(project(horizontal?t:f,horizontal?f:t).join(','));
        }
        pieces.push('<polyline points="' + points.join(' ') + '" fill="none" stroke="#333" stroke-width="1"/>');
      }
    }
    const dot = project(0.5,0.5);
    pieces.push(circle(Number(dot[0]),Number(dot[1]),3,{fill:'#111'}));
  }
  return doc(505, 278, pieces);
}

const panelLabel=(x,y,s,extra='')=>`<text x="${x}" y="${y}" ${extra}>${s}</text>`;
const panelLine=(x1,y1,x2,y2,extra='')=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${extra}/>`;
const panelTrace=(d,more='')=>`<path d="${d}" fill="none" stroke="#171717" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" ${more}/>`;
const panelSvg=(width,height,inner)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="white"/><style>text{font:17px Arial,Helvetica,sans-serif;fill:#151515}line{stroke:#333;stroke-width:1.6}.head{font-weight:bold}.small{font-size:14px}</style>${inner}</svg>\n`;

// Each panel presents the first response after the solution exchange. The two
// columns within each row have the same pre-stimulus level and axis scaling.
function muscleCalcium(){
 let s=panelLabel(225,32,'Calcium-containing solution','text-anchor="middle" class="head"')+panelLabel(489,32,'Calcium-free solution','text-anchor="middle" class="head"');
 for(const [row,baseline] of [['X',160],['Y',292]]){
  s+=panelLabel(50,baseline-48,'Cell '+row,'text-anchor="middle" class="head"');
  for(const [j,start] of [117,383].entries()){
   s+=panelLine(start,baseline+9,start,baseline-82)+panelLine(start,baseline+9,start+212,baseline+9);
   const p=j===1&&row==='Y' ? `M ${start+4} ${baseline} h 204`
    : `M ${start+4} ${baseline} h 41 C ${start+48} ${baseline}, ${start+51} ${baseline-59}, ${start+60} ${baseline-66} C ${start+78} ${baseline-70}, ${start+83} ${baseline-28}, ${start+102} ${baseline-13} S ${start+147} ${baseline}, ${start+205} ${baseline}`;
   s+=panelTrace(p)+`<path d="M ${start+45} ${baseline+9} l -4 7 h 8 z" fill="#222"/>`;
  }
 }
 s+=panelLabel(13,206,'Cytosolic calcium','transform="rotate(-90 13 206)" text-anchor="middle" class="small"')+panelLabel(366,326,'Time after stimulus →','text-anchor="middle"')+panelLabel(359,351,'▲  Electrical stimulus','text-anchor="middle" class="small"');
 return panelSvg(625,363,s);
}

function rateResponse(){
 const x=r=>112+(r-60)*4.5, y=q=>244-(q-80)*3.1;
 let s=panelLabel(44,150,'QRS duration (ms)','transform="rotate(-90 44 150)" text-anchor="middle"')+panelLabel(330,305,'Heart rate (beats/min)','text-anchor="middle"');
 s+=panelLine(x(58),y(77),x(155),y(77))+panelLine(x(58),y(77),x(58),y(141));
 for(const q of [80,100,120,140]) s+=panelLine(x(58)-5,y(q),x(58),y(q))+panelLabel(x(58)-12,y(q)+4,String(q),'text-anchor="end" class="small"');
 for(const r of [60,80,100,120,140]) s+=panelLine(x(r),y(77),x(r),y(77)+5)+panelLabel(x(r),y(77)+23,String(r),'text-anchor="middle" class="small"');
 function curve(points,treated){
  let t=panelTrace('M '+points.map(([r,q])=>x(r)+' '+y(q)).join(' L '),treated?'stroke-dasharray="7 5"':'');
  for(const [r,q] of points) t+=treated ? `<rect x="${x(r)-4}" y="${y(q)-4}" width="8" height="8" fill="white" stroke="#151515" stroke-width="2"/>` : `<circle cx="${x(r)}" cy="${y(q)}" r="4" fill="#151515"/>`;
  return t;
 }
 s+=curve([[60,91],[80,92],[100,91],[120,92],[140,92]],false)+curve([[60,99],[80,103],[100,110],[120,118],[140,130]],true);
 s+=panelTrace('M 100 27 h 33')+panelLabel(143,32,'Before treatment','class="small"')+panelTrace('M 327 27 h 33','stroke-dasharray="7 5"')+panelLabel(370,32,'During treatment','class="small"');
 return panelSvg(590,325,s);
}

function apicalSounds(){
 let s='';
 const pulse=(x,y,amp,width,n)=>{
  const points=[];for(let i=0;i<=40;i++){const t=i/40;points.push([x+t*width,y-amp*Math.sin(t*Math.PI)*Math.sin(t*n*2*Math.PI)]);}
  return panelTrace('M '+points.map(([a,b])=>a.toFixed(1)+' '+b.toFixed(1)).join(' L '));
 };
 for(const [id,baseline,click] of [['X',110,389],['Y',226,279]]){
  s+=panelLabel(21,baseline+6,'Recording '+id,'class="head"')+panelLine(133,baseline,600,baseline);
  s+=pulse(168,baseline,28,35,3)+pulse(531,baseline,26,28,3)+pulse(click,baseline,25,11,2);
  let pts=[];for(let i=0;i<=185;i++){let t=i/185;let amp=2+12*t;pts.push([(click+13)+(531-click-13)*t,baseline-amp*Math.sin(t*(531-click-13)*0.88)]);}
  s+=panelTrace('M '+pts.map(([a,b])=>a.toFixed(1)+' '+b.toFixed(1)).join(' L '),'style="stroke-width:1.45"');
 }
 s+=panelLabel(185,56,'S1','text-anchor="middle"')+panelLabel(545,56,'S2','text-anchor="middle"');
 s+=panelLine(185,70,185,268,'style="stroke:#888;stroke-width:1" stroke-dasharray="3 5"')+panelLine(545,70,545,268,'style="stroke:#888;stroke-width:1" stroke-dasharray="3 5"')+panelLabel(363,289,'Relative time within systole →','text-anchor="middle"');
 return panelSvg(625,307,s);
}

function gastricCellResponse() {
  const groups = [
    {x:136, lines:['Acid','secretion'], response:2.4},
    {x:291, lines:['Intracellular','cyclic AMP'], response:3},
    {x:446, lines:['Cytosolic','calcium'], response:1},
  ];
  const base=272, scale=60;
  const ticks=[0,1,2,3].map(v => {
    const y=base-v*scale;
    return `<path d="M79 ${y}h8" stroke="#111"/><text x="72" y="${y+6}" text-anchor="end">${v}</text>`;
  }).join('');
  const bars=groups.map(({x,lines,response}) => `
    <rect x="${x}" y="${base-scale}" width="26" height="${scale}" fill="white" stroke="#111" stroke-width="2"/>
    <rect x="${x+32}" y="${base-response*scale}" width="26" height="${response*scale}" fill="#454545" stroke="#111" stroke-width="2"/>
    <text x="${x+29}" y="298" text-anchor="middle">${lines[0]}<tspan x="${x+29}" dy="21">${lines[1]}</tspan></text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="560" height="334" viewBox="0 0 560 334">
  <rect width="560" height="334" fill="white"/><g font-family="Arial, Helvetica, sans-serif" font-size="17" fill="#111">
  <rect x="164" y="20" width="22" height="16" fill="white" stroke="#111" stroke-width="2"/><text x="193" y="34">Vehicle</text>
  <rect x="296" y="20" width="22" height="16" fill="#454545" stroke="#111" stroke-width="2"/><text x="325" y="34">Substance X</text>
  <text transform="translate(29 177) rotate(-90)" text-anchor="middle">Response (fold of baseline)</text>
  <path d="M86 62V272H530" stroke="#111" fill="none" stroke-width="2"/>${ticks}${bars}</g></svg>\n`;
}

function placentalPosition() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="510" height="380" viewBox="0 0 510 380">
    <rect width="510" height="380" fill="white"/>
    <g stroke="#222" stroke-width="2.2" stroke-linejoin="round">
      <path d="M235 357 C234 332 235 311 222 298 C187 283 154 250 145 194 C132 109 166 45 224 26 C287 6 350 45 367 105 C389 177 369 241 321 279 C299 297 279 301 275 319 L273 357Z" fill="#ebebeb"/>
      <path d="M254 301 C244 290 231 285 219 279 C180 257 165 221 160 184 C150 115 177 58 226 41 C281 22 336 55 354 112 C376 180 348 235 310 264 C291 279 270 286 254 301Z" fill="white"/>
      <path d="M174 224 C192 243 206 241 225 251 C246 262 253 267 267 270 C280 273 294 272 310 264 C291 279 270 286 254 301 C244 290 231 285 219 279 C197 266 182 245 174 224Z" fill="#999"/>
      <path d="M254 302 Q250 327 249 357 H258 Q259 328 254 302Z" fill="white"/>
    </g>
    <g stroke="#222" stroke-width="1.4" fill="none"><path d="M78 205H125L211 259"/><path d="M103 320H200L252 301"/><path d="M299 345H272L256 338"/><path d="M383 105H368L357 110"/></g>
    <g font-family="Arial, Helvetica, sans-serif" font-size="16.5" fill="#111">
     <text x="8" y="209">Placenta</text><text x="8" y="325">Internal os</text><text x="303" y="351">Cervical canal</text><text x="385" y="111">Uterine wall</text></g></svg>\n`;
}

function rasTimeCourse() {
  const ax = axes({ x: { min: 0, max: 8, ticks: [0, 2, 4, 6, 8] }, y: { min: 0, max: 100, ticks: [0, 25, 50, 75, 100] },
    xLabel: 'Time (minutes)', yLabel: 'Protein with GTP still bound (%)' });
  return doc(520, 360, [...ax.frame,
    curve(ax, t => 100 * Math.exp(-0.48 * t), 0, 8, 48),
    curve(ax, t => 100 * Math.exp(-0.045 * t), 0, 8, 48, { dash: '6 4' }),
    key(ax.tx(3.8), ax.ty(50), [['Normal', ''], ['Tumor', '6 4']])]);
}

function countySurvey() {
  const ax = axes({ x: { min: 0, max: 60, ticks: [0, 10, 20, 30, 40, 50, 60] }, y: { min: 0, max: 40, ticks: [0, 10, 20, 30, 40] },
    xLabel: 'Adults walking to work (%)', yLabel: 'Adults with hypertension (%)' });
  const counties = [[8,34],[11,29],[15,32],[19,25],[24,30],[29,22],[33,23],[36,17],[42,20],[46,14],[51,17],[55,10]];
  return doc(520, 360, [...ax.frame, ...counties.map(([walk, pressure]) => dot(ax.tx(walk), ax.ty(pressure), 4))]);
}

function plateletResponseTraces764() {
  const elements = [],
    reagents = ['ADP', 'Collagen', 'Ristocetin'];
  const samples = ['Control', 'Patient'];
  for (let j = 0; j < 3; j++) {
    const left = 103 + j * 143;
    elements.push(text(left + 49, 26, reagents[j], {
      size: 16,
      bold: true
    }));
    for (let i = 0; i < 2; i++) {
      const top = 55 + 101 * i,
        bottom = top + 62,
        rises = i === 0 || j === 2;
      elements.push(line(left, top, left, bottom), line(left, bottom, left + 109, bottom));
      if (j === 0) elements.push(text(87, top + 30, samples[i], {
        anchor: 'end',
        bold: true
      }));
      const pts = [];
      for (let t = 0; t <= 100; t++) {
        const delay = j === 1 ? 29 : 17,
          u = Math.max(0, t - delay);
        const v = rises ? 44 * (1 - Math.exp(-u / 10)) ** 1.7 : 0;
        pts.push([left + 3 + t, bottom - 4 - v]);
      }
      elements.push('<polyline fill="none" stroke="#111" stroke-width="2.1" points="' + pts.map(([x, y]) => x.toFixed(1) + ',' + y.toFixed(1)).join(' ') + '"/>');
      const marker = left + 17;
      elements.push('<path d="M ' + marker + ' ' + (bottom + 2) + ' l -3.5 5 h 7 Z" fill="#111"/>');
    }
  }
  elements.push(text(15, 134, 'Light transmission', {
    rotate: -90,
    size: 13
  }), text(304, 250, 'Time after addition of reagent →', {
    size: 14
  }), text(303, 273, '▲  Reagent added', {
    size: 12
  }));
  return doc(527, 288, elements);
}
function splenicWhitePulp764() {
  const elements = [],
    ellipse = (x, y, rx, ry, fill, stroke = '#333') => '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.5"/>';
  const inWhitePulp = (x, y) => ((x - 276) / 90) ** 2 + ((y - 137) / 59) ** 2 < 1;
  elements.push(rect(85, 43, 347, 186, {
    fill: '#eee',
    stroke: '#222'
  }));
  // Broad pale red-pulp field, interrupted by venous sinuses.
  for (let j = 0; j < 5; j++) for (let i = 0; i < 7; i++) {
    const x = 108 + 45 * i + j % 2 * 7,
      y = 63 + j * 33;
    if (!inWhitePulp(x, y)) elements.push(ellipse(x, y, 12, 3, '#fff', '#888'));
  }
  elements.push(ellipse(280, 135, 98, 70, '#f7f7f7'));
  elements.push(ellipse(280, 135, 85, 57, '#a8a8a8', '#555'));
  elements.push(ellipse(247, 125, 40, 40, '#777', '#333'), ellipse(243, 122, 23, 23, '#e4e4e4', '#555'));
  elements.push(ellipse(316, 141, 12, 12, '#777', '#222'), ellipse(316, 141, 7, 7, '#fff', '#444'));
  elements.push(rect(85, 43, 347, 10, {
    fill: '#ccc',
    stroke: '#222'
  }));
  const labelRegion = (lab, x, y, elbow, tx, ty, dir) => {
    elements.push(text(x, y + 4, lab, {
      size: 15,
      bold: true,
      anchor: dir === 'right' ? 'start' : 'end'
    }));
    const sx = dir === 'right' ? x - 5 : x + 5;
    elements.push('<polyline points="' + sx + ',' + y + ' ' + elbow + ',' + y + ' ' + tx + ',' + ty + '" fill="none" stroke="#111" stroke-width="1.25"/>', circle(tx, ty, 2.1, {
      fill: '#111',
      w: 0.4
    }));
  };
  labelRegion('D', 50, 68, 74, 130, 77, 'left'); // red pulp
  labelRegion('B', 457, 68, 438, 329, 81, 'right'); // marginal zone
  labelRegion('C', 50, 132, 125, 242, 124, 'left'); // germinal center
  labelRegion('A', 457, 170, 435, 330, 159, 'right'); // periarteriolar sheath
  labelRegion('E', 457, 34, 436, 402, 47, 'right'); // capsule
  elements.push(text(328, 266, 'Central arteriole', {
    size: 14
  }));
  elements.push('<polyline points="328,251 328,212 316,141" fill="none" stroke="#111" stroke-width="1.25"/>', circle(316, 141, 2, {
    fill: '#111',
    w: 0.4
  }));
  return doc(511, 281, elements);
}

function flutterRhythmStrip() {
  const x0 = 44,
    unit = 142,
    baseline = 108,
    len = 3.6;
  const atrialPhase = [[0, 6], [0.16, 5], [0.36, 2], [0.60, -5], [0.78, -14], [0.84, -13], [0.91, 4], [1, 6]];
  const vent = [[0, 0], [0.018, -3], [0.039, 42], [0.057, -8], [0.074, 0], [0.12, 0], [0.17, 4], [0.21, 5], [0.25, 0], [0.60, 0]];
  const linear = (pairs, t) => {
    let i = 1;
    while (i < pairs.length - 1 && pairs[i][0] < t) i++;
    const a = pairs[i - 1],
      b = pairs[i];
    return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]);
  };
  const point = t => {
    const f = linear(atrialPhase, t % 0.20 / 0.20),
      v = linear(vent, (t + 0.47) % 0.60);
    return (x0 + unit * t).toFixed(2) + ' ' + (baseline - f - v).toFixed(2);
  };
  let path = 'M' + point(0);
  for (let i = 1; i <= 1080; i++) path += 'L' + point(len * i / 1080);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="590" height="196" viewBox="0 0 590 196"><rect width="590" height="196" fill="white"/>
  <g stroke="#e5e5e5" stroke-width="0.7">${Array.from({
    length: 91
  }, (_, i) => `<path d="M${x0 + i * unit / 25} 35V143"/>`).join('')}${Array.from({
    length: 19
  }, (_, i) => `<path d="M44 ${35 + i * 6}H556"/>`).join('')}</g>
  <path d="${path}" fill="none" stroke="#141414" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  <g font-family="Arial,Helvetica,sans-serif" font-size="16" fill="#191919"><text x="12" y="111">II</text><path d="M66 152v7h142v-7" fill="none" stroke="#222" stroke-width="1.5"/><text x="137" y="181" text-anchor="middle">1 second</text></g></svg>\n`;
}

function carbonDioxideContent() {
  const xForTension = p => 103 + (p - 20) * 7,
    yForContent = c => 250 - (c - 34) * 7.1;
  const label = (a, b, s, t = 'middle') => `<text x="${a}" y="${b}" text-anchor="${t}">${s}</text>`;
  const trace = (pts, dash = '') => `<path d="M ${pts.map(([p, c]) => xForTension(p) + ' ' + yForContent(c)).join(' L ')}" fill="none" stroke="#151515" stroke-width="3" ${dash}/>`;
  const upperCurve = [[22, 39.2], [25, 41.2], [30, 44.1], [35, 46.7], [40, 49.1], [45, 51.3], [50, 53.4], [55, 55.3], [60, 57.1], [65, 58.9], [70, 60.5], [75, 62.1]];
  const lowerCurve = upperCurve.map(([p, c]) => [p, c - 3.9]);
  const xTicks = [20, 30, 40, 50, 60, 70].map(p => `<path d="M ${xForTension(p)} 250 v 6"/>${label(xForTension(p), 277, p)}`).join('');
  const yTicks = [35, 40, 45, 50, 55, 60, 65].map(c => `<path d="M 97 ${yForContent(c)} h 6"/>${label(89, yForContent(c) + 5, c, 'end')}`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="580" height="340" viewBox="0 0 580 340"><rect width="580" height="340" fill="#fff"/><style>text{font:16px Arial,Helvetica,sans-serif;fill:#111;stroke:none}path{stroke:#222;fill:none}</style><path d="M 103 24 V 250 H 505" stroke-width="2"/>${xTicks}${yTicks}${trace(upperCurve)}${trace(lowerCurve, 'stroke-dasharray="8 5"')}${label(502, yForContent(62.1) + 3, 'R', 'start')}${label(502, yForContent(58.2) + 5, 'S', 'start')}${label(309, 315, 'Carbon dioxide tension (mm Hg)')}<text transform="translate(30 145) rotate(-90)" text-anchor="middle">Total CO₂ (mL/dL blood)</text></svg>\n`;
}
function ovarianSteroidCycle() {
  const xForDay = d => 93 + d * 14.1,
    yForPercent = h => 253 - h * 1.6;
  const estradiol = [54, 56, 58, 60, 57, 51, 42, 32, 22, 17, 16, 17, 20, 25, 30, 36, 45, 58, 81, 100, 65, 34, 30, 34, 40, 44, 47, 51, 54];
  const progesterone = [79, 90, 97, 100, 98, 84, 67, 40, 18, 6, 3, 3, 3, 3, 3, 3, 3, 3, 3, 4, 6, 10, 16, 23, 33, 47, 61, 71, 79];
  const trace = (h, dash = '') => `<path d="M ${h.map((v, i) => xForDay(i).toFixed(1) + ' ' + yForPercent(v).toFixed(1)).join(' L ')}" stroke="#141414" fill="none" stroke-width="3" ${dash}/>`;
  const tickLabel = (a, b, s, t = 'middle') => `<text x="${a}" y="${b}" text-anchor="${t}">${s}</text>`;
  const xTicks = [0, 7, 14, 21, 28].map(d => `<path d="M ${xForDay(d)} 253 v 6"/>${tickLabel(xForDay(d), 280, d)}`).join('');
  const yTicks = [0, 25, 50, 75, 100].map(h => `<path d="M 87 ${yForPercent(h)} h 6"/>${tickLabel(79, yForPercent(h) + 5, h, 'end')}`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="540" height="333" viewBox="0 0 540 333"><rect width="540" height="333" fill="#fff"/><style>text{font:15px Arial,Helvetica,sans-serif;fill:#111;stroke:none}path{stroke:#222;fill:none}</style><path d="M 82 28 h 38" stroke-width="3"/>${tickLabel(130, 33, 'Estradiol', 'start')}<path d="M 257 28 h 38" stroke-width="3" stroke-dasharray="7 5"/>${tickLabel(307, 33, 'Progesterone', 'start')}<rect x="${xForDay(1)}" y="75" width="${xForDay(4) - xForDay(1)}" height="178" fill="#d8d8d8"/>${tickLabel(xForDay(2.5), 64, 'Biopsy')}<path d="M 93 75 V 253 H 497" stroke-width="2"/>${xTicks}${yTicks}${trace(estradiol)}${trace(progesterone, 'stroke-dasharray="7 5"')}${tickLabel(299, 313, 'Days since first sample')}<text transform="translate(29 169) rotate(-90)" text-anchor="middle">Percentage of own peak</text></svg>\n`;
}

// Enzyme activity is measured in the same units across both compartments.
function enzymeDistribution764() {
  const panels = [{
    x: 72,
    title: 'Inside cells',
    values: [[100, 16], [100, 12], [100, 20]]
  }, {
    x: 350,
    title: 'Culture medium',
    values: [[8, 89], [7, 92], [10, 86]]
  }];
  const body = ['<text x="35" y="20" font-size="14">Enzyme activity (units per culture)</text>', '<rect x="175" y="234" width="13" height="13" fill="white" stroke="black"/><text x="195" y="246">Control</text>', '<rect x="296" y="234" width="13" height="13" fill="#555" stroke="black"/><text x="316" y="246">Patient</text>'];
  for (const {
    x,
    title,
    values
  } of panels) {
    body.push(`<text x="${x + 84}" y="48" text-anchor="middle" font-weight="bold">${title}</text>`);
    for (const tick of [0, 50, 100]) {
      const y = 192 - 1.2 * tick;
      body.push(`<path d="M${x - 4} ${y}h176" stroke="#bbb"/><text x="${x - 9}" y="${y + 4}" text-anchor="end">${tick}</text>`);
    }
    values.forEach(([control, patient], i) => {
      const left = x + 16 + 54 * i;
      for (const [offset, v, fill] of [[0, control, 'white'], [18, patient, '#555']]) {
        body.push(`<rect x="${left + offset}" y="${192 - 1.2 * v}" width="16" height="${1.2 * v}" fill="${fill}" stroke="black"/>`);
      }
      body.push(`<text x="${left + 17}" y="212" text-anchor="middle">${['I', 'II', 'III'][i]}</text>`);
    });
  }
  return doc(570, 264, body);
}
function trialMargins764() {
  const xForDifference = v => 244 + 21 * v;
  const body = [line(xForDifference(0), 31, xForDifference(0), 195, {
    stroke: '#888',
    dash: '3 3'
  }), line(xForDifference(4), 31, xForDifference(4), 195, {
    stroke: '#666',
    dash: '8 4'
  }), text(22, 23, 'Trial', {
    anchor: 'start',
    bold: true
  })];
  const estimates = [[-7, -2, -4.5], [-5, 2, -1.5], [-2, 6, 2], [1, 7, 4], [6, 10, 8]];
  estimates.forEach(([lo, hi, est], i) => {
    const y = 48 + 32 * i;
    body.push(text(34, y + 4, String.fromCharCode(65 + i)), line(xForDifference(lo), y, xForDifference(hi), y, {
      w: 2
    }), line(xForDifference(lo), y - 5, xForDifference(lo), y + 5), line(xForDifference(hi), y - 5, xForDifference(hi), y + 5), circle(xForDifference(est), y, 3, {
      fill: '#222'
    }));
  });
  body.push(line(xForDifference(-8), 199, xForDifference(10), 199));
  for (let tick = -8; tick <= 10; tick += 2) {
    body.push(line(xForDifference(tick), 199, xForDifference(tick), 205), text(xForDifference(tick), 221, String(tick)));
  }
  body.push(text(272, 246, 'Failure rate, shorter minus standard (percentage points)', {
    bold: true
  }));
  return doc(528, 262, body);
}

function bilateralEarAdmittance804() {
  const parts = [],
    refs = [[-200, '−200'], [-100, '−100'], [0, '0'], [100, '100'], [200, '200']];
  for (const [index, ear] of ['Left ear', 'Right ear'].entries()) {
    const x0 = 66 + index * 253,
      y0 = 185,
      width = 191,
      height = 106;
    const xt = v => x0 + (v + 200) * width / 400;
    const yt = v => y0 - height * v;
    parts.push(text(x0 + width / 2, 25, ear, {
      size: 16,
      bold: true
    }), text(x0 + width / 2, 47, 'Estimated canal volume: 0.7 mL', {
      size: 12
    }));
    parts.push(line(x0, y0, x0 + width, y0), line(x0, y0, x0, yt(1)));
    for (const [v, label] of refs) parts.push(line(xt(v), y0, xt(v), y0 + 4), text(xt(v), y0 + 18, label, {
      size: 11
    }));
    for (const v of [0, 0.5, 1]) {
      parts.push(line(x0 - 4, yt(v), x0, yt(v)));
      parts.push(text(x0 - 7, yt(v) + 4, String(v), {
        size: 11,
        anchor: 'end'
      }));
    }
    const points = [];
    for (let p = -200; p <= 200; p += 2) {
      const admittance = index === 0 ? 0.05 + 0.83 * Math.exp(-(((p + 2) / 44) ** 2)) : 0.055 + 0.006 * Math.cos((p + 17) / 140);
      points.push(xt(p).toFixed(1) + ',' + yt(admittance).toFixed(1));
    }
    parts.push('<polyline points="' + points.join(' ') + '" fill="none" stroke="#161616" stroke-width="2.2"/>');
  }
  parts.push(text(283, 230, 'Ear-canal pressure (daPa)', {
    size: 14
  }), text(16, 132, 'Acoustic admittance (mL)', {
    rotate: -90,
    size: 13
  }));
  return doc(530, 247, parts);
}
function cancellationResponse804() {
  const parts = [rect(28, 24, 456, 204, {
    fill: '#fff',
    stroke: '#777',
    w: 1.2
  })];
  const offsets = [0, -3, 6, -6, 1, 4, -4, 2, 3, -5];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 8; col++) {
      const cx = 55 + col * 57 + offsets[(col + row * 3) % 10],
        cy = 48 + 38 * row + offsets[(row + col * 2) % 10];
      const dir = (col * 2 + row) % 5 < 2 ? -1 : 1;
      parts.push(line(cx - 6, cy + 5 * dir, cx + 6, cy - 5 * dir, {
        w: 1.7
      }));
      // Variable-length cross strokes show the patient's own cancellations.
      if (col >= 4 || col === 3 && row === 2) {
        const reach = 7 + (col + row) % 4;
        parts.push(line(cx - reach, cy - dir * (reach - 2), cx + reach, cy + dir * (reach - 2), {
          w: 2.2,
          stroke: '#555'
        }));
      }
    }
  }
  parts.push(line(90, 253, 102, 243, {
    w: 1.7
  }), text(110, 252, 'Printed line', {
    anchor: 'start',
    size: 12
  }));
  parts.push(line(279, 253, 291, 243, {
    w: 1.7
  }), line(277, 241, 293, 255, {
    w: 2.2,
    stroke: '#555'
  }), text(302, 252, 'Line crossed by patient', {
    anchor: 'start',
    size: 12
  }));
  return doc(512, 268, parts);
}

function handInvolvementMap() {
  const labeledHands = [{
    name: 'Left hand',
    left: 130,
    involved: ['3,0', '3,1'],
    swollen: 3
  }, {
    name: 'Right hand',
    left: 367,
    involved: ['1,0'],
    swollen: 0
  }];
  const fingers = ['Index', 'Middle', 'Ring', 'Little'];
  const rowY = [78, 125, 172],
    step = 48;
  const data = labeledHands.map(({
    name,
    left,
    involved,
    swollen
  }) => {
    const cols = fingers.map((finger, i) => {
      const x = left + i * step;
      const fill = i + 1 === swollen ? '#d0d0d0' : '#fff';
      return `<rect x="${x - 12}" y="55" width="24" height="139" rx="12" fill="${fill}" stroke="#999" stroke-width="1.4"/>
      ${rowY.map((y, r) => `<circle cx="${x}" cy="${y}" r="6.5" fill="${involved.includes(i + 1 + ',' + r) ? '#222' : '#fff'}" stroke="#222" stroke-width="1.5"/>`).join('')}
      <text x="${x}" y="216" text-anchor="middle" font-size="13">${finger}</text>`;
    }).join('');
    return `<text x="${left + step * 1.5}" y="33" text-anchor="middle" font-weight="bold">${name}</text>${cols}`;
  }).join('');
  const labels = [['Distal', 'interphalangeal'], ['Proximal', 'interphalangeal'], ['Metacarpo-', 'phalangeal']].map(([a, b], r) => `<text x="102" y="${rowY[r] - 3}" text-anchor="end" font-size="13.5">${a}<tspan x="102" dy="15">${b}</tspan></text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="562" height="278" viewBox="0 0 562 278"><rect width="562" height="278" fill="white"/>
  <g font-family="Arial,Helvetica,sans-serif" font-size="16" fill="#171717">${labels}${data}
  <circle cx="111" cy="249" r="6.5" fill="#222"/><text x="126" y="254" font-size="14">Swollen joint</text>
  <rect x="242" y="238" width="13" height="23" rx="6" fill="#d0d0d0" stroke="#777"/><text x="265" y="254" font-size="14">Swelling of entire digit</text></g></svg>\n`;
}
function systolicAtrialPressures() {
  const x0 = 171,
    xScale = 142,
    tMax = 2.7,
    period = .87,
    amplitude = 2.45;
  const ra = [[0, 11], [.03, 13], [.10, 10], [.16, 11], [.21, 14], [.29, 20], [.42, 26], [.49, 24], [.53, 14], [.61, 9], [.67, 10], [.77, 11], [.87, 11]];
  const wedge = [[0, 8], [.05, 9], [.11, 8], [.18, 8], [.27, 7], [.39, 8], [.49, 10.5], [.54, 10], [.62, 7.5], [.75, 8], [.87, 8]];
  const interp = (pts, t) => {
    let i = 1;
    while (i < pts.length - 1 && pts[i][0] < t) i++;
    const [a, b] = pts[i - 1],
      [c, d] = pts[i];
    return b + (d - b) * (t - a) / (c - a);
  };
  const panel = (base, points) => {
    let line = '';
    for (let i = 0; i <= 540; i++) {
      const t = tMax * i / 540;
      line += (i ? 'L' : 'M') + (x0 + t * xScale).toFixed(2) + ' ' + (base - amplitude * interp(points, t % period)).toFixed(2);
    }
    return `${[0, 1, 2].map(i => `<rect x="${(x0 + (i * period + .15) * xScale).toFixed(1)}" y="${base - 76}" width="${(.38 * xScale).toFixed(1)}" height="76" fill="#e4e4e4"/>`).join('')}
    <path d="M${x0} ${base - 76}V${base}H${x0 + tMax * xScale}" fill="none" stroke="#555"/>
    ${[0, 10, 20, 30].map(v => `<path d="M${x0 - 4} ${base - v * amplitude}h4" stroke="#444"/><text x="${x0 - 8}" y="${base - v * amplitude + 4}" text-anchor="end" font-size="12">${v}</text>`).join('')}
    <path d="${line}" stroke="#111" stroke-width="2.2" fill="none" stroke-linejoin="round"/>`;
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="580" height="292" viewBox="0 0 580 292"><rect width="580" height="292" fill="white"/>
  <g font-family="Arial,Helvetica,sans-serif" font-size="15" fill="#151515">
  <rect x="193" y="12" width="22" height="13" fill="#e4e4e4" stroke="#888"/><text x="223" y="24" font-size="14">Ventricular systole</text>
  <text x="127" y="77" text-anchor="end">Right atrial<tspan x="127" dy="18">pressure (mm Hg)</tspan></text>
  <text x="127" y="181" text-anchor="end" font-size="13.5">Pulmonary capillary<tspan x="127" dy="18">wedge pressure</tspan><tspan x="127" dy="18">(mm Hg)</tspan></text>
  ${panel(126, ra)}${panel(239, wedge)}
  <path d="M171 254v5h142v-5" stroke="#333" fill="none"/><text x="242" y="279" text-anchor="middle" font-size="13">1 second</text></g></svg>\n`;
}

function celiacArterialMap() {
  const artery = (path, width = 7) => '<path d="' + path + '" fill="none" stroke="#78403b" stroke-width="' + width + '" stroke-linecap="round" stroke-linejoin="round"/>';
  const tag = (label, x, y, ax, ay) => '<path d="M' + x + ' ' + y + ' L' + ax + ' ' + ay + '" fill="none" stroke="#263742" stroke-width="1.6"/><circle cx="' + x + '" cy="' + y + '" r="13" fill="white" stroke="#263742" stroke-width="1.6"/><text x="' + x + '" y="' + (y + 5) + '" text-anchor="middle" font-size="16" font-weight="700">' + label + '</text>';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 315" width="540" height="315" role="img" aria-label="Anterior map of arteries of the upper abdomen with five labeled segments"><rect width="540" height="315" rx="6" fill="#fff"/><g font-family="Arial, sans-serif" fill="#20323e">' + '<text x="270" y="23" text-anchor="middle" font-size="16" font-weight="bold">Upper abdominal arteries • anterior view</text>' + '<g fill="#f1f2f0" stroke="#a6afa9" stroke-width="1.5">' + '<path d="M27 71 Q44 40 111 43 Q167 43 200 60 Q191 87 156 99 Q127 101 112 119 Q83 131 39 120 Q21 105 27 71Z"/>' + '<path d="M290 66 Q295 42 324 55 Q352 68 363 102 Q381 159 347 183 Q308 208 256 184 Q239 175 216 187 L210 174 Q236 153 265 157 Q311 155 304 116 Q299 89 290 82Z"/>' + '<path d="M217 172 Q204 166 180 166 Q117 163 103 199 Q86 247 113 266 Q133 280 165 274 L167 257 Q130 265 120 245 Q107 210 128 193 Q144 179 180 182 Q199 183 214 187Z"/>' + '<path d="M451 135 Q455 115 475 110 Q494 110 492 131 Q492 156 472 174 Q454 182 453 164Z"/></g>' + '<g font-size="14"><text x="54" y="74">Liver</text><text x="309" y="131">Stomach</text><text x="52" y="295">Duodenum</text><path d="M110 283 l12 -13" stroke="#7c8d91"/><text x="440" y="196">Spleen</text></g>' + '<path d="M262 95 C263 138 264 216 262 260" stroke="#b8aaa5" stroke-width="24" fill="none" stroke-linecap="round"/><text x="262" y="288" text-anchor="middle" font-size="14">Aorta</text>' + artery('M262 145 L259 156', 11) + artery('M259 156 C226 152 194 141 152 142', 8) + artery('M152 142 C142 130 138 115 138 101 M138 102 Q122 91 111 86 M138 101 L147 78', 6) + artery('M152 142 Q149 154 148 167 M149 185 Q149 201 152 218 M152 218 Q154 232 176 243 M152 218 Q162 218 189 207', 6) + artery('M259 156 Q266 122 274 105 Q281 90 298 85', 5) + artery('M259 156 C283 159 288 167 302 163 S325 156 337 163 S358 173 372 166 S394 158 405 162 S431 168 454 150', 6) + tag('A', 242, 82, 275, 103) + tag('B', 402, 203, 383, 163) + tag('C', 99, 137, 139, 116) + tag('D', 194, 194, 150, 194) + tag('E', 208, 111, 199, 147) + '</g></svg>';
}
function sugarChallengeCurves() {
  const y = v => 207 - (v - 100) * 1.30;
  const panel = (ox, title, placebo, drug) => {
    const x = t => ox + t * 1.32;
    const samples = [0, 15, 30, 45, 60, 90, 120];
    const curve = (vals, active) => '<polyline points="' + samples.map((t, i) => x(t) + ',' + y(vals[i])).join(' ') + '" fill="none" stroke="' + (active ? '#7e3e2c' : '#274f6d') + '" stroke-width="2.7"' + (active ? ' stroke-dasharray="7 4"' : '') + '/>' + samples.map((t, i) => active ? '<rect x="' + (x(t) - 2.8) + '" y="' + (y(vals[i]) - 2.8) + '" width="5.6" height="5.6" fill="#fff" stroke="#7e3e2c" stroke-width="1.5"/>' : '<circle cx="' + x(t) + '" cy="' + y(vals[i]) + '" r="3.1" fill="#274f6d"/>').join('');
    return '<text x="' + (ox + 79) + '" y="33" text-anchor="middle" font-weight="700" font-size="16">' + title + '</text>' + [100, 140, 180, 220].map(v => '<path d="M' + ox + ' ' + y(v) + 'h159" stroke="#dce0e2"/><text x="' + (ox - 8) + '" y="' + (y(v) + 5) + '" text-anchor="end">' + v + '</text>').join('') + '<path d="M' + ox + ' 47V207h161" fill="none" stroke="#31444e" stroke-width="1.5"/>' + [0, 30, 60, 90, 120].map(t => '<path d="M' + x(t) + ' 207v5" stroke="#31444e"/><text x="' + x(t) + '" y="226" text-anchor="middle">' + t + '</text>').join('') + curve(placebo, false) + curve(drug, true);
  };
  return '<svg xmlns="http://www.w3.org/2000/svg" width="540" height="285" viewBox="0 0 540 285" role="img" aria-label="Drug and placebo blood glucose traces after two oral carbohydrate challenges"><rect width="540" height="285" rx="6" fill="white"/><g font-family="Arial,sans-serif" fill="#20323e" font-size="13">' + panel(77, 'Oral sucrose', [114, 142, 189, 211, 198, 162, 133], [114, 119, 134, 148, 152, 145, 132]) + panel(337, 'Oral glucose', [114, 154, 200, 213, 193, 153, 128], [115, 153, 198, 212, 192, 154, 129]) + '<text x="18" y="131" transform="rotate(-90 18 131)" text-anchor="middle" font-size="14">Blood glucose (mg/dL)</text>' + '<text x="287" y="249" text-anchor="middle" font-size="14">Time after drink (min)</text>' + '<path d="M144 269h33" stroke="#274f6d" stroke-width="2.7"/><circle cx="160" cy="269" r="3" fill="#274f6d"/><text x="185" y="274" font-size="14">Placebo</text>' + '<path d="M294 269h33" stroke="#7e3e2c" stroke-width="2.7" stroke-dasharray="7 4"/><rect x="308" y="266" width="6" height="6" fill="#fff" stroke="#7e3e2c"/><text x="335" y="274" font-size="14">Study drug</text></g></svg>';
}

function familialTestResults() {
  const marks = [];
  function person(x, y, female, label, result) {
    marks.push(female ? circle(x, y, 14, {
      fill: '#fff'
    }) : rect(x - 14, y - 14, 28, 28, {
      fill: '#fff',
      stroke: '#111'
    }));
    marks.push(text(x, y + 34, label, {
      bold: true
    }), text(x, y + 50, result, {
      size: 12
    }));
  }
  marks.push(line(146, 30, 314, 30), line(230, 30, 230, 103));
  marks.push(line(246, 116, 390, 116), line(318, 116, 318, 193));
  person(130, 30, true, 'I-1', 'One variant allele');
  person(330, 30, false, 'I-2', 'Variant absent');
  person(230, 116, true, 'II-1', 'Untested');
  person(406, 116, false, 'II-2', 'Variant absent');
  person(318, 207, false, 'III-1', 'Untested');
  return doc(510, 270, marks);
}
function preclinicalIntervals() {
  const body = [];
  const x = month => 130 + month * 43;
  const rows = [['R1', 0.3, 5.0], ['R2', 1.0, 6.4], ['R3', 3.7, 7.6], ['R4', 5.1, 7.9], ['S1', 0.3, 1.0], ['S2', 1.0, 1.6], ['S3', 3.7, 4.5], ['S4', 5.1, 5.8]];
  body.push(text(x(4), 20, 'Screening visit', {
    bold: true
  }), line(x(4), 26, x(4), 260, {
    dash: '4 4',
    stroke: '#777'
  }));
  rows.forEach(([label, start, end], index) => {
    const y = 43 + index * 25 + (index >= 4 ? 10 : 0);
    body.push(text(108, y + 4, label, {
      anchor: 'end'
    }), line(x(start), y, x(end), y, {
      w: 3
    }), circle(x(start), y, 3, {
      fill: '#111'
    }), line(x(end), y - 5, x(end), y + 5));
  });
  body.push(line(x(0), 255, x(8), 255));
  for (let m = 0; m <= 8; m++) body.push(line(x(m), 255, x(m), 261), text(x(m), 277, String(m)));
  body.push(text(299, 300, 'Month'), text(263, 324, 'Line extends from first detectability to symptom onset', {
    size: 13
  }));
  return doc(526, 340, body);
}

function pairedProteinResponses844() {
  const out = [];
  const xs = d => 80 + 18 * d;
  const ys = a => 203 - 1.82 * a;
  out.push(text(272, 23, 'Antigen-specific serum IgG', {
    bold: true,
    size: 16
  }));
  out.push(line(80, 39, 80, 203), line(80, 203, 467, 203));
  for (const day of [0, 3, 7, 10, 14, 17, 21]) {
    out.push(line(xs(day), 203, xs(day), 208), text(xs(day), 224, String(day), {
      size: 12
    }));
  }
  for (const val of [0, 20, 40, 60, 80]) {
    out.push(line(75, ys(val), 80, ys(val)), text(69, ys(val) + 4, String(val), {
      anchor: 'end',
      size: 12
    }));
  }
  out.push(text(268, 246, 'Days after injection', {
    size: 13
  }), text(24, 125, 'IgG concentration (AU/mL)', {
    rotate: -90,
    size: 13
  }));
  const x = [[0, 0], [3, 0], [5, 0], [7, 1], [9, 3], [11, 8], [14, 15], [17, 19], [21, 21]];
  const y = [[0, 2], [2, 3], [3, 7], [5, 33], [7, 66], [9, 76], [11, 79], [14, 78], [17, 74], [21, 68]];
  for (const [pts, style] of [[x, {
    w: 2.4,
    dash: '7 4'
  }], [y, {
    w: 2.4
  }]]) out.push(smooth(pts.map(([d, a]) => [xs(d), ys(a)]), style));
  out.push(line(144, 270, 178, 270, {
    dash: '7 4',
    w: 2.4
  }), text(185, 274, 'Antigen X', {
    anchor: 'start',
    size: 13
  }), line(289, 270, 323, 270, {
    w: 2.4
  }), text(330, 274, 'Antigen Y', {
    anchor: 'start',
    size: 13
  }));
  return doc(508, 290, out);
}
function segmentalMotorResponses844() {
  const out = [];
  const xp = ms => 109 + 25.5 * ms;
  const onset = [3, 5, 10];
  out.push(text(275, 23, 'Compound muscle action potential', {
    bold: true,
    size: 16
  }));
  for (let row = 0; row < 3; row++) {
    const base = 80 + 73 * row,
      o = onset[row];
    out.push(text(76, base + 4, 'Site ' + (row + 1), {
      anchor: 'end',
      size: 14
    }));
    const relative = [[-0.3, 0], [0, 0], [0.22, 3], [0.6, 7], [0.95, 5.3], [1.32, 1.8], [1.64, -2.4], [1.95, -3], [2.38, -1.6], [2.85, -0.4], [3.3, 0]];
    const pts = relative.map(([d, a]) => [xp(o + d), base - 4.2 * a]);
    out.push(line(xp(0), base, xp(o - 0.3), base), smooth(pts, {
      w: 2
    }), line(xp(o + 3.3), base, xp(15), base));
    out.push(line(xp(0), base + 3, xp(0), base - 3));
  }
  const y = 261;
  out.push(line(xp(0), y, xp(15), y));
  for (let i = 0; i <= 15; i++) {
    out.push(line(xp(i), y, xp(i), y + (i % 5 === 0 ? 7 : 4), {
      w: 1
    }));
    if (i % 5 === 0) out.push(text(xp(i), y + 22, String(i), {
      size: 12
    }));
  }
  out.push(text(303, 304, 'Time after stimulus (ms)', {
    size: 13
  }));
  out.push(line(505, 73, 505, 52), line(501, 52, 509, 52), line(501, 73, 509, 73), text(516, 67, '5 mV', {
    anchor: 'start',
    size: 12
  }));
  return doc(557, 322, out);
}

function precordialConductionTracing() {
  const left = 56,
    top = 31,
    w = 465,
    h = 160,
    scale = 224,
    cycle = .84;
  const grid = [...Array(Math.floor(w / 8.96) + 1)].map((_, i) => '<line x1="' + (left + i * 8.96).toFixed(2) + '" y1="' + top + '" x2="' + (left + i * 8.96).toFixed(2) + '" y2="' + (top + h) + '" stroke="' + (i % 5 ? '#ebebeb' : '#cdcdcd') + '"/>').join('') + [...Array(19)].map((_, i) => '<line x1="' + left + '" y1="' + (top + i * 8.96).toFixed(2) + '" x2="' + (left + w) + '" y2="' + (top + i * 8.96).toFixed(2) + '" stroke="' + (i % 5 ? '#ebebeb' : '#cdcdcd') + '"/>').join('');
  const wave = (row, points) => {
    const cyclePoints = [[0, 0], [.06, 0], [.085, 1.3], [.105, 2.3], [.125, 1.2], [.145, 0], [.245, 0], ...points, [.405, -1], [.44, -1], [.48, row === 75 ? -3 : 2], [.54, row === 75 ? -4 : 4], [.60, 0], [cycle, 0]];
    let d = '';
    for (let beat = 0; beat < 3; beat++) {
      for (const [t, a] of cyclePoints) {
        const x = left + scale * (beat * cycle + t);
        if (x > left + w) break;
        d += (d ? 'L' : 'M') + x.toFixed(2) + ' ' + (row - a * 2.15).toFixed(2);
      }
    }
    return '<path d="' + d + '" fill="none" stroke="#171717" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
  };
  const v1 = wave(75, [[.263, 5.5], [.284, -9], [.312, -5], [.344, 13.5], [.362, 11], [.385, 0]]);
  const v6 = wave(153, [[.254, -1.2], [.269, 14], [.291, 3], [.311, -6], [.341, -7], [.365, -4], [.385, 0]]);
  return '<svg xmlns="http://www.w3.org/2000/svg" width="544" height="223" viewBox="0 0 544 223"><rect width="544" height="223" fill="white"/><g stroke-width=".7">' + grid + '</g>' + v1 + v6 + '<g fill="#222" font-family="Arial,Helvetica,sans-serif" font-size="15"><text x="21" y="80">V1</text><text x="21" y="158">V6</text><text x="56" y="211">Each small square represents 40 ms horizontally.</text></g></svg>\n';
}

function tidalFlowBreath() {
  const x = t => 66 + 99 * t;
  const y = f => 139 - 152 * f;
  const flow = t => t <= 1.6 ? 0.48 * Math.sin(Math.PI * t / 1.6) : -0.32 * Math.sin(Math.PI * (t - 1.6) / 2.4);
  const toPoint = t => x(t).toFixed(1) + ',' + y(flow(t)).toFixed(1);
  const path = Array.from({
    length: 101
  }, (_, i) => toPoint(i / 25)).join(' ');
  const marks = [['A', 0.4], ['B', 1.12], ['C', 1.6], ['D', 2.40], ['E', 3.60]];
  return '<svg xmlns="http://www.w3.org/2000/svg" width="520" height="292" viewBox="0 0 520 292" role="img" aria-label="One breath showing inward flow at A and B, a zero crossing at C, and outward flow at D and E"><rect width="520" height="292" rx="6" fill="white"/><g font-family="Arial,sans-serif" fill="#20323e"><text x="264" y="25" text-anchor="middle" font-size="17" font-weight="bold">Airflow during a resting breath</text>' + [-0.4, -0.2, 0, 0.2, 0.4].map(v => '<path d="M66 ' + y(v) + 'h398" stroke="' + (v === 0 ? '#59666c' : '#e1e5e6') + '" stroke-width="' + (v === 0 ? 1.5 : 1) + '"/><text x="58" y="' + (y(v) + 4) + '" text-anchor="end" font-size="13">' + (v > 0 ? '+' : '') + v.toFixed(1) + '</text>').join('') + '<path d="M66 47V213" fill="none" stroke="#364850" stroke-width="1.6"/><text x="17" y="138" text-anchor="middle" font-size="15" transform="rotate(-90 17 138)">Airflow (L/s)</text>' + marks.map(([letter, t]) => '<line x1="' + x(t) + '" y1="' + (y(flow(t)) + 5) + '" x2="' + x(t) + '" y2="205" stroke="#a0acb1" stroke-dasharray="3 4"/><text x="' + x(t) + '" y="224" text-anchor="middle" font-size="16" font-weight="bold">' + letter + '</text>').join('') + '<polyline points="' + path + '" fill="none" stroke="#245e76" stroke-width="3"/>' + marks.map(([letter, t]) => '<circle cx="' + x(t) + '" cy="' + y(flow(t)) + '" r="3.7" fill="#245e76"/>').join('') + '<path d="M66 240h396" stroke="#364850" stroke-width="1.4"/>' + [0, 1, 2, 3, 4].map(t => '<path d="M' + x(t) + ' 240v5" stroke="#364850"/><text x="' + x(t) + '" y="259" text-anchor="middle" font-size="13">' + t + '</text>').join('') + '<text x="264" y="282" text-anchor="middle" font-size="15">Time (s)</text></g></svg>';
}
function mesentericInterval() {
  const panel = (x, title, run, current) => {
    const stem = x + 85;
    const end = stem + run;
    return '<text x="' + (x + 120) + '" y="62" text-anchor="middle" font-size="16" font-weight="bold">' + title + '</text>' + '<path d="M' + stem + ' 83 V232" stroke="#a6afb0" stroke-width="20" fill="none" stroke-linecap="round"/>' + '<path d="M' + (stem + 3) + ' 104 Q' + (stem + 9) + ' 104 ' + (stem + 13) + ' 115 L' + end + ' 228" fill="none" stroke="#255d75" stroke-width="9" stroke-linecap="round"/>' + '<text x="' + (stem - 16) + '" y="206" text-anchor="end" font-size="14">Aorta</text>' + (current ? '<path d="M' + (x + 170) + ' 138 L' + (stem + 14.5) + ' 178" stroke="#273c44" stroke-width="1.5" fill="none"/><path d="M' + (stem + 14.5) + ' 178 l4 -6.2 3.4 4.6 Z" fill="#273c44"/><text x="' + (x + 177) + '" y="142" font-weight="bold" font-size="17">X</text>' : '') + '<text x="' + (x + 120) + '" y="252" text-anchor="middle" font-size="13">Posterior ←  → Anterior</text>';
  };
  return '<svg xmlns="http://www.w3.org/2000/svg" width="520" height="272" viewBox="0 0 520 272" role="img" aria-label="Compared sagittal vessel outlines: on the current view X lies in a narrowed space between the aorta and the descending mesenteric branch."><rect width="520" height="272" fill="white" rx="6"/><g font-family="Arial,sans-serif" fill="#21353e"><text x="260" y="26" text-anchor="middle" font-size="17" font-weight="bold">Abdominal vessels in the sagittal plane</text><path d="M260 45v189" stroke="#dee4e5"/>' + panel(12, 'Earlier study', 109, false) + panel(270, 'Current study', 33, true) + '<path d="M158 89l-24 39" stroke="#657e88"/><text x="159" y="82" text-anchor="middle" font-size="12">Mesenteric branch</text></g></svg>';
}

function smoothMuscleResponse() {
  const marks = [];
  const xForDose = logDose => 82 + 94 * logDose;
  const yForForce = value => 220 - 1.7 * value;
  for (const percent of [0, 20, 40, 60, 80, 100]) {
    const y = yForForce(percent);
    marks.push(line(77, y, 459, y, {
      stroke: '#d6dadd',
      w: 1
    }), text(69, y + 4, String(percent), {
      anchor: 'end'
    }));
  }
  marks.push(line(82, 38, 82, 220), line(82, 220, 459, 220));
  for (let n = 0; n <= 4; n++) {
    const x = xForDose(n);
    marks.push(line(x, 220, x, 226), text(x, 245, ['0.01', '0.1', '1', '10', '100'][n]));
  }
  for (const series of [{
    key: 'A',
    limit: 100,
    color: '#264f68'
  }, {
    key: 'B',
    limit: 40,
    color: '#824728'
  }]) {
    const points = [];
    for (let step = 0; step <= 80; step++) {
      const d = step / 20;
      points.push([xForDose(d), yForForce(series.limit / (1 + Math.pow(10, (1.6 - d) * 1.6)))]);
    }
    marks.push(path(points, {
      w: 3,
      stroke: series.color,
      dash: series.key === 'B' ? '7 4' : undefined
    }), text(474, yForForce(series.limit) + 5, series.key, {
      bold: true
    }));
  }
  marks.push(text(275, 272, 'Drug concentration (µmol/L, logarithmic scale)'), '<text x="23" y="132" text-anchor="middle" transform="rotate(-90 23 132)">Force (% of maximum)</text>');
  return doc(500, 289, marks);
}

function infantLymphocyteIntervals884() {
  const out = [];
  const x = count => 131 + count * 0.070;
  const groups = [['CD4 T cells', 160, 1000, 4600], ['CD8 T cells', 1100, 400, 2100], ['B cells', 1050, 600, 2700], ['Natural killer cells', 420, 200, 1200]];
  for (let i = 0; i < groups.length; i++) {
    const [label, count, low, high] = groups[i];
    const y = 42 + i * 38;
    out.push(text(115, y + 4, label, {
      anchor: 'end'
    }));
    out.push(rect(x(low), y - 6, x(high) - x(low), 12, {
      fill: '#dedede',
      stroke: '#595959',
      w: 1
    }));
    out.push(circle(x(count), y, 4.2, {
      fill: '#111'
    }));
  }
  out.push(line(x(0), 181, x(5000), 181));
  for (let t = 0; t <= 5000; t += 1000) {
    out.push(line(x(t), 181, x(t), 186), text(x(t), 202, String(t), {
      size: 11
    }));
  }
  out.push(text(306, 227, 'Circulating cells per mm³'));
  out.push(rect(74, 249, 31, 11, {
    fill: '#dedede',
    stroke: '#595959',
    w: 1
  }), text(111, 259, 'Reference interval', {
    anchor: 'start',
    size: 12
  }), circle(275, 255, 4.2, {
    fill: '#111'
  }), text(286, 259, 'Patient', {
    anchor: 'start',
    size: 12
  }));
  return doc(512, 278, out);
}
function rightEyeTestMap884() {
  const out = [];
  const x = deg => 235 + 7.4 * deg;
  const y = deg => 134 - 7.4 * deg;
  out.push(text(235, 22, 'Right eye', {
    size: 15,
    bold: true
  }));
  out.push(line(x(-25), y(0), x(25), y(0), {
    stroke: '#aaa',
    w: 0.8
  }), line(x(0), y(-13), x(0), y(13), {
    stroke: '#aaa',
    w: 0.8
  }));
  for (let dx = -22.5; dx <= 22.5; dx += 1.5) {
    for (let dy = -10.5; dy <= 10.5; dy += 1.5) {
      if (dx * dx / (23 * 23) + dy * dy / (11 * 11) > 1 || Math.hypot(dx, dy) < 1.2) continue;
      const missed = ((dx - 15) / 3.1) ** 2 + ((dy + 1.5) / 3.6) ** 2 <= 1;
      out.push(circle(x(dx), y(dy), missed ? 2.2 : 1.5, {
        fill: missed ? '#111' : '#fff',
        stroke: missed ? '#111' : '#666',
        w: 0.8
      }));
    }
  }
  out.push(line(x(0) - 4.3, y(0), x(0) + 4.3, y(0), {
    w: 1.8
  }), line(x(0), y(0) - 4.3, x(0), y(0) + 4.3, {
    w: 1.8
  }));
  out.push(text(x(-23), 234, 'Nasal'), text(x(23), 234, 'Temporal'));
  for (const t of [-15, 0, 15]) {
    out.push(line(x(t), 219, x(t), 223, {
      w: 1
    }), text(x(t), 239, t === 0 ? '0°' : '15°', {
      size: 11
    }));
  }
  out.push(circle(79, 268, 2, {
    fill: '#fff',
    stroke: '#666',
    w: 0.8
  }), text(87, 272, 'Detected', {
    anchor: 'start',
    size: 12
  }), circle(189, 268, 2.4, {
    fill: '#111'
  }), text(197, 272, 'Missed', {
    anchor: 'start',
    size: 12
  }), line(285, 268, 293, 268, {
    w: 1.6
  }), line(289, 264, 289, 272, {
    w: 1.6
  }), text(299, 272, 'Fixation', {
    anchor: 'start',
    size: 12
  }));
  return doc(470, 288, out);
}

function catheterPressures884() {
  const marks = [];
  const top = 40,
    baseline = 209,
    panelWidth = 178;
  const y = pressure => baseline - 2.0 * pressure;
  const sites = [{
    left: 74,
    name: 'Main pulmonary artery',
    points: [[0, 10], [.08, 10], [.13, 12], [.18, 21], [.24, 24], [.33, 21], [.40, 17], [.46, 15], [.49, 15.8], [.58, 14], [.81, 11.2], [1, 10]]
  }, {
    left: 291,
    name: 'Right ventricular outflow tract',
    points: [[0, 6], [.08, 7], [.12, 22], [.17, 59], [.23, 78], [.30, 73], [.37, 57], [.43, 31], [.48, 10], [.52, 3], [.66, 3], [.83, 4], [.93, 5], [1, 6]]
  }];
  marks.push(text(18, 132, 'Pressure (mm Hg)', {
    rotate: -90
  }));
  for (const {
    left,
    name,
    points
  } of sites) {
    marks.push(text(left + panelWidth / 2, 22, name, {
      bold: true,
      size: 12
    }));
    marks.push(line(left, top, left, baseline), line(left, baseline, left + panelWidth, baseline));
    for (const mm of [0, 20, 40, 60, 80]) {
      marks.push(line(left - 4, y(mm), left, y(mm)), text(left - 7, y(mm) + 4, String(mm), {
        anchor: 'end',
        size: 11
      }));
    }
    const beats = [];
    for (let beat = 0; beat < 2; beat++) {
      for (const [t, v] of points) {
        if (beat === 1 && t === 0) continue;
        beats.push([left + panelWidth * (beat + t) / 2, y(v)]);
      }
    }
    marks.push(smooth(beats, {
      w: 2.2
    }));
  }
  marks.push(text(260, 238, 'Time', {
    size: 14
  }));
  return doc(500, 253, marks);
}
function fluidDistribution884() {
  const center = 220;
  const pixelsPerLiter = 60;
  const tickValues = [-1, -0.5, 0, 0.5, 1, 1.5];
  const xPosition = liters => center + liters * pixelsPerLiter;
  const marks = tickValues.map(value => {
    const x = xPosition(value);
    return '<path d="M' + x + ' 49V173" stroke="' + (value === 0 ? '#384d56' : '#e1e5e5') + '"/><text x="' + x + '" y="191" text-anchor="middle" font-size="13">' + (value > 0 ? '+' : '') + value + '</text>';
  }).join('');
  const bars = [['Extracellular', 1.5, 72], ['Intracellular', -1.0, 123]].map(([label, change, y]) => {
    const start = Math.min(center, xPosition(change));
    return '<text x="140" y="' + (y + 15) + '" text-anchor="end" font-size="16">' + label + '</text><rect x="' + start + '" y="' + y + '" width="' + Math.abs(change) * pixelsPerLiter + '" height="21" fill="#355d70"/>';
  }).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="380" height="235" viewBox="0 0 380 235" role="img" aria-label="Extracellular volume rises 1.5 L; intracellular volume falls 1.0 L."><rect width="380" height="235" fill="white"/><g font-family="Arial,sans-serif" fill="#233841"><text x="190" y="27" text-anchor="middle" font-size="17" font-weight="bold">Body fluid measurements</text>' + marks + bars + '<path d="M154 173H320" stroke="#384d56"/><text x="233" y="219" text-anchor="middle" font-size="15">Change in volume (L)</text></g></svg>';
}
function trialSequencePressures() {
  const marks = [];
  const xs = [98, 267, 442];
  const y = value => 207 - (value - 120) * 4.6;
  for (const v of [120, 130, 140, 150, 160]) {
    marks.push(line(75, y(v), 468, y(v), {
      stroke: '#dadada',
      w: 1
    }), text(65, y(v) + 4, String(v), {
      anchor: 'end'
    }));
  }
  marks.push(line(75, y(160), 75, y(120)), line(75, y(120), 468, y(120)));
  const sequences = [{
    values: [150, 150, 150],
    label: 'Placebo first',
    dash: '6 4',
    fill: '#fff'
  }, {
    values: [150, 130, 138],
    label: 'Drug first',
    fill: '#222'
  }];
  for (const seq of sequences) {
    const points = seq.values.map((v, i) => [xs[i], y(v)]);
    marks.push(path(points, {
      dash: seq.dash,
      w: 2
    }));
    for (const [x, py] of points) marks.push(circle(x, py, 3.2, {
      fill: seq.fill
    }));
    marks.push(text(453, points[2][1] - 8, seq.label, {
      anchor: 'end'
    }));
  }
  marks.push(text(21, 122, 'Systolic pressure (mm Hg)', {
    rotate: -90
  }), text(xs[0], 229, 'Enrollment'), text(xs[1], 229, 'End of first period'), text(xs[2], 229, 'Before second period'));
  return doc(525, 250, marks);
}

function pairedAccommodation924() {
  const out = [];
  const groups = [{
    title: 'Decrease in ciliary ring diameter',
    vals: [0.60, 0.50],
    max: 0.8,
    ticks: [0, 0.2, 0.4, 0.6, 0.8]
  }, {
    title: 'Increase in lens thickness',
    vals: [0.30, 0.05],
    max: 0.4,
    ticks: [0, 0.1, 0.2, 0.3, 0.4]
  }];
  for (let i = 0; i < groups.length; i++) {
    const {
        title,
        vals,
        max,
        ticks
      } = groups[i],
      x = 65 + 239 * i,
      y = v => 196 - 143 * v / max;
    out.push(text(x + 68, 24, title, {
      size: 12,
      bold: true
    }), line(x, 49, x, 196), line(x, 196, x + 148, 196));
    for (const t of ticks) {
      out.push(line(x - 4, y(t), x, y(t), {
        w: 1
      }), text(x - 8, y(t) + 4, t.toFixed(1), {
        anchor: 'end',
        size: 11
      }));
    }
    for (let j = 0; j < 2; j++) {
      const dx = x + 35 + 56 * j;
      out.push(rect(dx, y(vals[j]), 25, 196 - y(vals[j]), {
        fill: j === 0 ? '#aaa' : '#444',
        w: 1
      }), text(dx + 12, 214, j === 0 ? '24 y' : '52 y', {
        size: 12
      }));
    }
  }
  out.push(text(15, 129, 'Change (mm)', {
    rotate: -90,
    size: 12
  }));
  return doc(487, 232, out);
}
function pairedAxonThreshold924() {
  const out = [],
    x = t => 58 + 91 * t,
    y = a => 204 - 36 * a;
  out.push(text(242, 21, 'Threshold for a second propagated response', {
    bold: true,
    size: 15
  }), line(x(0), y(4.2), x(0), y(0)), line(x(0), y(0), x(4.4), y(0)));
  for (const a of [0, 1, 2, 3, 4]) out.push(line(x(0) - 4, y(a), x(0), y(a)), text(x(0) - 9, y(a) + 4, String(a), {
    size: 12,
    anchor: 'end'
  }));
  for (const t of [0, 0.4, 0.8, 1.6, 2.4, 3.2, 4]) out.push(line(x(t), y(0), x(t), y(0) + 4), text(x(t), y(0) + 18, String(t), {
    size: 11
  }));
  out.push(text(17, 128, 'Threshold (× baseline)', {
    size: 12,
    rotate: -90
  }), text(253, 249, 'Time between stimuli (ms)', {
    size: 13
  }));
  for (const t of [0.4, 0.8]) out.push(line(x(t) - 3.4, y(4) - 3.4, x(t) + 3.4, y(4) + 3.4, {
    w: 2
  }), line(x(t) - 3.4, y(4) + 3.4, x(t) + 3.4, y(4) - 3.4, {
    w: 2
  }));
  for (const [t, a] of [[1.6, 3], [2.4, 1.7], [3.2, 1.15], [4, 1]]) out.push(circle(x(t), y(a), 3.5, {
    fill: '#222'
  }));
  out.push(text(x(0.8), y(4) - 9, 'X', {
    bold: true
  }), text(x(4), y(1) - 9, 'Y', {
    bold: true
  }), text(251, 273, '×  No response at the highest tested strength (4 × baseline)', {
    size: 12
  }));
  return doc(491, 290, out);
}

function independentRhythms924() {
  const marks = [];
  const left = 47,
    right = 506,
    top = 34,
    bottom = 132,
    baseline = 96,
    sec = 74;
  for (let j = 0; left + j * sec * .04 <= right; j++) {
    const x = left + j * sec * .04;
    marks.push(line(x, top, x, bottom, {
      stroke: j % 5 ? '#efefef' : '#d2d2d2',
      w: j % 5 ? .45 : .8
    }));
  }
  for (let j = 0; top + j * 3 <= bottom; j++) {
    const y = top + j * 3;
    marks.push(line(left, y, right, y, {
      stroke: j % 5 ? '#efefef' : '#d2d2d2',
      w: j % 5 ? .45 : .8
    }));
  }
  const peaks = [];
  for (let t = .18; t < 6.3; t += .66) peaks.push([t, 6, .030]);
  for (let t = .64; t < 6.6; t += 1.55) {
    peaks.push([t - .032, -3, .011], [t, 43, .012], [t + .034, -9, .014], [t + .31, 9, .071]);
  }
  const pts = [];
  for (let j = 0; j <= 920; j++) {
    const x = left + (right - left) * j / 920,
      t = (x - left) / sec;
    const voltage = peaks.reduce((sum, [center, amp, width]) => sum + amp * Math.exp(-.5 * ((t - center) / width) ** 2), 0);
    pts.push([x, baseline - voltage]);
  }
  marks.push(path(pts, {
    w: 1.6
  }), text(17, 84, 'II', {
    size: 14
  }));
  marks.push(line(left, bottom + 14, left + sec, bottom + 14), line(left, bottom + 10, left, bottom + 18), line(left + sec, bottom + 10, left + sec, bottom + 18), text(left + sec / 2, bottom + 34, '1 second', {
    size: 12
  }));
  return doc(524, 177, marks);
}
function expiredGasSamples924() {
  const marks = [];
  const left = 68,
    right = 482,
    floor = 194;
  const y = mmHg => floor - 3.48 * mmHg;
  marks.push(line(left, 35, left, floor), line(left, floor, right, floor));
  for (const p of [0, 10, 20, 30, 40]) {
    marks.push(line(left - 4, y(p), left, y(p)), text(left - 8, y(p) + 4, String(p), {
      anchor: 'end',
      size: 12
    }));
  }
  marks.push(text(18, 117, 'CO₂ tension (mm Hg)', {
    rotate: -90,
    size: 13
  }));
  const breath = [[0, 0], [.26, 0], [.32, 2], [.37, 12], [.42, 28], [.49, 34], [.63, 35], [.78, 36.5], [.86, 38], [.90, 34], [.94, 8], [.98, 0], [1, 0]];
  const points = [];
  for (let cycle = 0; cycle < 3; cycle++) {
    for (const [time, value] of breath) {
      if (cycle && time === 0) continue;
      points.push([left + (right - left) * (cycle + time) / 3, y(value)]);
    }
  }
  marks.push(path(points, {
    w: 2
  }), line(left, y(28), right, y(28), {
    w: 1.8,
    dash: '6 4'
  }));
  marks.push(text(right - 4, y(38) - 9, '38', {
    anchor: 'end',
    size: 12
  }), text(right + 4, y(28) + 4, '28', {
    anchor: 'start',
    size: 12
  }));
  marks.push(text((left + right) / 2, 217, 'Time', {
    size: 13
  }));
  marks.push(line(100, 243, 135, 243, {
    w: 2
  }), text(142, 247, 'Gas at mouth', {
    anchor: 'start',
    size: 13
  }));
  marks.push(line(274, 243, 309, 243, {
    w: 1.8,
    dash: '6 4'
  }), text(316, 247, 'Mixed expired bag', {
    anchor: 'start',
    size: 13
  }));
  return doc(517, 264, marks);
}

function gasMeasurements924() {
  const bars = [[119, 3.0], [149, 3.0], [254, 3.7], [284, 5.1]];
  const y = n => 207 - 25 * n;
  const grid = [0, 1, 2, 3, 4, 5, 6].map(n => '<path d="M72 ' + y(n) + 'H337" stroke="#dbe2e4"/><text x="62" y="' + (y(n) + 4) + '" text-anchor="end">' + n + '</text>').join('');
  const regions = bars.map(([x, v], i) => '<rect x="' + x + '" y="' + y(v) + '" width="27" height="' + (207 - y(v)) + '" fill="' + (i % 2 ? '#56778b' : '#c0cdd2') + '" stroke="#314750"/>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="386" height="282" viewBox="0 0 386 282" role="img" aria-label="Healthy volunteer: helium dilution 3.0 L and CT 3.0 L. Patient: helium dilution 3.7 L and CT 5.1 L."><rect width="386" height="282" fill="white"/><g font-family="Arial,sans-serif" fill="#20333a" font-size="13"><text x="192" y="25" text-anchor="middle" font-size="16" font-weight="bold">Gas volume at quiet end-expiration</text>' + grid + regions + '<path d="M72 56V207H338" fill="none" stroke="#374c54"/><text x="24" y="137" text-anchor="middle" transform="rotate(-90 24 137)">Gas volume (L)</text><text x="148" y="230" text-anchor="middle">Healthy volunteer</text><text x="283" y="230" text-anchor="middle">Patient</text><rect x="91" y="251" width="13" height="13" fill="#c0cdd2" stroke="#314750"/><text x="110" y="262">Helium dilution</text><rect x="235" y="251" width="13" height="13" fill="#56778b" stroke="#314750"/><text x="254" y="262">CT</text></g></svg>';
}
function contractionTracing924() {
  const x = t => 62 + 1.31 * t;
  const yRate = v => 45 + (165 - v) * 1.35;
  const yActivity = v => 230 - v * 0.65;
  const pulse = (t, center, half) => Math.abs(t - center) > half ? 0 : (1 + Math.cos(Math.PI * (t - center) / half)) / 2;
  const centers = [65, 180, 295];
  const points = yAt => Array.from({
    length: 697
  }, (_, i) => {
    const t = i / 2;
    return x(t).toFixed(1) + ',' + yAt(t).toFixed(1);
  }).join(' ');
  const contractions = points(t => yActivity(10 + centers.reduce((v, c) => v + 52 * pulse(t, c, 32), 0)));
  const heart = points(t => yRate(144 + 2 * Math.sin(t * 0.55) + 1.2 * Math.sin(t * 1.7) - centers.reduce((v, c) => v + 31 * pulse(t, c + 24, 34), 0)));
  const ticks = (labels, toY) => labels.map(v => '<path d="M62 ' + toY(v) + 'H516" stroke="#e1e4e5"/><text x="55" y="' + (toY(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
  const times = [0, 1, 2, 3, 4, 5].map(v => '<path d="M' + x(v * 60) + ' 41V234" stroke="#e6e9e9"/><text x="' + x(v * 60) + '" y="251" text-anchor="middle">' + v + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="550" height="282" viewBox="0 0 550 282" role="img" aria-label="Each gradual decrease in fetal heart rate reaches its nadir after the uterine contraction peaks."><rect width="550" height="282" fill="white"/><g font-family="Arial,sans-serif" fill="#22343d" font-size="12"><text x="280" y="22" text-anchor="middle" font-size="16" font-weight="bold">Fetal heart rate and uterine activity</text>' + times + ticks([100, 120, 140, 160], yRate) + ticks([0, 30, 60], yActivity) + '<text x="14" y="83" transform="rotate(-90 14 83)" text-anchor="middle">Heart rate</text><text x="29" y="83" transform="rotate(-90 29 83)" text-anchor="middle">(beats/min)</text><text x="14" y="198" transform="rotate(-90 14 198)" text-anchor="middle">Uterine activity</text><text x="29" y="198" transform="rotate(-90 29 198)" text-anchor="middle">(relative units)</text><polyline points="' + heart + '" stroke="#2e5466" fill="none" stroke-width="1.7"/><polyline points="' + contractions + '" stroke="#374e5a" fill="none" stroke-width="2"/><text x="290" y="273" text-anchor="middle">Time (min)</text></g></svg>';
}

function recurrenceTimelines924() {
  const x = month => 98 + month * 44;
  const y = i => 58 + i * 24;
  const endMonth = [2, 3, 4, 6, 6, 6];
  const events = new Set([0, 2]);
  const grid = Array.from({
    length: 7
  }, (_, i) => '<path d="M' + x(i) + ' 42V202" stroke="#e0e5e6"/><text x="' + x(i) + '" y="220" text-anchor="middle">' + i + '</text>').join('');
  const tracks = endMonth.map((end, i) => {
    const endX = x(end),
      yy = y(i);
    const marker = events.has(i) ? '<circle cx="' + endX + '" cy="' + yy + '" r="4.5" fill="#2b4555"/>' : '<path d="M' + endX + ' ' + (yy - 5) + 'v10" stroke="#2b4555" stroke-width="2"/>';
    return '<text x="78" y="' + (yy + 4) + '" text-anchor="end">' + (i + 1) + '</text><path d="M98 ' + yy + 'H' + endX + '" stroke="#3b5b68" stroke-width="2"/>' + marker;
  }).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="455" height="292" viewBox="0 0 455 292" role="img" aria-label="Follow-up of six participants, with recurrences at months two and four and one loss to follow-up at month three."><rect width="455" height="292" fill="white"/><g fill="#233640" font-family="Arial,sans-serif" font-size="13"><text x="224" y="25" text-anchor="middle" font-size="17" font-weight="bold">Follow-up after treatment</text>' + grid + tracks + '<text x="27" y="122" transform="rotate(-90 27 122)" text-anchor="middle">Participant</text><path d="M98 202H362" stroke="#42606a"/><text x="230" y="242" text-anchor="middle">Months since treatment</text><circle cx="75" cy="269" r="4.5" fill="#2b4555"/><text x="85" y="273">Recurrence</text><path d="M185 263v12" stroke="#2b4555" stroke-width="2"/><text x="196" y="273">Last seen recurrence-free</text></g></svg>';
}

function leukocyteTracks964() {
  const out = [],
    x = t => 62 + 155 * t,
    y = d => 205 - 1.30 * d;
  out.push(text(228, 22, 'Representative cell tracks under flow', {
    size: 15,
    bold: true
  }), line(x(0), y(120), x(0), y(0)), line(x(0), y(0), x(2.15), y(0)));
  for (const d of [0, 30, 60, 90, 120]) out.push(line(x(0) - 4, y(d), x(0), y(d)), text(x(0) - 9, y(d) + 4, String(d), {
    anchor: 'end',
    size: 11
  }));
  for (const t of [0, 0.5, 1, 1.5, 2]) out.push(line(x(t), y(0), x(t), y(0) + 4), text(x(t), y(0) + 18, String(t), {
    size: 11
  }));
  out.push(text(18, 131, 'Distance along surface (µm)', {
    rotate: -90,
    size: 12
  }), text(224, 249, 'Time (s)', {
    size: 12
  }));
  for (const [label, values, dash] of [['X', [0, 15, 20, 22, 22], null], ['Y', [0, 28, 56, 84, 112], '6 4']]) {
    const pts = values.map((d, i) => [x(i * 0.5), y(d)]);
    for (let k = 1; k < pts.length; k++) out.push(line(...pts[k - 1], ...pts[k], {
      w: 1.8,
      dash
    }));
    for (const [px, py] of pts) out.push(circle(px, py, 2.8, {
      fill: dash ? '#fff' : '#222',
      w: 1.2
    }));
    out.push(text(x(2) + 12, pts[4][1] + 4, label, {
      anchor: 'start',
      bold: true
    }));
  }
  return doc(422, 265, out);
}
function episodicHearing964() {
  const out = [],
    freq = [250, 500, 1000, 2000, 4000],
    x = i => 76 + i * 72,
    y = v => 49 + 2.35 * v;
  out.push(text(231, 22, 'Left ear air conduction thresholds', {
    size: 15,
    bold: true
  }));
  for (let db = 0; db <= 60; db += 10) {
    out.push(line(x(0), y(db), x(4), y(db), {
      stroke: '#ccc',
      w: 0.7
    }), text(x(0) - 10, y(db) + 4, String(db), {
      anchor: 'end',
      size: 11
    }));
  }
  out.push(line(x(0), y(0), x(0), y(60)), line(x(0), y(60), x(4), y(60)));
  for (let i = 0; i < freq.length; i++) out.push(text(x(i), y(60) + 17, String(freq[i]), {
    size: 11
  }));
  out.push(text(20, 120, 'Hearing threshold (dB HL)', {
    rotate: -90,
    size: 12
  }), text(220, 231, 'Frequency (Hz)', {
    size: 12
  }));
  for (const [values, dash] of [[[50, 45, 35, 15, 10], null], [[20, 15, 10, 10, 10], '6 4']]) {
    const pts = values.map((db, i) => [x(i), y(db)]);
    for (let k = 1; k < pts.length; k++) out.push(line(...pts[k - 1], ...pts[k], {
      w: 2,
      dash
    }));
    for (const [px, py] of pts) out.push(circle(px, py, 2.8, {
      fill: dash ? '#fff' : '#222',
      w: 1.2
    }));
  }
  out.push(line(48, 255, 76, 255, {
    w: 2
  }), text(81, 259, 'During episode', {
    anchor: 'start',
    size: 12
  }), line(203, 255, 231, 255, {
    w: 2,
    dash: '6 4'
  }), text(236, 259, 'Between episodes', {
    anchor: 'start',
    size: 12
  }));
  return doc(421, 278, out);
}

function distalTibialSection964() {
  const layers = [];
  const outer = 'M174 23 L247 23 Q247 89 260 122 Q277 143 282 166 L283 202 Q272 209 252 208 Q234 205 209 206 L164 204 L144 216 Q134 220 133 209 L135 177 Q137 148 148 125 Q166 96 170 71 Z';
  layers.push('<path d="' + outer + '" fill="#fbfbfb" stroke="#262626" stroke-width="3.2" stroke-linejoin="round"/>');
  layers.push('<path d="M137 165 Q161 158 178 165 Q193 170 209 163 Q225 158 243 164 Q264 171 280 164 L281 172 Q264 179 243 172 Q224 166 207 171 Q193 179 176 173 Q160 166 135 174 Z" fill="#c7c7c7" stroke="#4b4b4b" stroke-width="1.2"/>');
  layers.push('<path d="M218 206 L214 197 L218 187 L216 178 L220 168 L229 165 L239 167 L248 170 L257 171 L263 172 L270 171 L282 168" fill="none" stroke="#242424" stroke-width="3" stroke-linejoin="round"/>');
  layers.push(line(290, 161, 320, 131, {
    stroke: '#555',
    w: 1
  }), text(324, 132, 'Growth plate', {
    anchor: 'start',
    size: 13
  }));
  layers.push(line(238, 209, 269, 232, {
    stroke: '#555',
    w: 1
  }), text(276, 237, 'Joint surface', {
    anchor: 'start',
    size: 13
  }));
  layers.push(text(208, 255, 'Distal tibia, coronal section', {
    size: 14
  }));
  return doc(440, 270, layers);
}
function apicalPhonocardiogram964() {
  const layers = [],
    left = 100,
    right = 511;
  const x = t => left + (right - left) * t / 1.05;
  const ecgBaseline = 81,
    soundBaseline = 157;
  const peaks = [[.16, 8, .030], [.292, -6, .008], [.310, 42, .009], [.332, -10, .010], [.55, 12, .064]];
  const ecg = [];
  for (let i = 0; i <= 600; i++) {
    const t = 1.05 * i / 600;
    const voltage = peaks.reduce((sum, [center, amp, width]) => sum + amp * Math.exp(-.5 * ((t - center) / width) ** 2), 0);
    ecg.push([x(t), ecgBaseline - voltage]);
  }
  layers.push(text(76, 86, 'ECG', {
    anchor: 'end',
    size: 14
  }), path(ecg, {
    w: 1.65
  }));
  const bursts = [[.234, 7, .017, 55], [.345, 25, .021, 103], [.629, 18, .015, 110]];
  const sound = [];
  for (let i = 0; i <= 1600; i++) {
    const t = 1.05 * i / 1600;
    const amp = bursts.reduce((sum, [center, magnitude, width, frequency]) => sum + magnitude * Math.exp(-.5 * ((t - center) / width) ** 2) * Math.sin(2 * Math.PI * frequency * (t - center)), 0);
    sound.push([x(t), soundBaseline - amp]);
  }
  layers.push(text(76, 161, 'Apical sound', {
    anchor: 'end',
    size: 13
  }), path(sound, {
    w: 1.25
  }));
  const pointer = x(.234);
  layers.push(line(pointer, 117, pointer, 144, {
    w: 1.4
  }), path([[pointer - 4, 138], [pointer, 145], [pointer + 4, 138]], {
    w: 1.4
  }));
  layers.push(line(x(.75), 202, x(.95), 202), line(x(.75), 198, x(.75), 206), line(x(.95), 198, x(.95), 206), text(x(.85), 222, '0.2 seconds', {
    size: 12
  }));
  return doc(537, 234, layers);
}

function membraneVessels964() {
  return '<svg xmlns="http://www.w3.org/2000/svg" width="475" height="305" viewBox="0 0 475 305" role="img" aria-label="Placental lobes on opposite sides of the uterine cavity are connected by vessels within the membranes, immediately above the cervical opening; X marks one vessel."><rect width="475" height="305" fill="white"/><g font-family="Arial,sans-serif" fill="#293c44"><text x="238" y="26" text-anchor="middle" font-size="17" font-weight="bold">Lower uterine segment</text><path d="M86 52Q83 123 127 173Q151 199 205 217Q218 223 217 275M389 52Q392 126 348 173Q323 200 268 219Q255 225 256 275" fill="none" stroke="#e5d8d3" stroke-width="19"/><path d="M86 52Q83 123 127 173Q151 199 205 217Q218 223 217 275M389 52Q392 126 348 173Q323 200 268 219Q255 225 256 275" fill="none" stroke="#9a8a85" stroke-width="1.5"/><path d="M97 88Q103 131 135 167Q176 202 237 209Q300 205 341 165Q366 134 378 98" fill="none" stroke="#859ba5" stroke-width="2" stroke-dasharray="5 3"/><path d="M87 68Q75 96 103 136Q113 150 130 148Q141 139 125 118Q106 95 105 76Q102 63 87 68Z" fill="#b39488" stroke="#6f5951"/><path d="M375 104Q355 114 341 139Q335 152 348 157Q366 157 379 129Q384 114 375 104Z" fill="#b39488" stroke="#6f5951"/><path d="M117 118Q135 163 170 181Q208 202 237 202Q303 201 351 144M115 124Q135 169 169 187Q207 207 237 207Q306 205 357 147" fill="none" stroke="#815059" stroke-width="2.7"/><path d="M224 162L236 198l-6-4m6 4 1-7" fill="none" stroke="#263b46" stroke-width="1.6"/><text x="221" y="157" text-anchor="middle" font-size="16" font-weight="bold">X</text><path d="M314 252L243 230" stroke="#475b63"/><text x="319" y="257" font-size="13">Cervical canal</text><text x="36" y="82" font-size="13">Placenta</text><text x="344" y="77" font-size="13">Accessory lobe</text><path d="M377 83l-6 24" stroke="#475b63"/></g></svg>';
}

function treatmentEffects964() {
  const x = value => 77 + (value + 1.25) * 161;
  const y = value => 54 + value * 361;
  const points = [[-0.23, .045], [-.18, .055], [-.26, .058], [-.13, .071], [-.22, .08], [-.31, .09], [-.11, .103], [-.35, .12], [-.07, .135], [-.23, .14], [-.34, .17], [-.13, .18], [-.45, .20], [-.36, .235], [-.5, .25], [-.48, .29], [-.62, .32], [-.42, .35], [-.75, .38], [-.76, .43], [-.70, .46], [-.87, .48]];
  const dots = points.map(([effect, se]) => '<circle cx="' + x(effect).toFixed(1) + '" cy="' + y(se).toFixed(1) + '" r="3.4" fill="#275268"/>').join('');
  const xticks = [-1, -.5, 0, .5, 1].map(v => '<path d="M' + x(v) + ' 236v4" stroke="#425967"/><text x="' + x(v) + '" y="255" text-anchor="middle">' + v.toFixed(1) + '</text>').join('');
  const yticks = [0, .1, .2, .3, .4, .5].map(v => '<path d="M75 ' + y(v) + 'H463" stroke="#dde4e5"/><text x="66" y="' + (y(v) + 4) + '" text-anchor="end">' + v.toFixed(1) + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="485" height="290" viewBox="0 0 485 290" role="img" aria-label="Trials with the largest standard errors have negative effects. Precise trials near the top have modest negative or near-zero effects."><rect width="485" height="290" fill="white"/><g font-family="Arial,sans-serif" fill="#22353e" font-size="13"><text x="244" y="25" font-size="17" text-anchor="middle" font-weight="bold">Published trials of pain treatment</text>' + yticks + '<path d="M75 54V236H463" fill="none" stroke="#435965"/><path d="M' + x(0) + ' 54V236" stroke="#7c8d94" stroke-dasharray="4 4"/>' + xticks + dots + '<text x="268" y="278" text-anchor="middle">Estimated treatment effect (scale units)</text><text x="20" y="139" transform="rotate(-90 20 139)" text-anchor="middle">Standard error</text></g></svg>';
}

function plasmaCellTurnover1004() {
  const out = [],
    x = t => 75 + 7.2 * t,
    y = p => 199 - 1.42 * p;
  out.push(text(223, 21, 'Labeled polyubiquitinated protein', {
    bold: true,
    size: 15
  }), line(x(0), y(104), x(0), y(0)), line(x(0), y(0), x(44), y(0)));
  for (const p of [0, 25, 50, 75, 100]) out.push(line(x(0) - 4, y(p), x(0), y(p)), text(x(0) - 8, y(p) + 4, String(p), {
    size: 11,
    anchor: 'end'
  }));
  for (const t of [0, 10, 20, 30, 40]) out.push(line(x(t), y(0), x(t), y(0) + 4), text(x(t), y(0) + 18, String(t), {
    size: 11
  }));
  out.push(text(21, 124, 'Amount (% of initial value)', {
    size: 12,
    rotate: -90
  }), text(226, 244, 'Minutes after wash', {
    size: 12
  }));
  for (const [vals, dash, label] of [[[100, 57, 31, 9], '6 4', 'Vehicle'], [[100, 96, 91, 86], null, 'Drug']]) {
    const pts = vals.map((v, i) => [x([0, 10, 20, 40][i]), y(v)]);
    for (let i = 1; i < pts.length; i++) out.push(line(...pts[i - 1], ...pts[i], {
      w: 2,
      dash
    }));
    for (const [px, py] of pts) out.push(circle(px, py, 2.7, {
      fill: dash ? '#fff' : '#222',
      w: 1
    }));
    out.push(text(x(40) + 10, pts[3][1] + 4, label, {
      anchor: 'start',
      size: 12
    }));
  }
  return doc(427, 264, out);
}
function fixationTrials1004() {
  const out = [],
    x = a => 234 + 10 * a;
  out.push(text(220, 22, 'Horizontal head impulses during fixation', {
    bold: true,
    size: 15
  }));
  const rows = [['Leftward head turn', [-12, 12, 0]], ['Rightward head turn', [12, -3, -9]]];
  for (let i = 0; i < 2; i++) {
    const y0 = 54 + 111 * i;
    out.push(text(16, y0, rows[i][0], {
      anchor: 'start',
      bold: true,
      size: 12
    }));
    for (let j = 0; j < 3; j++) {
      const y = y0 + 16 + j * 20,
        v = rows[i][1][j];
      out.push(text(105, y + 4, ['Head', 'Initial eye movement', 'Corrective saccade'][j], {
        anchor: 'end',
        size: 10
      }));
      out.push(line(x(-12), y, x(12), y, {
        stroke: '#dedede',
        w: 1
      }), line(x(0), y - 5, x(0), y + 5, {
        w: 1
      }));
      if (v === 0) out.push(circle(x(0), y, 2.7, {
        fill: '#111'
      }));else {
        out.push(line(x(0), y, x(v), y, {
          w: 2.4
        }));
        const dir = Math.sign(v);
        out.push(line(x(v) - 5 * dir, y - 3.4, x(v), y, {
          w: 1.7
        }), line(x(v) - 5 * dir, y + 3.4, x(v), y, {
          w: 1.7
        }));
      }
    }
  }
  const y = 242;
  out.push(line(x(-12), y, x(12), y));
  for (const a of [-12, -6, 0, 6, 12]) out.push(line(x(a), y, x(a), y + 4), text(x(a), y + 18, String(Math.abs(a)), {
    size: 11
  }));
  out.push(text(x(-8), 283, 'Leftward (°)', {
    size: 12
  }), text(x(8), 283, 'Rightward (°)', {
    size: 12
  }));
  return doc(422, 298, out);
}

function skeletalFiberTraces1004() {
  const marks = [];
  const left = 95,
    right = 514,
    duration = 520;
  const x = t => left + (right - left) * t / duration;
  for (const [base, delay, name] of [[146, 260, 'Record 1'], [282, 35, 'Record 2']]) {
    const y = force => base - 51 * force;
    marks.push(text(44, base - 65, name, {
      bold: true,
      size: 13
    }), line(left, base, left, base - 101), line(left, base, right, base));
    for (const f of [0, 1]) marks.push(line(left - 4, y(f), left, y(f)), text(left - 7, y(f) + 4, String(f), {
      anchor: 'end',
      size: 11
    }));
    const twitch = t => {
      if (t <= 0) return 0;
      const u = t / 38;
      return u * u * Math.exp(2 * (1 - u));
    };
    const pts = [];
    for (let t = 0; t <= duration; t += 1) pts.push([x(t), y(twitch(t - 32) + twitch(t - 32 - delay))]);
    marks.push(path(pts, {
      w: 2
    }));
    for (const t of [32, 32 + delay]) marks.push(path([[x(t) - 3.5, base + 10], [x(t), base + 3], [x(t) + 3.5, base + 10]], {
      close: true,
      fill: '#333',
      w: 1
    }));
  }
  marks.push(text(249, 20, 'Relative tension', {
    size: 15,
    bold: true
  }));
  marks.push(line(x(390), 308, x(490), 308), line(x(390), 304, x(390), 312), line(x(490), 304, x(490), 312), text(x(440), 326, '100 ms', {
    size: 12
  }));
  marks.push(path([[106, 320], [110, 313], [114, 320]], {
    close: true,
    fill: '#333',
    w: 1
  }), text(123, 322, 'Stimulus', {
    anchor: 'start',
    size: 12
  }));
  return doc(540, 342, marks);
}
function sniffDisplacement1004() {
  const marks = [];
  const left = 83,
    right = 475,
    mid = 130;
  const x = t => left + (right - left) * t / 1.1,
    y = v => mid - v * 51;
  marks.push(line(left, 25, left, 202), line(left, mid, right, mid, {
    stroke: '#aaa',
    w: 1
  }));
  for (const v of [-1, 0, 1, 2]) marks.push(line(left - 4, y(v), left, y(v)), text(left - 8, y(v) + 4, String(v), {
    anchor: 'end',
    size: 12
  }));
  marks.push(text(20, 113, 'Displacement (cm)', {
    rotate: -90,
    size: 13
  }), text(99, 28, 'Toward feet', {
    anchor: 'start',
    size: 11
  }), text(99, 199, 'Toward head', {
    anchor: 'start',
    size: 11
  }));
  const values = [[0, 0], [.10, 0], [.18, 0], [.25, .30], [.32, .88], [.41, 1.38], [.49, 1.53], [.57, 1.39], [.69, .85], [.82, .31], [.97, 0], [1.08, 0]];
  for (const [gain, style] of [[1, {
    w: 2.2
  }], [-.46, {
    dash: '6 4',
    w: 2.2
  }]]) {
    marks.push(smooth(values.map(([t, v]) => [x(t), y(v * gain)]), style));
  }
  marks.push(line(x(.18), 207, x(.49), 207), line(x(.18), 203, x(.18), 211), line(x(.49), 203, x(.49), 211), text((x(.18) + x(.49)) / 2, 225, 'Inward sniff', {
    size: 12
  }));
  marks.push(line(114, 248, 145, 248, {
    w: 2.2
  }), text(152, 252, 'Right dome', {
    anchor: 'start',
    size: 13
  }));
  marks.push(line(287, 248, 318, 248, {
    w: 2.2,
    dash: '6 4'
  }), text(325, 252, 'Left dome', {
    anchor: 'start',
    size: 13
  }));
  return doc(506, 264, marks);
}

function regionalLungFlows1004() {
  const y = v => 211 - v * 76;
  const ticks = [0, .3, .6, .9, 1.2, 1.5, 1.8].map(v => '<path d="M86 ' + y(v) + 'H387" stroke="#d9e1e4"/><text x="74" y="' + (y(v) + 4) + '" text-anchor="end">' + v.toFixed(1) + '</text>').join('');
  const bars = [[120, .6], [152, .3], [270, 1.2], [302, 1.8]].map(([x, v], i) => '<rect x="' + x + '" y="' + y(v) + '" width="30" height="' + (211 - y(v)) + '" fill="' + (i % 2 ? '#45687b' : '#c5d2d6') + '" stroke="#36515d"/>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="430" height="279" viewBox="0 0 430 279" role="img" aria-label="Apical ventilation 0.6 and perfusion 0.3; basal ventilation 1.2 and perfusion 1.8 on the same scale."><rect width="430" height="279" fill="white"/><g font-family="Arial,sans-serif" fill="#243944" font-size="13"><text x="213" y="26" text-anchor="middle" font-size="16" font-weight="bold">Regional flow per unit of lung tissue</text><text x="22" y="143" text-anchor="middle" transform="rotate(-90 22 143)">Flow (arbitrary units)</text>' + ticks + bars + '<path d="M86 67V211H387" stroke="#3c505b" fill="none"/><text x="151" y="232" text-anchor="middle">Apex</text><text x="301" y="232" text-anchor="middle">Base</text><rect x="96" y="250" width="13" height="13" fill="#c5d2d6" stroke="#36515d"/><text x="116" y="261">Ventilation</text><rect x="235" y="250" width="13" height="13" fill="#45687b" stroke="#36515d"/><text x="255" y="261">Perfusion</text></g></svg>';
}
function distalCanal1004() {
  const wall = 'M124 49Q118 86 132 112Q146 138 146 168Q145 199 115 227L133 236Q167 212 171 180Q172 145 156 115Q139 82 145 52Z';
  return '<svg xmlns="http://www.w3.org/2000/svg" width="410" height="273" viewBox="0 0 410 273" role="img" aria-label="In coronal view X sits on the lining near the anal opening and below the pectinate line."><rect width="410" height="273" fill="white"/><g font-family="Arial,sans-serif" fill="#243741"><text x="205" y="26" text-anchor="middle" font-size="17" font-weight="bold">Anal canal, coronal view</text><path d="' + wall + '" fill="#dfc1b3" stroke="#92786d"/><path d="' + wall + '" transform="translate(384) scale(-1 1)" fill="#dfc1b3" stroke="#92786d"/><path d="M155 126l7 -4 8 6 7 -5 8 6 8 -6 8 5 8 -6 8 5 8 -5 7 4" stroke="#896053" stroke-width="2" fill="none" stroke-dasharray="3 2"/><text x="272" y="130" font-size="13">Pectinate line</text><path d="M265 126h-32" stroke="#61544f"/><ellipse cx="162" cy="194" rx="8.5" ry="11" fill="#625f87" stroke="#4c506a"/><path d="M91 186l56 7m-7 -5 7 5 -9 3" fill="none" stroke="#233742" stroke-width="1.6"/><text x="72" y="188" font-size="17" font-weight="bold">X</text><text x="191" y="65" text-anchor="middle" font-size="13">Rectum</text><text x="192" y="254" text-anchor="middle" font-size="13">Anal opening</text></g></svg>';
}

function referralBoxplots1004() {
  const x = day => 88 + day * 23;
  const box = (label, y, low, q1, median, q3, high) => '<text x="76" y="' + (y + 4) + '" text-anchor="end">' + label + '</text><path d="M' + x(low) + ' ' + y + 'H' + x(high) + 'M' + x(low) + ' ' + (y - 7) + 'v14M' + x(high) + ' ' + (y - 7) + 'v14" stroke="#435c69" fill="none" stroke-width="1.7"/><rect x="' + x(q1) + '" y="' + (y - 15) + '" width="' + (x(q3) - x(q1)) + '" height="30" fill="#d1e0e4" stroke="#35505d" stroke-width="1.6"/><path d="M' + x(median) + ' ' + (y - 14) + 'v28" stroke="#213e4b" stroke-width="2.2"/>';
  const ticks = Array.from({
    length: 13
  }, (_, i) => '<path d="M' + x(i) + ' 49V175" stroke="#e0e5e6"/><text x="' + x(i) + '" y="194" text-anchor="middle">' + i + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="422" height="233" viewBox="0 0 422 233" role="img" aria-label="Box plots in days, hospital A 1, 2, 4, 8, 12; hospital B 3, 6, 7, 9, 12."><rect width="422" height="233" fill="white"/><g font-family="Arial,sans-serif" font-size="13" fill="#253c47"><text x="211" y="24" text-anchor="middle" font-size="17" font-weight="bold">Time from referral to visit</text>' + ticks + box('Hospital A', 83, 1, 2, 4, 8, 12) + box('Hospital B', 139, 3, 6, 7, 9, 12) + '<path d="M88 175H364" stroke="#425863"/><text x="226" y="220" text-anchor="middle">Waiting time (days)</text></g></svg>';
}

function complementaryFeeding1044() {
  const out = [],
    x = i => 124 + 180 * i,
    y = v => 204 - 6.7 * v;
  out.push(text(230, 23, 'Children reacting on oral challenge', {
    bold: true,
    size: 15
  }), line(70, y(22), 70, 204), line(70, 204, 407, 204));
  for (const p of [0, 5, 10, 15, 20]) out.push(line(65, y(p), 70, y(p)), text(60, y(p) + 4, String(p), {
    anchor: 'end',
    size: 11
  }));
  out.push(text(19, 134, 'Children with reaction (%)', {
    rotate: -90,
    size: 12
  }));
  for (const [group, vals] of [[0, [4, 18]], [1, [5, 17]]]) {
    for (let j = 0; j < 2; j++) {
      const val = vals[j],
        pos = x(group) + 34 * j;
      out.push(rect(pos - 11, y(val), 22, 204 - y(val), {
        fill: j ? '#555' : '#ddd',
        w: 1
      }), text(pos, y(val) - 5, String(val), {
        size: 11
      }));
    }
    out.push(text(x(group) + 17, 224, group ? 'After one year of' : 'End of assigned', {
      size: 12
    }), text(x(group) + 17, 239, group ? 'shared avoidance' : 'feeding period', {
      size: 12
    }));
  }
  out.push(rect(120, 258, 16, 11, {
    fill: '#ddd',
    w: 1
  }), text(142, 268, 'Group X', {
    anchor: 'start',
    size: 12
  }), rect(230, 258, 16, 11, {
    fill: '#555',
    w: 1
  }), text(252, 268, 'Group Y', {
    anchor: 'start',
    size: 12
  }));
  return doc(437, 287, out);
}
function marrowPopulations1044() {
  const out = [],
    x = i => 134 + 166 * i,
    y = v => 203 - 48 * v;
  out.push(text(227, 23, 'Marrow cells after incubation', {
    bold: true,
    size: 15
  }), line(69, y(3.2), 69, 203), line(69, 203, 400, 203));
  for (const v of [0, 1, 2, 3]) out.push(line(65, y(v), 69, y(v)), text(59, y(v) + 4, String(v), {
    anchor: 'end',
    size: 11
  }));
  out.push(text(20, 135, 'Fold change from starting count', {
    rotate: -90,
    size: 12
  }));
  for (const [i, vals] of [[0, [1.1, 2.8]], [1, [1.0, 1.0]]]) {
    for (let j = 0; j < 2; j++) {
      const px = x(i) + 31 * j,
        val = vals[j];
      out.push(rect(px - 10, y(val), 20, 203 - y(val), {
        fill: j ? '#333' : '#ddd',
        w: 1
      }), text(px, y(val) - 6, val.toFixed(1), {
        size: 11
      }));
    }
    out.push(text(x(i) + 15, 223, i ? 'Erythroid' : 'Dividing granulocyte', {
      size: 12
    }), text(x(i) + 15, 238, 'precursors', {
      size: 12
    }));
  }
  out.push(rect(130, 257, 14, 11, {
    fill: '#ddd',
    w: 1
  }), text(151, 267, 'Vehicle', {
    anchor: 'start',
    size: 12
  }), rect(224, 257, 14, 11, {
    fill: '#333',
    w: 1
  }), text(245, 267, 'Drug', {
    anchor: 'start',
    size: 12
  }));
  return doc(432, 285, out);
}

function ventricularOutflow1044() {
  const a = [];
  // Frontal schematic. The single outlined lumen narrows to one semilunar valve.
  a.push('<path d="M211 157 Q180 136 145 155 Q105 181 126 230 Q151 275 221 294 Q257 274 290 239 Q325 198 305 166 Q285 144 234 157" fill="#fafafa" stroke="#252525" stroke-width="3"/>');
  a.push('<path d="M203 286 Q208 252 215 232 Q221 212 219 195" fill="none" stroke="#353535" stroke-width="5" stroke-linecap="round"/>');
  // Outer borders of the trunk continue into the two lung outlets and the arch.
  a.push('<path d="M211 167 L211 127 Q206 119 187 119 L120 119 L120 103 L181 102 Q204 102 211 96 L212 83 Q214 50 239 36 Q265 20 292 34 Q315 47 315 76 L315 99 L297 99 L297 77 Q298 59 285 50 Q267 38 249 50 Q236 58 233 74 L233 94 Q242 103 261 103 L367 103 L367 119 L262 119 Q244 119 234 127 L234 167" fill="#fff" stroke="#252525" stroke-width="2.8" stroke-linejoin="round"/>');
  a.push('<path d="M211 165 Q217 174 222.5 165 Q228 174 234 165" fill="none" stroke="#333" stroke-width="2.6"/>');
  a.push(text(161, 208, 'Right', {
    size: 13
  }), text(161, 225, 'ventricle', {
    size: 13
  }));
  a.push(text(266, 208, 'Left', {
    size: 13
  }), text(266, 225, 'ventricle', {
    size: 13
  }));
  a.push(text(97, 91, 'To right lung', {
    size: 13
  }), text(353, 91, 'To left lung', {
    size: 13
  }));
  a.push(text(338, 30, 'Aortic arch', {
    size: 13
  }), line(306, 32, 288, 39, {
    w: 1
  }));
  a.push(path([[196, 112], [148, 112]], {
    w: 1.2
  }), path([[154, 109], [148, 112], [154, 115]], {
    w: 1.2
  }));
  a.push(path([[255, 112], [338, 112]], {
    w: 1.2
  }), path([[331, 109], [338, 112], [331, 115]], {
    w: 1.2
  }));
  a.push(text(102, 159, 'Outlet valve', {
    size: 12
  }), line(137, 158, 207, 166, {
    w: 1
  }));
  return doc(452, 309, a);
}
function airspaceSurfaceTension1044() {
  const a = [],
    left = 72,
    bottom = 212,
    right = 432;
  const x = r => left + 3.65 * (r - 35),
    y = t => bottom - 5.5 * t;
  a.push(line(left, 25, left, bottom), line(left, bottom, right, bottom));
  for (const r of [40, 50, 60, 70, 80, 90, 100, 110, 120, 130]) {
    a.push(line(x(r), bottom, x(r), bottom + 4), text(x(r), bottom + 20, String(r), {
      size: 12
    }));
  }
  for (const t of [0, 5, 10, 15, 20, 25, 30]) {
    a.push(line(left - 4, y(t), left, y(t)), text(left - 9, y(t) + 4, String(t), {
      anchor: 'end',
      size: 12
    }));
  }
  a.push(text(252, 259, 'Radius (μm)', {
    size: 14
  }), text(20, 117, 'Surface tension (mN/m)', {
    rotate: -90,
    size: 13
  }));
  const data = [[40, 3], [50, 5], [65, 8.4], [80, 13.4], [100, 20], [115, 23.5], [130, 25.2]];
  for (const [r, t] of [[50, 5], [100, 20]]) {
    a.push(line(left, y(t), x(r), y(t), {
      dash: '4 3',
      stroke: '#999',
      w: 1
    }), line(x(r), y(t), x(r), bottom, {
      dash: '4 3',
      stroke: '#999',
      w: 1
    }));
  }
  a.push(smooth(data.map(([r, t]) => [x(r), y(t)]), {
    w: 2
  }));
  for (const [r, t] of data) a.push(circle(x(r), y(t), 3, {
    fill: '#222',
    w: 1
  }));
  return doc(462, 279, a);
}

function capillaryCourse1044() {
  const x = t => 76 + 380 * t,
    y = p => 230 - (p - 40) * 2.45;
  const ht = [40, 60, 80, 100].map(p => '<path d="M76 ' + y(p) + 'H389" stroke="#dce3e5"/><text x="65" y="' + (y(p) + 4) + '" text-anchor="end">' + p + '</text>').join('');
  const xt = [0, .25, .50, .75].map(t => '<path d="M' + x(t) + ' 230v5" stroke="#36525b"/><text x="' + x(t) + '" y="251" text-anchor="middle">' + t.toFixed(2) + '</text>').join('');
  const curve = Array.from({
    length: 77
  }, (_, i) => {
    const t = i / 100;
    const p = Math.min(100, 40 + 68.2 * (1 - Math.exp(-3.02 * t)));
    return (i ? 'L' : 'M') + x(t).toFixed(2) + ' ' + y(p).toFixed(2);
  }).join(' ');
  const guides = [[.25, 'Exercise'], [.75, 'Rest']].map(([t, label]) => '<path d="M' + x(t) + ' 63V230" stroke="#667f8a" stroke-dasharray="5 4"/><text x="' + x(t) + '" y="56" text-anchor="middle">' + label + ' exit</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="425" height="291" viewBox="0 0 425 291" role="img" aria-label="Capillary oxygen rises from 40 toward alveolar oxygen at 100 mm Hg. Exercise exit precedes equilibration; resting exit follows it."><rect width="425" height="291" fill="white"/><g font-family="Arial,sans-serif" font-size="13" fill="#223a46"><text x="212" y="25" text-anchor="middle" font-size="16" font-weight="bold">Oxygen along a pulmonary capillary</text>' + ht + guides + xt + '<path d="M76 70V230H387" stroke="#344e59" fill="none"/><path d="M76 ' + y(100) + 'H389" stroke="#754f38" stroke-width="1.8" stroke-dasharray="7 4"/><text x="87" y="77" fill="#754f38">Alveolar gas</text><path d="' + curve + '" fill="none" stroke="#254d61" stroke-width="3"/><text x="19" y="152" text-anchor="middle" transform="rotate(-90 19 152)">Oxygen tension (mm Hg)</text><text x="226" y="280" text-anchor="middle">Time after blood enters capillary (s)</text></g></svg>';
}
function deviceDifferences1044() {
  const x = v => 70 + (v - 90) * 3.65,
    y = v => 157 - v * 9;
  const h = [-4, 0, 4, 8, 12].map(t => '<path d="M70 ' + y(t) + 'H368" stroke="' + (t ? '#dce4e6' : '#5c6b73') + '" ' + (t ? '' : 'stroke-dasharray="6 4"') + '/><text x="60" y="' + (y(t) + 4) + '" text-anchor="end">' + t + '</text>').join('');
  const ticks = [90, 110, 130, 150, 170].map(v => '<path d="M' + x(v) + ' 194v5" stroke="#5b6971"/><text x="' + x(v) + '" y="216" text-anchor="middle">' + v + '</text>').join('');
  const data = [[95, 4], [99, 6], [102, 5], [106, 7], [109, 3], [112, 5], [115, 4], [118, 6], [121, 5], [125, 3], [128, 7], [132, 4], [135, 6], [139, 5], [142, 4], [146, 6], [149, 3], [153, 7], [157, 5], [161, 4], [165, 6]];
  const dots = data.map(([a, b]) => '<circle cx="' + x(a) + '" cy="' + y(b) + '" r="4.2" fill="#3b6175" stroke="#203c4a" stroke-width=".65"/>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="410" height="259" viewBox="0 0 410 259" role="img" aria-label="Paired observations in mm Hg, given as (mean, new minus reference): (95, +4), (99, +6), (102, +5), (106, +7), (109, +3), (112, +5), (115, +4), (118, +6), (121, +5), (125, +3), (128, +7), (132, +4), (135, +6), (139, +5), (142, +4), (146, +6), (149, +3), (153, +7), (157, +5), (161, +4), (165, +6)."><rect width="410" height="259" fill="white"/><g fill="#253b44" font-family="Arial,sans-serif" font-size="13"><text x="207" y="24" text-anchor="middle" font-weight="bold" font-size="16">Paired systolic blood pressure readings</text>' + h + ticks + dots + '<path d="M70 46V194H369" fill="none" stroke="#38535e"/><text x="215" y="244" text-anchor="middle">Mean of the two readings (mm Hg)</text><text x="22" y="124" transform="rotate(-90 22 124)" text-anchor="middle">New − reference (mm Hg)</text></g></svg>';
}

function eyelidResponses1084() {
  const a = [],
    top = 53,
    left = 69,
    bottom = 230,
    right = 413;
  const xp = t => left + 46 * (t - 1),
    yp = v => bottom - (bottom - top) * v / 100;
  a.push(line(left, top - 5, left, bottom), line(left, bottom, right, bottom));
  for (const v of [0, 25, 50, 75, 100]) a.push(line(left - 4, yp(v), left, yp(v)), text(left - 8, yp(v) + 4, String(v), {
    anchor: 'end',
    size: 12
  }));
  for (let t = 1; t <= 8; t++) a.push(line(xp(t), bottom, xp(t), bottom + 4), text(xp(t), bottom + 18, String(t), {
    size: 12
  }));
  a.push(text(235, 269, 'Sound number', {
    size: 14
  }), text(18, 137, 'Blink size (% of initial)', {
    rotate: -90,
    size: 13
  }));
  a.push(line(83, 20, 106, 20, {
    w: 2
  }), circle(94, 20, 3.5, {
    fill: '#222',
    w: 1
  }), text(113, 24, 'Wrist vibration run', {
    anchor: 'start',
    size: 12
  }));
  a.push(line(243, 20, 266, 20, {
    w: 1.6,
    dash: '5 3'
  }), rect(252, 17, 6, 6, {
    fill: '#fff',
    w: 1.4
  }), text(273, 24, 'Control run', {
    anchor: 'start',
    size: 12
  }));
  const xs = [100, 69, 46, 32, 25, 83, 60, 43],
    cs = [100, 68, 45, 31, 24, 22, 21, 20];
  const points = values => values.map((v, i) => [xp(i + 1), yp(v)]);
  a.push(path(points(xs), {
    w: 2
  }), path(points(cs), {
    w: 1.7,
    dash: '5 3'
  }));
  for (let j = 0; j < 8; j++) {
    a.push(rect(xp(j + 1) - 3.5, yp(cs[j]) - 3.5, 7, 7, {
      fill: '#fff',
      w: 1.4
    }));
    a.push(circle(xp(j + 1), yp(xs[j]), 2.6, {
      fill: '#222',
      w: 0.6
    }));
  }
  const midpoint = (xp(5) + xp(6)) / 2;
  a.push(text(midpoint, 54, 'Vibration', {
    size: 11
  }), line(midpoint, 59, midpoint, 91, {
    w: 1
  }), path([[midpoint - 3, 86], [midpoint, 91], [midpoint + 3, 86]], {
    w: 1
  }));
  return doc(436, 284, a);
}

function precordialComplexes1084() {
  const out = [],
    scale = 62;
  out.push(text(255, 22, 'Right precordial leads', {
    bold: true,
    size: 15
  }));
  for (let row = 0; row < 2; row++) {
    const base = 102 + 109 * row,
      start = 62,
      end = 449;
    out.push(text(24, base + 4, 'V' + (row + 1), {
      size: 15,
      bold: true
    }));
    for (let xx = start; xx <= end; xx += 6.2) out.push(line(xx, base - 58, xx, base + 39, {
      stroke: '#e6e6e6',
      w: 0.6
    }));
    for (let yy = base - 55.8; yy <= base + 38; yy += 6.2) out.push(line(start, yy, end, yy, {
      stroke: '#e6e6e6',
      w: 0.6
    }));
    const beat = at => {
      const st = row === 0 ? 0.39 : 0.34;
      const points = [[-0.20, 0], [-0.155, 0], [-0.135, 0.05], [-0.112, 0.07], [-0.086, 0.02], [-0.072, 0], [-0.014, 0], [0, -0.055], [0.018, 0.63], [0.038, -0.15], [0.071, st + 0.05], [0.09, st], [0.12, st - 0.035], [0.16, st - 0.105], [0.20, st - 0.208], [0.245, st - 0.345], [0.275, -0.13], [0.31, -0.20], [0.348, -0.17], [0.38, -0.09], [0.415, -0.026], [0.44, 0], [0.55, 0]];
      return points.map(([time, mv]) => [at + time * 155, base - mv * scale]);
    };
    const first = beat(105),
      second = beat(256),
      third = beat(409).filter(([x]) => x <= end);
    out.push(path([[start, base], ...first, ...second, ...third], {
      w: 1.8
    }));
  }
  out.push(path([[61, 307], [67, 307], [67, 276], [98, 276], [98, 307], [105, 307]], {
    w: 1.5
  }), text(117, 293, '0.5 mV', {
    anchor: 'start',
    size: 11
  }), text(83, 326, '0.2 s', {
    size: 11
  }));
  return doc(481, 339, out);
}

function regionalVolumes1084() {
  const x = v => 70 + 23 * v,
    y = v => 213 - 1.75 * v;
  const pts = [[1, 9], [2, 23], [3, 35], [4, 45], [5, 53], [6, 60], [7, 65], [8, 69], [9, 73], [10, 76], [11, 78], [12, 80], [13, 82]];
  const ticks = [0, 20, 40, 60, 80].map(v => '<path d="M70 ' + y(v) + 'H371" stroke="#dce3e5"/><text x="59" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('') + [1, 3, 5, 7, 9, 11, 13].map(v => '<path d="M' + x(v) + ' 213v5" stroke="#38545e"/><text x="' + x(v) + '" y="236" text-anchor="middle">' + v + '</text>').join('');
  const path = pts.map(([p, v], i) => (i ? 'L' : 'M') + x(p) + ' ' + y(v)).join(' ');
  const marks = [[3, 35, 'Base'], [9, 73, 'Apex']].map(([p, v, s]) => '<circle cx="' + x(p) + '" cy="' + y(v) + '" r="4.2" fill="#263e4b"/><text x="' + (x(p) - 6) + '" y="' + (y(v) - 13) + '" text-anchor="end">' + s + ' start</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="410" height="271" viewBox="0 0 410 271" role="img" aria-label="Distending pressure and volume pairs are 3 and 35, 5 and 53, 9 and 73, and 11 and 78. Base starts at 3 and apex at 9."><rect width="410" height="271" fill="white"/><g fill="#253b46" font-family="Arial,sans-serif" font-size="13"><text x="205" y="25" text-anchor="middle" font-weight="bold" font-size="16">Regional lung unit at static equilibrium</text>' + ticks + '<path d="M70 53V213H371" stroke="#36525c" fill="none"/><path d="' + path + '" stroke="#42687b" stroke-width="3" stroke-linejoin="round" fill="none"/>' + marks + '<text x="21" y="132" text-anchor="middle" transform="rotate(-90 21 132)">Volume (relative units)</text><text x="224" y="260" text-anchor="middle">Transpulmonary pressure (cm H₂O)</text></g></svg>';
}

function waitingTimeSeries1084() {
  const x = i => 73 + (i - 1) * 27,
    y = n => 218 - (n - 10) * 4.6;
  const values = [40, 39, 38, 37, 36, 35, 24, 23, 22, 21, 20, 19];
  const grids = [10, 20, 30, 40].map(v => '<path d="M73 ' + y(v) + 'H373" stroke="#dce3e5"/><text x="61" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
  const ticks = values.map((_, i) => '<text x="' + x(i + 1) + '" y="240" text-anchor="middle">' + (i + 1) + '</text>').join('');
  const series = (lo, hi) => '<path d="' + values.slice(lo, hi).map((v, j) => (j ? 'L' : 'M') + x(lo + j + 1) + ' ' + y(v)).join(' ') + '" fill="none" stroke="#41667a" stroke-width="2.2"/>';
  const dots = values.map((v, i) => '<circle cx="' + x(i + 1) + '" cy="' + y(v) + '" r="3.6" fill="#2d4e61"/>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="412" height="278" viewBox="0 0 412 278" role="img" aria-label="Weekly means are 40,39,38,37,36,35 and then 24,23,22,21,20,19 minutes. System implementation between weeks 6 and 7."><rect width="412" height="278" fill="white"/><g fill="#253c47" font-family="Arial,sans-serif" font-size="13"><text x="206" y="25" text-anchor="middle" font-weight="bold" font-size="16">Mean waiting time by week</text>' + grids + ticks + '<path d="M73 60V218H373" fill="none" stroke="#344f5d"/><path d="M221.5 61V218" stroke="#88694e" stroke-dasharray="5 4"/><text x="221.5" y="54" text-anchor="middle" fill="#70563e">New system</text>' + series(0, 6) + series(6, 12) + dots + '<text x="220" y="267" text-anchor="middle">Week</text><text x="19" y="141" text-anchor="middle" transform="rotate(-90 19 141)">Waiting time (minutes)</text></g></svg>';
}

function serumFractions1124() {
  const out = [],
    x = t => 65 + 335 * t,
    y = v => 206 - 140 * v;
  out.push(text(237, 22, 'Serum protein electrophoresis', {
    bold: true,
    size: 15
  }), line(65, 43, 65, 206), line(65, 206, 407, 206));
  const g = (a, m, s, t) => a * Math.exp(-((t - m) ** 2) / (2 * s * s));
  for (const [patient, dash] of [[false, '6 4'], [true, null]]) {
    const pts = [];
    for (let i = 0; i <= 170; i++) {
      const t = i / 170,
        v = g(patient ? 0.90 : 0.96, .12, .032, t) + g(.125, .30, .025, t) + g(.19, .41, .034, t) + g(.20, .55, .040, t) + g(patient ? .49 : .145, .80, patient ? .095 : .073, t);
      pts.push([x(t), y(v)]);
    }
    // The native path helper is solid; use its SVG line shape for each dashable trace.
    const d = pts.map(([xx, yy], i) => (i ? 'L' : 'M') + n(xx) + ' ' + n(yy)).join(' ');
    out.push('<path d="' + d + '" fill="none" stroke="#111" stroke-width="2"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + '/>');
  }
  out.push(text(20, 125, 'Relative signal', {
    rotate: -90,
    size: 12
  }));
  for (const [name, at] of [['Albumin', .12], ['α1', .30], ['α2', .41], ['β', .55], ['γ', .80]]) out.push(text(x(at), 226, name, {
    size: 12
  }));
  out.push(line(109, 252, 141, 252, {
    w: 2
  }), text(147, 256, 'Patient', {
    anchor: 'start',
    size: 12
  }), line(226, 252, 258, 252, {
    w: 2,
    dash: '6 4'
  }), text(264, 256, 'Reference', {
    anchor: 'start',
    size: 12
  }));
  return doc(434, 274, out);
}
function fingertipResponse1124() {
  const out = [],
    x = s => 114 + 75 * s;
  out.push(text(253, 22, 'Response to stationary indentation', {
    bold: true,
    size: 15
  }), text(100, 68, 'Indentation', {
    anchor: 'end',
    size: 12
  }));
  out.push(path([[x(0), 82], [x(1), 82], [x(1), 48], [x(3), 48], [x(3), 82], [x(4), 82]], {
    w: 2
  }));
  out.push(text(100, 142, 'Afferent impulses', {
    anchor: 'end',
    size: 12
  }), line(x(0), 150, x(4), 150, {
    w: 1
  }));
  const spikes = [1.01, 1.05, 1.10, 1.16, 1.24, 1.33, 1.42, 1.55, 1.69, 1.79, 1.93, 2.04, 2.18, 2.32, 2.44, 2.59, 2.72, 2.85, 2.97];
  for (const t of spikes) out.push(line(x(t), 150, x(t), 125, {
    w: 1.5
  }));
  out.push(line(x(0), 177, x(4), 177, {
    w: 1
  }));
  for (let i = 0; i <= 4; i++) out.push(line(x(i), 177, x(i), 182), text(x(i), 197, String(i), {
    size: 11
  }));
  out.push(text(262, 220, 'Time (s)', {
    size: 12
  }));
  return doc(447, 237, out);
}

function segmentFilling1124() {
  const a = [],
    x = v => 75 + 74 * v,
    y = p => 222 - (p - 70) * 3.05;
  a.push(line(75, 31, 75, 222), line(75, 222, 399, 222));
  for (const v of [0, 1, 2, 3, 4]) a.push(line(x(v), 222, x(v), 227), text(x(v), 244, String(v), {
    size: 12
  }));
  for (const p of [70, 80, 90, 100, 110, 120, 130]) a.push(line(70, y(p), 75, y(p)), text(65, y(p) + 4, String(p), {
    anchor: 'end',
    size: 12
  }));
  a.push(text(234, 265, 'Added volume (mL)', {
    size: 14
  }), text(19, 125, 'Pressure (mm Hg)', {
    rotate: -90,
    size: 13
  }));
  const samples = [0, 1, 2, 3, 4];
  for (const [name, slope, dash] of [['X', 5, ''], ['Y', 10, '6 4']]) {
    a.push(path(samples.map(v => [x(v), y(80 + slope * v)]), {
      w: 2.2,
      dash
    }));
    for (const v of samples) a.push(name === 'X' ? circle(x(v), y(80 + slope * v), 3.2, {
      fill: '#222',
      w: 1
    }) : rect(x(v) - 3.5, y(80 + slope * v) - 3.5, 7, 7, {
      fill: '#fff',
      w: 1.7
    }));
    a.push(text(386, y(80 + slope * 4) + 4, name, {
      size: 13
    }));
  }
  return doc(417, 283, a);
}
function breathPressures1124() {
  const a = [],
    x = t => 71 + 131 * t,
    y = p => 218 - 4.05 * p,
    base = y(5),
    peak = x(1.1),
    settle = x(1.16),
    end = x(1.72);
  a.push(line(71, 47, 71, 218), line(71, 218, 430, 218));
  for (const p of [0, 5, 10, 15, 20, 25, 30, 35, 40]) a.push(line(67, y(p), 71, y(p)), text(62, y(p) + 4, String(p), {
    anchor: 'end',
    size: 12
  }));
  for (const t of [0, 0.5, 1, 1.5, 2, 2.5]) a.push(line(x(t), 218, x(t), 222), text(x(t), 237, String(t), {
    size: 12
  }));
  a.push(text(235, 259, 'Time (s)', {
    size: 14
  }), text(17, 132, 'Airway pressure (cm H₂O)', {
    rotate: -90,
    size: 12
  }));
  a.push(line(103, 20, 130, 20, {
    w: 2
  }), text(138, 24, 'Initial', {
    anchor: 'start',
    size: 12
  }), line(205, 20, 232, 20, {
    w: 2,
    dash: '7 4'
  }), text(240, 24, 'Later', {
    anchor: 'start',
    size: 12
  }));
  const wave = (initial, high) => [[x(0), base], [x(.1), base], [x(.1), y(initial)], [peak, y(high)], [settle, y(18)], [end, y(18)], [end + 2, base], [x(2.65), base]];
  a.push(path(wave(11, 24), {
    w: 2.1
  }), path(wave(23, 36), {
    w: 2.1,
    dash: '7 4'
  }));
  a.push(line(peak, 52, peak, 161, {
    w: 0.8,
    stroke: '#aaa',
    dash: '2 3'
  }), line(end, 52, end, 161, {
    w: 0.8,
    stroke: '#aaa',
    dash: '2 3'
  }), text((peak + end) / 2, 45, 'No-flow hold', {
    size: 11
  }));
  return doc(448, 276, a);
}

function flankSection1124() {
  const fascia = 'M79 145Q97 101 159 92Q228 80 298 116Q334 138 333 158Q312 194 242 206Q148 224 92 182Q74 169 79 145Z';
  const kidney = 'M139 137Q148 112 183 108Q213 104 235 116Q243 120 250 124Q253 130 241 134Q227 138 226 145Q230 154 243 157Q250 162 240 171Q216 188 185 186Q150 183 140 162Q134 150 139 137Z';
  return '<svg xmlns="http://www.w3.org/2000/svg" width="433" height="294" viewBox="0 0 433 294" role="img" aria-label="Collection lies external to the kidney capsule, inside the surrounding renal fascia."><rect width="433" height="294" fill="white"/><g font-family="Arial,sans-serif" fill="#263944"><text x="216" y="24" text-anchor="middle" font-size="16" font-weight="bold">Right renal region, axial section</text><text x="214" y="48" font-size="12" text-anchor="middle">Anterior</text><path d="M39 144Q70 57 197 59Q323 64 387 139Q417 184 346 224Q197 281 73 220Q24 193 39 144Z" fill="#eadfd4" stroke="#b8aaa0"/><path d="' + fascia + '" fill="#e9d7a9" stroke="#586d75" stroke-width="2.5"/><path d="' + kidney + '" stroke="#865f5c" fill="#cb9a8e" stroke-width="2.2"/><path d="M102 132Q110 114 137 108Q116 135 121 151Q126 175 151 191Q116 185 105 168Q95 151 102 132Z" fill="#615570" stroke="#4d415c"/><path d="M65 108L105 127" stroke="#3d4652"/><text x="36" y="103" font-size="12">Collection</text><path d="M304 82L288 112" stroke="#3d4652"/><text x="289" y="77" font-size="12">Renal fascia</text><path d="M313 204L235 173" stroke="#3d4652"/><text x="316" y="209" font-size="12">Renal capsule</text><text x="185" y="152" text-anchor="middle" font-size="12">Kidney</text><text x="215" y="271" text-anchor="middle" font-size="12">Posterior</text></g></svg>';
}
function reconstructedGut1124() {
  const label = (x, y, i) => '<circle cx="' + x + '" cy="' + y + '" r="11" fill="white" stroke="#344d58" stroke-width="1.4"/><text x="' + x + '" y="' + (y + 4) + '" text-anchor="middle" font-size="12" font-weight="bold">' + i + '</text>';
  const food = 'M108 43V73Q106 81 119 97Q132 109 135 126C135 155 205 144 208 182L220 206';
  const bile = 'M237 100C261 108 267 119 263 134C259 153 276 164 259 177Q240 188 220 206';
  const common = 'M220 206Q206 223 216 252';
  return '<svg xmlns="http://www.w3.org/2000/svg" width="410" height="292" viewBox="0 0 410 292" role="img" aria-label="Site 1 in gastric pouch drains to site 2. Excluded stomach drains past pancreatic juice entry at site 3 and then site 4. Both limbs meet before site 5."><rect width="410" height="292" fill="white"/><g font-family="Arial,sans-serif" fill="#243a44"><text x="205" y="25" text-anchor="middle" font-weight="bold" font-size="16">Reconstructed upper digestive tract</text><path d="M137 68Q160 57 179 69Q189 74 202 78Q223 79 235 95Q242 113 226 117Q210 123 196 113Q185 102 175 107Q154 115 143 95Q135 82 137 68Z" fill="#ebc6b1" stroke="#a77d6a" stroke-width="2"/><path d="' + food + '" fill="none" stroke="#ac8271" stroke-width="21" stroke-linecap="round"/><path d="' + food + '" fill="none" stroke="#f7d2b9" stroke-width="17" stroke-linecap="round"/><path d="' + bile + '" fill="none" stroke="#aa8970" stroke-width="17" stroke-linecap="round"/><path d="' + bile + '" fill="none" stroke="#ebceaa" stroke-width="13" stroke-linecap="round"/><path d="' + common + '" fill="none" stroke="#a18471" stroke-width="19" stroke-linecap="round"/><path d="' + common + '" fill="none" stroke="#efd1b9" stroke-width="15" stroke-linecap="round"/><path d="M339 111L280 135l7 -8m-7 8 11 1" fill="none" stroke="#3f5566" stroke-width="1.6"/><g font-size="12"><text x="39" y="55">Esophagus</text><text x="156" y="54">Excluded stomach</text><text x="292" y="89">Pancreatic</text><text x="292" y="104">secretion</text><text x="221" y="277" text-anchor="middle">Distal small intestine</text></g>' + label(115, 87, 1) + label(151, 141, 2) + label(263, 135, 3) + label(255, 179, 4) + label(213, 232, 5) + '</g></svg>';
}

function segmentTransmission1124() {
  const row = (label, y, c, d, yes) => {
    const first = c === 3 ? '#a5bccf' : '#d1b79b',
      last = d === 3 ? '#9bb6ca' : '#d1b79b';
    return '<text x="19" y="' + (y + 5) + '">' + label + '</text><path d="M144 ' + (y - 9) + 'H190L199 ' + (y - 3) + 'L208 ' + (y - 9) + 'H247V' + (y + 9) + 'H208L199 ' + (y + 3) + 'L190 ' + (y + 9) + 'H144Z" fill="' + first + '" stroke="#4e6268"/><rect x="247" y="' + (y - 9) + '" width="61" height="18" fill="' + last + '" stroke="#4e6268"/><text font-size="11" x="276" y="' + (y + 4) + '" text-anchor="middle">distal ' + d + '</text><text x="365" y="' + (y + 5) + '" text-anchor="middle">' + (yes ? 'Yes' : 'No') + '</text>';
  };
  return '<svg xmlns="http://www.w3.org/2000/svg" width="421" height="265" viewBox="0 0 421 265" role="img" aria-label="Derivative 3 with distal 7 and normal 7 with distal 7 were transmitted. Normal 3 and derivative 7 with distal 3 were not transmitted."><rect width="421" height="265" fill="white"/><g fill="#253c47" font-family="Arial,sans-serif" font-size="13"><text x="210" y="26" text-anchor="middle" font-weight="bold" font-size="16">Paternal chromosome segments</text><text x="19" y="57" font-weight="bold">Chromosome</text><text x="360" y="57" text-anchor="middle" font-weight="bold">Transmitted?</text><path d="M17 65H400" stroke="#adbdc4"/>' + row('Normal 3', 87, 3, 3, false) + row('Derivative 3', 123, 3, 7, true) + row('Normal 7', 159, 7, 7, true) + row('Derivative 7', 195, 7, 3, false) + '<text x="19" y="235" font-size="12">Constriction = centromere. Terminal rectangles are distal segments.</text></g></svg>';
}

function antibodyBinding1164() {
  const x = v => 72 + (v + 1) * 53,
    y = v => 213 - 1.56 * v;
  const ticks = [-1, 0, 1, 2, 3, 4].map(k => '<path d="M' + x(k) + ' 213v5" stroke="#344e59"/><text x="' + x(k) + '" y="235" text-anchor="middle">' + 10 ** k + '</text>').join('');
  const horiz = [0, 25, 50, 75, 100].map(v => '<path d="M72 ' + y(v) + 'H338" stroke="#d8e1e5"/><text x="62" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
  const line = (kd, dash) => {
    const d = Array.from({
      length: 101
    }, (_, j) => {
      const l = -1 + j / 20,
        c = 10 ** l;
      return (j ? 'L' : 'M') + x(l).toFixed(2) + ' ' + y(100 * c / (c + kd)).toFixed(2);
    }).join(' ');
    return '<path d="' + d + '" fill="none" stroke="' + (dash ? '#314f64' : '#82664f') + '" stroke-width="2.8" ' + (dash ? 'stroke-dasharray="6 4"' : '') + '/>';
  };
  return '<svg xmlns="http://www.w3.org/2000/svg" width="405" height="298" viewBox="0 0 405 298" role="img" aria-label="At 50 percent occupancy free antigen is 100 nM for the early fragments and 10 nM after boosting."><rect width="405" height="298" fill="white"/><g font-family="Arial,sans-serif" fill="#273c46" font-size="13"><text x="200" y="24" text-anchor="middle" font-weight="bold" font-size="16">Antigen binding by antibody fragments</text>' + horiz + ticks + '<path d="M72 52V213H338" fill="none" stroke="#354d58"/>' + line(100, true) + line(10, false) + '<text x="205" y="257" text-anchor="middle">Free antigen (nM, logarithmic scale)</text><text x="20" y="134" text-anchor="middle" transform="rotate(-90 20 134)">Binding sites occupied (%)</text><path d="M71 279h33" stroke="#314f64" stroke-width="2.8" stroke-dasharray="6 4"/><text x="111" y="283">Early sample</text><path d="M212 279h33" stroke="#82664f" stroke-width="2.8"/><text x="252" y="283">After booster</text></g></svg>';
}
function cerebellarSection1164() {
  const half = 'M189 87C177 68 134 52 98 64C67 73 39 101 43 136C47 170 74 190 111 195C141 200 170 193 190 181Z';
  const lines = ['M51 104Q100 86 170 99', 'M45 117Q100 99 178 113', 'M46 131Q105 113 179 127', 'M51 146Q111 131 179 143', 'M60 160Q107 150 177 158', 'M75 174Q131 168 171 174', 'M94 185Q126 183 154 185'].map(d => '<path d="' + d + '" fill="none" stroke="#a08b79" stroke-width="1.5"/>').join('');
  const side = '<path d="' + half + '" fill="#d9c6b6" stroke="#826c5d" stroke-width="2"/>' + lines;
  return '<svg xmlns="http://www.w3.org/2000/svg" width="390" height="249" viewBox="0 0 390 249" role="img" aria-label="Posterior view showing an isolated lateral focus in the patient’s right cerebellar hemisphere."><rect width="390" height="249" fill="white"/><g font-family="Arial,sans-serif" fill="#273b46"><text x="195" y="23" text-anchor="middle" font-size="16" font-weight="bold">Cerebellum, posterior view</text><text x="78" y="47" text-anchor="middle" font-size="12">Patient’s left</text><text x="312" y="47" text-anchor="middle" font-size="12">Patient’s right</text>' + side + '<g transform="translate(390 0) scale(-1 1)">' + side + '</g><path d="M183 88Q195 73 207 88Q219 108 210 137Q203 158 209 181Q196 199 181 180Q186 159 179 138Q171 107 183 88Z" fill="#c7b1a3" stroke="#8c7767"/>' + [99, 112, 125, 138, 151, 164, 177].map(y => '<path d="M183 ' + y + 'q12 5 23 0" fill="none" stroke="#a18b79"/>').join('') + '<ellipse cx="291" cy="138" rx="14" ry="11" fill="#5b566e" stroke="#463f56" stroke-width="1.5"/><rect x="106" y="218" width="15" height="12" fill="#5b566e"/><text x="128" y="229" font-size="12">Area of restricted diffusion</text></g></svg>';
}

function arterialSections1164() {
  const a = [];
  for (const [cx, id, r, t] of [[88, 'A', 8, .4], [239, 'B', 12, .8], [390, 'C', 10, .4]]) {
    const factor = 3.5,
      cy = 96;
    a.push(text(cx, 27, id, {
      size: 15,
      weight: 'bold'
    }), circle(cx, cy, (r + t) * factor, {
      fill: '#444',
      w: 1
    }), circle(cx, cy, r * factor, {
      fill: '#fff',
      w: 1
    }));
    a.push(line(cx, cy, cx + r * factor, cy, {
      w: 1.3
    }), path([[cx + r * factor - 6, cy - 3], [cx + r * factor, cy], [cx + r * factor - 6, cy + 3]], {
      w: 1
    }), circle(cx, cy, 1.4, {
      fill: '#222',
      w: 1
    }));
    a.push(text(cx, 162, 'Radius ' + r + ' mm', {
      size: 12
    }), text(cx, 180, 'Wall ' + t.toFixed(1) + ' mm', {
      size: 12
    }));
  }
  return doc(478, 196, a);
}

function chamberExchange1164() {
  const y = v => 221 - v * .58;
  const gr = [0, 50, 100, 150, 200, 250, 300].map(v => '<path d="M70 ' + y(v) + 'H379" stroke="#dce2e5"/><text x="59" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
  const bars = [[100, 250, '#446b7d'], [144, 245, '#bdccd2'], [245, 250, '#446b7d'], [289, 180, '#bdccd2']].map(([x, v, c]) => '<rect x="' + x + '" y="' + y(v) + '" width="36" height="' + (221 - y(v)) + '" fill="' + c + '" stroke="#38515c"/><text x="' + (x + 18) + '" y="' + (y(v) - 6) + '" text-anchor="middle">' + v + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="416" height="296" viewBox="0 0 416 296" role="img" aria-label="Period 1 oxygen 250 and carbon dioxide 245. Period 2 oxygen 250 and carbon dioxide 180, all mL/min."><rect width="416" height="296" fill="white"/><g font-family="Arial,sans-serif" fill="#263d47" font-size="13"><text x="208" y="24" font-size="16" text-anchor="middle" font-weight="bold">Nonprotein gas exchange at rest</text>' + gr + bars + '<path d="M70 47V221H379" stroke="#3d5560" fill="none"/><text x="140" y="242" text-anchor="middle">Period 1</text><text x="284" y="242" text-anchor="middle">Period 2</text><text transform="rotate(-90 19 136)" x="19" y="136" text-anchor="middle">Gas flow (mL/min)</text><rect x="73" y="263" width="14" height="12" fill="#446b7d"/><text x="93" y="274">O₂ consumed</text><rect x="223" y="263" width="14" height="12" fill="#bdccd2" stroke="#38515c"/><text x="244" y="274">CO₂ produced</text></g></svg>';
}
function pelvicSupport1164() {
  const backwall = 'M253 99Q262 130 244 165Q236 190 219 209L207 217';
  return '<svg xmlns="http://www.w3.org/2000/svg" width="420" height="292" viewBox="0 0 420 292" role="img" aria-label="The bladder base bulges down into the vaginal lumen toward its opening. Cervix is above the bulge and rectum stays behind the vagina."><rect width="420" height="292" fill="white"/><g fill="#273d47" font-family="Arial,sans-serif" font-size="13"><text x="210" y="24" text-anchor="middle" font-weight="bold" font-size="16">Pelvis during straining, sagittal view</text><text x="38" y="50">Front</text><text x="338" y="50">Back</text><path d="M88 145Q81 125 92 112Q103 101 109 114L119 148Q119 163 105 167Q94 167 88 145Z" stroke="#938371" fill="#e0d7c9"/><path d="M231 105Q215 93 199 83Q185 65 198 55Q212 43 231 53Q251 69 253 91L250 108Z" fill="#d6b3b1" stroke="#886a6c" stroke-width="1.5"/><path d="M289 72Q270 96 281 117Q295 139 285 166Q273 193 272 226" stroke="#987d6e" stroke-width="25" fill="none"/><path d="M289 72Q270 96 281 117Q295 139 285 166Q273 193 272 226" stroke="#dfc9b9" stroke-width="21" fill="none"/><path d="M177 106Q151 97 131 111Q111 130 126 147Q129 152 141 155Q155 162 160 180Q167 202 195 205Q210 208 219 193Q230 170 213 159Q194 147 196 130Q198 115 177 106Z" fill="#b3ced9" stroke="#6a8c9b" stroke-width="2"/><path d="M134 150Q128 177 123 205" stroke="#6a8c9b" stroke-width="8" fill="none"/><path d="' + backwall + '" fill="none" stroke="#997781" stroke-width="4"/><path d="M228 102Q215 113 204 125Q196 146 213 156Q235 172 222 196Q216 209 199 211" fill="none" stroke="#997781" stroke-width="4"/><path d="M129 206Q149 220 181 218L192 216M205 218Q224 229 265 226" stroke="#a18c85" stroke-width="3" fill="none"/><text x="161" y="133" text-anchor="middle">Bladder</text><text x="306" y="144">Rectum</text><path d="M302 141L294 137" fill="none" stroke="#54636a"/><text x="294" y="84">Cervix</text><path d="M289 82L249 102" stroke="#54636a"/><text x="207" y="260" text-anchor="middle">Vaginal opening</text><path d="M206 244L201 221" stroke="#54636a"/></g></svg>';
}

function plasmaTime1204() {
  const b = [],
    x = t => 65 + t * 39,
    y = v => 190 - v * 128;
  b.push(text(237, 19, 'Clot formation and dissolution', {
    size: 15,
    bold: true
  }), line(65, 44, 65, 190), line(65, 190, 410, 190));
  for (const t of [0, 2, 4, 6, 8]) b.push(line(x(t), 190, x(t), 195), text(x(t), 210, String(t), {
    size: 11
  }));
  for (const v of [0, .5, 1]) b.push(line(60, y(v), 65, y(v)), text(54, y(v) + 4, String(v), {
    size: 11,
    anchor: 'end'
  }));
  b.push(text(15, 118, 'Optical density', {
    rotate: -90,
    size: 12
  }), text(235, 230, 'Time (min)', {
    size: 12
  }), line(x(4), 52, x(4), 187, {
    dash: '2 4',
    w: 1
  }), text(x(4), 43, 'Activator added', {
    size: 12
  }));
  for (const drug of [true, false]) {
    const points = [];
    for (let j = 0; j <= 86; j++) {
      const t = j / 10,
        formed = Math.min(1, Math.max(0, (t - .4) / 1.9));
      const v = t < 4 ? .04 + .94 * formed * formed * (3 - 2 * formed) : .04 + .94 * Math.exp(-(drug ? .021 : .72) * (t - 4));
      points.push([x(t), y(v)]);
    }
    const d = points.map(([a, c], i) => (i ? 'L' : 'M') + n(a) + ' ' + n(c)).join(' ');
    b.push('<path d="' + d + '" fill="none" stroke="#111" stroke-width="2.2"' + (drug ? '' : ' stroke-dasharray="6 4"') + '/>');
  }
  b.push(line(110, 248, 140, 248, {
    w: 2
  }), text(147, 252, 'Drug', {
    anchor: 'start',
    size: 12
  }), line(237, 248, 267, 248, {
    w: 2,
    dash: '6 4'
  }), text(274, 252, 'Vehicle', {
    anchor: 'start',
    size: 12
  }));
  return doc(438, 266, b);
}

function repolarizationIntervals1204() {
  const b = [],
    x = t => 122 + t * .64;
  b.push(text(239, 20, 'Electrocardiographic intervals', {
    bold: true,
    size: 15
  }));
  for (const [y, end, rr, which] of [[98, 400, '1.00', 1], [196, 360, '0.64', 2]]) {
    b.push(text(97, y - 17, 'Recording ' + which, {
      size: 12,
      bold: true,
      anchor: 'end'
    }), text(97, y + 1, 'RR = ' + rr + ' s', {
      size: 12,
      anchor: 'end'
    }));
    for (let t = 0; t <= 440; t += 40) b.push(line(x(t), y - 45, x(t), y + 20, {
      w: .6,
      stroke: '#ccc'
    }));
    b.push(path([[-20, 0], [0, 0], [7, 4], [15, -35], [25, 12], [34, 0], [end - 157, 0], [end - 129, -2], [end - 104, -9], [end - 83, -18], [end - 67, -22], [end - 50, -18], [end - 30, -9], [end - 12, -2], [end, 0], [440, 0]].map(([t, dy]) => [x(t), y + dy]), {
      w: 2
    }));
    b.push(line(x(0), y + 20, x(440), y + 20, {
      w: 1
    }));
    for (const t of [0, 80, 160, 240, 320, 400]) b.push(line(x(t), y + 20, x(t), y + 24), text(x(t), y + 37, String(t), {
      size: 10
    }));
  }
  b.push(text(260, 256, 'Time from QRS onset (ms)', {
    size: 12
  }));
  return doc(444, 275, b);
}
function atrialPressure1204() {
  const b = [],
    x = t => 67 + 360 * t,
    y = p => 194 - 3.7 * p;
  b.push(text(247, 19, 'Left atrial pressure', {
    size: 15,
    bold: true
  }), rect(x(.25), 37, x(.64) - x(.25), 157, {
    fill: '#eee',
    stroke: 'none',
    w: 0
  }), text(x(.445), 52, 'Ventricular systole', {
    size: 11
  }));
  b.push(line(x(0), 37, x(0), 194), line(x(0), 194, x(1), 194), text(18, 121, 'Pressure (mm Hg)', {
    rotate: -90,
    size: 12
  }));
  for (let p = 0; p <= 40; p += 10) b.push(line(62, y(p), 67, y(p)), text(55, y(p) + 4, String(p), {
    size: 11,
    anchor: 'end'
  }));
  for (const later of [false, true]) {
    const vals = later ? [[0, 10], [.08, 10], [.14, 13], [.2, 10], [.25, 11], [.31, 12], [.43, 18], [.53, 26], [.625, 35], [.65, 32], [.70, 19], [.75, 12], [.81, 10], [1, 10]] : [[0, 7], [.08, 7], [.14, 11], [.2, 8], [.25, 9], [.30, 10], [.38, 7], [.46, 7.5], [.55, 9], [.635, 11], [.69, 8], [.77, 7], [1, 7]];
    const d = vals.map(([t, p], i) => (i ? 'L' : 'M') + n(x(t)) + ' ' + n(y(p))).join(' ');
    b.push('<path d="' + d + '" fill="none" stroke="#111" stroke-width="2"' + (later ? '' : ' stroke-dasharray="6 4"') + '/>');
  }
  b.push(text(246, 217, 'Time through one cardiac cycle', {
    size: 12
  }), line(111, 237, 139, 237, {
    dash: '6 4',
    w: 2
  }), text(146, 242, 'Before', {
    anchor: 'start',
    size: 12
  }), line(248, 237, 276, 237, {
    w: 2
  }), text(283, 242, 'After', {
    anchor: 'start',
    size: 12
  }));
  return doc(455, 260, b);
}

function conditionedSoleus1244() {
  const b = [text(228, 20, 'Soleus electromyogram', {
      bold: true,
      size: 15
    })],
    x = t => 120 + 5.1 * t;
  for (const [row, title, scale] of [[76, 'Test alone', 1], [166, 'Conditioned', .23]]) {
    b.push(text(102, row + 4, title, {
      anchor: 'end',
      size: 12
    }), line(x(0), row, x(55), row, {
      w: .8,
      stroke: '#999'
    }));
    const pts = [];
    for (let i = 0; i <= 550; i++) {
      const t = i / 10,
        g = (m, s) => Math.exp(-((t - m) ** 2) / (2 * s * s)),
        v = 17 * g(6.7, .57) - 25 * g(8.0, .68) + 12 * g(9.7, .95) + scale * (21 * g(31.4, .82) - 30 * g(33.2, 1.03) + 11 * g(35.3, 1));
      pts.push([x(t), row - v]);
    }
    b.push(path(pts, {
      w: 1.7
    }));
  }
  b.push(line(x(0), 211, x(55), 211));
  for (let t = 0; t <= 50; t += 10) b.push(line(x(t), 211, x(t), 216), text(x(t), 230, String(t), {
    size: 11
  }));
  b.push(text(256, 251, 'Time after test pulse (ms)', {
    size: 12
  }));
  return doc(429, 270, b);
}

function loadedMuscle1244() {
  const b = [text(250, 20, 'Muscle response to applied load', {
      size: 15,
      bold: true
    })],
    x = t => 138 + t * 47;
  b.push(rect(x(2), 47, x(4) - x(2), 140, {
    fill: '#ededed',
    stroke: 'none',
    w: 0
  }), text(x(3), 40, 'Marked interval', {
    size: 12
  }));
  for (const [y, title, vals] of [[90, 'Muscle length', [[0, 0], [2, 0], [4, 23], [5.8, 23]]], [169, 'Tendon force', [[0, 0], [1.98, 0], [2.06, 21], [2.3, 29], [4, 29], [4.07, 8], [4.4, 5], [5.8, 5]]]]) {
    b.push(text(109, y + 3, title, {
      anchor: 'end',
      size: 12
    }), line(128, y + 8, 128, y - 23, {
      w: 1
    }), path(vals.map(([t, h]) => [x(t), y - h]), {
      w: 2
    }));
    b.push(path([[124, y - 17], [128, y - 23], [132, y - 17]], {
      w: 1
    }));
  }
  b.push(line(x(0), 199, x(5.8), 199));
  for (let t = 0; t < 6; t++) b.push(line(x(t), 199, x(t), 203), text(x(t), 218, String(t), {
    size: 11
  }));
  b.push(text(273, 239, 'Time (s)', {
    size: 12
  }));
  return doc(435, 257, b);
}
function jetVelocity1244() {
  const b = [text(223, 19, 'Aortic ejection jet', {
      size: 15,
      bold: true
    })],
    x = t => 65 + t * .9,
    y = v => 187 - 32 * v;
  b.push(line(65, 35, 65, 187), line(65, 187, 408, 187), text(18, 110, 'Velocity (m/s)', {
    rotate: -90,
    size: 12
  }));
  for (let v = 0; v <= 4; v++) b.push(line(60, y(v), 408, y(v), {
    w: .6,
    stroke: '#ccc'
  }), text(53, y(v) + 4, String(v), {
    anchor: 'end',
    size: 11
  }));
  for (let t = 0; t <= 350; t += 50) b.push(line(x(t), 187, x(t), 192), text(x(t), 207, String(t), {
    size: 11
  }));
  const sample = t => {
    if (t < 20 || t > 320) return 0;
    if (t < 175) return 4 * Math.sin((t - 20) / 155 * Math.PI / 2);
    return 4 * Math.cos((t - 175) / 145 * Math.PI / 2);
  };
  const pts = [];
  for (let t = 0; t <= 370; t += 1) {
    pts.push([x(t), y(sample(t))]);
  }
  b.push(path(pts, {
    w: 2
  }));
  for (let t = 23; t < 320; t += 5) b.push(line(x(t), y(0), x(t), y(sample(t) * (.75 + .13 * (1 + Math.sin(t * 1.97)) * .5)), {
    w: 1,
    stroke: '#888'
  }));
  b.push(text(239, 228, 'Time (ms)', {
    size: 12
  }));
  return doc(434, 245, b);
}

function workdayPeakFlow1244() {
  const xs = [85, 125, 165, 205, 245, 285, 325, 365, 405, 445],
    mor = [515, 520, 510, 515, 520, 515, 520, 515, 510, 520],
    eve = [405, 400, 410, 508, 520, 510, 515, 406, 395, 405],
    y = v => 205 - (v - 350) * .70;
  const line = a => a.map((v, i) => (i ? 'L' : 'M') + xs[i] + ' ' + y(v).toFixed(1)).join(' ');
  const grid = [350, 400, 450, 500, 550].map(v => '<path d="M60 ' + y(v) + 'h405" stroke="#d9e0e4"/><text x="52" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
  const days = xs.map((v, i) => '<text x="' + v + '" y="224" text-anchor="middle">' + (i + 1) + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="494" height="305" viewBox="0 0 494 305" role="img" aria-label="Morning peak flows remain about 510–520 liters per minute. Evening values fall to around 400 on days 1–3 and 8–10 at work, but remain around 510–520 on days 4–7 away."><rect width="494" height="305" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#243c49"><text x="247" y="23" text-anchor="middle" font-size="17" font-weight="bold">Peak expiratory flow diary</text><text x="60" y="45">Flow (L/min)</text><rect x="65" y="60" width="120" height="145" fill="#edf2f5"/><rect x="345" y="60" width="120" height="145" fill="#edf2f5"/>' + grid + '<path d="M60 65v140h405" stroke="#61747d" fill="none"/><path d="' + line(mor) + '" stroke="#486a83" fill="none" stroke-width="2.5" stroke-dasharray="6 4"/><path d="' + line(eve) + '" stroke="#a4663b" fill="none" stroke-width="2.8"/>' + days + '<text x="125" y="242" text-anchor="middle">At work</text><text x="265" y="242" text-anchor="middle">Away from work</text><text x="405" y="242" text-anchor="middle">At work</text><path d="M90 274h26" stroke="#486a83" stroke-width="2.5" stroke-dasharray="6 4"/><text x="122" y="278">Morning</text><path d="M274 274h26" stroke="#a4663b" stroke-width="2.8"/><text x="306" y="278">Evening</text></g></svg>';
}

function marrowContent1284() {
  const b = [text(226, 19, 'DNA per intact cell', {
      size: 15,
      bold: true
    })],
    x = k => 75 + k * 66,
    y = v => 185 - v * 119;
  b.push(line(55, 48, 55, 185), line(55, 185, 390, 185), text(12, 113, 'Fraction of cells', {
    rotate: -90,
    size: 12
  }));
  for (const v of [0, .25, .50, .75, 1]) b.push(line(51, y(v), 55, y(v)), text(46, y(v) + 4, String(v), {
    size: 10,
    anchor: 'end'
  }));
  for (let k = 0; k < 5; k++) {
    const ref = [1, 0, 0, 0, 0][k],
      prec = [.02, .07, .25, .45, .21][k];
    b.push(rect(x(k), y(ref), 13, 119 * ref, {
      fill: '#555',
      w: .7
    }), rect(x(k) + 15, y(prec), 13, 119 * prec, {
      fill: '#fff',
      w: 1
    }), text(x(k) + 14, 204, String(2 ** (k + 1)) + 'N', {
      size: 12
    }));
  }
  b.push(rect(71, 222, 12, 12, {
    fill: '#555',
    w: .7
  }), text(90, 232, 'Neutrophils', {
    size: 12,
    anchor: 'start'
  }), rect(226, 222, 12, 12, {
    fill: '#fff',
    w: 1
  }), text(245, 232, 'Precursors', {
    size: 12,
    anchor: 'start'
  }));
  return doc(425, 250, b);
}
function horizontalGaze1284() {
  const b = [text(241, 20, 'Horizontal eye position', {
      size: 15,
      bold: true
    })],
    x = t => 139 + 43 * t;
  for (const [i, title] of ['Target', 'Left eye', 'Right eye'].entries()) {
    const yy = 68 + i * 67,
      pts = [[0, 0], [1, 0], [1.05, 1], [2.6, 1], [2.65, 0], [3.5, 0], [3.55, -1], [5.15, -1], [5.2, 0], [6.2, 0]];
    const linepts = pts.map(([t, v]) => [x(t + (i && t > 0 ? .13 : 0)), yy - 18 * (i && v < 0 ? 0 : v)]);
    b.push(text(74, yy + 4, title, {
      anchor: 'end',
      size: 12
    }), text(124, yy - 15, 'R', {
      size: 10
    }), text(124, yy + 21, 'L', {
      size: 10
    }), line(x(0), yy, x(6.4), yy, {
      w: .7,
      stroke: '#aaa',
      dash: '2 3'
    }), path(linepts, {
      w: 2
    }));
  }
  b.push(line(x(0), 237, x(6.4), 237), text(274, 258, 'Time →', {
    size: 12
  }));
  return doc(440, 274, b);
}

function enzymeActivity1284() {
  const rows = [['Normal + normal', 100], ['Normal + empty', 51], ['Normal + variant', 13], ['Variant + empty', 2]];
  const bars = rows.map(([s, v], i) => {
    const y = 66 + i * 38;
    return '<text x="126" y="' + (y + 13) + '" text-anchor="end">' + s + '</text><rect x="136" y="' + y + '" width="' + 2.25 * v + '" height="19" fill="#4e7488"/><text x="' + (143 + 2.25 * v) + '" y="' + (y + 14) + '">' + v + '</text>';
  }).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="430" height="257" viewBox="0 0 430 257" role="img" aria-label="Activities as percent of normal: normal/normal 100, normal/empty 51, normal/variant 13, variant/empty 2."><rect width="430" height="257" fill="white"/><g font-family="Arial,sans-serif" font-size="13" fill="#263e4a"><text x="215" y="26" text-anchor="middle" font-size="16" font-weight="bold">Enzyme activity by expressed copies</text><path d="M136 53v147" stroke="#6c808a"/>' + bars + '<text x="215" y="233" text-anchor="middle">Activity (% of normal + normal)</text></g></svg>';
}

function pathwayLysis1324() {
  const b = [text(232, 18, 'Complement-mediated erythrocyte lysis', {
    bold: true,
    size: 15
  })];
  for (const [i, label] of ['Classical assay', 'Alternative assay'].entries()) {
    const x = t => 54 + i * 209 + 148 * t,
      y = v => 171 - 100 * v;
    b.push(text(x(.5), 42, label, {
      size: 12,
      bold: true
    }), line(x(0), 54, x(0), 171), line(x(0), 171, x(1.05), 171));
    for (const v of [0, .5, 1]) b.push(line(x(0) - 4, y(v), x(0), y(v)), text(x(0) - 8, y(v) + 3, String(100 * v), {
      size: 10,
      anchor: 'end'
    }));
    for (let k = 0; k <= 2; k++) b.push(line(x(k / 2), 171, x(k / 2), 175), text(x(k / 2), 189, ['0', '0.5', '1.0'][k], {
      size: 10
    }));
    for (const patient of [false, true]) {
      const pts = [];
      for (let k = 0; k <= 50; k++) {
        const t = k / 50,
          v = patient && i === 0 ? .015 * t : (patient ? .96 : 1) * (1 - Math.exp(-4.4 * t * t));
        pts.push([x(t), y(v)]);
      }
      const d = pts.map(([a, c], j) => (j ? 'L' : 'M') + n(a) + ' ' + n(c)).join(' ');
      b.push('<path d="' + d + '" fill="none" stroke="#111" stroke-width="2"' + (patient ? '' : ' stroke-dasharray="5 4"') + '/>');
    }
  }
  b.push(text(13, 112, 'Lysis (%)', {
    size: 12,
    rotate: -90
  }), text(227, 207, 'Relative serum concentration', {
    size: 12
  }), line(110, 224, 137, 224, {
    w: 2
  }), text(143, 228, 'Patient', {
    anchor: 'start',
    size: 11
  }), line(245, 224, 272, 224, {
    w: 2,
    dash: '5 4'
  }), text(278, 228, 'Control', {
    anchor: 'start',
    size: 11
  }));
  return doc(442, 244, b);
}
function distalMotor1324() {
  const b = [text(226, 20, 'Distal nerve stimulation', {
      size: 15,
      bold: true
    })],
    x = t => 93 + t * 19;
  for (const [i, amp] of [1, .93, .35, .02].entries()) {
    const y = 67 + i * 47;
    b.push(text(71, y + 4, 'Day ' + [1, 3, 6, 9][i], {
      anchor: 'end',
      size: 12
    }), line(x(0), y, x(16), y, {
      w: .6,
      stroke: '#aaa'
    }));
    const pts = [];
    for (let j = 0; j <= 320; j++) {
      const t = j / 20,
        g = (m, s) => Math.exp(-((t - m) ** 2) / (2 * s * s));
      pts.push([x(t), y - amp * (20 * g(4, .6) - 13 * g(5.8, .83) + 3 * g(7.8, 1))]);
    }
    b.push(path(pts, {
      w: 1.8
    }));
  }
  b.push(line(x(0), 233, x(16), 233));
  for (const t of [0, 4, 8, 12, 16]) b.push(line(x(t), 233, x(t), 237), text(x(t), 251, String(t), {
    size: 10
  }));
  b.push(text(243, 270, 'Time after stimulus (ms)', {
    size: 12
  }));
  return doc(429, 285, b);
}

function airwayPressures1324() {
  const b = [text(250, 20, 'Expiratory airway pressures', {
    size: 15,
    bold: true
  })];
  b.push(rect(16, 42, 440, 134, {
    fill: '#f0f0f0',
    stroke: '#777',
    w: 1
  }), text(236, 60, 'Intrathoracic compartment', {
    size: 11
  }));
  b.push('<path d="M 52 88 C 19 61 11 120 44 135 Q 61 138 73 120 L 447 120 L 447 97 L 73 97 Q 59 97 52 88 Z" fill="#fff" stroke="#222" stroke-width="1.8"/>');
  for (const [i, pr] of [29, 24, 20, 16, 8].entries()) {
    const xx = 92 + i * 79;
    b.push(text(xx, 89, String.fromCharCode(65 + i), {
      size: 13,
      bold: true
    }), text(xx, 113, '+' + pr, {
      size: 12
    }));
  }
  b.push(text(50, 154, 'Alveolus', {
    size: 11
  }), text(396, 154, 'Toward mouth →', {
    size: 11
  }), text(240, 196, 'All airway pressures in cm H₂O', {
    size: 12
  }));
  return doc(477, 211, b);
}

function nephronPressures1324() {
  const yy = v => 209 - v * 2.4,
    lines = [[52, 52, '#526c96', 'A'], [23, 33, '#9b5c3b', 'B'], [14, 14, '#567b64', 'C']];
  const ticks = [0, 10, 20, 30, 40, 50, 60].map(x => '<path d="M61 ' + yy(x) + 'h275" stroke="#dce2e6"/><text x="53" y="' + (yy(x) + 4) + '" text-anchor="end">' + x + '</text>').join('');
  const curves = lines.map(([x, y, c, k]) => '<path d="M75 ' + yy(x) + 'L319 ' + yy(y) + '" fill="none" stroke="' + c + '" stroke-width="3"/><text x="329" y="' + (yy(y) + 4) + '">' + k + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="412" height="259" viewBox="0 0 412 259" role="img" aria-label="A stays at 52 mm Hg, B rises from 23 to 33 mm Hg, and C stays at 14 mm Hg from afferent to efferent end."><rect width="412" height="259" fill="white"/><g fill="#263c49" font-family="Arial,sans-serif" font-size="12"><text x="206" y="23" text-anchor="middle" font-size="16" font-weight="bold">Pressures across a glomerular capillary</text><text x="58" y="49">Pressure (mm Hg)</text>' + ticks + curves + '<path d="M61 65v144h273" fill="none" stroke="#697982"/><text x="76" y="235" text-anchor="middle">Afferent end</text><text x="319" y="235" text-anchor="middle">Efferent end</text></g></svg>';
}

function plasmaDisposition1324() {
  const points = [[0, 64], [0.25, 39], [0.5, 26], [1, 15], [2, 11.1], [4, 8.8], [6, 7], [8, 5.5]];
  const xx = t => 63 + 38 * t,
    yy = v => 197 - 32 * Math.log2(v / 2);
  const grid = [2, 4, 8, 16, 32, 64].map(v => '<path d="M63 ' + yy(v) + 'h304" stroke="#dce2e6"/><text x="55" y="' + (yy(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
  const times = [0, 2, 4, 6, 8].map(t => '<path d="M' + xx(t) + ' 197v5" stroke="#64727a"/><text x="' + xx(t) + '" y="218" text-anchor="middle">' + t + '</text>').join('');
  const trace = points.map(([t, v], i) => (i ? 'L' : 'M') + xx(t) + ' ' + yy(v)).join(' ');
  const dots = points.map(([t, v]) => '<circle cx="' + xx(t) + '" cy="' + yy(v) + '" r="3.1" fill="#324e74"/>').join('');
  return '<svg viewBox="0 0 421 249" xmlns="http://www.w3.org/2000/svg" width="421" height="249" role="img" aria-label="Plasma concentration on a logarithmic scale falls steeply from 64 to 15 by hour one, then declines much more slowly to 5.5 by hour eight."><rect width="421" height="249" fill="white"/><g fill="#263947" font-family="Arial,sans-serif" font-size="12"><text x="63" y="20" font-weight="bold">Plasma concentration (mg/L, log scale)</text>' + grid + times + '<path d="M63 37v160h304" stroke="#697982" fill="none"/><path d="' + trace + '" stroke="#324e74" stroke-width="2" fill="none"/>' + dots + '<text x="216" y="238" text-anchor="middle">Hours after injection</text></g></svg>';
}
function proliferation1364() {
  const b = [text(228, 20, 'Naive T-cell proliferation', {
      size: 15,
      bold: true
    })],
    x = i => 113 + i * 111,
    y = v => 173 - v * 113;
  b.push(line(61, 46, 61, 173), line(61, 173, 409, 173), text(15, 115, 'Relative proliferation', {
    rotate: -90,
    size: 12
  }));
  for (const v of [0, .25, .5, .75, 1]) b.push(line(57, y(v), 61, y(v)), text(52, y(v) + 4, String(v), {
    anchor: 'end',
    size: 10
  }));
  for (const [i, v] of [1, .14, .93].entries()) b.push(rect(x(i) - 21, y(v), 42, 173 - y(v), {
    fill: '#808080',
    w: 1.1
  }));
  for (const [i, lines] of [['Peptide', 'alone'], ['Peptide +', 'fusion protein'], ['Peptide + fusion protein', '+ direct CD28 stimulus']].entries()) for (const [j, t] of lines.entries()) b.push(text(x(i), 191 + j * 14, t, {
    size: 10
  }));
  return doc(437, 221, b);
}
function rodVoltage1364() {
  const b = [text(220, 19, 'Rod membrane response', {
      size: 15,
      bold: true
    })],
    x = t => 72 + 1.6 * t,
    y = v => 46 + (-v - 30) * 3.7;
  b.push(line(72, 46, 72, 175), line(72, 175, 400, 175), text(17, 110, 'Membrane potential (mV)', {
    rotate: -90,
    size: 11
  }));
  for (const v of [-30, -40, -50, -60]) b.push(line(67, y(v), 72, y(v)), text(61, y(v) + 4, '−' + -v, {
    anchor: 'end',
    size: 11
  }));
  for (const t of [0, 50, 100, 150, 200]) b.push(line(x(t), 175, x(t), 179), text(x(t), 193, String(t), {
    size: 10
  }));
  const pts = [];
  for (let t = 0; t <= 200; t++) {
    const d = Math.max(0, t - 29),
      v = -40 - 21 * (1 - Math.exp(-d / 11)) * Math.exp(-Math.max(0, d - 24) / 39);
    pts.push([x(t), y(v)]);
  }
  b.push(path(pts, {
    w: 2
  }), line(x(29), 48, x(29), 73, {
    w: 1,
    dash: '3 2'
  }), text(x(29), 41, 'Flash', {
    size: 11
  }), text(236, 212, 'Time (ms)', {
    size: 12
  }));
  return doc(425, 227, b);
}

function alternatingPressure1364() {
  const b = [text(239, 21, 'Simultaneous recordings', {
      size: 15,
      bold: true
    })],
    x = t => 103 + 52 * t,
    bottom = 183;
  b.push(text(84, 66, 'ECG', {
    size: 12,
    anchor: 'end'
  }), text(84, 145, 'Arterial', {
    size: 12,
    anchor: 'end'
  }), text(84, 160, 'pressure', {
    size: 12,
    anchor: 'end'
  }));
  const e = [],
    pr = [];
  for (let j = 0; j <= 640; j++) {
    const t = j / 100,
      ph = t % 1,
      k = Math.floor(t),
      g = (m, s) => Math.exp(-((ph - m) ** 2) / (2 * s * s));
    e.push([x(t), 72 - (3 * g(.14, .035) - 3 * g(.26, .015) + 24 * g(.29, .012) - 6 * g(.32, .018) + 5 * g(.59, .065))]);
    let pulse = 0;
    if (ph >= .35) {
      const d = ph - .35;
      pulse = (1 - Math.exp(-d / .031)) * Math.exp(-d / .19);
    } else {
      const d = ph + .65;
      pulse = (1 - Math.exp(-d / .031)) * Math.exp(-d / .19);
    }
    const amp = (ph >= .35 ? k : k - 1) % 2 === 0 ? 65 : 38;
    pr.push([x(t), bottom - amp * pulse]);
  }
  b.push(path(e, {
    w: 1.5
  }), path(pr, {
    w: 1.9
  }), line(x(0), 206, x(6.4), 206));
  for (let i = 0; i < 7; i++) b.push(line(x(i), 206, x(i), 210), text(x(i), 224, String(i), {
    size: 10
  }));
  b.push(text(265, 245, 'Time (s)', {
    size: 12
  }));
  return doc(453, 260, b);
}
function parallelNetwork1364() {
  const b = [text(237, 19, 'Vascular pathways', {
    size: 15,
    bold: true
  })];
  const block = (xx, yy, w, v) => [rect(xx, yy, w, 28, {
    fill: '#f3f3f3',
    w: 1.5
  }), text(xx + w / 2, yy + 19, v, {
    bold: true,
    size: 13
  })];
  b.push(text(31, 110, 'Inflow', {
    size: 11
  }), line(56, 106, 78, 106), ...block(78, 92, 52, '2'), path([[130, 106], [167, 106], [167, 64], [216, 64]]), path([[167, 106], [167, 151], [216, 151]]), ...block(216, 50, 61, '6'), ...block(216, 137, 61, '12'), path([[277, 64], [330, 64], [330, 106], [371, 106]]), path([[277, 151], [330, 151], [330, 106]]), text(406, 110, 'Outflow', {
    size: 11
  }), text(231, 193, 'Segment resistance (mm Hg·min/L)', {
    size: 12
  }));
  return doc(454, 211, b);
}

function pelvicVeins1364() {
  return '<svg xmlns="http://www.w3.org/2000/svg" width="500" height="298" viewBox="0 0 500 298" role="img" aria-label="The rectal wall plexus connects upward along A to the inferior mesenteric vein. It also connects laterally along B to the internal iliac vein. The upper tributary runs to the portal vein; the iliac vein runs to the inferior vena cava."><rect width="500" height="298" fill="white"/><g font-family="Arial,sans-serif" fill="#253844" font-size="13"><text x="250" y="22" text-anchor="middle" font-size="16" font-weight="bold">Venous connections at the rectum</text><g fill="none" stroke-linecap="round"><path d="M211 246q-29-30-20-80q9-40 2-56M258 246q35-35 21-86q-9-29-2-52" stroke="#bf9b8b" stroke-width="3"/><g stroke="#5c7e9c"><path d="M215 202q-20-25-3-72t-19-42l-59-30" stroke-width="5"/><path d="M218 217q12-28 33-19q33 11 64-19l60-54V62" stroke-width="5"/><path d="M211 186q25-19 39 4l12 20m-47-38q24 13 28 40m-29-18q19 31 42 19" stroke-width="3"/></g></g><text x="39" y="48">Inferior mesenteric vein</text><text x="45" y="67">(to portal vein)</text><text x="320" y="48">Internal iliac vein</text><text x="388" y="91">(to IVC)</text><text x="223" y="140" font-size="19" font-weight="bold">A</text><text x="317" y="197" font-size="19" font-weight="bold">B</text><text x="234" y="268" text-anchor="middle">Rectal wall plexus</text></g></svg>';
}

function transcriptJoined1364() {
  const seg = (x, y, n, c) => '<rect x="' + x + '" y="' + y + '" width="42" height="23" rx="1" fill="' + c + '" stroke="#506476"/><text x="' + (x + 21) + '" y="' + (y + 16) + '" text-anchor="middle">' + n + '</text>';
  const colors = ['#e4ecf1', '#f1deaf', '#dbe5c3', '#e3d4e8'];
  const row = (y, label, nums, mode) => {
    const x = 177,
      gap = mode === 'DNA' ? 17 : 0;
    return '<text x="18" y="' + (y + 16) + '">' + label + '</text>' + nums.map((n, i) => {
      const px = x + i * (42 + gap);
      return (i && gap ? '<path d="M' + (px - gap) + ' ' + (y + 12) + 'h' + gap + '" stroke="#607481" stroke-width="2"/>' : '') + seg(px, y, n, colors[n - 1]);
    }).join('');
  };
  return '<svg viewBox="0 0 467 212" xmlns="http://www.w3.org/2000/svg" width="467" height="212" role="img" aria-label="Genomic DNA in both samples contains exons 1, 2, 3 and 4 separated by introns. Control mature RNA joins 1, 2, 3 and 4 in sequence. Patient mature RNA joins 1, 2 and 4."><rect width="467" height="212" fill="white"/><g font-family="Arial,sans-serif" fill="#243845" font-size="13"><text x="18" y="24" font-size="15" font-weight="bold">Sequences detected in the same cell type</text>' + row(41, 'Genomic DNA, both', [1, 2, 3, 4], 'DNA') + row(87, 'Mature RNA, control', [1, 2, 3, 4]) + row(125, 'Mature RNA, patient', [1, 2, 4]) + '<text x="18" y="182">Numbered blocks are coding exons. Lengths are schematic.</text></g></svg>';
}

function tympanogram1404() {
  const b = [text(220, 19, 'Tympanometry (226-Hz probe)', {
      bold: true,
      size: 14
    })],
    x = v => 208 + v * .73,
    y = v => 166 - v * 41;
  b.push(line(62, 43, 62, 166), line(62, 166, 361, 166), text(15, 105, 'Admittance (mL)', {
    rotate: -90,
    size: 11
  }));
  for (const n of [0, 1, 2, 3]) b.push(line(58, y(n), 62, y(n)), text(52, y(n) + 3, String(n), {
    size: 10,
    anchor: 'end'
  }));
  for (const n of [-200, -100, 0, 100, 200]) b.push(line(x(n), 166, x(n), 169), text(x(n), 182, String(n), {
    size: 10
  }));
  for (const [a, d] of [[2.6, undefined], [.8, '5 4']]) {
    const pts = [];
    for (let n = -200; n <= 200; n += 2) pts.push([x(n), y(.035 + (a - .035) * Math.exp(-((n / 45) ** 2)))]);
    b.push(path(pts, {
      w: 1.8,
      dash: d
    }));
  }
  b.push(text(218, 200, 'Ear canal pressure (daPa)', {
    size: 11
  }), line(274, 42, 298, 42, {
    w: 1.8
  }), text(302, 45, 'Left', {
    size: 10,
    anchor: 'start'
  }), line(274, 56, 298, 56, {
    w: 1.8,
    dash: '5 4'
  }), text(302, 59, 'Right', {
    size: 10,
    anchor: 'start'
  }));
  return doc(390, 213, b);
}

function rectangularCycle1404() {
  const b = [text(218, 18, 'Left ventricular cycle', {
      size: 14,
      bold: true
    })],
    x = v => 68 + v * 1.8,
    y = v => 187 - v * 1.15;
  b.push(line(68, 38, 68, 187), line(68, 187, 353, 187), text(14, 111, 'Pressure (mm Hg)', {
    rotate: -90,
    size: 11
  }));
  for (const n of [0, 10, 50, 110]) b.push(line(65, y(n), 68, y(n)), text(60, y(n) + 3, String(n), {
    size: 10,
    anchor: 'end'
  }));
  for (const n of [0, 50, 90, 130, 150]) b.push(line(x(n), 187, x(n), 191), text(x(n), 204, String(n), {
    size: 10
  }));
  for (const v of [50, 130]) b.push(line(x(v), y(10), x(v), 187, {
    dash: '3 4',
    stroke: '#999',
    w: 0.8
  }));
  for (const p of [10, 110]) b.push(line(68, y(p), x(50), y(p), {
    dash: '3 4',
    stroke: '#999',
    w: 0.8
  }));
  b.push(rect(x(50), y(110), x(130) - x(50), y(10) - y(110), {
    fill: 'none',
    w: 2
  }));
  b.push(path([[x(91), y(110) - 4], [x(87), y(110)], [x(91), y(110) + 4]]), path([[x(87), y(10) - 4], [x(91), y(10)], [x(87), y(10) + 4]]), text(220, 223, 'Volume (mL)', {
    size: 11
  }));
  return doc(387, 236, b);
}

function activeX1404() {
  const bars = [['Unaffected sister', 48], ['Affected sister', 89]];
  const draw = bars.map(([n, v], i) => {
    let y = 64 + i * 55;
    return '<text x="15" y="' + (y + 16) + '">' + n + '</text><rect x="149" y="' + y + '" width="' + v * 2.4 + '" height="26" fill="#667e9c"/><rect x="' + (149 + v * 2.4) + '" y="' + y + '" width="' + (100 - v) * 2.4 + '" height="26" fill="#d4dce3"/><text x="' + (149 + v * 1.2) + '" y="' + (y + 18) + '" fill="white" text-anchor="middle">' + v + '%</text><text x="' + (389 - (100 - v) * 1.2) + '" y="' + (y + 18) + '" text-anchor="middle">' + (100 - v) + '%</text>';
  }).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="421" height="227" viewBox="0 0 421 227" role="img" aria-label="Percent of sampled nuclei with paternal versus maternal X active: unaffected sister 48 versus 52 percent; affected sister 89 versus 11 percent."><rect width="421" height="227" fill="white"/><g fill="#263b48" font-size="13" font-family="Arial,sans-serif"><text x="16" y="26" font-weight="bold" font-size="15">Active X chromosome in individual muscle nuclei</text>' + draw + '<rect x="65" y="182" width="15" height="15" fill="#667e9c"/><text x="88" y="195">Paternal X active</text><rect x="229" y="182" width="15" height="15" fill="#d4dce3"/><text x="252" y="195">Maternal X active</text></g></svg>';
}

function ligandOccupancy1444() {
  const b = [text(227, 21, 'Peptides bound to surface class II', {
      size: 14,
      bold: true
    })],
    x = v => 108 + v * 2.65;
  for (const [name, v, y] of [['Control', 10, 63], ['Experimental', 85, 112]]) {
    b.push(text(98, y + 18, name, {
      size: 11,
      anchor: 'end'
    }), rect(x(0), y, x(v) - x(0), 25, {
      fill: '#555'
    }), rect(x(v), y, x(100) - x(v), 25, {
      fill: '#eee'
    }));
  }
  b.push(line(x(0), 151, x(100), 151));
  for (const t of [0, 25, 50, 75, 100]) b.push(line(x(t), 151, x(t), 155), text(x(t), 167, String(t), {
    size: 10
  }));
  b.push(text(240, 184, 'Percentage of complexes', {
    size: 11
  }), rect(110, 197, 12, 10, {
    fill: '#555',
    w: 1
  }), text(128, 206, 'CLIP', {
    size: 10,
    anchor: 'start'
  }), rect(202, 197, 12, 10, {
    fill: '#eee',
    w: 1
  }), text(220, 206, 'Other peptides', {
    size: 10,
    anchor: 'start'
  }));
  return doc(413, 222, b);
}
function inputResponse1444() {
  const b = [text(218, 18, 'Membrane response to equal current pulses', {
      size: 14,
      bold: true
    })],
    x = t => 67 + t * 3,
    y = v => 149 - (v + 70) * 7;
  b.push(line(67, 57, 67, 150), line(67, 149, 367, 149), text(13, 106, 'Potential (mV)', {
    rotate: -90,
    size: 11
  }));
  for (const v of [-70, -65, -60]) b.push(line(64, y(v), 67, y(v)), text(59, y(v) + 3, String(v), {
    size: 10,
    anchor: 'end'
  }));
  for (const [a, tau, d] of [[10, 6, undefined], [4, 2.4, '4 3']]) {
    const pts = [];
    for (let t = 0; t <= 100; t++) {
      const v = t < 15 ? 0 : t < 75 ? a * (1 - Math.exp(-(t - 15) / tau)) : a * Math.exp(-(t - 75) / tau);
      pts.push([x(t), y(-70 + v)]);
    }
    b.push(path(pts, {
      w: 2,
      dash: d
    }));
  }
  b.push(line(x(15), 164, x(75), 164, {
    w: 3
  }), text(201, 178, 'Injected current on', {
    size: 10
  }), line(76, 191, 101, 191), text(105, 194, 'Baseline', {
    size: 10,
    anchor: 'start'
  }), line(196, 191, 221, 191, {
    dash: '4 3'
  }), text(225, 194, 'Channel activated', {
    size: 10,
    anchor: 'start'
  }));
  return doc(402, 211, b);
}

function recruitment1444() {
  const b = [text(260, 19, 'Motor-unit activity during one voluntary contraction', {
      size: 14,
      bold: true
    })],
    x = t => 93 + 75 * t;
  b.push(text(79, 58, 'Total force', {
    size: 11,
    anchor: 'end'
  }), path([[x(0), 71], [x(2.8), 36], [x(3.3), 36]], {
    w: 2
  }), text(80, 105, 'Unit X', {
    size: 11,
    anchor: 'end'
  }), text(80, 138, 'Unit Y', {
    size: 11,
    anchor: 'end'
  }));
  for (const [y, t, l] of [[103, [.37, .69, .94, 1.17, 1.38, 1.58, 1.77, 1.95, 2.12, 2.29, 2.45, 2.61, 2.77, 2.93, 3.09, 3.25], '8 mN'], [136, [1.74, 2.06, 2.33, 2.58, 2.82, 3.05, 3.27], '35 mN']]) {
    b.push(line(x(0), y, x(3.3), y, {
      w: .8
    }));
    for (const v of t) b.push(line(x(v), y - 10, x(v), y + 6, {
      w: 1.2
    }));
    b.push(text(412, y + 3, l, {
      size: 11
    }));
  }
  b.push(text(414, 69, 'Isolated', {
    size: 10
  }), text(414, 82, 'twitch force', {
    size: 10
  }), line(x(0), 155, x(3.3), 155));
  for (const t of [0, 1, 2, 3]) b.push(line(x(t), 155, x(t), 158), text(x(t), 170, String(t), {
    size: 10
  }));
  b.push(text(217, 187, 'Time (s)', {
    size: 10
  }));
  return doc(477, 201, b);
}
function firstPass1444() {
  const b = [text(239, 19, 'First-pass temperature changes', {
    size: 14,
    bold: true
  })];
  for (const [i, area, tag] of [[0, .60, 'State 1'], [1, .40, 'State 2']]) {
    const x = t => 54 + 205 * i + 15 * t,
      y = v => 145 - 310 * v;
    b.push(line(x(0), 48, x(0), 145), line(x(0), 145, x(10), 145), text(x(5), 41, tag, {
      size: 12,
      bold: true
    }));
    const pts = [];
    for (let j = 0; j <= 200; j++) {
      const t = j / 20,
        u = Math.max(0, t - .8);
      pts.push([x(t), y(area * u * u * Math.exp(-u) / 2)]);
    }
    b.push(path([[x(0), 145], ...pts, [x(10), 145]], {
      close: true,
      fill: '#d8d8d8',
      w: 1.3
    }), text(x(5), 163, 'Area ' + area.toFixed(2) + ' °C·s', {
      size: 11
    }));
    for (const v of [0, .15, .30]) b.push(line(x(0) - 3, y(v), x(0), y(v)), text(x(0) - 6, y(v) + 3, v.toFixed(2), {
      size: 8,
      anchor: 'end'
    }));
  }
  b.push(text(223, 184, 'Horizontal scale 0–10 seconds in both panels', {
    size: 10
  }), text(11, 100, '|ΔT| (°C)', {
    size: 10,
    rotate: -90
  }));
  return doc(438, 196, b);
}
function electricalStrip1444() {
  const b = [text(233, 19, 'Single-lead electrocardiogram', {
      size: 14,
      bold: true
    })],
    x = t => 34 + t * 59,
    xy = [];
  for (let j = 0; j <= 670; j++) {
    const t = j / 100,
      p = t % 1,
      i = Math.floor(t),
      amp = i % 2 === 0 ? 59 : 26,
      g = (m, s) => Math.exp(-((p - m) ** 2) / (2 * s * s));
    xy.push([x(t), 103 - (4 * g(.14, .034) - .10 * amp * g(.25, .013) + amp * g(.285, .013) - .20 * amp * g(.32, .019) + 6 * g(.57, .06))]);
  }
  b.push(path(xy, {
    w: 1.6
  }), line(x(0), 126, x(6.7), 126));
  for (let i = 0; i < 7; i++) b.push(line(x(i), 126, x(i), 130), text(x(i), 142, String(i), {
    size: 10
  }));
  b.push(text(228, 161, 'Time (s)', {
    size: 11
  }));
  return doc(461, 174, b);
}

function ductPermeability1444() {
  const groups = [['Initial segment', 1, 1.1], ['Terminal segment', 1, 4.6]];
  const bars = groups.map(([n, a, b], i) => {
    const x = 105 + i * 138;
    return [[a, '#ced8e0'], [b, '#587691']].map(([h, c], j) => '<rect x="' + (x + j * 34) + '" y="' + (177 - h * 23) + '" width="27" height="' + h * 23 + '" fill="' + c + '"/>').join('') + '<text x="' + (x + 30) + '" y="198" text-anchor="middle">' + n + '</text>';
  }).join('');
  const ticks = [0, 1, 2, 3, 4, 5].map(t => '<path d="M59 ' + (177 - t * 23) + 'h282" stroke="#dfE4e8"/><text x="51" y="' + (181 - t * 23) + '" text-anchor="end">' + t + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="417" height="250" viewBox="0 0 417 250" role="img" aria-label="Relative urea permeability in initial and terminal inner medullary collecting ducts, before and after hormone: initial 1 to 1.1, terminal 1 to 4.6."><rect width="417" height="250" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#233d4a"><text x="17" y="21" font-weight="bold" font-size="15">Inner medullary collecting duct segments</text><text x="17" y="43">Relative urea permeability</text>' + ticks + bars + '<rect x="64" y="220" width="14" height="13" fill="#ced8e0"/><text x="85" y="231">Before hormone</text><rect x="217" y="220" width="14" height="13" fill="#587691"/><text x="238" y="231">After hormone</text></g></svg>';
}

function haplotypes1444() {
  const row = (y, label, marker1, marker2) => '<text x="15" y="' + (y + 4) + '">' + label + '</text><path d="M175 ' + y + 'h205" stroke="#567387" stroke-width="2"/>' + [marker1, marker2].map((v, i) => '<circle cx="' + (223 + i * 117) + '" cy="' + y + '" r="9" fill="' + (v ? '#486d8a' : 'white') + '" stroke="#486d8a" stroke-width="2"/>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="442" height="261" viewBox="0 0 442 261" role="img" aria-label="Person A has both variants on homolog 1 and neither on homolog 2. Person B has variant 1 on homolog 1 and variant 2 on homolog 2."><rect width="442" height="261" fill="white"/><g fill="#263b48" font-family="Arial,sans-serif" font-size="13"><text x="15" y="23" font-size="15" font-weight="bold">Alleles on individual chromosome copies</text><text x="223" y="50" text-anchor="middle">Site 1</text><text x="340" y="50" text-anchor="middle">Site 2</text>' + row(75, 'Person A, copy 1', 1, 1) + row(106, 'Person A, copy 2', 0, 0) + row(151, 'Person B, copy 1', 1, 0) + row(181, 'Person B, copy 2', 0, 1) + '<circle cx="91" cy="226" r="7" fill="#486d8a"/><text x="107" y="231">Variant</text><circle cx="242" cy="226" r="7" fill="white" stroke="#486d8a" stroke-width="2"/><text x="259" y="231">Reference base</text></g></svg>';
}
function seizureTrace1484() {
  const b = [text(256, 18, 'Simultaneous recording during a habitual event', {
      size: 14,
      bold: true
    })],
    x = t => 94 + 41 * t;
  for (const [i, [name, on]] of [['Left frontal', 5.8], ['Left temporal', 1.7], ['Right frontal', 6.7], ['Right temporal', 4.9]].entries()) {
    const base = 56 + i * 37,
      pts = [];
    for (let j = 0; j <= 1900; j++) {
      const t = j / 200,
        p = Math.max(0, t - on),
        r = .9 * Math.sin(2 * Math.PI * 2.2 * t + i) + 1.05 * Math.sin(2 * Math.PI * 4.7 * t + i / 2) + .6 * Math.sin(2 * Math.PI * 6.9 * t + .8 * i);
      const a = Math.min(p * 9, 9),
        v = r + a * Math.sin(2 * Math.PI * (3.1 * p + .09 * p * p));
      pts.push([x(t), base - v]);
    }
    b.push(text(87, base + 4, name, {
      anchor: 'end',
      size: 10
    }), path(pts, {
      w: 1
    }));
  }
  b.push(line(x(0), 193, x(9.5), 193));
  for (const t of [0, 2, 4, 6, 8]) b.push(line(x(t), 193, x(t), 197), text(x(t), 208, String(t), {
    size: 10
  }));
  b.push(text(280, 226, 'Time (s)', {
    size: 11
  }));
  return doc(508, 238, b);
}

function tracerMeal1484() {
  const b = [text(225, 18, 'Labeled products after the carnitine meal', {
      size: 14,
      bold: true
    })],
    y = v => 159 - v;
  b.push(line(75, 46, 75, 159), line(75, 159, 393, 159), text(16, 102, 'Relative appearance (%)', {
    size: 11,
    rotate: -90
  }));
  for (const k of [0, 25, 50, 75, 100]) b.push(line(71, y(k), 75, y(k)), text(65, y(k) + 4, String(k), {
    size: 9,
    anchor: 'end'
  }));
  for (const [i, tag, v] of [[0, 'Trimethylamine', 10], [1, 'N-oxide', 8]]) {
    const xx = 142 + i * 149;
    b.push(rect(xx - 29, y(100), 23, 100, {
      fill: '#666',
      w: 1
    }), rect(xx - 3, y(v), 23, v, {
      fill: '#ddd',
      w: 1
    }), text(xx - 3, 177, tag, {
      size: 10
    }));
  }
  b.push(rect(91, 191, 12, 9, {
    fill: '#666',
    w: 1
  }), text(107, 199, 'Before antibiotics', {
    size: 10,
    anchor: 'start'
  }), rect(221, 191, 12, 9, {
    fill: '#ddd',
    w: 1
  }), text(237, 199, 'After antibiotics', {
    size: 10,
    anchor: 'start'
  }));
  return doc(419, 212, b);
}
function hiddenAtrial1484() {
  const b = [text(238, 19, 'Ambulatory ECG excerpt', {
      size: 14,
      bold: true
    })],
    beats = [.45, 1.45, 2.45, 3.93, 4.93, 5.93],
    pts = [],
    x = t => 29 + 63 * t;
  for (let j = 0; j <= 1320; j++) {
    const t = j / 200,
      g = (m, s) => Math.exp(-((t - m) ** 2) / (2 * s * s));
    let v = 0;
    for (const b0 of beats) v += 6 * g(b0 - .16, .034) - 5 * g(b0 - .025, .012) + 48 * g(b0, .012) - 9 * g(b0 + .032, .016) + 10 * g(b0 + .27, .064);
    v += 10 * g(2.77, .026);
    pts.push([x(t), 92 - v]);
  }
  b.push(path(pts, {
    w: 1.7
  }), line(x(0), 116, x(6.6), 116));
  for (let i = 0; i <= 6; i++) b.push(line(x(i), 116, x(i), 120), text(x(i), 133, String(i), {
    size: 10
  }));
  b.push(text(233, 151, 'Time (s)', {
    size: 11
  }));
  return doc(466, 163, b);
}

function gastricAdaptation1484() {
  const x = t => 67 + (t + 5) * 7,
    y = v => 186 - (v - 100) * 0.49;
  const traces = [['#3c6385', [[-5, 150], [0, 150], [5, 279], [10, 310], [20, 302], [30, 289]], 'Control'], ['#9a614c', [[-5, 148], [0, 149], [5, 165], [10, 177], [20, 179], [30, 172]], 'Patient']];
  const paths = traces.map(([c, p, l]) => '<path d="' + p.map(([t, v], i) => (i ? 'L' : 'M') + x(t) + ' ' + y(v)).join(' ') + '" fill="none" stroke="' + c + '" stroke-width="3"/><text x="' + (x(30) + 8) + '" y="' + (y(p.at(-1)[1]) + 4) + '">' + l + '</text>').join('');
  const yr = [100, 150, 200, 250, 300, 350].map(v => '<path d="M67 ' + y(v) + 'h246" stroke="#e1e6ea"/><text x="57" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
  const xr = [0, 10, 20, 30].map(v => '<text x="' + x(v) + '" y="203" text-anchor="middle">' + v + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="415" height="245" viewBox="0 0 415 245" role="img" aria-label="At constant balloon pressure both traces start near 150 mL. After a meal at time zero, the control peaks near 310 mL and the patient near 180 mL."><rect width="415" height="245" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#263d49"><text x="16" y="21" font-weight="bold" font-size="15">Proximal gastric volume at constant pressure</text><text x="16" y="44">Balloon volume (mL)</text>' + yr + xr + '<path d="M' + x(0) + ' 64v123" stroke="#9da4a8" stroke-dasharray="3 3"/>' + paths + '<text x="195" y="229" text-anchor="middle">Time after test meal (min)</text></g></svg>';
}

function rnaChase1484() {
  const x = t => 61 + t * 65,
    y = p => 183 - p * 1.2;
  const pts = h => [0, 1, 2, 3, 4].map(t => [t, 100 * Math.pow(.5, t / h)]);
  const curves = [[4, '#486b93', 'Control'], [1, '#9a593a', 'Patient']].map(([h, c, l]) => {
    const p = pts(h);
    return '<path d="' + p.map(([t, v], i) => (i ? 'L' : 'M') + x(t) + ' ' + y(v)).join(' ') + '" stroke="' + c + '" fill="none" stroke-width="2.5"/>' + p.map(([t, v]) => '<circle cx="' + x(t) + '" cy="' + y(v) + '" r="3.1" fill="' + c + '"/>').join('') + '<text x="329" y="' + (y(p.at(-1)[1]) + 4) + '">' + l + '</text>';
  }).join('');
  const labels = [0, 25, 50, 75, 100].map(v => '<path d="M61 ' + y(v) + 'h260" stroke="#dce3e6"/><text x="53" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('') + [0, 1, 2, 3, 4].map(t => '<text x="' + x(t) + '" y="202" text-anchor="middle">' + t + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="412" height="242" viewBox="0 0 412 242" role="img" aria-label="Fraction of preexisting mature RNA remaining starts at 100 percent in both groups. Patient RNA reaches 50 percent at 1 hour and control RNA at 4 hours."><rect width="412" height="242" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#273d4b"><text x="16" y="22" font-size="15" font-weight="bold">Labeled mature RNA remaining during chase</text><text x="16" y="46">Percent of starting molecules</text>' + labels + curves + '<text x="190" y="227" text-anchor="middle">Hours after start of chase</text></g></svg>';
}
function testRanks1484() {
  const x = v => 94 + 35 * v,
    bands = [['Cases', 76, [2, 5, 7], '#466385'], ['Controls', 124, [1, 4, 6], '#ac714d']];
  const row = bands.map(([l, y, vals, c]) => '<text x="19" y="' + (y + 5) + '">' + l + '</text><path d="M89 ' + y + 'h262" stroke="#dbe1e4"/>' + vals.map(v => '<circle cx="' + x(v) + '" cy="' + y + '" r="6.6" fill="' + c + '"/>').join('')).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="416" height="217" viewBox="0 0 416 217" role="img" aria-label="Scores in three cases are 2, 5, and 7. Scores in three controls are 1, 4, and 6."><rect width="416" height="217" fill="white"/><g font-family="Arial,sans-serif" font-size="13" fill="#263b49"><text x="18" y="24" font-weight="bold" font-size="15">Scores among verified cases and controls</text>' + row + '<path d="M94 152h245" stroke="#73838b"/>' + [0, 1, 2, 3, 4, 5, 6, 7].map(v => '<path d="M' + x(v) + ' 152v5" stroke="#73838b"/><text x="' + x(v) + '" y="174" text-anchor="middle">' + v + '</text>').join('') + '<text x="217" y="198" text-anchor="middle">Test score</text></g></svg>';
}

function reflexRecruit1524() {
  const b = [text(222, 18, 'Soleus responses to graded stimulation', {
      size: 14,
      bold: true
    })],
    x = v => 67 + 2.98 * v,
    y = v => 161 - 1.09 * v;
  b.push(line(67, 43, 67, 161), line(67, 161, 368, 161), text(15, 103, 'Peak amplitude (% of max M)', {
    rotate: -90,
    size: 10
  }));
  for (const z of [0, 50, 100]) b.push(line(64, y(z), 67, y(z)), text(58, y(z) + 3, String(z), {
    anchor: 'end',
    size: 10
  }));
  const h = [[0, 0], [8, 0], [16, 15], [27, 48], [38, 58], [48, 51], [60, 33], [72, 16], [85, 4], [100, 0]],
    m = [[0, 0], [25, 0], [34, 3], [44, 14], [55, 42], [65, 69], [75, 87], [90, 98], [100, 100]];
  b.push(smooth(h.map(([a, v]) => [x(a), y(v)]), {
    w: 2
  }), smooth(m.map(([a, v]) => [x(a), y(v)]), {
    w: 2,
    dash: '5 3'
  }), text(218, 179, 'Stimulus intensity →', {
    size: 11
  }));
  b.push(line(88, 193, 111, 193), text(115, 196, 'Long latency', {
    anchor: 'start',
    size: 10
  }), line(223, 193, 246, 193, {
    dash: '5 3'
  }), text(250, 196, 'Short latency', {
    anchor: 'start',
    size: 10
  }));
  return doc(404, 209, b);
}
function nocturnal1524() {
  const b = [text(244, 17, 'Scalp electroencephalogram excerpt', {
      size: 14,
      bold: true
    })],
    x = t => 25 + 52 * t,
    pts = [];
  for (let j = 0; j < 2700; j++) {
    const t = j / 300,
      bg = 1.9 * Math.sin(2 * Math.PI * 5.1 * t) + 1.25 * Math.sin(2 * Math.PI * 3.6 * t + .3) + .8 * Math.sin(2 * Math.PI * 7.6 * t + .7),
      amp = 12 * Math.exp(-(((t - 2.5) / .36) ** 2)),
      k = 40 * Math.exp(-(((t - 6.02) / .13) ** 2)) - 21 * Math.exp(-(((t - 6.3) / .25) ** 2));
    pts.push([x(t), 76 + bg - amp * Math.sin(2 * Math.PI * 13 * t) - k]);
  }
  b.push(path(pts, {
    w: 1.1
  }), line(x(0), 114, x(9), 114));
  for (const z of [0, 2, 4, 6, 8]) b.push(line(x(z), 114, x(z), 117), text(x(z), 129, String(z), {
    size: 9
  }));
  b.push(text(247, 146, 'Time (s)', {
    size: 11
  }));
  return doc(509, 157, b);
}

function exerciseRhythm1524() {
  const b = [text(230, 18, 'Single-lead tracing during exertion', {
      size: 14,
      bold: true
    })],
    x = t => 26 + 113 * t,
    pts = [];
  for (let j = 0; j <= 1500; j++) {
    const t = j / 375;
    let v = 0;
    for (let i = 0; i < 13; i++) {
      const center = .17 + .322 * i,
        g = (off, s) => Math.exp(-((t - center - off) ** 2) / (2 * s * s));
      // Two ventricular activation sequences with opposite dominant polarity.
      if (i % 2 === 0) {
        v += -7 * g(-.041, .010) + 41 * g(0, .020) - 16 * g(.055, .021) - 5 * g(.18, .046);
      } else {
        v += 10 * g(-.034, .013) - 44 * g(.007, .022) - 13 * g(.050, .017) + 8 * g(.16, .048);
      }
    }
    pts.push([x(t), 84 - v]);
  }
  b.push(path(pts, {
    w: 1.6
  }), line(x(0), 146, x(4), 146));
  for (let j = 0; j <= 4; j++) b.push(line(x(j), 146, x(j), 150), text(x(j), 164, String(j), {
    size: 10
  }));
  b.push(text(243, 179, 'Time (s)', {
    size: 11
  }));
  return doc(498, 192, b);
}

function gastricBlood1524() {
  const x = t => 61 + 4.2 * t,
    y = v => 185 - 18 * (v - 22),
    axis = [22, 24, 26, 28, 30].map(v => '<path d="M61 ' + y(v) + 'h259" stroke="#dce4e8"/><text x="51" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('') + [0, 15, 30, 45, 60].map(t => '<text x="' + x(t) + '" y="208" text-anchor="middle">' + t + '</text>').join('');
  const tr = (vs, c) => '<path d="' + vs.map((v, i) => (i ? 'L' : 'M') + x(i * 15) + ' ' + y(v)).join(' ') + '" fill="none" stroke="' + c + '" stroke-width="2.5"/>' + vs.map((v, i) => '<circle cx="' + x(i * 15) + '" cy="' + y(v) + '" r="3" fill="' + c + '"/>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="442" height="241" viewBox="0 0 442 241" role="img" aria-label="Arterial bicarbonate stays at 24 mmol/L. Gastric venous bicarbonate goes from 24 to 27, 29, 27 and 25 mmol/L at 0, 15, 30, 45 and 60 minutes."><rect width="442" height="241" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#253947"><text x="14" y="22" font-size="15" font-weight="bold">Blood bicarbonate around a test meal (mmol/L)</text>' + axis + tr([24, 24, 24, 24, 24], '#9c6744') + tr([24, 27, 29, 27, 25], '#42688b') + '<text x="324" y="134">Gastric vein</text><text x="324" y="156">Artery</text><text x="192" y="231" text-anchor="middle">Minutes after meal</text></g></svg>';
}

function olivaryInput1564() {
  const b = [text(215, 18, 'Purkinje cell response', {
      size: 14,
      bold: true
    })],
    x = t => 31 + t * 3.95,
    pts = [];
  for (let j = 0; j <= 1800; j++) {
    const t = j / 18,
      g = (m, s) => Math.exp(-((t - m) ** 2) / (2 * s * s));
    const v = 16 * g(5, .22) + 16 * g(14, .22) + 49 * g(26, .19) + 19 * g(27.7, .24) + 14 * g(29.5, .26) + 10 * g(31.4, .28) + 16 * g(75, .22) + 16 * g(85, .22) + 16 * g(95, .22);
    pts.push([x(t), 99 - v]);
  }
  b.push(path(pts, {
    w: 1.4
  }), line(x(24), 112, x(24), 128), text(x(24), 141, 'Stimulus', {
    size: 10
  }), line(x(66), 125, x(86), 125, {
    w: 2
  }), text(x(76), 139, '20 ms', {
    size: 10
  }));
  return doc(451, 151, b);
}
function axonPools1564() {
  const b = [text(231, 19, 'Local accumulation after interruption', {
      size: 14,
      bold: true
    })],
    x = i => 142 + 149 * i,
    y = v => 156 - v;
  for (const [i, [a, c]] of [[90, 8], [9, 86]].entries()) {
    b.push(rect(x(i) - 28, y(a), 23, a, {
      fill: '#444'
    }), rect(x(i), y(c), 23, c, {
      fill: '#ddd'
    }), text(x(i) - 2, 174, i ? 'Terminal side' : 'Soma side', {
      size: 11
    }));
  }
  b.push(line(75, 48, 75, 156), line(75, 156, 354, 156), text(13, 106, 'Added fluorescence (a.u.)', {
    rotate: -90,
    size: 10
  }));
  for (const n of [0, 50, 100]) b.push(line(71, y(n), 75, y(n)), text(66, y(n) + 3, String(n), {
    size: 9,
    anchor: 'end'
  }));
  b.push(rect(115, 188, 12, 9, {
    fill: '#444'
  }), text(132, 197, 'Cargo A', {
    size: 10,
    anchor: 'start'
  }), rect(228, 188, 12, 9, {
    fill: '#ddd'
  }), text(245, 197, 'Cargo B', {
    size: 10,
    anchor: 'start'
  }));
  return doc(399, 211, b);
}

function plateletProducts1564() {
  const b = [text(219, 18, 'Platelet thromboxane metabolites', {
      size: 14,
      bold: true
    })],
    x = i => 140 + i * 137,
    y = v => 151 - 1.13 * v;
  for (const [i, [a, c, n]] of [[80, 63, 'TXB₂'], [2, 12, 'TXB₃']].entries()) {
    b.push(rect(x(i) - 26, y(a), 24, 151 - y(a), {
      fill: '#666'
    }), rect(x(i), y(c), 24, 151 - y(c), {
      fill: '#ddd'
    }), text(x(i) - 1, 170, n, {
      size: 11
    }));
  }
  b.push(line(72, 44, 72, 151), line(72, 151, 347, 151), text(15, 96, 'Product (ng/sample)', {
    rotate: -90,
    size: 10
  }));
  for (const n of [0, 20, 40, 60, 80]) b.push(line(68, y(n), 72, y(n)), text(62, y(n) + 3, String(n), {
    size: 9,
    anchor: 'end'
  }));
  b.push(rect(117, 184, 12, 9, {
    fill: '#666'
  }), text(133, 193, 'Menu 1', {
    size: 10,
    anchor: 'start'
  }), rect(233, 184, 12, 9, {
    fill: '#ddd'
  }), text(249, 193, 'Menu 2', {
    size: 10,
    anchor: 'start'
  }));
  return doc(396, 207, b);
}
function nodalJump1564() {
  const b = [text(227, 19, 'Premature atrial stimulation', {
      size: 14,
      bold: true
    })],
    x = t => 77 + (440 - t) * 2.05,
    y = v => 171 - (v - 75) * .97;
  const pts = [[440, 90], [410, 92], [380, 96], [350, 102], [340, 106], [330, 176], [320, 180], [300, 188]];
  b.push(line(77, 40, 77, 171), line(77, 171, 374, 171), text(13, 104, 'Atrium to His (ms)', {
    rotate: -90,
    size: 11
  }));
  for (const t of [80, 120, 160, 200]) b.push(line(73, y(t), 77, y(t)), text(66, y(t) + 3, String(t), {
    size: 9,
    anchor: 'end'
  }));
  for (const t of [440, 410, 380, 350, 320, 300]) b.push(line(x(t), 171, x(t), 175), text(x(t), 187, String(t), {
    size: 9
  }));
  b.push(path(pts.map(([t, v]) => [x(t), y(v)]), {
    w: 1.5
  }));
  for (const [t, v] of pts) b.push(circle(x(t), y(v), 2.4, {
    fill: '#333',
    w: 1
  }));
  b.push(text(226, 205, 'Atrial coupling interval (ms)', {
    size: 11
  }));
  return doc(410, 218, b);
}

function inflation1564() {
  const xp = [57, 121, 185, 249, 313],
    yp = v => 189 - 20 * v;
  const grid = [1, 3, 5, 7].map(v => '<path d="M57 ' + yp(v) + 'H321" stroke="#d9e1e6"/><text x="48" y="' + (yp(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
  const line = (vs, c, d) => '<polyline points="' + vs.map((v, i) => xp[i] + ',' + yp(v)).join(' ') + '" fill="none" stroke="' + c + '" stroke-width="3" ' + d + '/>';
  return '<svg xmlns="http://www.w3.org/2000/svg" width="380" height="221" viewBox="0 0 380 221" role="img" aria-label="Resistance X rises from one to seven units with inflation while Y falls from seven to one unit."><rect width="380" height="221" fill="white"/><g fill="#213643" font-family="Arial,sans-serif" font-size="12"><text x="17" y="22" font-size="15">Pulmonary segment resistance (relative units)</text>' + grid + line([1, 1.6, 3, 4.6, 7], '#305a80', '') + line([7, 4.5, 3, 1.6, 1], '#a15631', 'stroke-dasharray="7 3"') + '<text x="328" y="53">X</text><text x="328" y="173">Y</text><text x="57" y="198" text-anchor="middle">Low</text><text x="185" y="198" text-anchor="middle">Lung volume</text><text x="313" y="198" text-anchor="middle">High</text></g></svg>';
}

function rateSeries1564() {
  const x = v => 60 + v * 11.4,
    y = v => 197 - 12.5 * v;
  const row = [0, 3, 6, 9, 12].map(v => '<path d="M60 ' + y(v) + ' H345" stroke="#dee5e9"/><text x="49" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
  const ticks = [0, 2, 6, 12, 18, 24].map(v => '<text x="' + x(v) + '" y="217" text-anchor="middle">' + v + '</text>').join('');
  const line = (m, c) => '<path d="' + Array.from({
    length: 97
  }, (_, i) => {
    const s = i / 4;
    return (i ? 'L' : 'M') + x(s) + ' ' + y(m * s / (2 + s));
  }).join(' ') + '" fill="none" stroke="' + c + '" stroke-width="2.7"/><circle cx="' + x(2) + '" cy="' + y(m / 2) + '" r="3.3" fill="' + c + '"/>';
  return '<svg xmlns="http://www.w3.org/2000/svg" width="418" height="246" viewBox="0 0 418 246" role="img" aria-label="Michaelis–Menten curves A and B approach 6 and 12 rate units respectively. Each reaches half of its own limiting rate at a substrate concentration of 2."><rect width="418" height="246" fill="white"/><g fill="#243746" font-family="Arial,sans-serif" font-size="12"><text x="16" y="23" font-size="14">Initial rate (micromoles/L/min)</text>' + row + ticks + '<path d="M60 47H345 M60 122H345" stroke="#6e808b" stroke-dasharray="4 3"/>' + line(6, '#9b592a') + line(12, '#2c6088') + '<text x="350" y="64">B</text><text x="350" y="132">A</text><text x="205" y="239" text-anchor="middle">Substrate concentration (mmol/L)</text></g></svg>';
}
function deviceComparison1564() {
  // A reproducible sample of independent means and errors for the teaching vignette.
  let state = 2026;
  const uniform = () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return (state + 0.5) / 4294967296;
  };
  const pairs = Array.from({ length: 120 }, () => {
    const average = 32 + 116 * uniform();
    const error = 4 * Math.sqrt(-2 * Math.log(uniform())) * Math.cos(2 * Math.PI * uniform());
    return [average - error / 2, average + error / 2];
  });
  const differences = pairs.map(([reference, portable]) => portable - reference);
  const bias = differences.reduce((sum, value) => sum + value, 0) / pairs.length;
  const sd = Math.sqrt(differences.reduce((sum, value) => sum + (value - bias) ** 2, 0) / (pairs.length - 1));
  const x = value => 54 + (value - 30) * 2.43;
  const y = value => 132 - value * 7.9;
  const marks = [text(18, 18, 'Portable minus reference reading (units)', { anchor: 'start' })];
  for (const value of [-12, -8, -4, 0, 4, 8, 12]) {
    marks.push(line(x(30), y(value), x(150), y(value), { stroke: '#dee2e4', w: 0.8 }),
      text(46, y(value) + 4, value, { anchor: 'end', size: 11 }));
  }
  for (const [reference, portable] of pairs) {
    marks.push(dot(x((reference + portable) / 2), y(portable - reference), 2.2));
  }
  for (const [value, label, dash] of [[bias + 1.96 * sd, 'Upper', '5 3'], [bias, 'Mean', null], [bias - 1.96 * sd, 'Lower', '5 3']]) {
    marks.push(line(x(30), y(value), x(150), y(value), { stroke: '#272e31', w: 1.2, dash }),
      text(355, y(value) + 4, label + ' ' + value.toFixed(1), { anchor: 'start', size: 11 }));
  }
  for (const value of [30, 60, 90, 120, 150]) marks.push(text(x(value), 246, value, { size: 11 }));
  marks.push(text(200, 264, 'Mean of the two readings (units)', { size: 12 }));
  return doc(427, 275, marks);
}

function earInputs1604() {
  const b = [text(217, 21, 'Earphone signals', {
      size: 15,
      bold: true
    })],
    x = t => 76 + 48 * t;
  for (const [y, delay, label] of [[75, 0, 'Left'], [154, .4, 'Right']]) {
    b.push(text(57, y + 4, label, {
      size: 13,
      anchor: 'end'
    }), line(x(0), y, x(6.8), y, {
      stroke: '#999',
      w: .8,
      dash: '2 3'
    }));
    const points = [];
    for (let j = 0; j <= 680; j++) {
      const t = j / 100,
        a = t - .5 - delay,
        v = a >= 0 && a <= 5 ? Math.sin(Math.PI * a) : 0;
      points.push([x(t), y - 25 * v]);
    }
    b.push(path(points, {
      w: 2
    }));
  }
  b.push(line(x(0), 201, x(6.8), 201));
  for (let i = 0; i <= 6; i++) b.push(line(x(i), 201, x(i), 205), text(x(i), 219, String(i), {
    size: 11
  }));
  b.push(text(238, 241, 'Time (ms)', {
    size: 12
  }));
  return doc(430, 252, b);
}
function ventricularVolume1604() {
  const b = [text(242, 19, 'Ventricular volumes', {
      size: 15,
      bold: true
    })],
    y = v => 159 - 44 * v;
  b.push(text(23, 42, 'Ratio to age-matched mean', {
    size: 11,
    anchor: 'start'
  }), line(64, y(0), 64, y(2.55)), line(64, y(0), 443, y(0)));
  for (const v of [0, .5, 1, 1.5, 2, 2.5]) b.push(line(60, y(v), 64, y(v)), text(52, y(v) + 4, String(v), {
    size: 10,
    anchor: 'end'
  }));
  for (const [i, [l, h]] of [['Left lateral', 2.2], ['Right lateral', 2.1], ['Third', 2.4], ['Fourth', 1]].entries()) {
    const x = 86 + i * 92;
    b.push(rect(x, y(h), 40, 44 * h, {
      fill: '#aaa',
      w: 1
    }), text(x + 20, 178, l, {
      size: 11
    }));
  }
  b.push(line(66, y(1), 442, y(1), {
    stroke: '#333',
    dash: '4 3',
    w: 1
  }));
  return doc(464, 196, b);
}

function muscleModels1604() {
  const b = [text(240, 22, 'Parallel-fiber muscles', {
    size: 15,
    bold: true
  })];
  for (const [label, x, y, width, height, len] of [['A', 88, 52, 97, 60, 4], ['B', 88, 146, 194, 42, 8]]) {
    b.push(text(47, y + height / 2 + 5, label, {
      bold: true,
      size: 15
    }), rect(x, y, width, height, {
      fill: '#ededed'
    }));
    for (let k = 1; k < 5; k++) b.push(line(x + 1, y + height * k / 5, x + width - 1, y + height * k / 5, {
      w: 1
    }));
    b.push(line(x, y + height + 9, x + width, y + height + 9), line(x, y + height + 6, x, y + height + 12), line(x + width, y + height + 6, x + width, y + height + 12), text(x + width + 23, y + height + 12, len + ' cm', {
      size: 12,
      anchor: 'start'
    }));
  }
  return doc(445, 222, b);
}
function fistulaMonitoring1604() {
  const b = [text(239, 18, 'Temporary interruption of fistula flow', {
      size: 14,
      bold: true
    })],
    x = t => 119 + 3.25 * t;
  b.push(rect(x(20), 29, x(65) - x(20), 154, {
    fill: '#e2e2e2',
    stroke: '#e2e2e2',
    w: 0
  }));
  for (const [y, l1, l2, base, delta, un] of [[80, 'Mean pressure', '(mm Hg)', 84, 10, 1.9], [153, 'Heart rate', '(/min)', 85, -9, 1.9]]) {
    b.push(text(9, y - 7, l1, {
      size: 11,
      anchor: 'start'
    }), text(9, y + 7, l2, {
      size: 10,
      anchor: 'start'
    }), line(x(0), y - 27, x(0), y + 25));
    for (const diff of [-10, 0, 10]) b.push(line(x(0) - 4, y - diff * un, x(0), y - diff * un), text(x(0) - 9, y - diff * un + 3, String(base + diff), {
      size: 10,
      anchor: 'end'
    }));
    const pts = [];
    for (let k = 0; k <= 90; k++) {
      let t = k - (y === 80 ? 0 : 2);
      let q = t <= 20 ? 0 : t < 65 ? 1 - Math.exp(-(t - 20) / 3) : Math.exp(-(t - 65) / 4);
      pts.push([x(k), y - un * q * delta]);
    }
    b.push(path(pts, {
      w: 2
    }));
  }
  b.push(line(x(0), 191, x(90), 191));
  for (const t of [0, 15, 30, 45, 60, 75, 90]) b.push(line(x(t), 191, x(t), 195), text(x(t), 209, String(t), {
    size: 11
  }));
  b.push(text(260, 230, 'Time (s)', {
    size: 12
  }));
  return doc(445, 241, b);
}

function operativePlane1604() {
  return '<svg xmlns="http://www.w3.org/2000/svg" width="425" height="280" viewBox="0 0 425 280" role="img" aria-label="Transverse section with the vertebra at the bottom and patient right at image left. A is round, B and D are oval, and C is round. The arrow runs horizontally in the middle of the section."><rect width="425" height="280" fill="white"/><g font-family="Arial,sans-serif" text-anchor="middle" fill="#293b46"><text x="212" y="19" font-size="13">Anterior</text><text x="212" y="267" font-size="13">Posterior</text><text x="42" y="142" font-size="11">Patient R</text><text x="383" y="142" font-size="11">Patient L</text><path d="M82 85Q90 34 160 39Q205 39 224 63Q192 75 192 106Q183 134 142 133Q98 131 82 85Z" fill="#eee9d5" stroke="#79765e"/><circle cx="132" cy="75" r="12" fill="#b4c697" stroke="#6b8256"/><circle cx="167" cy="73" r="13" fill="#eaa8a4" stroke="#934f4d"/><ellipse cx="147" cy="108" rx="23" ry="13" fill="#abc3d7" stroke="#678197"/><g font-size="13"><text x="167" y="78">A</text><text x="147" y="113">B</text></g><path d="M78 132Q87 147 107 147H147" stroke="#2f3d48" stroke-width="3" fill="none"/><path d="M147 147l-9 -5v10Z" fill="#2f3d48"/><ellipse cx="149" cy="175" rx="39" ry="19" fill="#abc3d7" stroke="#678197"/><circle cx="235" cy="176" r="22" fill="#eaa8a4" stroke="#934f4d"/><text x="149" y="180" font-size="15">D</text><text x="235" y="181" font-size="15">C</text><path d="M160 216Q200 201 241 216L238 242Q200 249 164 240Z" fill="#e5e1df" stroke="#8a8785"/><text x="200" y="231" font-size="11">Vertebra</text></g></svg>';
}

function prediction1604() {
  const x = v => 59 + 4.05 * v,
    y = v => 221 - 3.2 * v;
  const grid = [0, 10, 20, 30, 40, 50].map(v => '<path d="M59 ' + y(v) + 'H262" stroke="#e0e7ea"/><text x="47" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text><text x="' + x(v) + '" y="239" text-anchor="middle">' + v + '</text>').join('');
  const pts = [10, 20, 30, 40].map(v => '<circle cx="' + x(v) + '" cy="' + y(v + 10) + '" r="5" fill="#2d6688"/>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="341" height="273" viewBox="0 0 341 273" role="img" aria-label="Observed admission risk exceeds mean predicted risk by ten percentage points at each of four risk groups."><rect width="341" height="273" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#213744"><text x="17" y="27" font-size="14">Observed admissions (%)</text>' + grid + '<path d="M59 221L261.5 61" fill="none" stroke="#536872" stroke-width="2" stroke-dasharray="7 4"/>' + pts + '<text x="160" y="263" text-anchor="middle">Mean predicted risk (%)</text></g></svg>';
}

function pairedInputs1644() {
  const b = [text(225, 21, 'Responses from one input', {
      size: 15,
      bold: true
    })],
    x = t => 78 + 3.9 * t;
  for (const [y, s2, tag] of [[91, 58, 'Trial 1'], [173, 26, 'Trial 2']]) {
    b.push(text(53, y - 10, tag, {
      size: 12,
      anchor: 'end'
    }), line(x(0), y, x(85), y, {
      stroke: '#999',
      dash: '3 3',
      w: 1
    }));
    for (const s of [18, s2]) {
      b.push(line(x(s), y + 15, x(s), y + 4, {
        w: 1
      }), path([[x(s) - 3, y + 8], [x(s), y + 4], [x(s) + 3, y + 8]], {
        w: 1
      }));
    }
    const pts = [];
    for (let i = 0; i <= 425; i++) {
      const t = i / 5;
      const f = s => t <= s ? 0 : Math.exp(-(t - s) / 9) - Math.exp(-(t - s) / 1.1);
      pts.push([x(t), y - 36 * (f(18) + f(s2))]);
    }
    b.push(path(pts, {
      w: 2
    }));
  }
  b.push(line(x(0), 200, x(85), 200));
  for (const t of [0, 20, 40, 60, 80]) b.push(line(x(t), 200, x(t), 204), text(x(t), 217, String(t), {
    size: 10
  }));
  b.push(text(236, 237, 'Time (ms)', {
    size: 12
  }));
  return doc(431, 251, b);
}

function atrialStrip1644() {
  const b = [text(250, 20, 'Single-lead rhythm strip', {
      size: 15,
      bold: true
    })],
    x = t => 30 + 145 * t;
  for (let i = 0; i <= 75; i++) {
    const xx = x(i * .04);
    b.push(line(xx, 39, xx, 157, {
      w: i % 5 === 0 ? .8 : .35,
      stroke: i % 5 === 0 ? '#ccc' : '#eee'
    }));
  }
  for (let i = 0; i <= 20; i++) {
    const yy = 39 + 5.9 * i;
    b.push(line(x(0), yy, x(3), yy, {
      w: i % 5 === 0 ? .8 : .35,
      stroke: i % 5 === 0 ? '#ccc' : '#eee'
    }));
  }
  const pTimes = [.09, .49, 1.02, 1.42, 1.9, 2.24, 2.75],
    types = [0, 1, 2, 0, 2, 1, 0],
    prs = [.12, .16, .13, .12, .13, .16, .12],
    pts = [];
  for (let j = 0; j <= 1500; j++) {
    let t = j / 500,
      v = 0;
    for (let i = 0; i < pTimes.length; i++) {
      const h = t - pTimes[i],
        q = h - prs[i],
        g = (u, m, z) => Math.exp(-((u - m) ** 2) / (2 * z * z));
      v += types[i] === 0 ? 10 * g(h, 0, .017) : types[i] === 1 ? -11 * g(h, 0, .019) : 8 * g(h, -.013, .012) - 8 * g(h, .014, .012);
      v += -6 * g(q, -.018, .006) + 48 * g(q, 0, .007) - 13 * g(q, .019, .007) + 9 * g(q, .153, .03);
    }
    pts.push([x(t), 102 - v]);
  }
  b.push(path(pts, {
    w: 1.6
  }), line(x(0), 165, x(3), 165));
  for (let t = 0; t <= 3; t++) b.push(line(x(t), 165, x(t), 169), text(x(t), 182, String(t), {
    size: 11
  }));
  b.push(text(246, 200, 'Time (s)', {
    size: 12
  }));
  return doc(486, 213, b);
}
function pressurePair1644() {
  const b = [text(246, 18, 'Simultaneous pressures', {
      size: 15,
      bold: true
    })],
    x = t => 61 + 425 * t,
    y = v => 175 - v * 1.05;
  b.push(line(x(0), y(0), x(0), y(130)), line(x(0), y(0), x(.9), y(0)));
  for (const v of [0, 40, 80, 120]) b.push(line(x(0) - 4, y(v), x(0), y(v)), text(x(0) - 8, y(v) + 4, String(v), {
    size: 10,
    anchor: 'end'
  }));
  b.push(text(16, 32, 'mm Hg', {
    size: 10,
    anchor: 'start'
  }));
  const ao = [[0, 82], [.09, 80], [.18, 78], [.22, 99], [.28, 117], [.33, 121], [.39, 117], [.46, 109], [.5, 102], [.515, 97], [.531, 102], [.55, 101], [.64, 96], [.76, 91], [.9, 84]];
  const lv = [[0, 7], [.07, 8], [.105, 13], [.14, 16], [.18, 78], [.22, 103], [.28, 121], [.33, 124], [.39, 120], [.46, 112], [.5, 101], [.535, 70], [.57, 33], [.61, 8], [.65, 5], [.73, 6], [.9, 7]];
  b.push(smooth(ao.map(([t, v]) => [x(t), y(v)]), {
    w: 2.1
  }), smooth(lv.map(([t, v]) => [x(t), y(v)]), {
    w: 1.8,
    dash: '4 3'
  }));
  const xx = x(.517),
    yy = y(97);
  b.push(line(xx + 20, yy - 28, xx + 2, yy - 3), path([[xx + 3, yy - 11], [xx + 2, yy - 3], [xx + 10, yy - 6]], {
    w: 1.4
  }));
  b.push(line(97, 207, 122, 207), text(129, 211, 'Aorta', {
    anchor: 'start',
    size: 11
  }), line(218, 207, 243, 207, {
    dash: '4 3'
  }), text(251, 211, 'Left ventricle', {
    anchor: 'start',
    size: 11
  }), text(255, 191, 'Time within one cardiac cycle', {
    size: 10
  }));
  return doc(464, 225, b);
}

function responsePattern1644() {
  const xs = v => 57 + 42 * v,
    ys = v => 198 - 18 * v,
    base = [8, 5, 3, 2, 3, 5, 8];
  const grid = [0, 2, 4, 6, 8].map(v => '<path d="M57 ' + ys(v) + 'H310" stroke="#dce4e8"/><text x="46" y="' + (ys(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
  let dots = '';
  base.forEach((c, i) => {
    [-0.5, 0, 0.5].forEach(d => {
      dots += '<circle cx="' + xs(i) + '" cy="' + ys(c + d) + '" r="3.5" fill="#376788"/>';
    });
    dots += '<text x="' + xs(i) + '" y="216" text-anchor="middle">' + (i + 1) + '</text>';
  });
  return '<svg xmlns="http://www.w3.org/2000/svg" width="348" height="249" viewBox="0 0 348 249" role="img" aria-label="Three response measurements are plotted at each concentration. Group means from low to high concentration are 8, 5, 3, 2, 3, 5, and 8."><rect width="348" height="249" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#243744"><text x="14" y="23" font-size="15">Physiologic response (units)</text>' + grid + dots + '<text x="181" y="240" text-anchor="middle">Concentration (micromoles/L)</text></g></svg>';
}

function immaturePlatelets1684() {
  const b = [text(221, 21, 'Platelets in the RNA-rich gate', {
      size: 14,
      bold: true
    })],
    y = v => 168 - 6 * v,
    xx = [131, 271];
  b.push(rect(80, y(7), 285, y(1) - y(7), {
    fill: '#eee',
    stroke: '#ddd',
    w: .5
  }), text(365, y(7) - 5, 'Reference interval', {
    size: 10,
    anchor: 'end'
  }));
  b.push(line(80, y(0), 80, y(21)), line(80, y(0), 364, y(0)), text(66, 42, '%', {
    size: 12
  }));
  for (const v of [0, 5, 10, 15, 20]) b.push(line(76, y(v), 80, y(v)), text(68, y(v) + 4, String(v), {
    size: 11,
    anchor: 'end'
  }));
  for (const [i, v] of [18, 1].entries()) {
    b.push(rect(xx[i], y(v), 44, 6 * v, {
      fill: '#777'
    }), text(xx[i] + 22, 188, 'Patient ' + (i === 0 ? 'A' : 'B'), {
      size: 12
    }));
  }
  return doc(405, 207, b);
}
function fields1684() {
  const b = [text(229, 22, 'Monocular fields', {
    size: 15,
    bold: true
  })];
  for (const [x, label] of [[125, 'Left eye'], [335, 'Right eye']]) {
    const y = 111,
      r = 67;
    b.push('<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#fff" stroke="#111" stroke-width="1.5"/>', '<path d="M' + x + ' ' + y + ' L' + (x + r) + ' ' + y + ' A' + r + ' ' + r + ' 0 0 1 ' + x + ' ' + (y + r) + ' Z" fill="#999"/>', line(x - r, y, x + r, y, {
      w: 1
    }), line(x, y - r, x, y + r, {
      w: 1
    }), text(x, 201, label, {
      size: 14
    }));
  }
  return doc(460, 215, b);
}

function arterialTiming1684() {
  const b = [text(249, 21, 'Arterial upstroke timing', {
      size: 15,
      bold: true
    })],
    x = t => 94 + t * 1.59;
  for (const [y, delay, tag] of [[103, 92, 'A'], [178, 56, 'B']]) {
    b.push(text(47, y - 12, 'Subject ' + tag, {
      size: 11
    }));
    for (const [shift, dash] of [[30, null], [30 + delay, '5 3']]) {
      const p = [];
      for (let t = 0; t <= 212; t++) {
        const dt = t - shift;
        const v = dt <= 0 ? 0 : (1 - Math.exp(-dt / 8)) * Math.exp(-dt / 135);
        p.push([x(t), y - 42 * v]);
      }
      b.push(path(p, {
        w: 1.8,
        dash
      }));
    }
  }
  b.push(line(x(0), 194, x(212), 194));
  for (let t = 0; t <= 200; t += 40) b.push(line(x(t), 194, x(t), 198), text(x(t), 211, String(t), {
    size: 10
  }));
  b.push(text(253, 227, 'Time (ms)', {
    size: 11
  }), line(87, 246, 113, 246), text(122, 249, 'Carotid', {
    anchor: 'start',
    size: 11
  }), line(240, 246, 266, 246, {
    dash: '5 3'
  }), text(276, 249, 'Femoral', {
    anchor: 'start',
    size: 11
  }));
  return doc(459, 260, b);
}
function regionalEmptying1684() {
  const b = [text(236, 20, 'Fraction of initial excess volume remaining', {
      size: 14,
      bold: true
    })],
    x = t => 67 + 76 * t,
    y = v => 166 - 115 * v;
  b.push(line(x(0), y(0), x(4.3), y(0)), line(x(0), y(0), x(0), y(1.03)));
  for (const v of [0, .25, .5, .75, 1]) b.push(line(x(0) - 4, y(v), x(0), y(v)), text(x(0) - 7, y(v) + 4, String(v), {
    anchor: 'end',
    size: 10
  }));
  for (let i = 0; i <= 4; i++) b.push(line(x(i), y(0), x(i), y(0) + 4), text(x(i), y(0) + 17, String(i), {
    size: 11
  }));
  for (const [name, tau, pos] of [['A', .55, 1], ['B', 1.7, 2.1]]) {
    let pts = [];
    for (let j = 0; j <= 210; j++) {
      let t = j / 50;
      pts.push([x(t), y(Math.exp(-t / tau))]);
    }
    b.push(path(pts, {
      w: 1.9
    }), text(x(pos), y(Math.exp(-pos / tau)) - 7, name, {
      size: 13,
      bold: true
    }));
  }
  b.push(text(228, 205, 'Time after release (s)', {
    size: 12
  }));
  return doc(424, 221, b);
}

function pressurePhases1684() {
  const x = v => 51 + 52 * v,
    cols = [73, 177];
  const label = (x, y, t) => '<text x="' + x + '" y="' + y + '">' + t + '</text>';
  const panel = (z, i, vals) => {
    const y = v => z - 4.2 * v;
    return '<rect x="' + x(1) + '" y="' + (z - 30) + '" width="104" height="69" fill="#edf1f3"/><path d="M51 ' + y(0) + 'H312" stroke="#8597a0" stroke-dasharray="4 3"/>' + [-5, 0, 5].map(v => label(24, y(v) + 4, v)).join('') + '<polyline fill="none" stroke="' + (i ? '#9c5738' : '#32668a') + '" stroke-width="3" points="' + vals.map((v, j) => x(j) + ',' + y(v)).join(' ') + '"/>' + label(320, z - 10, i ? 'B' : 'A');
  };
  return '<svg xmlns="http://www.w3.org/2000/svg" width="365" height="244" viewBox="0 0 365 244" role="img" aria-label="Shaded inspiration from second 1 to second 3. Trace A starts at minus 3 and descends to minus 8. B starts at zero and rises to plus 5."><rect width="365" height="244" fill="white"/><g fill="#293e4a" font-family="Arial,sans-serif" font-size="12">' + label(14, 21, 'Pleural pressure (cm H₂O)') + panel(cols[0], 0, [-3, -3, -8, -3, -3, -3]) + panel(cols[1], 1, [0, 0, 5, 0, 0, 0]) + label(112, 131, 'Shaded = inspiration') + label(122, 237, 'Time advances to the right') + '</g></svg>';
}
function outletPressure1684() {
  const x = v => 62 + 50 * v,
    y = v => 201 - 1.47 * v;
  const grid = [0, 25, 50, 75, 100].map(v => '<path d="M62 ' + y(v) + 'H314" stroke="#dce3e7"/><text x="50" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
  const line = (vals, c, op) => '<polyline points="' + vals.map((v, j) => x(j) + ',' + y(v)).join(' ') + '" fill="none" ' + op + ' stroke="' + c + '" stroke-width="3"/>';
  return '<svg xmlns="http://www.w3.org/2000/svg" width="408" height="250" viewBox="0 0 408 250" role="img" aria-label="Rectal and anal pressure increase together during a defecation attempt. Rectal pressure goes 10 to 75 and anal pressure 55 to 95 mm Hg."><rect width="408" height="250" fill="white"/><g fill="#263e49" font-family="Arial,sans-serif" font-size="12"><text x="15" y="22" font-size="14">Manometric pressure (mm Hg)</text><rect x="112" y="45" width="150" height="158" fill="#edf2f4"/>' + grid + line([10, 10, 75, 75, 10, 10], '#32698b', '') + line([55, 55, 95, 95, 55, 55], '#965a36', 'stroke-dasharray="6 3"') + '<text x="323" y="125">Anal</text><text x="323" y="190">Rectal</text><text x="186" y="226" text-anchor="middle">Shaded = attempted evacuation</text></g></svg>';
}

function transcript1684() {
  const rect = (x, y, w, t, c) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="25" fill="' + c + '" stroke="#657781"/><text x="' + (x + w / 2) + '" y="' + (y + 17) + '" text-anchor="middle">' + t + '</text>';
  return '<svg xmlns="http://www.w3.org/2000/svg" width="460" height="230" viewBox="0 0 460 230" role="img" aria-label="Reference RNA has three adjacent exons. In patient RNA an eighty-base intronic interval is retained between E1 and E2. The first base of the interval is changed."><rect width="460" height="230" fill="white"/><g font-family="Arial,sans-serif" fill="#253e4a" font-size="12"><text x="12" y="23" font-size="15">RNA sequence blocks (5′ to 3′)</text><text x="11" y="70">Reference</text>' + rect(92, 52, 61, 'E1', '#ccdcea') + rect(153, 52, 61, 'E2', '#ccdcea') + rect(214, 52, 61, 'E3', '#ccdcea') + '<text x="11" y="130">Patient</text>' + rect(92, 112, 61, 'E1', '#ccdcea') + rect(153, 112, 118, '80 intervening bases', '#f3e4c9') + rect(271, 112, 61, 'E2', '#ccdcea') + rect(332, 112, 61, 'E3', '#ccdcea') + '<path d="M155 171V142m-5 7 5-7 5 7" fill="none" stroke="#654739" stroke-width="1.8"/><text x="155" y="192" text-anchor="middle">Altered first base</text></g></svg>';
}
function visitScores1684() {
  const y = v => 198 - v * 8.7,
    items = [['A', 3, 5], ['B', 5, 7], ['C', 15, null], ['D', 17, null]];
  const vals = [0, 5, 10, 15, 20].map(v => '<path d="M56 ' + y(v) + 'H258" stroke="#dce6e9"/><text x="47" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
  const dots = items.map(([n, a, b]) => '<circle cx="91" cy="' + y(a) + '" r="3.7" fill="#366883"/><text x="79" y="' + (y(a) + 4) + '" text-anchor="end">' + n + '</text>' + (b !== null ? '<path d="M91 ' + y(a) + 'L231 ' + y(b) + '" stroke="#366883"/><circle cx="231" cy="' + y(b) + '" r="3.7" fill="#366883"/><text x="242" y="' + (y(b) + 4) + '">' + n + '</text>' : '')).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="355" height="265" viewBox="0 0 355 265" role="img" aria-label="Patient A goes from 3 to 5, B from 5 to 7. C and D have initial scores 15 and 17 and no later score."><rect width="355" height="265" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#223c48"><text x="9" y="16" font-size="13">Symptom score</text>' + vals + dots + '<text x="91" y="220" text-anchor="middle">First visit</text><text x="231" y="220" text-anchor="middle">Second visit</text><text x="21" y="246">A–D identify individual patients.</text></g></svg>';
}

function retinalField1724() {
  const b = [text(242, 20, 'Ganglion cell response', {
      size: 15,
      bold: true
    })],
    y = v => 169 - 2 * v;
  b.push(text(13, 44, 'Spikes/s', {
    size: 11,
    anchor: 'start'
  }), line(68, y(0), 68, y(62)), line(68, y(0), 448, y(0)));
  for (const v of [0, 15, 30, 45, 60]) b.push(line(64, y(v), 68, y(v)), text(58, y(v) + 4, String(v), {
    size: 10,
    anchor: 'end'
  }));
  for (const [i, [l, v]] of [['Background', 24], ['Disk', 58], ['Ring', 7], ['Disk + ring', 29]].entries()) {
    const xx = 80 + 91 * i;
    b.push(rect(xx + 11, y(v), 45, 2 * v, {
      fill: '#888'
    }), text(xx + 34, 189, l, {
      size: 11
    }));
  }
  return doc(464, 207, b);
}
function intracranialCurve1724() {
  const b = [text(225, 19, 'Intracranial pressure response', {
      size: 14,
      bold: true
    })],
    x = v => 72 + 8.0 * v,
    y = p => 169 - 3.5 * p;
  b.push(line(x(0), y(0), x(0), y(37)), line(x(0), y(0), x(42), y(0)), text(9, 38, 'mm Hg', {
    size: 10,
    anchor: 'start'
  }));
  for (const p of [0, 10, 20, 30]) b.push(line(x(0) - 4, y(p), x(0), y(p)), text(x(0) - 8, y(p) + 4, String(p), {
    anchor: 'end',
    size: 10
  }));
  for (const v of [0, 10, 20, 30, 40]) b.push(line(x(v), y(0), x(v), y(0) + 4), text(x(v), y(0) + 17, String(v), {
    size: 11
  }));
  const pts = [];
  for (let j = 0; j <= 80; j++) {
    const v = j / 2,
      p = 6 + 1.05 * (Math.exp(v / 12) - 1);
    pts.push([x(v), y(p)]);
  }
  b.push(path(pts, {
    w: 2
  }), text(237, 207, 'Additional intracranial volume (mL)', {
    size: 12
  }));
  return doc(435, 222, b);
}

function earlyPressure1724() {
  const b = [text(228, 18, 'Closed-valve interval', {
      size: 15,
      bold: true
    })],
    x = t => 68 + t * 5,
    y = p => 166 - 1.45 * p;
  b.push(line(x(0), y(0), x(0), y(84)), line(x(0), y(0), x(65), y(0)), text(10, 37, 'mm Hg', {
    anchor: 'start',
    size: 11
  }));
  for (const p of [0, 20, 40, 60, 80]) b.push(line(x(0) - 4, y(p), x(0), y(p)), text(x(0) - 8, y(p) + 4, String(p), {
    size: 10,
    anchor: 'end'
  }));
  for (const t of [0, 20, 40, 60]) b.push(line(x(t), y(0), x(t), y(0) + 4), text(x(t), y(0) + 17, String(t), {
    size: 11
  }));
  for (const [l, end] of [['A', 60], ['B', 40]]) {
    const pts = [];
    for (let j = 0; j <= 100; j++) {
      const k = j / 100;
      pts.push([x(k * end), y(10 + 62 * (.35 * k + .65 * k * k))]);
    }
    b.push(path(pts, {
      w: 2
    }), text(x(end) + 10, y(72), l, {
      bold: true,
      size: 13
    }));
  }
  b.push(text(229, 206, 'Time after mitral closure (ms)', {
    size: 12
  }));
  return doc(426, 221, b);
}
function lungLoops1724() {
  const b = [text(240, 17, 'Static inflation and deflation', {
      size: 15,
      bold: true
    })],
    x = p => 65 + p * 10,
    y = v => 172 - v * 112;
  b.push(line(x(0), y(0), x(0), y(1.08)), line(x(0), y(0), x(32), y(0)), text(10, 37, 'Relative volume', {
    anchor: 'start',
    size: 10
  }));
  for (const v of [0, .5, 1]) b.push(line(x(0) - 4, y(v), x(0), y(v)), text(x(0) - 7, y(v) + 4, String(v), {
    size: 10,
    anchor: 'end'
  }));
  for (const p of [0, 10, 20, 30]) b.push(line(x(p), y(0), x(p), y(0) + 4), text(x(p), y(0) + 16, String(p), {
    size: 11
  }));
  for (const [tag, end, gap, style] of [['B', 30, 8, null], ['A', 15, 1.2, '5 3']]) {
    for (const sign of [-1, 1]) {
      const pts = [];
      for (let j = 0; j <= 100; j++) {
        const v = j / 100,
          p = end * (.28 * v + .72 * v * v) + sign * gap * Math.sin(Math.PI * v) * .50;
        pts.push([x(p), y(v)]);
      }
      b.push(path(pts, {
        w: 1.8,
        dash: style
      }));
    }
    b.push(text(x(end) + 5, y(1) - 6, tag, {
      anchor: 'start',
      size: 11,
      bold: true
    }));
  }
  b.push(text(238, 206, 'Transpulmonary pressure (cm H₂O)', {
    size: 12
  }));
  return doc(433, 222, b);
}

function sleepTraces1724() {
  const x = t => 91 + 6.1 * t,
    t0 = 8,
    t1 = 23,
    ys = [64, 99, 168, 202];
  const tr = (cy, pause, amp, color) => {
    const points = [];
    for (let n = 0; n <= 270; n++) {
      const t = n / 9,
        active = !(pause && t >= t0 && t <= t1);
      points.push(x(t).toFixed(1) + ',' + (cy + (active ? amp * Math.sin(2 * Math.PI * (t - 8) / 3) : 0)).toFixed(1));
    }
    return '<polyline points="' + points.join(' ') + '" fill="none" stroke="' + color + '" stroke-width="2"/>';
  };
  const box = (a, b) => '<rect x="' + x(t0) + '" y="' + a + '" width="' + (x(t1) - x(t0)) + '" height="' + (b - a) + '" fill="#e9eef2"/>';
  return '<svg xmlns="http://www.w3.org/2000/svg" width="365" height="252" viewBox="0 0 365 252" role="img" aria-label="In event A airflow ceases while respiratory effort continues. During event B both airflow and respiratory effort cease."><rect width="365" height="252" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#263a47"><text x="12" y="26" font-weight="bold">Event A</text><text x="12" y="132" font-weight="bold">Event B</text>' + box(41, 114) + box(148, 218) + ys.map((y, i) => '<text x="13" y="' + (y + 4) + '">' + (i % 2 ? 'Effort' : 'Airflow') + '</text>').join('') + tr(64, true, 8, '#396c91') + tr(99, false, 8, '#96623e') + tr(168, true, 8, '#396c91') + tr(202, true, 8, '#96623e') + '<text x="92" y="241">Shaded interval = 15 seconds</text></g></svg>';
}

function metaboliteBranches1724() {
  const y = v => 203 - v * .49,
    groups = [{
      x: 105,
      label: 'Methylated pool',
      v: 15
    }, {
      x: 242,
      label: 'Thioguanine pool',
      v: 280
    }];
  const grid = [0, 100, 200, 300].map(v => '<path d="M53 ' + y(v) + 'H300" stroke="#dbe2e7"/><text x="44" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
  const groupsvg = groups.map(g => '<rect x="' + (g.x - 22) + '" y="' + y(100) + '" width="19" height="49" fill="#9aa8b4"/><rect x="' + (g.x + 3) + '" y="' + y(g.v) + '" width="19" height="' + g.v * .49 + '" fill="#357396"/><text x="' + g.x + '" y="222" text-anchor="middle">' + g.label + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="361" height="258" viewBox="0 0 361 258" role="img" aria-label="Relative to reference 100 for each branch, the patient has 15 units of methylated metabolites and 280 units of thioguanine nucleotides."><rect width="361" height="258" fill="white"/><g fill="#223b48" font-family="Arial,sans-serif" font-size="12"><text x="12" y="22" font-size="14">Metabolite amount (% of reference)</text>' + grid + groupsvg + '<rect x="66" y="239" width="11" height="11" fill="#9aa8b4"/><text x="82" y="249">Reference</text><rect x="200" y="239" width="11" height="11" fill="#357396"/><text x="216" y="249">Patient</text></g></svg>';
}
function trialAssignment1724() {
  const box = (x, y, w, t, c) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="31" rx="4" fill="' + c + '" stroke="#68818d"/><text x="' + (x + w / 2) + '" y="' + (y + 20) + '" text-anchor="middle">' + t + '</text>';
  return '<svg xmlns="http://www.w3.org/2000/svg" width="432" height="221" viewBox="0 0 432 221" role="img" aria-label="80 enrolled: 60 mild, 20 severe. Within mild, 30 receive A and 30 B. Within severe, 10 receive A and 10 B."><rect width="432" height="221" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#26424e"><path d="M216 46V64H111V78M216 64H321V78M111 109V139H59V155M111 139H161V155M321 109V139H270V155M321 139H373V155" fill="none" stroke="#617e8b" stroke-width="1.7"/>' + box(154, 15, 124, '80 enrolled', '#dfe8ed') + box(54, 78, 114, '60 mild', '#e9edf1') + box(264, 78, 114, '20 severe', '#e9edf1') + box(15, 155, 87, 'A: 30', '#deeced') + box(117, 155, 87, 'B: 30', '#f3e6d6') + box(226, 155, 87, 'A: 10', '#deeced') + box(329, 155, 87, 'B: 10', '#f3e6d6') + '</g></svg>';
}

function synapticAmplitudes1764() {
  const b = [text(234, 20, 'Endplate response amplitudes', {
      size: 15,
      bold: true
    })],
    y = v => 163 - 25 * v;
  b.push(text(6, 39, 'Mean (mV)', {
    size: 10,
    anchor: 'start'
  }), line(61, y(0), 61, y(4.6)), line(61, y(0), 417, y(0)));
  for (const v of [0, 1, 2, 3, 4]) b.push(line(57, y(v), 61, y(v)), text(50, y(v) + 4, String(v), {
    size: 10,
    anchor: 'end'
  }));
  for (const [i, [label, a, c]] of [['Miniature', .5, .5], ['Evoked', 4, 2]].entries()) {
    const xx = 105 + 175 * i;
    b.push(rect(xx, y(a), 35, 25 * a, {
      fill: '#444'
    }), rect(xx + 41, y(c), 35, 25 * c, {
      fill: '#bbb'
    }), text(xx + 38, 181, label, {
      size: 12
    }));
  }
  b.push(rect(98, 200, 14, 12, {
    fill: '#444'
  }), text(119, 210, 'Condition A', {
    size: 11,
    anchor: 'start'
  }), rect(253, 200, 14, 12, {
    fill: '#bbb'
  }), text(274, 210, 'Condition B', {
    size: 11,
    anchor: 'start'
  }));
  return doc(442, 228, b);
}

function arterialRunoff1764() {
  const b = [text(238, 19, 'Reservoir pressure after inflow stops', {
      size: 14,
      bold: true
    })],
    x = t => 75 + 350 * t,
    y = p => 168 - p;
  b.push(line(x(0), y(0), x(0), y(120)), line(x(0), y(0), x(.9), y(0)), text(9, 38, 'mm Hg', {
    anchor: 'start',
    size: 11
  }));
  for (const p of [0, 30, 60, 90, 120]) b.push(line(x(0) - 4, y(p), x(0), y(p)), text(x(0) - 7, y(p) + 3, String(p), {
    size: 10,
    anchor: 'end'
  }));
  for (const t of [0, .2, .4, .6, .8]) b.push(line(x(t), y(0), x(t), y(0) + 4), text(x(t), y(0) + 17, String(t), {
    size: 10
  }));
  for (const [n, tau] of [['A', .38], ['B', .85]]) {
    const pts = [];
    for (let j = 0; j <= 90; j++) {
      const t = j / 100;
      pts.push([x(t), y(110 * Math.exp(-t / tau))]);
    }
    b.push(path(pts, {
      w: 2
    }), text(x(.88) + 11, y(110 * Math.exp(-.88 / tau)), n, {
      size: 12,
      bold: true
    }));
  }
  b.push(text(234, 205, 'Time (s)', {
    size: 12
  }));
  return doc(429, 220, b);
}

function voidTraces1764() {
  const x = t => 68 + 42 * t,
    xx = [0, 1, 2, 3, 4, 5, 6];
  function panel(y0, scale, vs, ticks, label, c) {
    const y = v => y0 - v * scale;
    return '<text x="12" y="' + (y0 - scale * ticks[ticks.length - 1] - 15) + '" font-weight="bold">' + label + '</text>' + ticks.map(v => '<path d="M68 ' + y(v) + 'H320" stroke="#dae3e6"/><text x="56" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('') + '<polyline points="' + xx.map((t, i) => x(t) + ',' + y(vs[i])).join(' ') + '" fill="none" stroke="' + c + '" stroke-width="2.7"/>';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="378" height="302" viewBox="0 0 378 302" role="img" aria-label="During voiding, detrusor pressure rises from 10 to 85 cm water and urinary flow remains approximately 4 to 5 mL per second."><rect width="378" height="302" fill="white"/><g fill="#294450" font-family="Arial,sans-serif" font-size="12"><rect x="110" y="41" width="168" height="208" fill="#edf2f3"/>' + panel(123, .74, [10, 12, 80, 85, 82, 70, 10], [0, 40, 80, 100], 'Detrusor pressure (cm H₂O)', '#376c8d') + panel(247, 5, [0, 0, 4, 5, 4, 2, 0], [0, 5, 10, 15], 'Urinary flow (mL/s)', '#9e643d') + '<text x="193" y="273" text-anchor="middle">Shaded = attempted void</text></g></svg>';
}
function lobularMap1764() {
  const rows = [-40, -20, 0, 20, 40].map(v => '<path d="M125 ' + (105 + v) + 'Q193 ' + (130 + .7 * v) + ' 287 ' + (122 + .18 * v) + '" fill="none" stroke="#e1c9a9" stroke-width="12"/><path d="M125 ' + (115 + v) + 'Q193 ' + (140 + .7 * v) + ' 287 ' + (130 + .18 * v) + '" fill="none" stroke="#a3c5d3" stroke-width="4"/>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="390" height="217" viewBox="0 0 390 217" role="img" aria-label="P lies beside the labeled arterial branch and bile duct at the periphery. Q lies in a single channel at the center."><rect width="390" height="217" fill="white"/><g font-family="Arial,sans-serif" fill="#2a414c"><text x="15" y="24" font-size="14">Schematic of one lobular radius</text>' + rows + '<ellipse cx="98" cy="102" rx="32" ry="28" fill="#bdd5df" stroke="#6c98a8" stroke-width="2"/><circle cx="128" cy="67" r="12" fill="#ddb8ae" stroke="#9c675d" stroke-width="4"/><circle cx="82" cy="148" r="13" fill="#f3ecd7" stroke="#9a9d6b" stroke-width="7"/><ellipse cx="299" cy="127" rx="27" ry="22" fill="#bed7e0" stroke="#7399a7" stroke-width="2"/><text x="99" y="108" text-anchor="middle" font-weight="bold">P</text><text x="299" y="133" text-anchor="middle" font-weight="bold">Q</text><text x="79" y="188" text-anchor="middle" font-size="12">Periphery</text><path d="M137 60L158 45H169 M69 148H45L34 163" fill="none" stroke="#44525b"/><text x="172" y="47" font-size="11">Arterial branch</text><text x="10" y="176" font-size="11">Bile duct</text><text x="299" y="188" text-anchor="middle" font-size="12">Center</text></g></svg>';
}

function survivalWindow1764() {
  const x = t => 73 + 88 * t,
    y = s => 190 - 132 * s;
  const axes = [0, .2, .4, .6, .8, 1].map(v => '<path d="M73 ' + y(v) + 'H337" stroke="#d8e1e5"/><text x="63" y="' + (y(v) + 4) + '" text-anchor="end">' + v.toFixed(1) + '</text>').join('');
  const xt = [0, 1, 2, 3].map(v => '<text x="' + x(v) + '" y="209" text-anchor="middle">' + v + '</text>').join('');
  const arm = (mid, end) => 'M73 58H161V' + y(mid) + 'H249V' + y(end) + 'H337';
  return '<svg xmlns="http://www.w3.org/2000/svg" width="381" height="244" viewBox="0 0 381 244" role="img" aria-label="Both groups start at one. The solid curve steps to 0.8 and then 0.6; the dashed curve to 0.6 and then 0.4."><rect width="381" height="244" fill="white"/><g fill="#294450" font-family="Arial,sans-serif" font-size="13"><text x="16" y="25">Fraction surviving</text><path d="M171 22h25" stroke="#21637a" stroke-width="3"/><text x="201" y="26">A</text><path d="M246 22h25" stroke="#994b37" stroke-width="3" stroke-dasharray="6 4"/><text x="276" y="26">B</text>' + axes + xt + '<path d="' + arm(.8, .6) + '" stroke="#21637a" stroke-width="3" fill="none"/><path d="' + arm(.6, .4) + '" stroke="#994b37" stroke-width="3" stroke-dasharray="6 4" fill="none"/><text x="202" y="234" text-anchor="middle">Time since assignment (years)</text></g></svg>';
}

function spectralResponses1804() {
  const b = [text(240, 19, 'Normalized spectral sensitivity', {
      size: 14,
      bold: true
    })],
    x = v => 63 + (v - 420) * 1.32,
    y = z => 164 - 110 * z;
  b.push(line(x(420), y(0), x(690), y(0)), line(x(420), y(0), x(420), y(1.06)));
  for (const z of [0, .5, 1]) b.push(line(x(420) - 4, y(z), x(420), y(z)), text(x(420) - 7, y(z) + 4, String(z), {
    size: 10,
    anchor: 'end'
  }));
  for (const v of [450, 500, 550, 600, 650]) b.push(line(x(v), y(0), x(v), y(0) + 4), text(x(v), y(0) + 16, String(v), {
    size: 10
  }));
  const daytime = [[420, .004], [440, .023], [460, .06], [480, .139], [500, .323], [505, .407], [520, .71], [540, .954], [555, 1], [570, .952], [590, .757], [610, .503], [630, .265], [640, .175], [650, .107], [670, .032], [690, .008]];
  const dim = [[420, .096], [440, .328], [460, .567], [480, .793], [500, .982], [505, .998], [510, .997], [520, .935], [540, .65], [555, .402], [570, .208], [590, .066], [610, .016], [630, .0033], [640, .0015], [650, .00068], [670, .00015], [690, .00004]];
  b.push(smooth(daytime.map(([v, z]) => [x(v), y(z)]), {
    w: 2
  }), smooth(dim.map(([v, z]) => [x(v), y(z)]), {
    w: 2,
    dash: '5 3'
  }));
  for (const [tag, v] of [['X', 505], ['Y', 555], ['Z', 640]]) b.push(line(x(v), 43, x(v), y(0), {
    w: .7,
    dash: '2 3',
    stroke: '#777'
  }), text(x(v), 39, tag, {
    size: 11,
    bold: true
  }));
  b.push(text(240, 198, 'Wavelength (nm)', {
    size: 12
  }), line(105, 217, 129, 217), text(135, 221, 'Daylight', {
    anchor: 'start',
    size: 11
  }), line(249, 217, 273, 217, {
    dash: '5 3'
  }), text(280, 221, 'Dim', {
    anchor: 'start',
    size: 11
  }));
  return doc(449, 237, b);
}
function spindleTraces1804() {
  const b = [text(222, 20, 'Primary spindle afferent', {
      size: 14,
      bold: true
    })],
    x = t => 86 + t * 61;
  b.push(rect(x(1.6), 34, x(4) - x(1.6), 128, {
    fill: '#eee',
    stroke: '#eee'
  }), text(x(2.8), 47, 'Shortening', {
    size: 11
  }));
  for (const [name, y, quiet] of [['I', 85, false], ['II', 143, true]]) {
    b.push(text(55, y + 2, 'Trial ' + name, {
      size: 11,
      anchor: 'end'
    }), line(x(0), y, x(5.3), y, {
      w: 1
    }));
    for (let t = .12; t < 5.28; t += .19) {
      if (quiet && t >= 1.6 && t <= 4) continue;
      b.push(line(x(t), y, x(t), y - 19, {
        w: 1.15
      }));
    }
  }
  b.push(line(x(0), 174, x(5.3), 174));
  for (let t = 0; t <= 5; t++) b.push(line(x(t), 174, x(t), 178), text(x(t), 191, String(t), {
    size: 10
  }));
  b.push(text(245, 212, 'Time (s)', {
    size: 12
  }));
  return doc(435, 225, b);
}

function captureRecording1804() {
  const b = [text(265, 18, 'Simultaneous chamber recordings', {
      size: 15,
      bold: true
    })],
    x = t => 91 + 130 * t;
  for (const [y, l] of [[72, 'Atrial'], [145, 'Ventricular']]) b.push(text(77, y + 4, l, {
    anchor: 'end',
    size: 11
  }), line(x(0), y, x(2.82), y, {
    w: .7,
    stroke: '#bbb'
  }));
  const atr = [.07, .74, 1.41, 2.08, 2.75],
    vent = [.11, .47, .83, 1.19, 1.51, 1.91, 2.27, 2.63],
    g = (t, m, sd) => Math.exp(-((t - m) ** 2) / (2 * sd * sd));
  const aa = [],
    vv = [];
  for (let j = 0; j <= 1410; j++) {
    const t = j / 500;
    let a = 0,
      v = 0;
    for (const e of atr) a += 13 * g(t, e, .013) - 5 * g(t, e + .025, .015);
    for (const e of vent) {
      const k = t - e;
      if (e === 1.51) v += -6 * g(k, -.016, .005) + 37 * g(k, 0, .007) - 9 * g(k, .018, .006);else v += 23 * g(k, -.029, .021) - 23 * g(k, .027, .033);
    }
    aa.push([x(t), 72 - a]);
    vv.push([x(t), 145 - v]);
  }
  b.push(path(aa, {
    w: 1.5
  }), path(vv, {
    w: 1.7
  }));
  for (const [s, t] of [['X', .83], ['Y', 1.51]]) b.push(text(x(t), 97, s, {
    size: 12,
    bold: true
  }), line(x(t), 101, x(t), 108, {
    w: 1
  }));
  b.push(line(x(0), 185, x(2.82), 185));
  for (const t of [0, .5, 1, 1.5, 2, 2.5]) b.push(line(x(t), 185, x(t), 189), text(x(t), 202, String(t), {
    size: 10
  }));
  b.push(text(267, 216, 'Time (s)', {
    size: 11
  }));
  const ref = [];
  for (let j = 0; j <= 80; j++) {
    const k = (j - 40) / 500;
    ref.push([302 + 130 * k, 245 - (-6 * g(k, -.016, .005) + 37 * g(k, 0, .007) - 9 * g(k, .018, .006)) * .65]);
  }
  b.push(text(276, 247, 'Normal QRS reference', {
    anchor: 'end',
    size: 11
  }), path(ref, {
    w: 1.4
  }));
  return doc(479, 262, b);
}
function nitrogenBoundary1804() {
  const b = [text(244, 20, 'Single-breath nitrogen washout', {
      size: 15,
      bold: true
    })],
    x = v => 68 + .93 * v,
    y = n => 166 - 2.3 * n;
  b.push(path([[x(90), y(0)], [x(150), y(0)], [x(150), y(21)], [x(90), y(0)]], {
    fill: '#bbb',
    stroke: '#bbb',
    w: 1
  }), path([[x(150), y(21)], [x(150), y(42)], [x(210), y(42)], [x(150), y(21)]], {
    fill: '#bbb',
    stroke: '#bbb',
    w: 1
  }), line(x(90), y(42), x(355), y(42), {
    dash: '3 3',
    stroke: '#999',
    w: 1
  }), line(x(150), y(0), x(150), y(42), {
    w: 1.4
  }));
  b.push(line(x(0), y(0), x(0), y(48)), line(x(0), y(0), x(360), y(0)), text(6, 43, 'Nitrogen (%)', {
    size: 10,
    anchor: 'start'
  }));
  for (const v of [0, 10, 20, 30, 40]) b.push(line(x(0) - 4, y(v), x(0), y(v)), text(x(0) - 7, y(v) + 3, String(v), {
    size: 10,
    anchor: 'end'
  }));
  for (const v of [0, 50, 100, 150, 200, 250, 300, 350]) b.push(line(x(v), y(0), x(v), y(0) + 4), text(x(v), y(0) + 17, String(v), {
    size: 10
  }));
  b.push(path([[x(0), y(0)], [x(90), y(0)], [x(210), y(42)], [x(360), y(42)]], {
    w: 2.2
  }), text(235, 204, 'Cumulative expired volume (mL)', {
    size: 12
  }));
  return doc(432, 221, b);
}

function apicalMilk1804() {
  return '<svg xmlns="http://www.w3.org/2000/svg" width="430" height="236" viewBox="0 0 430 236" role="img" aria-label="P shows a large droplet wrapped by an outward bulge of the apical membrane. Q shows an open vesicle expelling small particles."><rect width="430" height="236" fill="white"/><g font-family="Arial,sans-serif" fill="#2b4452"><text x="16" y="25">Lumen</text><text x="16" y="220">Cell interior</text><text x="113" y="38" text-anchor="middle" font-size="18">P</text><text x="313" y="38" text-anchor="middle" font-size="18">Q</text><path d="M15 139H79Q101 139 101 129C58 108 71 62 108 60C160 52 173 105 134 128Q131 139 154 139H276Q294 138 294 142C262 188 348 197 335 151Q326 137 346 139H414V198H15Z" fill="#e0eff0"/><path d="M15 139H79Q101 139 101 129C58 108 71 62 108 60C160 52 173 105 134 128Q131 139 154 139H276Q294 138 294 142C262 188 348 197 335 151Q326 137 346 139H414" fill="none" stroke="#527d86" stroke-width="3"/><ellipse cx="116" cy="96" rx="34" ry="30" fill="#e8c779" stroke="#967a42" stroke-width="2"/><g fill="#836395"><circle cx="311" cy="159" r="4"/><circle cx="320" cy="150" r="4"/><circle cx="311" cy="135" r="4"/><circle cx="321" cy="119" r="4"/><circle cx="302" cy="103" r="4"/><circle cx="326" cy="88" r="4"/></g></g></svg>';
}
function filtration1804() {
  const x = v => 68 + 24 * v,
    y = v => 180 - 3 * v;
  const grid = [0, 10, 20, 30, 40].map(v => '<path d="M68 ' + y(v) + 'H309" stroke="#dae3e6"/><text x="56" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="235" viewBox="0 0 400 235" role="img" aria-label="Control and disease filtration lines rise from zero to 40 and 20 nanoliters per minute, respectively, at 10 millimeters of mercury."><rect width="400" height="235" fill="white"/><g fill="#294550" font-family="Arial,sans-serif" font-size="13"><text x="14" y="28">Filtration (nL/min)</text>' + grid + '<path d="M68 180L308 60" fill="none" stroke="#216579" stroke-width="3"/><path d="M68 180L308 120" fill="none" stroke="#975642" stroke-dasharray="6 3" stroke-width="3"/><text x="315" y="65">Control</text><text x="315" y="124">Disease</text><text x="68" y="199" text-anchor="middle">0</text><text x="188" y="199" text-anchor="middle">5</text><text x="308" y="199" text-anchor="middle">10</text><text x="188" y="223" text-anchor="middle">Net filtration pressure (mm Hg)</text></g></svg>';
}

function patch1804() {
  const y = v => 174 - 1.16 * v;
  const grid = [0, 20, 40, 60, 80, 100].map(v => '<path d="M63 ' + y(v) + 'H329" stroke="#e0e5e7"/><text x="53" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="365" height="222" viewBox="0 0 365 222" role="img" aria-label="The intensity begins at 100, falls to 20 with bleaching, and later recovers to a plateau of 72."><rect width="365" height="222" fill="white"/><g fill="#2a4650" font-family="Arial,sans-serif" font-size="12"><text x="12" y="25">Patch intensity (corrected units)</text>' + grid + '<path d="M64 58H105V150.8C117 129 131 110 153 100S198 90.48 217 90.48H328" fill="none" stroke="#2b677b" stroke-width="3"/><text x="334" y="95">72</text><text x="105" y="196" text-anchor="middle">Bleach</text><text x="312" y="196" text-anchor="middle">60 s</text></g></svg>';
}
function contactThreshold1844() {
  const b = [text(232, 19, 'Two-point orientation discrimination', {
      size: 14,
      bold: true
    })],
    x = d => 67 + 20 * d,
    y = p => 165 - (p - 50) * 2.2;
  b.push(line(x(0), y(50), x(0), y(102)), line(x(0), y(50), x(17), y(50)), line(x(0), y(75), x(17), y(75), {
    stroke: '#777',
    dash: '3 3',
    w: 1
  }), text(12, 38, '% correct', {
    size: 10,
    anchor: 'start'
  }));
  for (const p of [50, 60, 75, 90, 100]) b.push(line(x(0) - 4, y(p), x(0), y(p)), text(x(0) - 7, y(p) + 4, String(p), {
    size: 10,
    anchor: 'end'
  }));
  for (const d of [0, 2, 4, 6, 8, 10, 12, 14, 16]) b.push(line(x(d), y(50), x(d), y(50) + 4), text(x(d), y(50) + 17, String(d), {
    size: 10
  }));
  for (const [name, th, ls] of [['A', 4, null], ['B', 10, '5 3']]) {
    const pts = [];
    for (let j = 0; j <= 170; j++) {
      const d = j / 10;
      pts.push([x(d), y(50 + 50 * (1 - Math.exp(-Math.LN2 * (d / th) ** 2)))]);
    }
    b.push(path(pts, {
      w: 2,
      dash: ls
    }));
  }
  b.push(text(236, 205, 'Point separation (mm)', {
    size: 12
  }), line(111, 221, 131, 221), text(137, 224, 'A', {
    size: 11,
    anchor: 'start'
  }), line(253, 221, 273, 221, {
    dash: '5 3'
  }), text(279, 224, 'B', {
    size: 11,
    anchor: 'start'
  }));
  return doc(436, 237, b);
}
function evokedOnsets1844() {
  const b = [text(248, 20, 'Compound muscle responses', {
      size: 15,
      bold: true
    })],
    x = t => 83 + 25 * t;
  for (const [name, y, delay] of [['Distal', 74, 4], ['Proximal', 141, 8]]) {
    b.push(text(67, y + 3, name, {
      size: 11,
      anchor: 'end'
    }));
    const pts = [];
    for (let j = 0; j <= 420; j++) {
      const t = j / 30,
        d = t - delay,
        v = d < 0 ? 0 : d <= .55 ? -32 * Math.sin(d / .55 * Math.PI / 2) : d <= 1.4 ? -32 * Math.cos((d - .55) / .85 * Math.PI / 2) : d <= 2.8 ? 17 * Math.sin((d - 1.4) / 1.4 * Math.PI) : 0;
      pts.push([x(t), y + v]);
    }
    b.push(path(pts, {
      w: 1.8
    }), line(x(0), y + 5, x(0), y - 7, {
      w: 1
    }));
  }
  b.push(line(x(0), 179, x(14), 179));
  for (let t = 0; t <= 14; t += 2) b.push(line(x(t), 179, x(t), 183), text(x(t), 197, String(t), {
    size: 10
  }));
  b.push(text(245, 218, 'Time after stimulus (ms)', {
    size: 12
  }));
  return doc(456, 233, b);
}

function endSystolicPoints1844() {
  const b = [text(230, 19, 'End-systolic measurements', {
      size: 15,
      bold: true
    })],
    x = v => 66 + (v - 20) * 7.6,
    y = v => 181 - v;
  b.push(line(x(20), y(0), x(64), y(0)), line(x(20), y(0), x(20), y(140)), text(17, 119, 'Pressure (mm Hg)', {
    size: 11,
    rotate: -90
  }));
  for (const v of [20, 30, 40, 50, 60]) b.push(line(x(v), y(0), x(v), y(0) + 4), text(x(v), y(0) + 17, String(v), {
    size: 10
  }));
  for (const v of [0, 20, 40, 60, 80, 100, 120, 140]) b.push(line(x(20) - 4, y(v), x(20), y(v)), text(x(20) - 7, y(v) + 3, String(v), {
    size: 10,
    anchor: 'end'
  }));
  for (const [name, k] of [['A', 2], ['B', 3]]) {
    b.push(line(x(34), y(14 * k), x(60), y(40 * k), {
      dash: name === 'A' ? '5 3' : null
    }));
    for (const v of [35, 40, 45, 50, 55, 60]) b.push(name === 'A' ? circle(x(v), y((v - 20) * k), 3.2) : rect(x(v) - 3, y((v - 20) * k) - 3, 6, 6, {
      fill: '#000'
    }));
    b.push(text(x(61.8), y(40 * k) + 4, name, {
      size: 12,
      bold: true
    }));
  }
  b.push(text(235, 222, 'End-systolic volume (mL)', {
    size: 12
  }));
  return doc(430, 234, b);
}
function twitchSequence1844() {
  const b = [text(215, 18, 'Ventricular muscle force', {
      size: 15,
      bold: true
    })],
    xpos = t => 42 + 42 * t,
    base = 156,
    beats = [[.55, 55], [1.7, 55], [2.85, 55], [3.52, 30], [5.15, 82], [6.30, 55], [7.45, 55]];
  const pts = [];
  for (let i = 0; i <= 805; i++) {
    const t = i / 100;
    let f = 0;
    for (const [s, h] of beats) {
      const z = (t - s) / .62;
      if (z >= 0 && z <= 1) f += h * Math.sin(Math.PI * z) ** 2;
    }
    pts.push([xpos(t), base - f]);
  }
  b.push(line(42, base, 389, base), line(42, base, 42, 40), text(17, 104, 'Force (relative units)', {
    size: 10,
    rotate: -90
  }), path(pts, {
    w: 2
  }), text(222, 190, 'Time', {
    size: 12
  }));
  for (const [idx, label] of [[3, 'P'], [4, 'Q'], [5, 'R']]) {
    const [s, h] = beats[idx];
    b.push(text(xpos(s + .31), base - h - 9, label, {
      size: 12,
      bold: true
    }));
  }
  return doc(418, 206, b);
}

function foldMotion1844() {
  const panel = (cx, l, r, title) => '<text x="' + cx + '" y="41" text-anchor="middle" font-weight="bold">' + title + '</text><ellipse cx="' + cx + '" cy="123" rx="63" ry="65" fill="#f4e4df" stroke="#a58784" stroke-width="2"/><path d="M' + cx + ' 71L' + (cx - l) + ' 154Q' + cx + ' 166 ' + (cx + r) + ' 154Z" fill="#354350" stroke="#f9f3ed" stroke-width="6"/><text x="' + (cx - 41) + '" y="132" text-anchor="middle">R</text><text x="' + (cx + 41) + '" y="132" text-anchor="middle">L</text>';
  return '<svg xmlns="http://www.w3.org/2000/svg" width="385" height="228" viewBox="0 0 385 228" role="img" aria-label="On inspiration the posterior end of the right vocal fold moves laterally, while the left remains close to midline."><rect width="385" height="228" fill="white"/><g fill="#294451" font-family="Arial,sans-serif" font-size="12"><text x="192" y="17" text-anchor="middle">Anterior is up</text>' + panel(98, 8, 8, 'Quiet expiration') + panel(280, 37, 8, 'Deep inspiration') + '<text x="192" y="214" text-anchor="middle">R and L denote the patient’s right and left</text></g></svg>';
}
function settingIntervals1844() {
  const x = v => 165 + (Math.log(v) - Math.log(.45)) / (Math.log(1.4) - Math.log(.45)) * 206;
  const ticks = [.5, .7, 1, 1.3].map(v => '<path d="M' + x(v) + ' 141v6" stroke="#73868d"/><text x="' + x(v) + '" y="165" text-anchor="middle">' + v.toFixed(1) + '</text>').join('');
  const bar = (l, h, y, c) => '<path d="M' + x(l) + ' ' + y + 'H' + x(h) + 'M' + x(l) + ' ' + (y - 6) + 'v12M' + x(h) + ' ' + (y - 6) + 'v12" fill="none" stroke="' + c + '" stroke-width="3"/>';
  return '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="205" viewBox="0 0 400 205" role="img" aria-label="The pooled risk ratio is 0.80. Its mean confidence interval runs from 0.73 to 0.88; the prediction interval from 0.49 to 1.31."><rect width="400" height="205" fill="white"/><g fill="#294551" font-family="Arial,sans-serif" font-size="12"><text x="12" y="30">Harmful outcome, treatment versus control</text><text x="12" y="75">95% CI for mean</text><text x="12" y="119">95% prediction interval</text><path d="M' + x(1) + ' 47V142" stroke="#74818a" stroke-dasharray="4 3"/>' + bar(.73, .88, 71, '#246174') + bar(.49, 1.31, 115, '#9b6048') + '<circle cx="' + x(.8) + '" cy="71" r="4.5" fill="#194959"/><path d="M165 141H371" stroke="#73868d"/>' + ticks + '<text x="268" y="190" text-anchor="middle">Risk ratio (log scale)</text></g></svg>';
}

function corticalResponses1884() {
  const b = [text(225, 18, 'Regional measurements during stimulation', {
      size: 14,
      bold: true
    })],
    y = v => 183 - v * .86;
  b.push(line(70, 183, 392, 183), line(70, 183, 70, 35), text(20, 111, 'Percent of baseline', {
    size: 11,
    rotate: -90
  }));
  for (const n of [0, 50, 100, 150]) b.push(line(66, y(n), 70, y(n)), text(62, y(n) + 3, String(n), {
    size: 10,
    anchor: 'end'
  }));
  for (const [i, v] of [[0, [150, 110]], [1, [110, 110]]]) {
    const x = 108 + i * 137;
    v.forEach((val, j) => b.push(rect(x + j * 40, y(val), 34, 183 - y(val), {
      fill: j ? '#ddd' : '#333'
    })));
    b.push(text(x + 37, 199, i ? 'B' : 'A', {
      size: 12,
      bold: true
    }));
  }
  b.push(rect(99, 212, 13, 10, {
    fill: '#333'
  }), text(118, 221, 'Blood flow', {
    size: 11,
    anchor: 'start'
  }), rect(212, 212, 13, 10, {
    fill: '#ddd'
  }), text(231, 221, 'Oxygen consumption', {
    size: 11,
    anchor: 'start'
  }));
  return doc(428, 234, b);
}

function tendonPairs1884() {
  const b = [text(240, 18, 'Tendon transducer recordings', {
    size: 14,
    bold: true
  })];
  for (const [i, tag] of [[0, 'I'], [1, 'II']]) {
    const x = 80 + i * 174;
    b.push(text(x + 70, 38, 'Protocol ' + tag, {
      size: 12,
      bold: true
    }));
    for (const [j, name] of [[0, 'Extension'], [1, 'Force']]) {
      const y = 88 + j * 70;
      b.push(line(x, y, x + 143, y, {
        stroke: '#aaa',
        w: 1
      }));
      if (!i) b.push(text(69, y - 8, name, {
        size: 10,
        anchor: 'end'
      }));
      const coords = [[x, y], [x + 20, y], [x + 20, y - 21]];
      for (let t = 0; t <= 110; t += 2) {
        let h = 21;
        if (i === 0 && j === 1) h = 35 - 17 * (1 - Math.exp(-t / 25));
        if (i === 1 && j === 0) h = 17 + 18 * (1 - Math.exp(-t / 25));
        coords.push([x + 21 + t, y - h]);
      }
      b.push(path(coords, {
        w: 2
      }));
    }
    b.push(text(x + 68, 181, 'Time', {
      size: 11
    }));
  }
  return doc(426, 196, b);
}
function reflectedWave1884() {
  const b = [text(222, 17, 'Reflected aortic pressure components', {
      size: 14,
      bold: true
    })],
    x = t => 56 + t * .66,
    y = p => 153 - p * 3.4;
  b.push(line(x(0), y(0), x(512), y(0)), line(x(0), y(0), x(0), y(30)), line(x(300), 38, x(300), y(0), {
    dash: '3 3',
    stroke: '#777',
    w: 1
  }), text(x(300), 33, 'Valve closure', {
    size: 11
  }), text(19, 116, 'Pressure (mm Hg)', {
    size: 10,
    rotate: -90
  }));
  for (const t of [0, 100, 200, 300, 400, 500]) b.push(line(x(t), y(0), x(t), y(0) + 4), text(x(t), y(0) + 17, String(t), {
    size: 10
  }));
  for (const p of [0, 10, 20, 30]) b.push(line(x(0) - 4, y(p), x(0), y(p)), text(x(0) - 6, y(p) + 3, String(p), {
    size: 10,
    anchor: 'end'
  }));
  for (const [name, start, dash] of [['A', 125, null], ['B', 300, '5 3']]) {
    const pts = [];
    for (let t = 0; t <= 510; t += 2) {
      const z = (t - start) / 185;
      pts.push([x(t), y(z > 0 && z < 1 ? 25 * Math.sin(Math.PI * z) ** 2 : 0)]);
    }
    b.push(path(pts, {
      dash,
      w: 2
    }), text(x(start + 92), y(25) - 6, name, {
      bold: true,
      size: 12
    }));
  }
  b.push(text(223, 192, 'Time from onset of ejection (ms)', {
    size: 12
  }));
  return doc(418, 207, b);
}

function vascularPools1924() {
  const b = [text(230, 20, 'Tracked mature neutrophils', {
      size: 15,
      bold: true
    })],
    x = t => 77 + (t + 8) * 9,
    y = v => 174 - (v - 20) * 2.5;
  b.push(line(x(-8), y(20), x(28), y(20)), line(x(-8), y(20), x(-8), y(74)), line(x(0), 30, x(0), y(20), {
    dash: '2 3',
    stroke: '#888'
  }), text(x(0), 30, 'Stimulus', {
    size: 10
  }), text(19, 102, 'Labeled cells (relative units)', {
    size: 10,
    rotate: -90
  }));
  for (const t of [-5, 0, 5, 10, 15, 20, 25]) b.push(line(x(t), y(20), x(t), y(20) + 3), text(x(t), y(20) + 15, String(t), {
    size: 10
  }));
  for (const v of [20, 30, 40, 50, 60, 70]) b.push(line(x(-8) - 3, y(v), x(-8), y(v)), text(x(-8) - 6, y(v) + 3, String(v), {
    size: 10,
    anchor: 'end'
  }));
  for (const [initial, end, ds] of [[40, 65, null], [60, 35, '5 3']]) {
    const pts = [];
    for (let t = -8; t <= 27; t += .25) {
      const z = t < 0 ? 0 : Math.min(1, t / 10),
        f = z * z * (3 - 2 * z);
      pts.push([x(t), y(initial + (end - initial) * f)]);
    }
    b.push(path(pts, {
      dash: ds
    }));
  }
  b.push(text(232, 208, 'Time (min)', {
    size: 11
  }), line(65, 224, 86, 224), text(94, 228, 'Freely circulating', {
    size: 10,
    anchor: 'start'
  }), line(229, 224, 250, 224, {
    dash: '5 3'
  }), text(258, 228, 'Wall-associated', {
    size: 10,
    anchor: 'start'
  }));
  return doc(429, 242, b);
}
function prismErrors1924() {
  const b = [text(236, 18, 'Horizontal endpoint error', {
      size: 14,
      bold: true
    })],
    x = t => 64 + 10 * t,
    y = e => 113 - e * 8;
  b.push(line(x(0), y(0), x(35), y(0), {
    stroke: '#888',
    w: 1
  }), line(x(0), y(-8), x(0), y(8)), line(x(5.5), 36, x(5.5), y(-8), {
    dash: '3 3',
    stroke: '#888'
  }), line(x(23.5), 36, x(23.5), y(-8), {
    dash: '3 3',
    stroke: '#888'
  }), text(x(3), 37, 'Baseline', {
    size: 9
  }), text(x(14), 37, 'Prisms on', {
    size: 10
  }), text(x(29), 37, 'Prisms off', {
    size: 10
  }), text(16, 111, 'Error (cm)', {
    size: 10,
    rotate: -90
  }));
  for (const e of [-8, -4, 0, 4, 8]) b.push(line(x(0) - 3, y(e), x(0), y(e)), text(x(0) - 6, y(e) + 3, String(e), {
    size: 10,
    anchor: 'end'
  }));
  const vals = [0, .2, -.1, .1, 0, 7.3, 6.1, 4.7, 3.4, 2.8, 2.1, 1.5, 1, .6, .2, .1, 0, .1, -.1, 0, .2, 0, .1, -6.9, -5.3, -3.6, -2.8, -2, -1.3, -1, -.7, -.3, -.2, -.1, 0];
  vals.forEach((e, i) => b.push(circle(x(i + 1), y(e), 2.5, {
    fill: '#333'
  })));
  b.push(text(237, 200, 'Successive reaches   (+ = rightward)', {
    size: 11
  }));
  return doc(437, 215, b);
}

function dietBreakpoint1924() {
  const b = [text(225, 18, 'Indicator oxidation across diets', {
      size: 14,
      bold: true
    })],
    x = v => 72 + 6.4 * v,
    y = v => 183 - 2 * v;
  b.push(line(x(0), y(0), x(52), y(0)), line(x(0), y(0), x(0), y(70)), text(19, 108, 'Oxidation (relative units)', {
    size: 10,
    rotate: -90
  }));
  for (const n of [0, 10, 20, 30, 40, 50]) b.push(line(x(n), y(0), x(n), y(0) + 3), text(x(n), y(0) + 15, String(n), {
    size: 10
  }));
  for (const n of [0, 20, 40, 60]) b.push(line(x(0) - 4, y(n), x(0), y(n)), text(x(0) - 6, y(n) + 3, String(n), {
    size: 10,
    anchor: 'end'
  }));
  b.push(path([[x(10), y(60)], [x(30), y(20)], [x(50), y(20)]], {
    w: 1.6
  }));
  for (const [i, v] of [[10, 59], [15, 51], [20, 40], [25, 29], [30, 20], [35, 19], [40, 20.5], [45, 19.5], [50, 21]]) b.push(circle(x(i), y(v), 2.8, {
    fill: '#333'
  }));
  b.push(text(240, 221, 'Test amino acid intake (mg/kg/day)', {
    size: 11
  }));
  return doc(432, 235, b);
}
function frontalRecords1924() {
  const b = [text(255, 18, 'Frontal-plane recordings', {
      bold: true,
      size: 15
    })],
    g = (t, c, w) => Math.exp(-1 * ((t - c) / w) ** 2);
  function sig(t, k) {
    const a = .15 * g(t, .18, .032) - .12 * g(t, .36, .012) + .95 * g(t, .39, .012) - .16 * g(t, .415, .016) + .25 * g(t, .65, .074),
      c = .08 * g(t, .18, .037) - .20 * g(t, .365, .014) + .37 * g(t, .392, .014) - .40 * g(t, .424, .018) + .10 * g(t, .64, .080);
    return k === 0 ? a : k === 1 ? a + c : c;
  }
  ['I', 'II', 'III'].forEach((z, j) => b.push(text(123 + j * 132, 41, 'Lead ' + z, {
    bold: true,
    size: 11
  })));
  for (let i = 0; i < 2; i++) {
    const y = 96 + 84 * i;
    b.push(text(55, y - 6, 'Record ' + (i + 1), {
      size: 10,
      anchor: 'end'
    }));
    for (let j = 0; j < 3; j++) {
      const x = 64 + j * 132,
        pts = [];
      for (let u = 0; u <= 125; u++) {
        const t = u / 125,
          k = i && j ? 3 - j : j,
          sign = i && j === 0 ? -1 : 1;
        pts.push([x + u, y - 31 * sign * sig(t, k)]);
      }
      b.push(line(x, y, x + 125, y, {
        stroke: '#ccc',
        w: .6
      }), path(pts, {
        w: 1.7
      }));
    }
  }
  b.push(text(249, 218, 'Identical gain, scale and beat alignment in both records', {
    size: 10
  }));
  return doc(474, 234, b);
}
function postureCapacity1924() {
  const b = [text(215, 18, 'Vital capacity by posture', {
      size: 14,
      bold: true
    })],
    y = v => 174 - v * 34;
  b.push(line(69, 174, 375, 174), line(69, 174, 69, 32), text(20, 103, 'Vital capacity (L)', {
    rotate: -90,
    size: 11
  }));
  for (const v of [0, 1, 2, 3, 4]) b.push(line(65, y(v), 69, y(v)), text(62, y(v) + 4, String(v), {
    anchor: 'end',
    size: 10
  }));
  for (const [i, sup] of [[0, 1.8], [1, 3.0]]) {
    const x = 110 + i * 135;
    [3.2, sup].forEach((v, j) => {
      b.push(rect(x + 34 * j, y(v), 29, 174 - y(v), {
        fill: j ? '#ddd' : '#333'
      }), text(x + 34 * j + 14.5, y(v) - 5, v.toFixed(1), {
        size: 10
      }));
    });
    b.push(text(x + 32, 191, i ? 'B' : 'A', {
      bold: true,
      size: 12
    }));
  }
  b.push(rect(112, 205, 13, 10, {
    fill: '#333'
  }), text(131, 214, 'Seated', {
    size: 11,
    anchor: 'start'
  }), rect(209, 205, 13, 10, {
    fill: '#ddd'
  }), text(228, 214, 'Supine', {
    size: 11,
    anchor: 'start'
  }));
  return doc(414, 228, b);
}

function regionVolumes1924() {
  const x = t => 59 + 238 * t,
    y = v => 111 - 1.48 * v,
    grid = [-35, 0, 35].map(v => '<path d="M59 ' + y(v) + 'H297" stroke="#dce4e7"/><text x="49" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
  function curve(sign) {
    return Array.from({
      length: 31
    }, (_, i) => {
      const t = i / 30,
        v = sign * 35 * (1 - Math.exp(-3 * t)) / (1 - Math.exp(-3));
      return (i ? 'L' : 'M') + x(t).toFixed(1) + ' ' + y(v).toFixed(1);
    }).join('');
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="388" height="218" viewBox="0 0 388 218" role="img" aria-label="After occlusion A loses 35 mL, B gains 35 mL and total volume does not change."><rect width="388" height="218" fill="white"/><g fill="#294652" font-family="Arial,sans-serif" font-size="12"><text x="15" y="24">Change in regional gas volume (mL)</text>' + grid + '<path d="' + curve(-1) + '" stroke="#945039" fill="none" stroke-width="3"/><path d="' + curve(1) + '" stroke="#286a7e" fill="none" stroke-width="3"/><path d="M59 111H297" stroke="#617779" stroke-dasharray="4 4" stroke-width="2"/><text x="304" y="62">B</text><text x="304" y="115">Total</text><text x="304" y="166">A</text><text x="59" y="187" text-anchor="middle">0</text><text x="297" y="187" text-anchor="middle">1</text><text x="177" y="207" text-anchor="middle">Time after occlusion (s)</text></g></svg>';
}
function twoTension1924() {
  return '<svg xmlns="http://www.w3.org/2000/svg" width="374" height="211" viewBox="0 0 374 211" role="img" aria-label="Stretch raises tension on side X and lowers tension on side Y."><rect width="374" height="211" fill="white"/><g fill="#294652" font-family="Arial,sans-serif" font-size="12"><text x="15" y="25">Circular-muscle tension (relative units)</text><path d="M59 55H307M59 104H307M59 153H307" stroke="#dce4e7"/><text x="48" y="59" text-anchor="end">1.5</text><text x="48" y="108" text-anchor="end">1.0</text><text x="48" y="157" text-anchor="end">0.5</text><path d="M59 104H126C142 103 145 54 175 54S241 64 269 80L307 84" fill="none" stroke="#296879" stroke-width="3"/><path d="M59 104H126C143 105 151 151 176 152S243 144 272 135L307 130" fill="none" stroke="#905944" stroke-width="3" stroke-dasharray="6 3"/><text x="315" y="88">X</text><text x="315" y="134">Y</text><path d="M126 45V165" stroke="#728b91" stroke-dasharray="3 4"/><text x="126" y="184" text-anchor="middle">Stretch begins</text><text x="276" y="184" text-anchor="middle">Time →</text></g></svg>';
}

function waterLabelFlux1924() {
  const y = v => 178 - 0.60 * v;
  const grid = [0, 50, 100, 150, 200].map(v => '<path d="M51 ' + y(v) + ' H360" stroke="#dce3e6"/><text x="44" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
  const bars = [[81, 120, '#bacad0'], [119, 150, '#38647d'], [232, 150, '#bacad0'], [270, 200, '#38647d']].map(([x, v, c]) => '<rect x="' + x + '" y="' + y(v) + '" width="28" height="' + (178 - y(v)) + '" fill="' + c + '"/><text x="' + (x + 14) + '" y="' + (y(v) - 5) + '" text-anchor="middle">' + v + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="382" height="232" viewBox="0 0 382 232" role="img" aria-label="Corrected isotope elimination for two observation periods"><rect width="382" height="232" fill="white"/><g font-family="Arial, sans-serif" font-size="12" fill="#20333e"><text x="12" y="19" font-weight="bold">Isotope loss from body water</text><text x="12" y="37">Corrected flux (common units per day)</text>' + grid + '<path d="M51 50 V178 H360" fill="none" stroke="#526773"/>' + bars + '<text x="114" y="197" text-anchor="middle">Period 1</text><text x="265" y="197" text-anchor="middle">Period 2</text><rect x="51" y="212" width="12" height="10" fill="#bacad0"/><text x="68" y="222">Hydrogen label</text><rect x="212" y="212" width="12" height="10" fill="#38647d"/><text x="229" y="222">Oxygen label</text></g></svg>';
}
function lipidComparison1964() {
  const b = [text(215, 19, 'Plasma phospholipid fatty acids', {
      size: 15,
      bold: true
    })],
    y = v => 174 - 15 * v;
  b.push(line(66, 174, 387, 174), line(66, 174, 66, 37), text(18, 104, 'Percent of measured fatty acids', {
    size: 10,
    rotate: -90
  }));
  for (const v of [0, 2, 4, 6, 8]) b.push(line(62, y(v), 66, y(v)), text(59, y(v) + 3, String(v), {
    size: 10,
    anchor: 'end'
  }));
  for (const [i, vals] of [[0, [.2, 8]], [1, [1.8, 4]]]) {
    let x = 106 + 141 * i;
    vals.forEach((v, j) => b.push(rect(x + j * 36, y(v), 30, 174 - y(v), {
      fill: j ? '#ddd' : '#333'
    }), text(x + j * 36 + 15, y(v) - 5, String(v), {
      size: 10
    })));
    b.push(text(x + 34, 191, i ? 'B' : 'A', {
      size: 12,
      bold: true
    }));
  }
  b.push(rect(78, 207, 13, 10, {
    fill: '#333'
  }), text(98, 216, 'Omega-9 triene', {
    size: 10,
    anchor: 'start'
  }), rect(220, 207, 13, 10, {
    fill: '#ddd'
  }), text(240, 216, 'Omega-6 tetraene', {
    size: 10,
    anchor: 'start'
  }));
  return doc(415, 231, b);
}
function gazePositions1964() {
  const b = [text(230, 18, 'Horizontal gaze position', {
      size: 14,
      bold: true
    })],
    x = t => 78 + t * .53,
    y = (base, v) => base - v * 3.8;
  for (const [i, tag] of [[0, 'A'], [1, 'B']]) {
    const base = 94 + 87 * i;
    b.push(text(19, base - 11, tag, {
      size: 12,
      bold: true
    }), line(x(0), base, x(600), base, {
      stroke: '#aaa',
      w: .6
    }), line(x(0), base, x(0), y(base, 12), {
      w: .7
    }));
    for (const v of [0, 10]) b.push(text(70, y(base, v) + 3, String(v) + '°', {
      size: 9,
      anchor: 'end'
    }));
    b.push(path([[x(0), base], [x(70), base], [x(70), y(base, 10)], [x(600), y(base, 10)]], {
      dash: '5 3',
      w: 1.3,
      stroke: '#555'
    }));
    const seq = i ? [[0, 0], [215, 0], [245, 10], [600, 10]] : [[0, 0], [215, 0], [245, 6], [412, 6], [440, 10], [600, 10]];
    b.push(path(seq.map(([t, v]) => [x(t), y(base, v)]), {
      w: 2
    }));
  }
  for (const t of [0, 200, 400, 600]) b.push(line(x(t), 185, x(t), 188), text(x(t), 200, String(t), {
    size: 9
  }));
  b.push(text(230, 218, 'Time (ms)', {
    size: 11
  }), line(99, 234, 120, 234, {
    dash: '5 3'
  }), text(126, 237, 'Target', {
    size: 10,
    anchor: 'start'
  }), line(244, 234, 265, 234), text(270, 237, 'Eye', {
    size: 10,
    anchor: 'start'
  }));
  return doc(426, 249, b);
}

function twitchInterpolation1964() {
  const b = [text(218, 19, 'Stimulated force increments', {
      size: 14,
      bold: true
    })],
    x = t => 69 + t * 2.15,
    y = f => 169 - f * 1.8;
  b.push(line(x(0), y(0), x(150), y(0)), line(x(0), y(0), x(0), y(72)), text(18, 106, 'Force increment (N)', {
    size: 10,
    rotate: -90
  }));
  for (const f of [0, 12, 24, 36, 48, 60]) b.push(line(x(0) - 4, y(f), x(0), y(f)), text(x(0) - 6, y(f) + 3, String(f), {
    size: 10,
    anchor: 'end'
  }));
  for (const t of [0, 30, 60, 90, 120, 150]) b.push(line(x(t), y(0), x(t), y(0) + 4), text(x(t), y(0) + 16, String(t), {
    size: 10
  }));
  for (const [h, ds] of [[12, null], [60, '6 3']]) {
    const pts = [];
    for (let t = 0; t <= 150; t++) {
      const z = (t - 10) / 115,
        v = z > 0 && z < 1 ? h * Math.sin(Math.PI * z) ** 2 : 0;
      pts.push([x(t), y(v)]);
    }
    b.push(path(pts, {
      dash: ds,
      w: 2
    }));
  }
  b.push(text(228, 207, 'Time after stimulus (ms)', {
    size: 11
  }), line(76, 224, 100, 224), text(106, 228, 'During maximal effort', {
    size: 10,
    anchor: 'start'
  }), line(244, 224, 265, 224, {
    dash: '5 3'
  }), text(271, 228, 'Relaxed muscle', {
    size: 10,
    anchor: 'start'
  }));
  return doc(421, 240, b);
}
function assistedAorta1964() {
  const b = [text(220, 18, 'Central aortic pressure', {
      size: 14,
      bold: true
    })],
    x = t => 66 + t * 302,
    y = p => 176 - (p - 50) * 1.7;
  b.push(line(x(0), y(50), x(1.07), y(50)), line(x(0), y(50), x(0), y(130)), line(x(1), 37, x(1), y(50), {
    dash: '2 3',
    stroke: '#777'
  }), text(x(.5), 38, 'Diastole', {
    size: 10
  }), text(16, 110, 'Pressure (mm Hg)', {
    size: 10,
    rotate: -90
  }));
  for (const p of [50, 60, 75, 90, 105, 120]) b.push(line(x(0) - 4, y(p), x(0), y(p)), text(x(0) - 6, y(p) + 3, String(p), {
    size: 10,
    anchor: 'end'
  }));
  b.push(text(x(0), 191, 'Valve closure', {
    size: 10
  }), text(x(1), 191, 'Next ejection', {
    size: 10
  }));
  const u = [],
    a = [];
  for (let i = 0; i <= 100; i++) {
    const t = i / 100,
      m = 90 - 15 * t;
    u.push([x(t), y(m)]);
    let aug = t < .15 ? 35 * Math.sin(t / .15 * Math.PI / 2) : 35 * Math.exp(-(t - .15) * 2.7);
    if (t > .82) {
      const at = 35 * Math.exp(-(.82 - .15) * 2.7);
      aug = at + (t - .82) / .18 * (-15 - at);
    }
    a.push([x(t), y(m + aug)]);
  }
  b.push(path(u, {
    w: 2,
    dash: '5 3'
  }), path(a, {
    w: 2
  }), line(84, 212, 110, 212), text(116, 216, 'Assisted', {
    size: 10,
    anchor: 'start'
  }), line(229, 212, 254, 212, {
    dash: '5 3'
  }), text(260, 216, 'Unassisted', {
    size: 10,
    anchor: 'start'
  }));
  return doc(420, 229, b);
}

function gasTracing1964() {
  const yy = v => 149 - 1.75 * v;
  function wave(x, lo, hi) {
    let s = 'M' + x + ' ' + yy(lo);
    for (let j = 0; j < 3; j++) {
      let a = x + j * 45;
      s += ' H' + (a + 8) + ' L' + (a + 13) + ' ' + yy(hi - 4) + ' Q' + (a + 17) + ' ' + yy(hi - 2) + ' ' + (a + 29) + ' ' + yy(hi) + ' L' + (a + 32) + ' ' + yy(lo) + ' H' + (a + 45);
    }
    return '<path d="' + s + '" fill="none" stroke="#245d71" stroke-width="2.8"/>';
  }
  const grid = [0, 10, 20, 30, 40, 50].map(v => '<path d="M46 ' + yy(v) + 'H358" stroke="#e2e8e9"/><text x="37" y="' + (yy(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="385" height="196" viewBox="0 0 385 196" role="img" aria-label="Early cycles range from zero to roughly 38. Later cycles range from roughly 10 to 48 mm Hg."><rect width="385" height="196" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#294652"><text x="14" y="20">Airway carbon dioxide (mm Hg)</text><text x="113" y="45" text-anchor="middle">Early</text><text x="289" y="45" text-anchor="middle">Later</text>' + grid + wave(48, 0, 38) + wave(220, 10, 48) + '<text x="196" y="180" text-anchor="middle">Time →</text></g></svg>';
}

function alleleGroups1964() {
  const L = 131,
    W = 188,
    lab = ['Donor', 'Recipient (before)', 'Myeloid cells', 'T cells'],
    v = [100, 0, 65, 95];
  const bars = lab.map((x, i) => {
    const y = 51 + i * 39;
    return '<text x="120" y="' + (y + 4) + '" text-anchor="end">' + x + '</text><path d="M' + L + ' ' + y + 'h' + W + '" stroke="#e4e9e9"/><rect x="' + L + '" y="' + (y - 7) + '" width="' + W * v[i] / 100 + '" height="14" fill="#398096"/><text x="' + (L + W + 10) + '" y="' + (y + 4) + '">' + v[i] + '%</text>';
  }).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="382" height="207" viewBox="0 0 382 207" role="img" aria-label="Allele X fractions in donor, recipient, myeloid cells and T cells are 100%, 0%, 65% and 95%."><rect width="382" height="207" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#274550"><text x="14" y="23">Allele X as a percentage of all marker copies</text>' + bars + '<path d="M16 110H364" stroke="#9aaeb3" stroke-dasharray="4 4"/><text x="15" y="198" font-size="11">Blood cell lineages sampled six months after transplantation</text></g></svg>';
}
function equivalenceIntervals1964() {
  const X = v => 202 + 16 * v,
    ys = [65, 104, 143],
    vals = [[1, 4], [-2, 7], [4, 8]];
  const margins = [-5, 0, 5].map(v => '<path d="M' + X(v) + ' 40V162" stroke="' + (v === 0 ? '#7b898e' : '#a26c46') + '" stroke-dasharray="' + (v === 0 ? '2 3' : '5 4') + '"/>').join('');
  const lines = vals.map(([lo, hi], i) => {
    const y = ys[i],
      l = X(lo),
      h = X(hi);
    return '<text x="54" y="' + (y + 4) + '" text-anchor="end">' + ['I', 'II', 'III'][i] + '</text><path d="M' + l + ' ' + (y - 5) + 'v10 M' + l + ' ' + y + 'H' + h + ' M' + h + ' ' + (y - 5) + 'v10" stroke="#2b697c" stroke-width="2.5"/><circle cx="' + (h + l) / 2 + '" cy="' + y + '" r="3.8" fill="#2b697c"/>';
  }).join('');
  const ticks = [-5, 0, 5, 8].map(v => '<text x="' + X(v) + '" y="180" text-anchor="middle">' + (v > 0 ? '+' + v : v) + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="386" height="211" viewBox="0 0 386 211" role="img" aria-label="Intervals I, II and III span 1 to 4, minus 2 to 7, and 4 to 8 points. Equivalence margins at minus 5 and plus 5."><rect width="386" height="211" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#294652"><text x="14" y="23">Study</text><text x="192" y="23" text-anchor="middle">Estimated difference and 95% interval</text>' + margins + lines + ticks + '<text x="204" y="201" text-anchor="middle">Difference (symptom-scale points)</text></g></svg>';
}

function bloodCompartments2004() {
  const b = [text(226, 18, 'Measured circulating compartments', {
      size: 14,
      bold: true
    })],
    y = v => 173 - 31 * v;
  b.push(line(60, 173, 403, 173), line(60, 173, 60, 34), text(16, 104, 'Volume (L)', {
    size: 11,
    rotate: -90
  }));
  for (const v of [0, 1, 2, 3, 4]) b.push(line(56, y(v), 60, y(v)), text(52, y(v) + 3, String(v), {
    size: 10,
    anchor: 'end'
  }));
  for (const [i, tag, vals] of [[0, 'Reference', [2, 3]], [1, 'A', [3.5, 3]], [2, 'B', [2, 1.7]]]) {
    const x = 78 + i * 112;
    vals.forEach((v, j) => b.push(rect(x + j * 31, y(v), 25, 173 - y(v), {
      fill: j ? '#ddd' : '#333'
    }), text(x + 12 + j * 31, y(v) - 5, v.toFixed(1), {
      size: 10
    })));
    b.push(text(x + 28, 190, tag, {
      size: 11,
      bold: true
    }));
  }
  b.push(rect(91, 204, 13, 10, {
    fill: '#333'
  }), text(110, 213, 'Red cells', {
    size: 10,
    anchor: 'start'
  }), rect(227, 204, 13, 10, {
    fill: '#ddd'
  }), text(246, 213, 'Plasma', {
    size: 10,
    anchor: 'start'
  }));
  return doc(424, 229, b);
}
function auditoryCriterion2004() {
  const b = [text(221, 19, 'Auditory detection', {
      size: 14,
      bold: true
    })],
    x = v => 68 + 287 * v,
    y = v => 182 - 133 * v;
  b.push(line(x(0), y(0), x(1), y(0)), line(x(0), y(0), x(0), y(1)), line(x(0), y(0), x(1), y(1), {
    dash: '3 4',
    stroke: '#999',
    w: 1
  }), text(19, 107, 'Hit probability', {
    size: 11,
    rotate: -90
  }));
  for (const v of [0, .25, .5, .75, 1]) {
    b.push(line(x(v), y(0), x(v), y(0) + 3), text(x(v), y(0) + 16, String(v), {
      size: 10
    }), line(x(0) - 4, y(v), x(0), y(v)), text(x(0) - 6, y(v) + 3, String(v), {
      size: 10,
      anchor: 'end'
    }));
  }
  const pts = [[0, 0], [.025, .20], [.10, .46], [.20, .63], [.35, .77], [.55, .89], [.78, .97], [1, 1]].map(([a, c]) => [x(a), y(c)]);
  b.push(smooth(pts, {
    w: 1.8
  }));
  for (const [l, a, c] of [['A', .10, .46], ['B', .35, .77]]) b.push(circle(x(a), y(c), 3.5, {
    fill: '#222'
  }), text(x(a) + 8, y(c) - 9, l, {
    size: 12,
    bold: true
  }));
  b.push(text(217, 221, 'False-alarm probability', {
    size: 11
  }));
  return doc(410, 235, b);
}

function pleuralCurves2004() {
  const x = v => 66 + 480 * v,
    y = v => 68 - 7 * v;
  const grid = [2, 0, -4, -8, -12].map(v => '<path d="M66 ' + y(v) + ' H310" stroke="#dde3e7"/><text x="58" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
  function line(values, color, dash, square) {
    const coords = values.map((v, i) => x(i * .25) + ',' + y(v)).join(' ');
    const markers = values.map((v, i) => square ? '<rect x="' + (x(i * .25) - 3) + '" y="' + (y(v) - 3) + '" width="6" height="6" fill="white" stroke="' + color + '"/>' : '<circle cx="' + x(i * .25) + '" cy="' + y(v) + '" r="3" fill="' + color + '"/>').join('');
    return '<polyline points="' + coords + '" fill="none" stroke="' + color + '" stroke-width="2.5" stroke-dasharray="' + dash + '"/>' + markers;
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="385" height="223" viewBox="0 0 385 223" role="img" aria-label="Pleural pressure during drainage in two patients"><rect width="385" height="223" fill="white"/><g font-family="Arial, sans-serif" font-size="12" fill="#20333e"><text x="14" y="19" font-weight="bold">End-expiratory pleural pressure</text><text x="14" y="37">Pressure (cm H₂O)</text>' + grid + '<path d="M66 52 V164 H310" fill="none" stroke="#526773"/>' + line([2, .5, -1], '#385970', 'none', false) + line([2, -5, -12], '#8c4e27', '5 3', true) + '<text x="315" y="80">A (−1)</text><text x="315" y="156">B (−12)</text><text x="66" y="183" text-anchor="middle">0</text><text x="186" y="183" text-anchor="middle">0.25</text><text x="306" y="183" text-anchor="middle">0.50</text><text x="184" y="205" text-anchor="middle">Pleural volume removed (L)</text></g></svg>';
}
function insulinPanels2004() {
  function panel(left, max, vals, title, color) {
    const y = v => 164 - 100 * v / max;
    const guides = [0, max / 2, max].map(v => '<path d="M' + left + ' ' + y(v) + ' h104" stroke="#dce3e6"/><text x="' + (left - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
    const bars = vals.map((v, i) => '<rect x="' + (left + 18 + 49 * i) + '" y="' + y(v) + '" width="23" height="' + (164 - y(v)) + '" fill="' + color + '"/><text x="' + (left + 29 + 49 * i) + '" y="' + (y(v) - 5) + '" text-anchor="middle">' + v + '</text><text x="' + (left + 29 + 49 * i) + '" y="183" text-anchor="middle">' + (i ? '4 h' : '1 h') + '</text>').join('');
    return '<text x="' + (left + 50) + '" y="39" font-weight="bold" text-anchor="middle">' + title + '</text>' + guides + bars;
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="392" height="208" viewBox="0 0 392 208" role="img" aria-label="Total and free serum insulin after a meal"><rect width="392" height="208" fill="white"/><g font-family="Arial, sans-serif" font-size="12" fill="#20333e"><text x="14" y="18" font-weight="bold">Insulin concentration after a meal (μU/mL)</text>' + panel(49, 1000, [1000, 400], 'Total insulin', '#44697e') + panel(244, 50, [15, 50], 'Free insulin', '#95643f') + '<text x="196" y="201" text-anchor="middle">Time after meal</text></g></svg>';
}

function ribosomeDistribution2004() {
  const names = ['Before', 'Time 1', 'Time 2'],
    starts = [0, 3, 6],
    vs = [12, 15, 16, 13, 15, 14, 16, 13, 15, 17, 14, 12];
  const tracks = names.map((n, i) => {
    const x = 92,
      b = 63 + 48 * i;
    const bars = vs.map((v, j) => '<rect x="' + (x + j * 20) + '" y="' + (b - (j < starts[i] ? 1 : v)) + '" height="' + (j < starts[i] ? 1 : v) + '" width="15" fill="#377488"/>').join('');
    return '<text x="80" y="' + (b - 3) + '" text-anchor="end">' + n + '</text>' + bars + '<path d="M91 ' + (b + 1) + 'H328" stroke="#809497"/>';
  }).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="385" height="219" viewBox="0 0 385 219" role="img" aria-label="Ribosomes occupy the whole coding region before the change. The first quarter then the first half lose occupancy, while downstream parts retain ribosomes."><rect width="385" height="219" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#294652"><text x="14" y="24">Ribosome occupancy by position on messenger RNA</text>' + tracks + '<text x="90" y="186">Start codon</text><text x="328" y="186" text-anchor="end">Stop codon</text><text x="208" y="208" text-anchor="middle">Position along coding region →</text></g></svg>';
}

function volumeDistributions2044() {
  const b = [],
    x = v => 53 + (v - 35) * 3.23,
    y = v => 194 - v * 2550;
  b.push(text(232, 19, 'Red-cell volume distributions', {
    bold: true,
    size: 16
  }));
  b.push(line(x(35), 194, x(145), 194), line(x(35), 194, x(35), 42));
  for (const v of [40, 65, 90, 115, 140]) b.push(line(x(v), 194, x(v), 200), text(x(v), 216, v));
  b.push(text(232, 237, 'Red-cell volume (fL)'), text(18, 119, 'Relative frequency', {
    rotate: -90
  }));
  const density = (v, m, s) => Math.exp(-0.5 * ((v - m) / s) ** 2) / (s * Math.sqrt(2 * Math.PI));
  const vs = Array.from({
    length: 111
  }, (_, i) => 35 + i);
  b.push(path(vs.map(v => [x(v), y(0.5 * density(v, 65, 7) + 0.5 * density(v, 115, 7))]), {
    w: 2.7
  }));
  b.push(path(vs.map(v => [x(v), y(density(v, 90, 7))]), {
    dash: '7 4',
    w: 2.5
  }));
  b.push(line(73, 38, 99, 38, {
    w: 2.5
  }), text(105, 42, 'Patient 1', {
    anchor: 'start'
  }), line(276, 38, 302, 38, {
    w: 2.5,
    dash: '7 4'
  }), text(308, 42, 'Patient 2', {
    anchor: 'start'
  }));
  return doc(460, 251, b);
}
function hearingThresholds2044() {
  const b = [],
    xs = [77, 143, 209, 275, 341],
    y = v => 69 + v * 4.1;
  b.push(text(203, 19, 'Pure-tone thresholds in the left ear', {
    bold: true,
    size: 16
  }));
  for (const d of [0, 5, 10, 15, 20, 25, 30]) {
    b.push(line(65, y(d), 357, y(d), {
      stroke: '#ccc',
      w: 1
    }), text(56, y(d) + 4, d, {
      anchor: 'end'
    }));
  }
  b.push(line(65, y(0), 65, y(30)), text(17, 134, 'Threshold (dB HL)', {
    rotate: -90
  }));
  [1, 2, 3, 4, 6].forEach((v, i) => b.push(text(xs[i], 211, v)));
  b.push(text(208, 231, 'Frequency (kHz)'));
  const orig = [5, 5, 5, 10, 10],
    after = [5, 10, 15, 25, 15];
  b.push(path(xs.map((v, i) => [v, y(orig[i])]), {
    w: 1.8,
    dash: '5 4'
  }), path(xs.map((v, i) => [v, y(after[i])]), {
    w: 1.8
  }));
  xs.forEach((v, i) => {
    b.push(circle(v, y(orig[i]), 5.6), rect(v - 2.4, y(after[i]) - 2.4, 4.8, 4.8, {
      fill: '#111'
    }));
  });
  b.push(circle(42, 40, 5), text(52, 44, 'Baseline and 1 week', {
    anchor: 'start'
  }), rect(229, 37, 6, 6, {
    fill: '#111'
  }), text(241, 44, 'After concert', {
    anchor: 'start'
  }));
  return doc(413, 245, b);
}

function kneeSpaces2044() {
  const b = [],
    y = v => 188 - v * 13;
  b.push(text(216, 20, 'Medial compartment under stress', {
    bold: true,
    size: 16
  }));
  for (const v of [0, 2, 4, 6, 8, 10]) b.push(line(63, y(v), 383, y(v), {
    w: 1,
    stroke: '#ccc'
  }), text(54, y(v) + 4, v, {
    anchor: 'end'
  }));
  b.push(line(63, y(0), 63, y(10)), text(19, 126, 'Joint space (mm)', {
    rotate: -90
  }));
  [[103, 4, '#fff'], [151, 6, '#777'], [252, 5, '#fff'], [300, 9, '#777']].forEach(([x, v, fill]) => {
    b.push(rect(x, y(v), 40, 188 - y(v), {
      fill
    }), text(x + 20, y(v) - 5, v, {
      size: 12
    }));
  });
  b.push(text(145, 210, 'Extension'), text(297, 210, '20° flexion'), rect(130, 32, 14, 10), text(148, 42, 'Left', {
    anchor: 'start'
  }), rect(215, 32, 14, 10, {
    fill: '#777'
  }), text(233, 42, 'Right', {
    anchor: 'start'
  }));
  return doc(420, 225, b);
}
function stressPressures2044() {
  const b = [],
    y = v => 218 - v * .78;
  b.push(text(262, 19, 'Simultaneous ventricular and arterial pressures', {
    bold: true,
    size: 16
  }));
  for (const v of [0, 50, 100, 150, 200]) b.push(line(60, y(v), 465, y(v), {
    stroke: '#ccc',
    w: 1
  }), text(51, y(v) + 4, v, {
    anchor: 'end'
  }));
  b.push(line(60, y(0), 60, y(200)), text(17, 139, 'Pressure (mm Hg)', {
    rotate: -90
  }));
  for (const [x, lv, as, ad] of [[160, 150, 120, 75], [370, 190, 100, 75]]) {
    b.push(circle(x - 24, y(lv), 4.7, {
      fill: '#151515'
    }), text(x - 33, y(lv) + 4, lv, {
      anchor: 'end'
    }));
    b.push(line(x + 18, y(as), x + 18, y(ad), {
      w: 2.5
    }), line(x + 10, y(as), x + 26, y(as)), line(x + 10, y(ad), x + 26, y(ad)), text(x + 32, y(as) + 4, as, {
      anchor: 'start'
    }), text(x + 32, y(ad) + 4, ad, {
      anchor: 'start'
    }));
  }
  b.push(circle(79, 37, 4, {
    fill: '#111'
  }), text(90, 41, 'Ventricular peak', {
    anchor: 'start'
  }), line(254, 33, 254, 41), line(248, 33, 260, 33), line(248, 41, 260, 41), text(270, 41, 'Aortic systolic–diastolic range', {
    anchor: 'start'
  }));
  b.push(text(162, 241, 'Ordinary sinus beat'), text(365, 241, 'First sinus beat after pause'));
  return doc(510, 258, b);
}

function reciprocalLines2044() {
  const X = v => 61 + 91 * v,
    Y = v => 177 - 18 * v;
  const ticks = [0, 1, 2, 3].map(v => '<text x="' + X(v) + '" y="196" text-anchor="middle">' + v + '</text>').join('');
  const grid = [0, 2, 4, 6, 8].map(v => '<path d="M61 ' + Y(v) + 'H339" stroke="#e0e7e8"/><text x="49" y="' + (Y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="406" height="219" viewBox="0 0 406 219" role="img" aria-label="Patient and control lines have equal slopes. The patient intercepts the vertical axis at four and the control at two."><rect width="406" height="219" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#294651"><text x="12" y="19">Reciprocal diffusing capacity (relative units)</text>' + grid + ticks + '<path d="M61 ' + Y(2) + 'L334 ' + Y(5) + '" stroke="#21576e" stroke-width="3" fill="none"/><path d="M61 ' + Y(4) + 'L334 ' + Y(7) + '" stroke="#915344" stroke-width="3" stroke-dasharray="7 3" fill="none"/><text x="340" y="' + (Y(5) + 3) + '">Control</text><text x="340" y="' + (Y(7) + 3) + '">Patient</text><text x="200" y="214" text-anchor="middle">Reciprocal blood reaction rate (relative units)</text></g></svg>';
}
function LHSeries2044() {
  const xx = t => 67 + 44 * t;
  function trace(base, peaks) {
    let p = '';
    for (let i = 0; i <= 150; i++) {
      const t = i / 25;
      let v = .14 + .035 * Math.sin(6 * t) + peaks.reduce((a, k) => a + .89 * Math.exp(-((t - k) ** 2) / .017), 0);
      p += (i ? ' L' : 'M') + xx(t).toFixed(1) + ' ' + (base - 32 * v).toFixed(1);
    }
    return '<path d="' + p + '" stroke="#28677e" fill="none" stroke-width="2.2"/>';
  }
  const labels = [0, 1, 2, 3, 4, 5, 6].map(t => '<text x="' + xx(t) + '" y="190" text-anchor="middle">' + t + '</text>').join('');
  const arrows = [.5, 2, 3.5, 5].map(t => '<path d="M' + xx(t) + ' 116v12m-3-4 3 4 3-4" stroke="#88583e" fill="none" stroke-width="1.4"/>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="396" height="216" viewBox="0 0 396 216" role="img" aria-label="Baseline has a single pulse. Following four marked GnRH doses, four LH pulses occur."><rect width="396" height="216" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#294653"><text x="12" y="19">Plasma LH (same relative scale)</text><text x="14" y="40">Baseline</text><path d="M66 86H333M66 174H333" stroke="#afc0c3"/>' + trace(86, [3.1]) + '<text x="14" y="109">GnRH doses (arrows)</text>' + arrows + trace(174, [.76, 2.26, 3.76, 5.26]) + labels + '<text x="198" y="209" text-anchor="middle">Time (hours)</text></g></svg>';
}

function transcriptSites2044() {
  return '<svg xmlns="http://www.w3.org/2000/svg" width="420" height="177" viewBox="0 0 420 177" role="img" aria-label="A is the last exon 1 base. B is the first intron base. C is an internal branchpoint adenosine and D the first exon 2 base."><rect width="420" height="177" fill="white"/><g font-family="Arial,sans-serif" fill="#274652" font-size="13"><text x="15" y="23">Precursor RNA, 5′ to 3′</text><rect x="31" y="65" width="78" height="28" fill="#d8e8ee" stroke="#476173"/><rect x="109" y="65" width="192" height="28" fill="#f4eee1" stroke="#957d53"/><rect x="301" y="65" width="81" height="28" fill="#d8e8ee" stroke="#476173"/><text x="67" y="84" text-anchor="middle">Exon 1</text><text x="171" y="84" text-anchor="middle">Intron</text><text x="343" y="84" text-anchor="middle">Exon 2</text><path d="M105 94l-12 22M113 94l13 22M250 94v22M305 94v22" stroke="#465f68" fill="none"/><text x="89" y="132" text-anchor="middle">A</text><text x="130" y="132" text-anchor="middle">B</text><text x="250" y="132" text-anchor="middle">C</text><text x="305" y="132" text-anchor="middle">D</text><text x="246" y="55" text-anchor="middle" font-size="12">Branchpoint A</text><path d="M250 58v10" stroke="#465f68"/><text x="12" y="84">5′</text><text x="387" y="84">3′</text></g></svg>';
}
function napTimeline2084() {
  const b = [],
    x = m => 76 + m * 12,
    lat = [4, 6, 3, 7, 5];
  b.push(text(224, 20, 'Daytime nap recordings', {
    bold: true,
    size: 16
  }));
  b.push(rect(81, 32, 15, 9, {
    fill: '#fff'
  }), text(104, 42, 'Awake', {
    anchor: 'start'
  }), rect(192, 32, 15, 9, {
    fill: '#777'
  }), text(216, 42, 'Non-REM sleep', {
    anchor: 'start'
  }));
  lat.forEach((v, i) => {
    const y = 60 + i * 26;
    b.push(text(57, y + 12, 'Nap ' + (i + 1), {
      anchor: 'end'
    }), rect(x(0), y, v * 12, 14), rect(x(v), y, 15 * 12, 14, {
      fill: '#777'
    }), text(x(v), y - 2, v, {
      size: 10
    }));
  });
  for (const m of [0, 5, 10, 15, 20]) b.push(text(x(m), 207, m));
  b.push(text(218, 229, 'Minutes from lights out'));
  return doc(431, 243, b);
}

function pacingResponse2084() {
  const b = [],
    xs = [108, 184, 260, 336, 412],
    base = 132;
  b.push(text(256, 19, 'Simultaneous ventricular pacing and ECG', {
    bold: true,
    size: 16
  }));
  b.push(text(15, 57, 'Output', {
    anchor: 'start'
  }), text(15, 72, 'markers', {
    anchor: 'start'
  }), text(15, 135, 'ECG', {
    anchor: 'start'
  }));
  b.push(line(85, 65, 477, 65, {
    stroke: '#777',
    w: 1
  }), line(85, base, 477, base, {
    stroke: '#777',
    w: 1
  }));
  xs.forEach((x, i) => {
    b.push(line(x, 65, x, 46, {
      w: 2.3
    }), text(x, 41, i + 1, {
      size: 11
    }));
    const beat = [[x - 4, base], [x, base], [x + 1, base - 22], [x + 2, base], [x + 4, base]];
    if (i % 2 === 0) beat.push([x + 7, base + 4], [x + 11, base - 19], [x + 18, base + 13], [x + 22, base], [x + 30, base], [x + 36, base - 5], [x + 42, base - 7], [x + 49, base]);
    b.push(path(beat, {
      w: 1.8
    }));
  });
  b.push(line(xs[0], 177, xs[1], 177), line(xs[0], 173, xs[0], 181), line(xs[1], 173, xs[1], 181), text((xs[0] + xs[1]) / 2, 195, '1 second'));
  return doc(493, 212, b);
}
function saltResponses2084() {
  const b = [],
    x = v => 75 + (v - 80) * 2.12,
    y = v => 188 - (v - 87) * 5.4;
  b.push(text(231, 20, 'Steady-state dietary sodium periods', {
    bold: true,
    size: 16
  }));
  for (const v of [90, 95, 100, 105, 110]) b.push(line(64, y(v), 386, y(v), {
    stroke: '#ddd',
    w: 1
  }), text(56, y(v) + 4, v, {
    anchor: 'end'
  }));
  b.push(line(64, y(87), 64, y(113)), line(64, y(87), 386, y(87)), text(17, 115, 'Mean arterial pressure (mm Hg)', {
    rotate: -90,
    size: 12
  }));
  [80, 150, 220].forEach(v => b.push(text(x(v), 209, v)));
  b.push(text(235, 230, 'Urinary sodium excretion (mmol/day)'));
  for (const [name, arr, type] of [['A', [90, 92, 94], 0], ['B', [90, 100, 110], 1]]) {
    const p = arr.map((v, i) => [x([80, 150, 220][i]), y(v)]);
    b.push(path(p, {
      w: 2,
      dash: type ? '5 3' : undefined
    }));
    p.forEach(([u, v]) => {
      b.push(type ? rect(u - 2.3, v - 2.3, 4.6, 4.6, {
        fill: '#111'
      }) : circle(u, v, 4));
    });
    b.push(text(382, y(arr[2]) + 4, name, {
      anchor: 'start',
      bold: true
    }));
  }
  return doc(428, 244, b);
}

function pairedBladder2084() {
  const grid = [0, 20, 40, 60].map(v => '<path d="M58 ' + (157 - v * 1.65) + 'H296" stroke="#dae4e7"/><text x="49" y="' + (161 - v * 1.65) + '" text-anchor="end">' + v + '</text>').join('');
  function trace(base) {
    let d = '';
    for (let i = 0; i <= 125; i++) {
      const t = i / 125,
        v = base + 40 * Math.exp(-((t - .50) ** 2) / .0027);
      d += (i ? ' L' : 'M') + (58 + t * 233).toFixed(1) + ' ' + (157 - v * 1.65).toFixed(1);
    }
    return d;
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="402" height="211" viewBox="0 0 402 211" role="img" aria-label="At the marked leakage event, vesical pressure rises from 15 to 55 and abdominal pressure from 5 to 45 cm of water."><rect width="402" height="211" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#294651"><text x="12" y="20">Pressure (cm H₂O)</text>' + grid + '<path d="M175 48V164" stroke="#657b84" stroke-dasharray="3 4"/><text x="175" y="40" text-anchor="middle">Leakage</text><path d="' + trace(15) + '" fill="none" stroke="#225f75" stroke-width="2.6"/><path d="' + trace(5) + '" fill="none" stroke="#9b5944" stroke-width="2.6" stroke-dasharray="5 3"/><text x="300" y="135">Intravesical</text><text x="300" y="155">Abdominal</text><text x="177" y="190" text-anchor="middle">Time →</text></g></svg>';
}

function dischargeSeries2084() {
  const x = i => 54 + 53 * i,
    y = p => 164 - 6 * p;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
    values = [10.5, 9.25, 11, 9.5, 17, 14];
  const grid = [0, 5, 10, 15, 20].map(p => '<path d="M45 ' + y(p) + ' H338" stroke="#dce2e5"/><text x="37" y="' + (y(p) + 4) + '" text-anchor="end">' + p + '</text>').join('');
  const marks = values.map((p, i) => '<circle cx="' + x(i) + '" cy="' + y(p) + '" r="3.6" stroke="white" fill="#192e3c"/><text x="' + x(i) + '" y="184" text-anchor="middle">' + months[i] + '</text>').join('');
  function boundary(low, mid, last) {
    return 'M45 ' + y(low) + ' H240 V' + y(mid) + ' H293 V' + y(last) + ' H338';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="376" height="219" viewBox="0 0 376 219" role="img" aria-label="Monthly discharge-summary completion measure and volume-adjusted limits"><rect width="376" height="219" fill="white"/><g font-family="Arial, sans-serif" font-size="12" fill="#243744"><text x="12" y="18" font-weight="bold">Discharge summaries unsigned at 48 hours (%)</text>' + grid + '<path d="M45 42 V164 H338" fill="none" stroke="#657987"/><path d="' + boundary(14.5, 19, 12.85) + ' ' + boundary(5.5, 1, 7.15) + '" fill="none" stroke="#8c5029" stroke-width="2" stroke-dasharray="5 3"/><path d="M45 ' + y(10) + ' H338" stroke="#486e83"/>' + marks + '<circle cx="24" cy="203" r="3" fill="#192e3c"/><text x="32" y="207">Monthly rate</text><path d="M123 203 H143" stroke="#486e83"/><text x="148" y="207">Baseline</text><path d="M228 203 H248" stroke="#8c5029" stroke-width="2" stroke-dasharray="5 3"/><text x="254" y="207">Control limits</text></g></svg>';
}

function fieldEccentricity2124() {
  const b = [];
  b.push(text(253, 20, 'Serial visual-field drawings', {
    bold: true,
    size: 16
  }));
  [0, 6, 12].forEach((t, i) => {
    const cx = 86 + 164 * i,
      cy = 103,
      r = 65,
      dx = [9, 26, 46][i];
    b.push(circle(cx, cy, r, {
      stroke: '#777',
      w: 1.1
    }), line(cx - 4, cy, cx + 4, cy, {
      w: 1.2
    }), line(cx, cy - 4, cx, cy + 4, {
      w: 1.2
    }));
    const curve = [];
    for (let j = 0; j <= 10; j++) {
      const a = -1.03 + j * .206;
      const rr = 7 + i * 6;
      curve.push([cx + dx - rr * .55 + rr * Math.cos(a), cy + rr * Math.sin(a)]);
    }
    b.push(path(curve, {
      w: 3.5
    }), text(cx, 191, t + ' min', {
      bold: true
    }));
    b.push(text(cx - r + 2, cy + 86, 'L', {
      size: 11
    }), text(cx + r - 2, cy + 86, 'R', {
      size: 11
    }));
  });
  return doc(505, 210, b);
}

function peakPressureSixBeats2124() {
  const x = i => 76 + i * 49;
  function panel(top, low, high, values, title) {
    const y = v => top + 55 * (high - v) / (high - low);
    const grid = [low, (low + high) / 2, high].map(v => '<path d="M57 ' + y(v) + ' H338" stroke="#d5dde1"/><text x="49" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
    const points = values.map((v, i) => x(i) + ',' + y(v)).join(' ');
    const dots = values.map((v, i) => '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="3.4" fill="#294b61"/>').join('');
    return '<text x="12" y="' + (top - 10) + '" font-weight="bold">' + title + '</text>' + grid + '<polyline points="' + points + '" fill="none" stroke="#294b61" stroke-width="2"/>' + dots;
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="365" height="247" viewBox="0 0 365 247" role="img" aria-label="Ventricular peak systolic pressures over six beats"><rect width="365" height="247" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#27323b"><path d="M198 33 V207" stroke="#7b8390" stroke-dasharray="3 4"/><text x="125" y="17" text-anchor="middle">Expiration</text><text x="274" y="17" text-anchor="middle">Inspiration</text>' + panel(53, 100, 120, [119, 120, 118, 104, 103, 105], 'Left ventricle (mm Hg)') + panel(145, 35, 55, [39, 38, 40, 50, 51, 49], 'Right ventricle (mm Hg)') + [1, 2, 3, 4, 5, 6].map((b, i) => '<text x="' + x(i) + '" y="220" text-anchor="middle">' + b + '</text>').join('') + '<text x="199" y="240" text-anchor="middle">Beat</text></g></svg>';
}

function visitTimeline2124() {
  const data = [[56, 0, '−'], [129, 3, '−'], [202, 6, '×'], [275, 9, '+'], [348, 12, '+']];
  const pts = data.map(([x, m, t]) => '<circle cx="' + x + '" cy="79" r="13" stroke="' + (t === '×' ? '#855a43' : '#335d6c') + '" fill="white" stroke-width="2"/><text x="' + x + '" y="84" text-anchor="middle" font-size="16">' + t + '</text><text x="' + x + '" y="116" text-anchor="middle">' + m + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="405" height="171" viewBox="0 0 405 171" role="img" aria-label="Months zero and three negative, six missed, nine and twelve positive."><rect width="405" height="171" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#294652"><text x="14" y="23">Retinal examinations by scheduled month</text><text x="14" y="47">− No lesion</text><text x="129" y="47">+ Lesion present</text><text x="267" y="47">× Visit missed</text><path d="M55 79H349" stroke="#80979d" stroke-width="2"/>' + pts + '<text x="204" y="149" text-anchor="middle">Month from enrollment</text></g></svg>';
}

function plaqueRecovery2164() {
  const b = [],
    x = v => 63 + v * 3.4,
    y = v => 198 - (v - 4.2) * 55;
  b.push(text(232, 18, 'Plaque pH after a sweetened drink', {
    bold: true,
    size: 16
  }));
  for (const n of [4.5, 5, 5.5, 6, 6.5, 7]) b.push(line(63, y(n), 404, y(n), {
    stroke: n === 5.5 ? '#666' : '#ddd',
    w: n === 5.5 ? 1.7 : 1,
    dash: n === 5.5 ? '3 3' : undefined
  }), text(55, y(n) + 4, n, {
    anchor: 'end'
  }));
  b.push(line(63, y(4.2), 63, y(7.1)), line(63, y(4.2), 404, y(4.2)), text(20, 121, 'Plaque pH', {
    rotate: -90
  }));
  for (const n of [0, 20, 40, 60, 80, 100]) b.push(text(x(n), 217, n));
  b.push(text(230, 237, 'Time (minutes)'));
  const a = [[0, 6.8], [4, 4.6], [12, 5.05], [18, 5.5], [27, 6.1], [45, 6.6], [65, 6.8], [100, 6.8]],
    c = [[0, 6.8], [5, 5.25], [16, 5.65], [20, 5.08], [32, 5.55], [36, 5.02], [48, 5.5], [52, 5.02], [64, 5.5], [69, 5.05], [78, 5.45], [90, 6.02], [100, 6.45]];
  b.push(path(a.map(([u, v]) => [x(u), y(v)]), {
    w: 2
  }), path(c.map(([u, v]) => [x(u), y(v)]), {
    w: 2,
    dash: '7 3'
  }));
  b.push(line(138, 36, 160, 36, {
    w: 2
  }), text(166, 40, 'Session A', {
    anchor: 'start'
  }), line(252, 36, 274, 36, {
    w: 2,
    dash: '7 3'
  }), text(280, 40, 'Session B', {
    anchor: 'start'
  }));
  return doc(441, 248, b);
}
function clickTransit2164() {
  const b = [],
    x = v => 86 + v * 44;
  b.push(text(244, 20, 'Click-evoked auditory responses', {
    bold: true,
    size: 16
  }));
  const one = (name, baseline, ls) => {
    b.push(text(14, baseline + 4, name, {
      anchor: 'start'
    }), line(x(0), baseline, x(8), baseline, {
      stroke: '#bbb',
      w: 1
    }));
    const pts = [[x(0), baseline]];
    ls.forEach((t, i) => {
      pts.push([x(t - .38), baseline], [x(t - .17), baseline + 3], [x(t), baseline - 13 - i * 2], [x(t + .13), baseline + 6], [x(t + .34), baseline]);
      b.push(text(x(t), baseline - 21, ['I', 'III', 'V'][i] + ' (' + t.toFixed(1) + ')', {
        size: 11
      }));
    });
    pts.push([x(8), baseline]);
    b.push(path(pts, {
      w: 1.7
    }));
  };
  one('Left', 89, [1.5, 3.5, 5.5]);
  one('Right', 154, [1.5, 4.5, 6.5]);
  b.push(line(x(0), 180, x(8), 180));
  for (const m of [0, 1, 2, 3, 4, 5, 6, 7, 8]) b.push(line(x(m), 180, x(m), 185), text(x(m), 201, m));
  b.push(text(256, 221, 'Time after click (ms)'));
  return doc(465, 234, b);
}

function coronaryRoutes2164() {
  const b = [];
  b.push(text(274, 22, 'Ordinary venous drainage of two mapped myocardial regions', {
    bold: true,
    size: 15
  }));
  const box = (x, y, w, h, c, l) => {
    b.push(rect(x, y, w, h, {
      fill: c,
      stroke: '#777'
    }));
    l.forEach((v, i) => b.push(text(x + w / 2, y + h / 2 + (i - (l.length - 1) / 2) * 16 + 4, v, {
      bold: i === 0
    })));
  };
  const arrow = (a, c) => {
    b.push(path([a, c], {
      w: 1.7
    }));
    const ang = Math.atan2(c[1] - a[1], c[0] - a[0]);
    for (const d of [-.5, .5]) b.push(line(c[0], c[1], c[0] - 8 * Math.cos(ang + d), c[1] - 8 * Math.sin(ang + d)));
  };
  box(18, 57, 142, 42, '#eee', ['Region A', 'Left ventricular wall']);
  box(18, 143, 142, 42, '#eee', ['Region B', 'Anterior RV wall']);
  box(220, 57, 125, 42, '#fff', ['Coronary sinus']);
  box(410, 99, 103, 50, '#eee', ['Right atrium']);
  arrow([160, 78], [219, 78]);
  arrow([345, 78], [410, 110]);
  arrow([160, 164], [410, 136]);
  b.push(text(283, 196, 'Arrows indicate the direction of venous return.'));
  return doc(539, 213, b);
}
function apoBDecay2164() {
  const b = [],
    x = v => 75 + v * 90,
    y = v => 195 - v * 1.36;
  b.push(text(219, 21, 'Disappearance of labeled LDL apoB', {
    bold: true,
    size: 16
  }));
  for (const v of [0, 25, 50, 75, 100]) b.push(line(x(0), y(v), x(3.35), y(v), {
    stroke: '#ddd',
    w: 1
  }), text(62, y(v) + 4, v, {
    anchor: 'end'
  }));
  b.push(line(x(0), y(0), x(0), y(105)), line(x(0), y(0), x(3.35), y(0)), text(18, 126, 'Initial tracer remaining (%)', {
    size: 12,
    rotate: -90
  }));
  for (const i of [0, 1, 2, 3]) b.push(text(x(i), 213, i));
  b.push(text(220, 235, 'Time (days)'));
  for (const [k, ls, ds] of [[.26, 'Saturated fat', false], [.37, 'Olive oil', true]]) {
    const pts = Array.from({
      length: 31
    }, (_, i) => {
      const t = i / 10;
      return [x(t), y(100 * Math.exp(-k * t))];
    });
    b.push(path(pts, {
      w: 2.3,
      dash: ds ? '6 4' : undefined
    }));
    const sy = ds ? 44 : 32;
    b.push(line(243, sy, 267, sy, {
      w: 2.3,
      dash: ds ? '6 4' : undefined
    }), text(271, sy + 4, ls, {
      anchor: 'start',
      size: 12
    }));
  }
  return doc(420, 247, b);
}

function hepaticProduct2164() {
  const x = i => 63 + i * 79,
    y = v => 163 - 2.9 * v;
  const grid = [0, 10, 20, 30, 40].map(v => '<path d="M54 ' + y(v) + ' H314" stroke="#d9e0e4"/><text x="45" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
  function series(values, dashed) {
    const line = values.map((v, i) => x(i) + ',' + y(v)).join(' ');
    const marks = values.map((v, i) => dashed ? '<rect x="' + (x(i) - 3) + '" y="' + (y(v) - 3) + '" width="6" height="6" fill="#fff" stroke="#5a4653"/>' : '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="3.3" fill="#2a5267"/>').join('');
    return '<polyline points="' + line + '" stroke="' + (dashed ? '#5a4653' : '#2a5267') + '" ' + (dashed ? 'stroke-dasharray="5 3"' : '') + ' stroke-width="2" fill="none"/>' + marks;
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="346" height="225" viewBox="0 0 346 225" role="img" aria-label="Labeled T3 in two liver tissue preparations"><rect width="346" height="225" fill="#fff"/><g fill="#25323b" font-family="Arial,sans-serif" font-size="12"><text x="12" y="17" font-weight="bold">Labeled T3 (arbitrary units)</text><path d="M21 32 H41" stroke="#2a5267" stroke-width="2"/><circle cx="31" cy="32" r="3" fill="#2a5267"/><text x="47" y="36">Methimazole</text><path d="M158 32 H178" stroke="#5a4653" stroke-width="2" stroke-dasharray="5 3"/><rect x="165" y="29" width="6" height="6" fill="white" stroke="#5a4653"/><text x="183" y="36">Propylthiouracil</text>' + grid + series([0, 13, 25, 36], false) + series([0, 3, 7, 10], true) + [0, 10, 20, 30].map((v, i) => '<text x="' + x(i) + '" y="181" text-anchor="middle">' + v + '</text>').join('') + '<text x="177" y="205" text-anchor="middle">Time (minutes)</text></g></svg>';
}

function carnitinePanels2164() {
  function panel(x, n, a, b, u, max) {
    const y = v => 147 - 75 * v / max;
    return '<text x="' + (x + 66) + '" y="25" text-anchor="middle">' + n + '</text><text x="' + (x + 66) + '" y="43" text-anchor="middle">' + u + '</text><path d="M' + x + ' 147h134" stroke="#7f9298"/><rect x="' + (x + 23) + '" y="' + y(a) + '" width="31" height="' + (147 - y(a)) + '" fill="#76969f"/><rect x="' + (x + 85) + '" y="' + y(b) + '" width="31" height="' + (147 - y(b)) + '" fill="#306b80"/><text x="' + (x + 38) + '" y="' + (y(a) - 6) + '" text-anchor="middle">' + a + '</text><text x="' + (x + 100) + '" y="' + (y(b) - 6) + '" text-anchor="middle">' + b + '</text><text x="' + (x + 38) + '" y="166" text-anchor="middle">Reference</text><text x="' + (x + 100) + '" y="166" text-anchor="middle">Child</text>';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="392" height="185" viewBox="0 0 392 185" role="img" aria-label="Reference: plasma free carnitine 40 micromoles per liter and fractional urinary loss 2 percent. Child: 3 micromoles per liter, 48 percent."><rect width="392" height="185" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#2b4854">' + panel(19, 'Plasma free carnitine', 40, 3, '(µmol/L)', 50) + panel(215, 'Fractional excretion', 2, 48, '(%)', 50) + '</g></svg>';
}
function hearing2204() {
  const x = i => 65 + i * 77,
    y = v => 49 + 2.15 * v;
  const grid = [0, 10, 20, 30, 40, 50, 60].map(v => '<path d="M49 ' + y(v) + ' H315" stroke="#d8e0e5"/><text x="40" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
  function line(v, bone) {
    return '<polyline points="' + v.map((n, i) => x(i) + ',' + y(n)).join(' ') + '" fill="none" stroke="' + (bone ? '#694d4b' : '#2b546b') + '" stroke-width="2" ' + (bone ? 'stroke-dasharray="4 3"' : '') + '/>' + v.map((n, i) => bone ? '<rect x="' + (x(i) - 3) + '" y="' + (y(n) - 3) + '" width="6" height="6" fill="white" stroke="#694d4b"/>' : '<circle cx="' + x(i) + '" cy="' + y(n) + '" r="3.5" fill="#2b546b"/>').join('');
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="348" height="231" viewBox="0 0 348 231" role="img" aria-label="Left ear air and bone thresholds"><rect width="348" height="231" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#26343c"><text x="12" y="16" font-weight="bold">Left-ear hearing thresholds (dB HL)</text><path d="M28 31 H49" stroke="#2b546b" stroke-width="2"/><circle cx="38" cy="31" r="3" fill="#2b546b"/><text x="55" y="35">Air conduction</text><path d="M172 31 H193" stroke="#694d4b" stroke-dasharray="4 3"/><rect x="179" y="28" width="6" height="6" stroke="#694d4b" fill="white"/><text x="199" y="35">Masked bone</text>' + grid + line([50, 45, 45, 40], false) + line([10, 10, 25, 10], true) + [500, 1000, 2000, 4000].map((n, i) => '<text x="' + x(i) + '" y="197" text-anchor="middle">' + n + '</text>').join('') + '<text x="181" y="219" text-anchor="middle">Frequency (Hz)</text></g></svg>';
}
function tapDiary2204() {
  const x = i => 45 + i * 40,
    y = n => 170 - 2.55 * n,
    values = [18, 42, 40, 28, 17, 43, 39, 26];
  const grid = [0, 10, 20, 30, 40, 50].map(n => '<path d="M40 ' + y(n) + ' H333" stroke="#d6dfe3"/><text x="33" y="' + (y(n) + 4) + '" text-anchor="end">' + n + '</text>').join('');
  const dots = values.map((n, i) => '<circle cx="' + x(i) + '" cy="' + y(n) + '" r="3.4" fill="#2f5367"/>').join('');
  const doses = [0, 4].map(i => '<path d="M' + x(i) + ' 38 V158" stroke="#83563c" stroke-dasharray="4 3"/><text x="' + (x(i) + 5) + '" y="32" fill="#724c34">Dose</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="348" height="213" viewBox="0 0 348 213" role="img" aria-label="Serial finger tap counts around two doses"><rect width="348" height="213" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#273941"><text x="12" y="16" font-weight="bold">Finger taps in 30 seconds</text>' + grid + doses + '<polyline points="' + values.map((n, i) => x(i) + ',' + y(n)).join(' ') + '" fill="none" stroke="#2f5367" stroke-width="2"/>' + dots + values.map((n, i) => '<text x="' + x(i) + '" y="187" text-anchor="middle">' + i + '</text>').join('') + '<text x="184" y="206" text-anchor="middle">Time (hours)</text></g></svg>';
}

function mealResponse2204() {
  const b = [],
    x = v => 76 + 526 * v,
    y = v => 208 - 3100 * (v - .035);
  b.push(text(230, 20, 'Myofibrillar synthesis after a single meal', {
    bold: true,
    size: 15
  }));
  for (const v of [.04, .05, .06, .07, .08]) b.push(line(x(0), y(v), x(.61), y(v), {
    stroke: '#ddd',
    w: 1
  }), text(64, y(v) + 4, v.toFixed(2), {
    anchor: 'end'
  }));
  b.push(line(x(0), y(.035), x(0), y(.085)), line(x(0), y(.035), x(.61), y(.035)), text(17, 132, 'Fraction synthesized (%/hour)', {
    rotate: -90,
    size: 12
  }));
  for (const v of [0, .1, .2, .3, .4, .5, .6]) b.push(text(x(v), 227, v.toFixed(1)));
  b.push(text(230, 249, 'Meal protein (g/kg body weight)'));
  for (const [dose, dash, name, ly] of [[.25, false, 'Younger', 103], [.45, true, 'Older', 121]]) {
    const pts = [[x(0), y(.04)], [x(dose), y(.08)], [x(.6), y(.08)]];
    b.push(path(pts, {
      w: 2.7,
      stroke: dash ? '#777' : '#151515',
      dash: dash ? '7 4' : undefined
    }));
    b.push(line(315, ly, 337, ly, {
      w: 2.6,
      stroke: dash ? '#777' : '#151515',
      dash: dash ? '7 4' : undefined
    }), text(344, ly + 4, name, {
      anchor: 'start',
      size: 12
    }));
  }
  return doc(434, 264, b);
}

function fluidSeries2191() {
  const xp = [88, 210, 332],
    yp = v => 220 - 16 * v;
  let grid = '',
    points = '',
    labels = '';
  for (let y = 0; y <= 10; y += 2) {
    grid += '<path d="M 65 ' + yp(y) + ' H 350" stroke="#d2dcdf"/><text x="54" y="' + (yp(y) + 4) + '" text-anchor="end">' + y + '</text>';
  }
  for (const [series, values, color] of [['A', [4, 2.5, 1], '#285c77'], ['B', [4, 6, 10], '#94602c']]) {
    points += '<polyline points="' + values.map((v, i) => xp[i] + ',' + yp(v)).join(' ') + '" fill="none" stroke="' + color + '" stroke-width="3"/>';
    values.forEach((v, i) => {
      points += series === 'A' ? '<circle cx="' + xp[i] + '" cy="' + yp(v) + '" r="4.5" fill="' + color + '"/>' : '<rect x="' + (xp[i] - 3) + '" y="' + (yp(v) - 3) + '" width="6" height="6" fill="' + color + '"/>';
    });
    labels += '<text x="354" y="' + (yp(values[2]) + 4) + '" fill="' + color + '">Sac ' + series + '</text>';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 418 274" width="418" height="274"><rect width="418" height="274" fill="white"/><g fill="#213d4d" font-family="Arial,sans-serif" font-size="13"><text x="30" y="23">Deepest vertical fluid pocket (cm)</text>' + grid + points + labels + xp.map((x, i) => '<text x="' + x + '" y="241" text-anchor="middle">' + (16 + i * 2) + '</text>').join('') + '<text x="210" y="263" text-anchor="middle">Gestational age (weeks)</text></g></svg>';
}

function purineReactions2198() {
  const rows = [['Adenosine → inosine', 98], ['Deoxyguanosine → guanine', 3], ['Hypoxanthine → xanthine', 103]];
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 462 205" width="462" height="205"><rect width="462" height="205" fill="white"/><g fill="#264652" font-family="Arial,sans-serif" font-size="13"><text x="16" y="24">Product formation (% of reference mean)</text>' + [0, 25, 50, 75, 100].map(v => '<path d="M' + (188 + v * 2) + ' 42 V156" stroke="#d5dedf"/><text x="' + (188 + v * 2) + '" y="178" text-anchor="middle">' + v + '</text>').join('') + rows.map(([name, v], i) => '<text x="176" y="' + (65 + 38 * i) + '" text-anchor="end">' + name + '</text><rect x="188" y="' + (51 + 38 * i) + '" width="' + v * 2 + '" height="17" fill="#3c7181"/><text x="' + (196 + v * 2) + '" y="' + (65 + 38 * i) + '">' + v + '</text>').join('') + '</g></svg>';
}
function observedDurations2200() {
  const x = t => 66 + t * 37;
  const data = [['A', 0.5, 7], ['B', 1, 4], ['C', 2, 8], ['D', 5, 8], ['E', 2, 3], ['F', 3.5, 6]];
  let g = '',
    s = '';
  for (let m = 0; m <= 8; m++) {
    g += '<path d="M' + x(m) + ' 32 V198" stroke="#e0e6e7"/><text x="' + x(m) + '" y="219" text-anchor="middle">' + m + '</text>';
  }
  data.forEach(([p, a, b], i) => {
    let y = 46 + 27 * i;
    s += '<text x="40" y="' + (y + 4) + '" text-anchor="middle">' + p + '</text><path d="M' + x(a) + ' ' + (y - 5) + ' V' + (y + 5) + ' M' + x(a) + ' ' + y + ' H' + x(b) + '" stroke="#406a7c" stroke-width="2.3"/><circle cx="' + x(b) + '" cy="' + y + '" r="5" fill="' + (p === 'B' ? '#254b60' : 'white') + '" stroke="#254b60" stroke-width="1.8"/>';
  });
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 412 280" width="412" height="280"><rect width="412" height="280" fill="white"/><g fill="#234557" font-family="Arial,sans-serif" font-size="13"><text x="17" y="20">Patient</text>' + g + s + '<text x="210" y="241" text-anchor="middle">Months after diagnosis</text><circle cx="65" cy="265" r="4.5" fill="#254b60"/><text x="76" y="269">Recurrence</text><circle cx="206" cy="265" r="4.5" fill="white" stroke="#254b60" stroke-width="1.8"/><text x="218" y="269">Censored</text></g></svg>';
}

function eyePositions2244() {
  const b = [],
    x = t => 84 + .52 * t;
  b.push(text(229, 20, 'Eye position after rightward light onset', {
    bold: true,
    size: 15
  }));
  for (const [base, label, away] of [[85, 'Look at the light', false], [198, 'Look away from the light', true]]) {
    const y = v => base - 2.8 * v;
    b.push(text(230, base - 41, label, {
      bold: true,
      size: 13
    }));
    for (const v of [-10, 0, 10]) b.push(line(x(0), y(v), x(600), y(v), {
      stroke: '#ddd',
      w: 1
    }), text(71, y(v) + 4, v > 0 ? '+10' : v, {
      anchor: 'end',
      size: 11
    }));
    b.push(line(x(0), y(-10), x(0), y(10)));
    const pts = [[0, 0], [145, 0], [177, 10], [310, 10], ...(away ? [[355, -10], [600, -10]] : [[600, 10]])].map(([t, v]) => [x(t), y(v)]);
    b.push(path(pts, {
      w: 2.4
    }));
  }
  b.push(text(17, 144, 'Eye position (degrees)', {
    rotate: -90,
    size: 12
  }));
  for (const t of [0, 200, 400, 600]) b.push(text(x(t), 245, t, {
    size: 12
  }));
  b.push(text(238, 264, 'Time after light onset (ms)'), text(229, 286, 'Positive = rightward; negative = leftward', {
    size: 11
  }));
  return doc(438, 297, b);
}

function regionalMotion2244() {
  const b = [],
    x = t => 75 + .85 * t;
  b.push(text(260, 20, 'Regional systolic shortening', {
    bold: true,
    size: 15
  }));
  b.push(line(132, 38, 160, 38, {
    w: 2.5
  }), text(167, 42, 'Septum', {
    anchor: 'start',
    size: 12
  }), line(266, 38, 294, 38, {
    w: 2.5,
    dash: '6 4'
  }), text(301, 42, 'Lateral wall', {
    anchor: 'start',
    size: 12
  }));
  for (const [base, sl, ll, lab] of [[160, 160, 280, 'Setting 1'], [287, 200, 220, 'Setting 2']]) {
    const y = v => base - 6.6 * v;
    b.push(text(86, base - 100, lab, {
      anchor: 'start',
      bold: true
    }));
    for (const v of [0, 6, 12]) b.push(line(x(0), y(v), x(400), y(v), {
      stroke: '#ddd',
      w: 1
    }), text(62, y(v) + 5, v, {
      anchor: 'end',
      size: 12
    }));
    b.push(line(x(0), y(0), x(0), y(12)));
    for (const [pk, d] of [[sl, false], [ll, true]]) {
      const pts = [[0, 0], [pk - 95, 0], [pk, 12], [pk + 90, 0], [400, 0]].map(([t, v]) => [x(t), y(v)]);
      b.push(path(pts, {
        w: 2.4,
        dash: d ? '6 4' : undefined,
        stroke: d ? '#555' : '#141414'
      }));
      b.push(text(x(pk) + (d ? 8 : -8), y(12) - 6, pk, {
        size: 10,
        anchor: d ? 'start' : 'end'
      }));
    }
  }
  for (const t of [0, 100, 200, 300, 400]) b.push(text(x(t), 305, t, {
    size: 12
  }));
  b.push(text(20, 182, 'Shortening (%)', {
    size: 12,
    rotate: -90
  }), text(247, 327, 'Time from ventricular activation (ms)'));
  return doc(484, 340, b);
}

function thresholdBreath2244() {
  const tx = [65, 101, 137, 173, 209, 245, 281, 317],
    flow = [-5, -4, -3, -1.5, 0, 4, 10, 14],
    press = [0, 0, -2, -4, -6, -8, -10, -10];
  const yf = v => 85 - 2.9 * v,
    yp = v => 145 - 4.2 * v;
  const graph = (v, y) => '<polyline points="' + v.map((n, i) => tx[i] + ',' + y(n)).join(' ') + '" fill="none" stroke="#31596d" stroke-width="2.3"/>';
  const cm = (labels, y) => labels.map(n => '<path d="M55 ' + y(n) + ' H324" stroke="#dbe2e5"/><text x="48" y="' + (y(n) + 4) + '" text-anchor="end">' + n + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="354" height="230" viewBox="0 0 354 230" role="img" aria-label="Flow and effort at the onset of a breath"><rect width="354" height="230" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#263b46"><text x="10" y="17" font-weight="bold">Airway flow (L/min, inward positive)</text>' + cm([-5, 0, 10], yf) + '<text x="10" y="129" font-weight="bold">Change in esophageal pressure (cm H₂O)</text>' + cm([0, -6, -10], yp) + '<path d="M101 41 V109 M101 137 V193 M209 41 V109 M209 137 V193" fill="none" stroke="#8b6044" stroke-dasharray="4 3"/>' + graph(flow, yf) + graph(press, yp) + '<text x="101" y="208" text-anchor="middle">Effort begins</text><text x="219" y="208" text-anchor="middle">Flow reverses</text><text x="317" y="225" text-anchor="end">Time →</text></g></svg>';
}

function ageComposition2244() {
  const y = n => 164 - n * 1.15;
  const grid = [0, 20, 40, 60, 80].map(n => '<path d="M46 ' + y(n) + ' H317" stroke="#d9e1e4"/><text x="39" y="' + (y(n) + 4) + '" text-anchor="end">' + n + '</text>').join('');
  function bar(x, n, color) {
    return '<rect x="' + x + '" y="' + y(n) + '" width="30" height="' + (164 - y(n)) + '" fill="' + color + '" stroke="#355265"/><text x="' + (x + 15) + '" y="' + (y(n) - 4) + '" text-anchor="middle">' + n + '</text>';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="346" height="211" viewBox="0 0 346 211" role="img" aria-label="Age composition within the 70 to 79 year stratum"><rect width="346" height="211" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#263742"><text x="12" y="18" font-weight="bold">Participants in each age band</text><rect x="48" y="31" width="13" height="11" fill="#41657a"/><text x="66" y="41">Age 70–74</text><rect x="185" y="31" width="13" height="11" stroke="#355265" fill="#dce8ec"/><text x="203" y="41">Age 75–79</text>' + grid + bar(78, 28, '#41657a') + bar(114, 72, '#dce8ec') + bar(222, 75, '#41657a') + bar(258, 25, '#dce8ec') + '<text x="111" y="187" text-anchor="middle">Aid users</text><text x="255" y="187" text-anchor="middle">Nonusers</text></g></svg>';
}

function osmoticResponses2284() {
  const b = [],
    x = v => 78 + (v - .2) * 506,
    y = v => 205 - v * 1.53;
  b.push(text(235, 21, 'Erythrocyte lysis in saline', {
    bold: true,
    size: 15
  }));
  for (const v of [0, 25, 50, 75, 100]) b.push(line(x(.2), y(v), x(.85), y(v), {
    stroke: v === 50 ? '#aaa' : '#ddd',
    w: 1
  }), text(63, y(v) + 4, v, {
    anchor: 'end',
    size: 12
  }));
  b.push(line(x(.2), y(0), x(.2), y(100)), line(x(.2), y(0), x(.85), y(0)), text(19, 130, 'Cells lysed (%)', {
    rotate: -90,
    size: 12
  }));
  for (const v of [.2, .3, .4, .5, .6, .7, .8]) b.push(text(x(v), 224, v.toFixed(1), {
    size: 12
  }));
  for (const [m, ds] of [[.43, false], [.58, true]]) {
    const pts = Array.from({
      length: 66
    }, (_, i) => {
      let v = .2 + i * .01;
      return [x(v), y(100 / (1 + Math.exp((v - m) / .025)))];
    });
    b.push(path(pts, {
      w: 2.5,
      dash: ds ? '7 4' : undefined
    }));
    const sy = ds ? 84 : 66;
    b.push(line(333, sy, 357, sy, {
      w: 2.5,
      dash: ds ? '7 4' : undefined
    }), text(364, sy + 4, ds ? 'B' : 'A', {
      anchor: 'start'
    }));
  }
  b.push(text(240, 247, 'Sodium chloride concentration (%)'));
  return doc(440, 263, b);
}

function cueStudy2284() {
  const y = v => 168 - 220 * v;
  const grids = [0, .1, .2, .3, .4, .5].map(v => '<path d="M45 ' + y(v) + ' H320" stroke="#d9e1e5"/><text x="39" y="' + (y(v) + 4) + '" text-anchor="end">' + v.toFixed(1) + '</text>').join('');
  function bar(x, n, c) {
    return '<rect x="' + x + '" y="' + y(n) + '" width="31" height="' + (168 - y(n)) + '" fill="' + c + '" stroke="#3c5866"/>';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="350" height="211" viewBox="0 0 350 211" role="img" aria-label="Skin conductance responses to both cues in two test rooms"><rect width="350" height="211" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#293b45"><text x="12" y="17" font-weight="bold">Mean skin conductance response (µS)</text><rect x="43" y="29" width="12" height="10" fill="#436579"/><text x="61" y="39">Formerly predictive cue</text><rect x="218" y="29" width="12" height="10" fill="#dce7ec" stroke="#3c5866"/><text x="236" y="39">Neutral cue</text>' + grids + bar(78, .46, '#436579') + bar(116, .10, '#dce7ec') + bar(221, .11, '#436579') + bar(259, .09, '#dce7ec') + '<text x="111" y="191" text-anchor="middle">Room X</text><text x="255" y="191" text-anchor="middle">Room Y</text></g></svg>';
}
function intestinalReporter2270() {
  const vals = [[100, 18], [99, 95]],
    colors = ['#365f78', '#a16f44'],
    xp = [120, 265],
    y = v => 191 - 1.35 * v;
  let grid = '',
    bars = '';
  for (let v = 0; v <= 100; v += 25) grid += '<path stroke="#d9e1e2" d="M60 ' + y(v) + ' H350"/><text x="50" y="' + (y(v) + 5) + '" text-anchor="end">' + v + '</text>';
  vals.forEach((arr, i) => {
    arr.forEach((v, j) => {
      let x = xp[i] + j * 37;
      bars += '<rect fill="' + colors[j] + '" x="' + x + '" y="' + y(v) + '" width="24" height="' + (191 - y(v)) + '"/><text x="' + (x + 12) + '" y="' + (y(v) - 6) + '" text-anchor="middle">' + v + '</text>';
    });
    bars += '<text x="' + (xp[i] + 31) + '" y="213" text-anchor="middle">Variant ' + (i ? 'B' : 'A') + '</text>';
  });
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 382 250" width="382" height="250"><rect width="382" height="250" fill="white"/><g fill="#264550" font-family="Arial,sans-serif" font-size="13"><text x="12" y="22">Normalized reporter signal (units)</text>' + grid + bars + '<rect x="72" y="232" width="12" height="10" fill="' + colors[0] + '"/><text x="90" y="242">Milk feeding</text><rect x="203" y="232" width="12" height="10" fill="' + colors[1] + '"/><text x="221" y="242">After maturation</text></g></svg>';
}

function forearmResponses2278() {
  const y = n => 176 - n * 25,
    xs = [104, 286],
    panels = [['Lactate', 4.3, 4.1], ['Ammonia', 4, 1.1]],
    c = ['#345e79', '#ac6e3c'];
  let data = '';
  panels.forEach(([name, ref, patient], i) => {
    let x = xs[i];
    data += '<text x="' + (x + 29) + '" y="38" text-anchor="middle">' + name + '</text>';
    for (let n = 0; n <= 5; n++) data += '<path d="M' + (x - 33) + ' ' + y(n) + 'H' + (x + 101) + '" stroke="#d8e0e2"/><text x="' + (x - 40) + '" y="' + (y(n) + 4) + '" text-anchor="end">' + n + '</text>';
    [[ref, 0], [patient, 1]].forEach(([v, j]) => {
      const z = x + 60;
      data += '<path d="M' + x + ' ' + y(1) + ' L' + z + ' ' + y(v) + '" stroke="' + c[j] + '" fill="none" stroke-width="2.5" ' + (j ? 'stroke-dasharray="5 3"' : '') + '/>';
      if (j) data += '<rect x="' + (z - 3.5) + '" y="' + (y(v) - 3.5) + '" width="7" height="7" fill="' + c[j] + '"/>';else data += '<circle cx="' + z + '" cy="' + y(v) + '" r="3.5" fill="' + c[j] + '"/>';
      data += '<text x="' + (z + 7) + '" y="' + (y(v) + (j && i === 0 ? 13 : 0)) + '" fill="' + c[j] + '">' + v.toFixed(1) + '</text>';
    });
    data += '<circle cx="' + x + '" cy="' + y(1) + '" r="3.2" fill="#31434e"/><text x="' + x + '" y="197" text-anchor="middle">Before</text><text x="' + (x + 60) + '" y="197" text-anchor="middle">After</text>';
  });
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 239" width="420" height="239"><rect width="420" height="239" fill="white"/><g fill="#254654" font-family="Arial,sans-serif" font-size="12"><text x="12" y="17">Multiple of the individual’s pre-exercise concentration</text>' + data + '<path d="M82 221 H104" stroke="' + c[0] + '" stroke-width="2.5"/><text x="110" y="225">Volunteer</text><path d="M224 221 H246" stroke="' + c[1] + '" stroke-width="2.5" stroke-dasharray="5 3"/><text x="252" y="225">Patient</text></g></svg>';
}
function drinkOxidation2324() {
  const b = [],
    x = v => 76 + 191 * v,
    y = v => 204 - 99 * v;
  b.push(text(248, 22, 'Oxidation of ingested carbohydrate during exercise', {
    bold: true,
    size: 15
  }));
  for (const v of [0, .4, .8, 1.2, 1.6]) b.push(line(x(0), y(v), x(1.9), y(v), {
    stroke: '#ddd',
    w: 1
  }), text(64, y(v) + 4, v.toFixed(1), {
    anchor: 'end',
    size: 12
  }));
  b.push(line(x(0), y(0), x(0), y(1.6)), line(x(0), y(0), x(1.9), y(0)), text(18, 132, 'Oxidation (g/min)', {
    size: 12,
    rotate: -90
  }));
  for (const v of [0, .6, 1.2, 1.8]) b.push(text(x(v), 224, v.toFixed(1), {
    size: 12
  }));
  const vals = [[0, 0], [.6, .47], [1.2, .83], [1.8, .91]],
    other = [[0, 0], [.6, .48], [1.2, .97], [1.8, 1.30]];
  for (const [pts, d, lab] of [[vals, false, 'A'], [other, true, 'B']]) {
    b.push(path(pts.map(([u, v]) => [x(u), y(v)]), {
      w: 2.5,
      dash: d ? '7 4' : undefined
    }));
    const v = pts[3][1];
    b.push(text(x(1.8) + 9, y(v) + 5, lab, {
      bold: true,
      anchor: 'start'
    }));
  }
  b.push(text(248, 246, 'Total dietary carbohydrate intake (g/min)'));
  return doc(473, 263, b);
}
function arterialPressure2324() {
  const b = [],
    x = i => 70 + 44 * i,
    y = v => 204 - 5.2 * (v - 24);
  b.push(text(235, 22, 'Arterial beats within one ventilator cycle', {
    bold: true,
    size: 15
  }));
  for (const v of [24, 28, 32, 36, 40, 44, 48, 52]) b.push(line(x(0), y(v), x(8), y(v), {
    stroke: '#ddd',
    w: 1
  }), text(58, y(v) + 4, v, {
    size: 11,
    anchor: 'end'
  }));
  b.push(line(x(0), y(24), x(0), y(52)), line(x(0), y(24), x(8), y(24)), text(16, 130, 'Pulse pressure (mm Hg)', {
    size: 12,
    rotate: -90
  }));
  for (const [a, d, name] of [[[32, 36, 42, 46, 48, 44, 40, 36, 32], false, 'A'], [[38, 39, 40, 41, 42, 41, 40, 39, 38], true, 'B']]) {
    const ps = a.map((v, i) => [x(i), y(v)]);
    b.push(path(ps, {
      w: 2,
      dash: d ? '6 4' : undefined
    }));
    for (const [u, v] of ps) b.push(circle(u, v, 2.3, {
      fill: d ? '#fff' : '#222',
      stroke: '#222'
    }));
    b.push(text(x(8) + 9, y(a[8]) + 4, name, {
      anchor: 'start',
      bold: true
    }));
  }
  for (let i = 0; i < 9; i++) b.push(text(x(i), 224, i + 1, {
    size: 11
  }));
  b.push(text(246, 244, 'Consecutive arterial beat'));
  return doc(469, 258, b);
}

function pairedSynaptic2364() {
  const body = [],
    x = ms => 69 + 1.41 * ms,
    y = ratio => 207 - 81 * ratio;
  body.push(text(240, 22, 'Peak currents after paired axonal stimuli', {
    bold: true,
    size: 15
  }));
  for (const value of [0, 0.5, 1.0, 1.5, 2.0]) {
    body.push(line(x(0), y(value), x(250), y(value), {
      stroke: value === 1 ? '#777' : '#ddd',
      dash: value === 1 ? '5 4' : undefined,
      w: 1
    }));
    body.push(text(58, y(value) + 4, value.toFixed(1), {
      anchor: 'end',
      size: 12
    }));
  }
  body.push(line(x(0), y(0), x(0), y(2)), line(x(0), y(0), x(250), y(0)), text(19, 127, 'Second / first peak current', {
    size: 12,
    rotate: -90
  }));
  for (const ms of [0, 25, 50, 100, 150, 200, 250]) {
    body.push(line(x(ms), y(0), x(ms), y(0) + 4), text(x(ms), 227, String(ms), {
      size: 11
    }));
  }
  const measured = [[25, 1.8], [50, 1.5], [100, 1.2], [250, 1.0]];
  body.push(path(measured.map(([ms, ratio]) => [x(ms), y(ratio)]), {
    w: 2
  }));
  for (const [ms, ratio] of measured) body.push(circle(x(ms), y(ratio), 3.5, {
    stroke: '#222',
    fill: '#222'
  }), text(x(ms) + 7, y(ratio) - 9, ratio.toFixed(1), {
    anchor: 'start',
    size: 11
  }));
  body.push(text(247, 246, 'Interval between stimuli (ms)', {
    size: 13
  }));
  return doc(465, 260, body);
}

function boneCurves2364() {
  const x = v => 49 + 44 * v,
    y = v => 178 - 1.3 * v;
  return '<svg xmlns="http://www.w3.org/2000/svg" width="355" height="222" viewBox="0 0 355 222"><rect width="355" height="222" fill="white"/><g font-family="Arial,sans-serif" fill="#263c48" font-size="12"><text x="9" y="17" font-size="14" font-weight="bold">Force (N)</text>' + [0, 25, 50, 75, 100].map(q => '<path d="M47 ' + y(q) + ' H323" stroke="#d4dfe3"/><text x="39" y="' + (y(q) + 4) + '" text-anchor="end">' + q + '</text>').join('') + '<path d="M49 178 L137 48" stroke="#234674" stroke-width="2.8" fill="none"/><circle cx="137" cy="48" r="3.5" fill="#234674"/><text x="147" y="47" font-weight="bold">R</text><path d="M49 178 L181 87 L313 74" stroke="#653b30" stroke-width="2.8" fill="none" stroke-dasharray="7 3"/><rect x="309" y="70" width="8" height="8" fill="#653b30"/><text x="320" y="72" font-weight="bold">S</text>' + [0, 1, 2, 3, 4, 5, 6].map(q => '<text x="' + x(q) + '" y="195" text-anchor="middle">' + q + '</text>').join('') + '<text x="183" y="216" text-anchor="middle">Displacement (mm)</text></g></svg>';
}
function dwellProfiles2364() {
  const chart = {
    x: t => 57 + 2.25 * t,
    y: n => 173 - (n - 120) * 7.4
  };
  const series = (data, solid) => {
    const pts = data.map(([t, n]) => chart.x(t) + ',' + chart.y(n)).join(' ');
    return '<polyline points="' + pts + '" stroke="#234876" stroke-width="2.4" ' + (solid ? '' : 'stroke-dasharray="6 3"') + ' fill="none"/>' + data.map(([t, n]) => solid ? '<circle cx="' + chart.x(t) + '" cy="' + chart.y(n) + '" r="3.4" fill="#234876"/>' : '<rect x="' + (chart.x(t) - 3.3) + '" y="' + (chart.y(n) - 3.3) + '" width="6.6" height="6.6" fill="white" stroke="#234876"/>').join('');
  };
  return '<svg xmlns="http://www.w3.org/2000/svg" width="365" height="223" viewBox="0 0 365 223"><rect width="365" height="223" fill="white"/><g font-family="Arial,sans-serif" fill="#23373f" font-size="12"><text x="11" y="18" font-size="14" font-weight="bold">Dialysate sodium (mmol/L)</text><path d="M60 35 h22" stroke="#234876" stroke-width="2"/><circle cx="71" cy="35" r="3" fill="#234876"/><text x="87" y="39">Patient M</text><path d="M181 35 h22" stroke="#234876" stroke-width="2" stroke-dasharray="6 3"/><rect x="189" y="32" width="6" height="6" fill="white" stroke="#234876"/><text x="208" y="39">Patient N</text>' + [120, 124, 128, 132, 136].map(n => '<path d="M54 ' + chart.y(n) + ' H334" stroke="#d1dde3"/><text x="48" y="' + (chart.y(n) + 4) + '" text-anchor="end">' + n + '</text>').join('') + series([[0, 132], [30, 131], [60, 131], [120, 132]], true) + series([[0, 132], [30, 127], [60, 124], [120, 127]], false) + [0, 30, 60, 120].map(t => '<text x="' + chart.x(t) + '" y="191" text-anchor="middle">' + t + '</text>').join('') + '<text x="191" y="213" text-anchor="middle">Minutes after filling</text></g></svg>';
}

function retestChanges2360() {
  const x = v => 93 + (v + 8) * 17,
    y = [77, 107, 137];
  let g = '<rect x="' + x(-6) + '" y="50" width="' + (x(6) - x(-6)) + '" height="105" fill="#e1ebed"/><text x="' + x(-0.8) + '" y="29" text-anchor="middle">95% band in stable patients</text><path d="M' + x(-6) + ' 42V35H' + x(6) + 'V42" fill="none" stroke="#537782"/><path d="M' + x(4) + ' 49V158" stroke="#965c2c" stroke-width="2" stroke-dasharray="5 3"/>';
  [3, 5, 8].forEach((v, i) => {
    g += '<text x="12" y="' + (y[i] + 4) + '">Patient ' + 'ABC'[i] + '</text><path d="M' + x(-8) + ' ' + y[i] + 'H' + x(9) + '" stroke="#bbc9ce"/><circle cx="' + x(v) + '" cy="' + y[i] + '" r="5" fill="#32596b"/><text x="' + (x(v) + (i === 0 ? -24 : 9)) + '" y="' + (y[i] - 7) + '">+' + v + '</text>';
  });
  for (let v = -8; v <= 8; v += 2) {
    g += '<path d="M' + x(v) + ' 155v5" stroke="#597079"/><text x="' + x(v) + '" y="177" text-anchor="middle">' + (v > 0 ? '+' + v : v) + '</text>';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 427 240" width="427" height="240"><rect width="427" height="240" fill="white"/><g fill="#2c4853" font-family="Arial,sans-serif" font-size="13">' + g + '<text x="236" y="199" text-anchor="middle">Change from baseline (points)</text><path d="M93 222h23" stroke="#965c2c" stroke-width="2" stroke-dasharray="5 3"/><text x="124" y="226">Smallest worthwhile increase</text></g></svg>';
}

function cellLysis2404() {
  const b = [],
    x = v => 74 + (v - .30) * 840,
    y = v => 212 - v * 1.47;
  b.push(text(245, 22, 'Red cell hemolysis in dilute saline', {
    bold: true,
    size: 15
  }));
  for (const v of [0, 20, 40, 60, 80, 100]) b.push(line(x(.30), y(v), x(.70), y(v), {
    stroke: '#ddd',
    w: 1
  }), text(63, y(v) + 4, v, {
    anchor: 'end',
    size: 11
  }));
  b.push(line(x(.3), y(0), x(.3), y(100)), line(x(.3), y(0), x(.7), y(0)), text(18, 139, 'Hemolysis (%)', {
    rotate: -90,
    size: 12
  }));
  for (const v of [.3, .35, .4, .45, .5, .55, .6, .65, .7]) b.push(line(x(v), y(0), x(v), y(0) + 4), text(x(v), 230, v.toFixed(2), {
    size: 10
  }));
  const xs = [.3, .35, .4, .425, .45, .475, .5, .525, .55, .575, .6, .625, .65, .7],
    donor = [100, 100, 85, 55, 22, 5, 0, 0, 0, 0, 0, 0, 0, 0],
    initial = [100, 100, 100, 100, 100, 100, 100, 96, 78, 47, 18, 3, 0, 0],
    mixture = initial.map((v, i) => .6 * v + .4 * donor[i]);
  b.push(line(x(.5), y(0), x(.5), y(100), {
    stroke: '#777',
    dash: '3 4',
    w: 1
  }));
  for (const [a, d] of [[initial, ''], [mixture, '8 3'], [donor, '2 3']]) b.push(path(xs.map((v, i) => [x(v), y(a[i])]), {
    w: 2,
    dash: d || undefined
  }));
  for (const [u, label, d] of [[69, 'Before', ''], [186, 'After', '8 3'], [286, 'Donor', '2 3']]) b.push(line(u, 43, u + 24, 43, {
    w: 2,
    dash: d || undefined
  }), text(u + 29, 47, label, {
    anchor: 'start',
    size: 12
  }));
  b.push(circle(x(.5), y(60), 3.5, {
    fill: '#222'
  }), text(246, 251, 'Sodium chloride (% w/v)', {
    size: 13
  }));
  return doc(465, 263, b);
}
function tapExcursion2404() {
  const b = [],
    x = i => 66 + (i - 1) * 35.7,
    y = v => 205 - 4.5 * v;
  b.push(text(236, 22, 'Finger excursion across successive taps', {
    size: 15,
    bold: true
  }));
  for (const v of [0, 5, 10, 15, 20, 25, 30, 35]) b.push(line(x(1), y(v), x(10), y(v), {
    w: 1,
    stroke: '#ddd'
  }), text(56, y(v) + 4, v, {
    size: 11,
    anchor: 'end'
  }));
  b.push(line(x(1), y(0), x(1), y(35)), line(x(1), y(0), x(10), y(0)), text(16, 129, 'Peak separation (mm)', {
    rotate: -90,
    size: 12
  }));
  for (let i = 1; i <= 10; i++) b.push(text(x(i), 225, i, {
    size: 11
  }));
  for (const [a, d, label] of [[[30, 31, 30, 31, 30, 30, 29, 30, 31, 30], '', 'Left'], [[30, 28, 25, 24, 22, 20, 18, 16, 14, 13], '6 4', 'Right']]) {
    const ps = a.map((v, i) => [x(i + 1), y(v)]);
    b.push(path(ps, {
      w: 2,
      dash: d || undefined
    }));
    for (const [u, v] of ps) b.push(circle(u, v, 2.5, {
      fill: d ? 'white' : '#222',
      stroke: '#222'
    }));
    b.push(text(x(10) + 8, y(a.at(-1)) + 4, label, {
      anchor: 'start',
      size: 12
    }));
  }
  b.push(text(235, 245, 'Tap number', {
    size: 13
  }));
  return doc(457, 258, b);
}

function coronaryPhases2404() {
  const y = n => 176 - n * 1.3;
  const bar = (x, n, c) => '<rect x="' + x + '" y="' + y(n) + '" width="28" height="' + (176 - y(n)) + '" fill="' + c + '" stroke="#365568"/>';
  return '<svg xmlns="http://www.w3.org/2000/svg" width="355" height="216" viewBox="0 0 355 216"><rect width="355" height="216" fill="white"/><g font-family="Arial,sans-serif" fill="#223c49" font-size="12"><text x="10" y="17" font-weight="bold" font-size="14">Mean right coronary flow (mL/min)</text><rect x="68" y="29" width="12" height="10" fill="#46677e"/><text x="85" y="39">Systole</text><rect x="184" y="29" width="12" height="10" fill="#dbe7ef" stroke="#365568"/><text x="202" y="39">Diastole</text>' + [0, 20, 40, 60, 80, 100].map(n => '<path d="M45 ' + y(n) + ' H328" stroke="#d3dfe6"/><text x="39" y="' + (y(n) + 4) + '" text-anchor="end">' + n + '</text>').join('') + bar(83, 68, '#46677e') + bar(119, 74, '#dbe7ef') + bar(224, 25, '#46677e') + bar(260, 78, '#dbe7ef') + '<text x="115" y="198" text-anchor="middle">Profile X</text><text x="256" y="198" text-anchor="middle">Profile Y</text></g></svg>';
}
function filling2386() {
  const x = v => 76 + v * .88,
    y = p => 192 - p * 3.25;
  let a = '';
  for (let v = 0; v <= 350; v += 50) a += '<text x="' + x(v) + '" y="212" text-anchor="middle">' + v + '</text>';
  for (let p = 0; p <= 40; p += 10) a += '<path d="M76 ' + y(p) + ' H386" stroke="#d8e1e4"/><text x="65" y="' + (y(p) + 4) + '" text-anchor="end">' + p + '</text>';
  const v = [0, 50, 100, 150, 200, 250, 300, 350],
    bl = [9, 10, 12, 16, 22, 29, 36, 42],
    ab = [5, 5, 6, 7, 8, 9, 10, 11];
  for (let j = 0; j < 2; j++) {
    let d = j ? ab : bl,
      c = j ? '#a35735' : '#1d596d';
    a += '<polyline fill="none" stroke="' + c + '" stroke-width="3" ' + (j ? 'stroke-dasharray="6 3"' : '') + ' points="' + v.map((n, i) => x(n) + ',' + y(d[i])).join(' ') + '"/>';
    [2, 6].forEach(i => a += '<circle cx="' + x(v[i]) + '" cy="' + y(d[i]) + '" r="4" fill="' + c + '"/><text x="' + (x(v[i]) + 7) + '" y="' + (y(d[i]) - 9) + '" fill="' + c + '">' + d[i] + '</text>');
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 430 274" width="430" height="274"><rect width="430" height="274" fill="white"/><g fill="#253f4a" font-family="Arial, sans-serif" font-size="13"><text x="20" y="25">Pressure (cm H₂O)</text>' + a + '<path d="M76 46 V192 H386" fill="none" stroke="#364c54"/><text x="232" y="231" text-anchor="middle">Volume infused (mL)</text><path d="M81 253 h30" stroke="#1d596d" stroke-width="3"/><text x="120" y="257">Bladder</text><path d="M225 253 h30" stroke="#a35735" stroke-width="3" stroke-dasharray="6 3"/><text x="265" y="257">Abdomen</text></g></svg>';
}
function calcium2392() {
  const x = v => 72 + (v - 1.0) * 640,
    y = v => 197 - v * 1.45;
  let a = '';
  for (let p = 0; p <= 100; p += 25) a += '<path d="M72 ' + y(p) + ' H392" stroke="#d9e0e5"/><text x="61" y="' + (y(p) + 4) + '" text-anchor="end">' + p + '</text>';
  for (let k = 0; k <= 5; k++) a += '<text x="' + (72 + k * 64) + '" y="217" text-anchor="middle">' + (1 + k * .1).toFixed(1) + '</text>';
  for (const [mid, c, dash] of [[1.3, '#295a71', ''], [1.2, '#9f4e36', ' stroke-dasharray="7 3"']]) {
    let pts = [];
    for (let i = 0; i <= 100; i++) {
      let ca = 1 + i * .005;
      pts.push(x(ca) + ',' + y(100 / (1 + Math.exp((ca - mid) * 27))));
    }
    a += '<polyline fill="none" stroke="' + c + '" stroke-width="3"' + dash + ' points="' + pts.join(' ') + '"/>';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 430 276" width="430" height="276"><rect width="430" height="276" fill="white"/><g fill="#283e49" font-family="Arial,sans-serif" font-size="13"><text x="17" y="24">PTH release (% of maximum for each study)</text>' + a + '<path d="M72 46 V197 H392" fill="none" stroke="#364c54"/><text x="230" y="238" text-anchor="middle">Ionized calcium (mmol/L)</text><path d="M85 258 h29" stroke="#295a71" stroke-width="3"/><text x="121" y="262">Baseline</text><path d="M235 258 h29" stroke="#9f4e36" stroke-width="3" stroke-dasharray="7 3"/><text x="272" y="262">With drug</text></g></svg>';
}

function glycogenRecovery2444() {
  const b = [],
    x = i => 76 + i * 107,
    y = v => 208 - .232 * v;
  b.push(text(238, 20, 'Muscle glycogen during recovery', {
    size: 15,
    bold: true
  }));
  for (const v of [0, 100, 200, 300, 400, 500, 600, 700]) b.push(line(x(0), y(v), x(3), y(v), {
    stroke: '#ddd',
    w: 1
  }), text(64, y(v) + 4, v, {
    anchor: 'end',
    size: 11
  }));
  b.push(line(x(0), y(0), x(0), y(700)), line(x(0), y(0), x(3), y(0)), text(16, 129, 'Glycogen (mmol/kg dry muscle)', {
    size: 11,
    rotate: -90
  }));
  for (const [a, d, l] of [[[400, 90, 315, 400], '', 'M'], [[400, 90, 485, 620], '6 4', 'N']]) {
    const ps = a.map((v, i) => [x(i), y(v)]);
    b.push(path(ps, {
      w: 2,
      dash: d || undefined
    }));
    for (const [u, v] of ps) b.push(circle(u, v, 3, {
      stroke: '#222',
      fill: d ? 'white' : '#222'
    }));
    b.push(text(x(3) + 12, y(a.at(-1)) + 4, l, {
      size: 13,
      bold: true,
      anchor: 'start'
    }));
  }
  ['Rested', 'Postexercise', '24 h', '48 h'].forEach((l, i) => b.push(text(x(i), 228, l, {
    size: 11
  })));
  return doc(448, 246, b);
}
function chamberTraces2444() {
  const b = [],
    x = t => 65 + t * 155,
    y = v => 202 - v * 5.35;
  b.push(text(242, 20, 'Intracardiac catheter pressures', {
    size: 15,
    bold: true
  }));
  for (const v of [0, 5, 10, 15, 20, 25, 30]) b.push(line(x(0), y(v), x(2.15), y(v), {
    stroke: '#ddd',
    w: 1
  }), text(53, y(v) + 4, v, {
    anchor: 'end',
    size: 11
  }));
  b.push(line(x(0), y(0), x(0), y(30)), line(x(0), y(0), x(2.15), y(0)), text(17, 126, 'Pressure (mm Hg)', {
    rotate: -90,
    size: 12
  }));
  const waves = [[[0, 11], [.08, 13], [.15, 22], [.21, 26], [.29, 25], [.36, 20], [.42, 16], [.44, 14], [.46, 16], [.51, 15.5], [.63, 13.5], [.8, 11.5], [.88, 11]], [[0, 3], [.055, 5], [.12, 19], [.19, 26], [.27, 25], [.33, 22], [.4, 13], [.46, 5], [.51, 2], [.65, 2], [.77, 3], [.82, 4], [.88, 3]]];
  waves.forEach((wave, k) => {
    const offset = k * 1.12,
      seq = [];
    for (const [t, v] of wave) seq.push([x(offset + t), y(v)]);
    b.push(path(seq, {
      w: 2.2
    }), text(x(offset + .44), 247, 'Position ' + (k + 1), {
      bold: true,
      size: 12
    }));
    for (const [t, l] of [[0, '0'], [.4, '0.4'], [.8, '0.8']]) b.push(text(x(offset + t), 219, l, {
      size: 10
    }));
  });
  b.push(text(235, 265, 'Time in each recording (s)', {
    size: 12
  }));
  return doc(445, 278, b);
}

function phosphate2425() {
  let a = '';
  const x = n => 68 + (n - 5.4) * 140,
    y = n => 196 - n * 1.42;
  for (const v of [0, 25, 50, 75, 100]) a += '<path d="M68 ' + y(v) + ' H376" stroke="#dadfe1"/><text x="57" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>';
  for (const p of [5.4, 5.8, 6.2, 6.6, 7.0, 7.4]) a += '<text x="' + x(p) + '" y="215" text-anchor="middle">' + p.toFixed(1) + '</text>';
  let curve = [];
  for (let i = 0; i <= 100; i++) {
    const p = 5.4 + i * .020;
    curve.push(x(p) + ',' + y(100 / (1 + Math.pow(10, p - 6.8))));
  }
  for (const [p, n] of [[5.8, 91], [6.8, 50]]) {
    a += '<path d="M' + x(p) + ' 196 V' + y(n) + '" stroke="#6d7d88" stroke-dasharray="3 3"/><circle cx="' + x(p) + '" cy="' + y(n) + '" r="4" fill="#855440"/><text x="' + (x(p) + 10) + '" y="' + (y(n) - 7) + '">' + p.toFixed(1) + ' / ' + n + '%</text>';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 256" width="420" height="256"><rect width="420" height="256" fill="white"/><g font-family="Arial,sans-serif" font-size="13" fill="#283e49"><text x="18" y="26">Fraction of urinary phosphate present as H₂PO₄⁻ (%)</text>' + a + '<path d="M68 48 V196 H376" fill="none" stroke="#263e4a"/><polyline fill="none" stroke="#285e6f" stroke-width="2.6" points="' + curve.join(' ') + '"/><text x="217" y="241" text-anchor="middle">Urine pH</text></g></svg>';
}

function ironRelease2484() {
  const b = [],
    x = v => 68 + 54 * v,
    y = v => 206 - 2.56 * v;
  b.push(text(231, 22, 'Erythrocyte iron label recovered on transferrin', {
    bold: true,
    size: 14
  }));
  for (const v of [0, 10, 20, 30, 40, 50, 60]) b.push(line(x(0), y(v), x(6), y(v), {
    stroke: '#ddd',
    w: 1
  }), text(58, y(v) + 4, v, {
    anchor: 'end',
    size: 11
  }));
  b.push(line(x(0), y(0), x(0), y(60)), line(x(0), y(0), x(6), y(0)), text(17, 130, 'Extracellular recovery (%)', {
    rotate: -90,
    size: 12
  }));
  for (const [a, d, l] of [[[0, 20, 37, 52], '', 'A'], [[0, 7, 12, 18], '6 4', 'B']]) {
    const ps = a.map((v, i) => [x(2 * i), y(v)]);
    b.push(path(ps, {
      w: 2.2,
      dash: d || undefined
    }));
    for (const [u, v] of ps) b.push(circle(u, v, 3, {
      stroke: '#222',
      fill: d ? 'white' : '#222'
    }));
    b.push(text(x(6) + 12, y(a.at(-1)) + 4, l, {
      bold: true,
      size: 13,
      anchor: 'start'
    }));
  }
  for (const t of [0, 2, 4, 6]) b.push(text(x(t), 224, t, {
    size: 12
  }));
  b.push(text(236, 245, 'Time after erythrocyte uptake (h)', {
    size: 12
  }));
  return doc(453, 258, b);
}
function detectionTime2484() {
  const b = [],
    x = v => 237 + 1.95 * v,
    y = v => 205 - (v - 40) * 2.7,
    ts = [-80, -30, 0, 30, 80];
  b.push(text(240, 20, 'Detection of a brief luminance pattern', {
    size: 15,
    bold: true
  }));
  for (const v of [40, 50, 60, 70, 80, 90, 100]) b.push(line(x(-80), y(v), x(80), y(v), {
    stroke: '#ddd',
    w: 1
  }), text(x(-80) - 9, y(v) + 4, v, {
    anchor: 'end',
    size: 11
  }));
  b.push(line(x(-80), y(40), x(-80), y(100)), line(x(-80), y(40), x(80), y(40)), line(x(0), y(40), x(0), y(100), {
    dash: '2 4',
    stroke: '#777',
    w: 1
  }), text(23, 131, 'Patterns detected (%)', {
    rotate: -90,
    size: 12
  }));
  for (const [a, d] of [[[90, 66, 48, 67, 90], ''], [[90, 90, 65, 74, 90], '6 4']]) {
    const ps = a.map((v, i) => [x(ts[i]), y(v)]);
    b.push(path(ps, {
      w: 2.1,
      dash: d || undefined
    }));
    for (const [u, v] of ps) b.push(circle(u, v, 2.8, {
      stroke: '#222',
      fill: d ? 'white' : '#222'
    }));
  }
  for (const t of ts) b.push(text(x(t), 224, t > 0 ? '+' + t : t, {
    size: 11
  }));
  for (const [u, d, l] of [[92, '', 'Actual saccade'], [255, '6 4', 'Display replay']]) b.push(line(u, 260, u + 24, 260, {
    w: 2,
    dash: d || undefined
  }), text(u + 29, 264, l, {
    anchor: 'start',
    size: 11
  }));
  b.push(text(235, 244, 'Time relative to movement onset (ms)', {
    size: 12
  }));
  return doc(467, 275, b);
}

function beatHistory2484() {
  const b = [],
    x = i => 118 + i * 111,
    y = v => 207 - v * .0925;
  b.push(text(235, 21, 'Pressure development in matched target beats', {
    size: 14,
    bold: true
  }));
  for (const v of [0, 400, 800, 1200, 1600]) b.push(line(78, y(v), 386, y(v), {
    w: 1,
    stroke: '#ddd'
  }), text(66, y(v) + 4, v, {
    anchor: 'end',
    size: 11
  }));
  b.push(line(78, y(0), 78, y(1600)), line(78, y(0), 386, y(0)), text(18, 131, 'Maximum LV dP/dt (mm Hg/s)', {
    rotate: -90,
    size: 11
  }));
  for (const [i, v] of [1500, 1300, 1100].entries()) {
    b.push(rect(x(i) - 21, y(v), 42, y(0) - y(v), {
      fill: '#bcbcbc',
      stroke: '#333',
      w: 1
    }), text(x(i), y(v) - 8, String(v), {
      size: 12
    }), text(x(i), 226, [350, 550, 750][i], {
      size: 12
    }));
  }
  b.push(text(234, 248, 'Length of the earlier RR interval (ms)', {
    size: 12
  }));
  return doc(448, 261, b);
}

function decision2480() {
  const ts = [5, 10, 15, 20, 25],
    x = t => 62 + (t - 5) * 15,
    y = b => 164 - b * 1000;
  let v = '';
  const rows = [['Model X', [.086, .075, .060, .042, .028], '#236176', ''], ['Model Y', [.089, .080, .030, .017, .009], '#a15137', '6 3'], ['Treat none', [0, 0, 0, 0, 0], '#707070', '2 3']];
  for (const p of [-.04, 0, .03, .06, .09]) v += '<path d="M62 ' + y(p) + ' H362" stroke="#dce2e4"/><text x="52" y="' + (y(p) + 4) + '" text-anchor="end">' + p.toFixed(2) + '</text>';
  for (const p of ts) v += '<text x="' + x(p) + '" y="225" text-anchor="middle">' + p + '</text>';
  rows.forEach(([name, vals, c, d], j) => {
    v += '<polyline points="' + vals.map((p, i) => x(ts[i]) + ',' + y(p)).join(' ') + '" fill="none" stroke="' + c + '" stroke-width="2.8" stroke-dasharray="' + d + '"/>';
    let k = 28 + j * 127;
    v += '<path d="M' + k + ' 268 h24" stroke="' + c + '" stroke-width="3" stroke-dasharray="' + d + '"/><text x="' + (k + 29) + '" y="272">' + name + '</text>';
  });
  v += '<path d="M212 64 V203" stroke="#b8c1c4" stroke-dasharray="2 4"/>';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 412 286" width="412" height="286"><rect width="412" height="286" fill="white"/><g fill="#293f47" font-family="Arial,sans-serif" font-size="13"><text x="19" y="31">Net benefit per patient</text>' + v + '<path d="M62 55 V204 H362" fill="none" stroke="#40515b"/><text x="212" y="247" text-anchor="middle">Risk threshold for treatment (%)</text></g></svg>';
}

function reciprocalMixtures2524() {
  const b = [],
    x = i => 100 + i * 85,
    y = v => 200 - v * 1.48;
  b.push(text(230, 20, 'Agglutination at a low ristocetin concentration', {
    bold: true,
    size: 14
  }));
  for (const v of [0, 20, 40, 60, 80, 100]) b.push(line(67, y(v), 397, y(v), {
    stroke: '#ddd',
    w: 1
  }), text(57, y(v) + 4, v, {
    anchor: 'end',
    size: 11
  }));
  b.push(line(67, y(0), 67, y(100)), line(67, y(0), 397, y(0)), text(18, 127, 'Agglutination (%)', {
    rotate: -90,
    size: 12
  }));
  for (const [i, v] of [4, 7, 73, 76].entries()) b.push(rect(x(i) - 18, y(v), 36, y(0) - y(v), {
    fill: '#c2c2c2',
    stroke: '#333'
  }), text(x(i), y(v) - 7, v, {
    size: 11
  }), text(x(i), 218, i < 2 ? 'Control' : 'Patient', {
    size: 11
  }), text(x(i), 237, i % 2 ? 'Patient' : 'Control', {
    size: 11
  }));
  b.push(text(66, 218, 'Platelets', {
    anchor: 'end',
    size: 11
  }), text(66, 237, 'Plasma', {
    anchor: 'end',
    size: 11
  }));
  return doc(450, 253, b);
}
function verticalPositions2524() {
  const b = [],
    x = t => 68 + 328 * t,
    y = v => 195 - v * 12.8;
  b.push(text(237, 20, 'Vertical positions after a target step', {
    bold: true,
    size: 15
  }));
  for (const v of [0, 2, 4, 6, 8, 10, 12]) b.push(line(x(0), y(v), x(1), y(v), {
    stroke: '#ddd',
    w: 1
  }), text(58, y(v) + 4, v, {
    size: 11,
    anchor: 'end'
  }));
  b.push(line(x(0), y(0), x(0), y(12)), line(x(0), y(0), x(1), y(0)), text(20, 119, 'Vertical position (degrees)', {
    rotate: -90,
    size: 12
  }));
  b.push(path([[0, 0], [.06, 0], [.06, 10], [1, 10]].map(([t, v]) => [x(t), y(v)]), {
    w: 1.8,
    dash: '6 4'
  }));
  const a = [[0, 0], [.13, 0], [.15, 10], [.18, 9], [.22, 8], [.27, 6.8], [.35, 5.4], [.37, 10], [.4, 9], [.46, 7.5], [.54, 5.9], [.58, 5.2], [.6, 10], [.64, 8.8], [.72, 6.7], [.79, 5.4], [.81, 10], [.85, 8.8], [.91, 7.1], [1, 5.6]];
  b.push(path(a.map(([t, v]) => [x(t), y(v)]), {
    w: 2.3
  }));
  for (const t of [0, .2, .4, .6, .8, 1]) b.push(text(x(t), 214, t.toFixed(1), {
    size: 10
  }));
  b.push(text(234, 235, 'Time (s)', {
    size: 12
  }));
  for (const [u, d, l] of [[111, '', 'Eye'], [233, '6 4', 'Target']]) b.push(line(u, 252, u + 24, 252, {
    w: 2,
    dash: d || undefined
  }), text(u + 29, 256, l, {
    anchor: 'start',
    size: 11
  }));
  return doc(450, 270, b);
}

function muscleDistribution2524() {
  const b = [],
    x = i => 103 + i * 80,
    y = v => 190 - v * 2.2;
  b.push(text(237, 21, 'Distribution within outlined thigh muscle', {
    size: 15,
    bold: true
  }));
  for (const v of [0, 10, 20, 30, 40, 50, 60]) b.push(line(63, y(v), 396, y(v), {
    stroke: '#ddd',
    w: 1
  }), text(53, y(v) + 4, v, {
    anchor: 'end',
    size: 11
  }));
  b.push(line(63, y(0), 63, y(60)), line(63, y(0), 396, y(0)), text(17, 123, 'Region in bin (%)', {
    rotate: -90,
    size: 12
  }));
  const a = [5, 15, 55, 25],
    c = [25, 45, 25, 5];
  for (let i = 0; i < 4; i++) {
    b.push(rect(x(i) - 22, y(a[i]), 19, y(0) - y(a[i]), {
      fill: '#333'
    }), rect(x(i) + 3, y(c[i]), 19, y(0) - y(c[i]), {
      fill: '#ddd',
      stroke: '#333'
    }), text(x(i), 209, ['0–20', '20–40', '40–60', '60–80'][i], {
      size: 11
    }));
  }
  b.push(rect(135, 235, 12, 9, {
    fill: '#333'
  }), text(153, 244, 'A', {
    anchor: 'start',
    size: 11
  }), rect(250, 235, 12, 9, {
    fill: '#ddd',
    stroke: '#333'
  }), text(268, 244, 'B', {
    anchor: 'start',
    size: 11
  }), text(228, 226, 'Attenuation (HU)', {
    size: 12
  }));
  return doc(449, 258, b);
}
function regionalStrain2524() {
  const b = [],
    x = t => 77 + t * .88,
    y = v => 89 - v * 6.2,
    ts = [0, 50, 100, 150, 200, 250, 300, 350];
  b.push(text(239, 20, 'Regional myocardial length change', {
    bold: true,
    size: 15
  }));
  for (const v of [-15, -10, -5, 0, 5]) b.push(line(x(0), y(v), x(350), y(v), {
    stroke: v === 0 ? '#888' : '#ddd',
    w: 1
  }), text(66, y(v) + 4, v, {
    anchor: 'end',
    size: 11
  }));
  b.push(line(x(0), y(-17), x(0), y(6)), line(x(0), y(-17), x(350), y(-17)), text(21, 129, 'Longitudinal strain (%)', {
    rotate: -90,
    size: 12
  }));
  for (const [a, d, l] of [[[0, -3, -8, -7, -5, -2, -1, -1], '', 'A'], [[0, 1, 3, 1, -5, -11, -15, -14], '6 4', 'B']]) {
    const ps = ts.map((t, i) => [x(t), y(a[i])]);
    b.push(path(ps, {
      w: 2,
      dash: d || undefined
    }));
    for (const [u, v] of ps) b.push(circle(u, v, 2.3, {
      stroke: '#222',
      fill: d ? 'white' : '#222'
    }));
    b.push(text(x(350) + 12, y(a.at(-1)) + 4, l, {
      size: 12,
      bold: true,
      anchor: 'start'
    }));
  }
  for (const t of [0, 100, 200, 300]) b.push(text(x(t), 215, t, {
    size: 11
  }));
  b.push(text(230, 237, 'Time after QRS onset (ms)', {
    size: 12
  }));
  return doc(450, 251, b);
}

function gasExchange2506() {
  const v = [[.4, .31], [.6, .48], [.8, .65], [1, .82], [1.2, .99], [1.4, 1.28], [1.6, 1.57], [1.8, 1.86], [2, 2.15]],
    x = p => 66 + (p - .4) * 180,
    y = p => 206 - p * 72;
  let a = '';
  for (const n of [0, .5, 1, 1.5, 2]) a += '<path d="M66 ' + y(n) + ' H357" stroke="#dce3e5"/><text x="56" y="' + (y(n) + 4) + '" text-anchor="end">' + n.toFixed(1) + '</text>';
  for (const n of [.4, .8, 1.2, 1.6, 2]) a += '<text x="' + x(n) + '" y="226" text-anchor="middle">' + n.toFixed(1) + '</text>';
  a += '<polyline points="' + v.map(([o, c]) => x(o) + ',' + y(c)).join(' ') + '" stroke="#2c6279" stroke-width="2" fill="none"/>' + v.map(([o, c]) => '<circle cx="' + x(o) + '" cy="' + y(c) + '" r="3.4" fill="#2c6279"/>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 406 268" width="406" height="268"><rect width="406" height="268" fill="white"/><g font-family="Arial,sans-serif" font-size="13" fill="#273e48"><text x="16" y="24">Carbon dioxide output (L/min)</text>' + a + '<path d="M66 40 V206 H357" fill="none" stroke="#364953"/><text x="211" y="250" text-anchor="middle">Oxygen uptake (L/min)</text></g></svg>';
}
function receptor2511() {
  const pts = [.1, 1, 10, 100, 1000],
    x = p => 65 + (Math.log10(p) + 1) * 70,
    y = n => 192 - n * 1.29;
  let a = '';
  for (const n of [0, 25, 50, 75, 100]) a += '<path d="M65 ' + y(n) + ' H345" stroke="#dae2e5"/><text x="56" y="' + (y(n) + 4) + '" text-anchor="end">' + n + '</text>';
  for (const p of pts) a += '<text x="' + x(p) + '" y="210" text-anchor="middle">' + p + '</text>';
  for (const [ec, c, d] of [[100, '#23586d', ''], [10, '#9a5137', '6 3']]) {
    let v = [];
    for (let i = 0; i <= 80; i++) {
      let p = Math.pow(10, -1 + i / 20);
      v.push(x(p) + ',' + y(100 * p / (p + ec)));
    }
    a += '<polyline points="' + v.join(' ') + '" fill="none" stroke="' + c + '" stroke-width="3" stroke-dasharray="' + d + '"/>';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 405 278" width="405" height="278"><rect width="405" height="278" fill="white"/><g font-family="Arial,sans-serif" font-size="13" fill="#263c48"><text x="16" y="25">Response (% of maximal receptor signal)</text>' + a + '<path d="M65 43 V192 H345" fill="none" stroke="#364953"/><text x="206" y="234" text-anchor="middle">hCG concentration (arbitrary units, log scale)</text><path d="M48 257 h25" stroke="#23586d" stroke-width="3"/><text x="79" y="261">Comparison</text><path d="M216 257 h25" stroke="#9a5137" stroke-width="3" stroke-dasharray="6 3"/><text x="249" y="261">Patient</text></g></svg>';
}

function regression2520() {
  const x = t => 55 + t * 39,
    y = v => 222 - (v - 2) * 8;
  let a = '';
  for (let k = 2; k <= 22; k += 4) a += '<path d="M55 ' + y(k) + ' H367" stroke="#d6dfe0"/><text x="44" y="' + (y(k) + 4) + '" text-anchor="end">' + k + '</text>';
  function line(kind, sign) {
    let p = [];
    for (let i = 0; i <= 80; i++) {
      let z = i / 10,
        mean = 6 + 1.5 * z,
        delta = kind === 1 ? Math.sqrt(1 + .14 * (z - 4) * (z - 4)) : Math.sqrt(16 + .14 * (z - 4) * (z - 4));
      p.push(x(z) + ',' + y(mean + sign * delta));
    }
    return p.join(' ');
  }
  for (const [kind, c, d] of [[2, '#8d5238', '6 3'], [1, '#326681', '']]) for (const sign of [-1, 1]) a += '<polyline points="' + line(kind, sign) + '" stroke="' + c + '" stroke-width="2" stroke-dasharray="' + d + '" fill="none"/>';
  for (const v of [8, 11, 13, 16]) a += '<circle cx="' + x(4) + '" cy="' + y(v) + '" r="2.5" fill="#273944"/><text x="' + (x(4) - 9) + '" y="' + (y(v) - 3) + '" text-anchor="end" stroke="white" stroke-width="3.2" paint-order="stroke">' + v + '</text>';
  a += '<path d="M' + x(0) + ' ' + y(6) + ' L' + x(8) + ' ' + y(18) + '" stroke="#52615d" stroke-width="1.4"/><path d="M' + x(4) + ' ' + y(18) + ' V' + y(5) + '" stroke="#969e9e" stroke-dasharray="2 3"/>';
  for (let k = 0; k <= 8; k += 2) a += '<text x="' + x(k) + '" y="243" text-anchor="middle">' + k + '</text>';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 404 300" width="404" height="300"><rect width="404" height="300" fill="white"/><g font-family="Arial,sans-serif" fill="#29414a" font-size="13"><text x="17" y="22">Follow-up measurement (units)</text>' + a + '<path d="M55 40 V222 H367" fill="none" stroke="#4e626b"/><text x="209" y="260" text-anchor="middle">Baseline score</text><path d="M56 279 h24" stroke="#326681" stroke-width="2"/><text x="86" y="284">Inner limits</text><path d="M213 279 h24" stroke="#8d5238" stroke-width="2" stroke-dasharray="6 3"/><text x="243" y="284">Outer limits</text></g></svg>';
}

function wristFrequency2564() {
  const b = [],
    x = i => 110 + 105 * i,
    y = v => 188 - v * 20;
  b.push(text(237, 20, 'Dominant frequency of right-wrist motion', {
    size: 15,
    bold: true
  }));
  for (const v of [0, 1, 2, 3, 4, 5, 6, 7]) b.push(line(74, y(v), 384, y(v), {
    stroke: '#ddd',
    w: 1
  }), text(62, y(v) + 4, v, {
    size: 11,
    anchor: 'end'
  }));
  b.push(line(74, y(0), 74, y(7)), line(74, y(0), 384, y(0)), text(20, 121, 'Peak frequency (Hz)', {
    size: 12,
    rotate: -90
  }));
  for (const [i, v] of [6, 3, 5].entries()) b.push(rect(x(i) - 20, y(v), 40, y(0) - y(v), {
    fill: '#bbb',
    stroke: '#333'
  }), text(x(i), y(v) - 6, v, {
    size: 12
  }), text(x(i), 208, ['At rest', '3-Hz tapping', '5-Hz tapping'][i], {
    size: 11
  }));
  b.push(text(222, 230, 'Left-hand condition', {
    size: 12
  }));
  return doc(447, 245, b);
}
function staticTilt2564() {
  const b = [],
    x = t => 75 + t * 25,
    y = v => 175 - v * 4.5;
  b.push(text(232, 20, 'Head and eye orientation during sustained tilt', {
    size: 14,
    bold: true
  }));
  for (const v of [-5, 0, 5, 10, 15, 20, 25, 30]) b.push(line(x(0), y(v), x(12), y(v), {
    stroke: v === 0 ? '#888' : '#ddd',
    w: 1
  }), text(64, y(v) + 4, v, {
    size: 11,
    anchor: 'end'
  }));
  b.push(line(x(0), y(-5), x(0), y(30)), line(x(0), y(-5), x(12), y(-5)), text(19, 124, 'Angle (degrees)', {
    size: 12,
    rotate: -90
  }));
  for (const [val, d, l] of [[25, '', 'Head'], [-4, '6 4', 'Eye']]) {
    b.push(path([[x(0), y(0)], [x(.5), y(0)], [x(2), y(val)], [x(12), y(val)]], {
      w: 2.2,
      dash: d || undefined
    }), text(x(12) + 8, y(val) + 4, l, {
      size: 11,
      anchor: 'start'
    }));
  }
  for (const t of [0, 2, 4, 6, 8, 10, 12]) b.push(text(x(t), 218, t, {
    size: 11
  }));
  b.push(text(227, 239, 'Time (s)', {
    size: 12
  }));
  return doc(444, 254, b);
}

function carpalIntervals2564() {
  const b = [],
    x = i => 129 + i * 62,
    y = v => 187 - v * 21.5;
  b.push(text(243, 20, 'Intercarpal distances on paired wrist views', {
    bold: true,
    size: 15
  }));
  for (const v of [0, 1, 2, 3, 4, 5, 6]) b.push(line(76, y(v), 363, y(v), {
    stroke: '#ddd',
    w: 1
  }), text(64, y(v) + 4, v, {
    anchor: 'end',
    size: 11
  }));
  b.push(line(76, y(0), 76, y(6)), line(76, y(0), 363, y(0)), text(22, 117, 'Distance (mm)', {
    rotate: -90,
    size: 12
  }));
  const a = [2.2, 2.1, 2.0, 2.1],
    g = [5.1, 2.3, 2.1, 2.0];
  for (let i = 0; i < 4; i++) {
    b.push(rect(x(i) - 19, y(a[i]), 16, y(0) - y(a[i]), {
      fill: '#444'
    }), rect(x(i) + 2, y(g[i]), 16, y(0) - y(g[i]), {
      fill: '#ddd',
      stroke: '#333'
    }), text(x(i), 205, i % 2 ? 'Left' : 'Right', {
      size: 11
    }));
  }
  b.push(text(160, 224, 'Scaphoid–lunate', {
    size: 11
  }), text(283, 224, 'Lunate–triquetrum', {
    size: 11
  }), rect(102, 239, 12, 9, {
    fill: '#444'
  }), text(122, 248, 'Neutral', {
    anchor: 'start',
    size: 11
  }), rect(235, 239, 12, 9, {
    fill: '#ddd',
    stroke: '#333'
  }), text(255, 248, 'Grip', {
    anchor: 'start',
    size: 11
  }));
  return doc(447, 261, b);
}
function pulmonaryVeins2564() {
  const b = [],
    x = t => 76 + 318 * t,
    y = v => 129 - 104 * v;
  b.push(text(238, 20, 'Pulmonary venous flow over one cardiac cycle', {
    size: 14,
    bold: true
  }));
  for (const v of [-.6, -.4, -.2, 0, .2, .4, .6]) b.push(line(x(0), y(v), x(1), y(v), {
    stroke: v === 0 ? '#777' : '#ddd',
    w: 1
  }), text(66, y(v) + 4, v.toFixed(1), {
    anchor: 'end',
    size: 10
  }));
  b.push(line(x(0), y(-.6), x(0), y(.6)), line(x(0), y(-.6), x(1), y(-.6)), line(x(.42), y(-.6), x(.42), y(.62), {
    stroke: '#888',
    w: 1,
    dash: '2 4'
  }), text(20, 130, 'Velocity (m/s)', {
    rotate: -90,
    size: 12
  }));
  const ts = [0, .08, .17, .26, .34, .42, .50, .61, .73, .84, .91, 1];
  for (const [a, d, l] of [[[0, .26, .48, .42, .23, .06, .28, .39, .18, .07, -.08, 0], '', 'A'], [[0, -.26, -.48, -.45, -.22, -.03, .26, .43, .22, .08, -.07, 0], '6 4', 'B']]) {
    const ps = a.map((v, i) => [x(ts[i]), y(v)]);
    b.push(path(ps, {
      w: 2.2,
      dash: d || undefined
    }), text(x(d ? .24 : .18) + 3, y(a[2]) - 8, l, {
      size: 12,
      bold: true
    }));
  }
  b.push(text(x(.2), 212, 'Ventricular systole', {
    size: 11
  }), text(x(.71), 212, 'Ventricular diastole', {
    size: 11
  }));
  return doc(447, 231, b);
}

function leverage2560() {
  const xs = [1, 2, 3, 4],
    ys = [6, 7.3, 7.8, 9];
  let a = '';
  for (let g = 0; g < 2; g++) {
    let left = 45 + 207 * g,
      x = v => left + v * 16,
      y = v => 185 - (v - 5) * 12;
    a += '<text x="' + (left + 78) + '" y="26" text-anchor="middle" font-weight="bold">Study ' + (g ? 'B' : 'A') + '</text>';
    for (const n of [5, 8, 11, 14]) a += '<path d="M' + left + ' ' + y(n) + ' h154" stroke="#dce3e5"/><text x="' + (left - 6) + '" y="' + (y(n) + 4) + '" text-anchor="end">' + n + '</text>';
    for (const n of [1, 3, 5, 7, 9]) a += '<text x="' + x(n) + '" y="206" text-anchor="middle">' + n + '</text>';
    for (let i = 0; i < xs.length; i++) a += '<circle cx="' + x(xs[i]) + '" cy="' + y(ys[i]) + '" r="4" fill="#48687a"/>';
    let py = y(g ? 7 : 14);
    a += '<path d="M' + x(9) + ' ' + (py - 5) + ' l5 5 -5 5 -5 -5 z" fill="#a45333"/><text x="' + (x(9) - 6) + '" y="' + (py - 9) + '" text-anchor="end">Added</text>';
    a += '<path d="M' + left + ' 47 V185 h154" stroke="#475963" fill="none"/>';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 428 245" width="428" height="245"><rect width="428" height="245" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#293e47"><text x="7" y="50">Y</text>' + a + '<text x="213" y="232" text-anchor="middle">Baseline measurement X</text></g></svg>';
}

function consonantBoundary2604() {
  const b = [],
    x = t => 76 + t * 5.15,
    y = v => 200 - v * 1.47;
  b.push(text(231, 20, 'Identification of a spoken consonant', {
    size: 15,
    bold: true
  }));
  for (const v of [0, 20, 40, 60, 80, 100]) b.push(line(x(0), y(v), x(60), y(v), {
    stroke: '#ddd',
    w: 1
  }), text(65, y(v) + 4, v, {
    size: 11,
    anchor: 'end'
  }));
  b.push(line(x(0), y(0), x(0), y(100)), line(x(0), y(0), x(60), y(0)), text(18, 126, 'Trials identified as B (%)', {
    rotate: -90,
    size: 12
  }));
  const ps = [0, 2, 4, 12, 87, 97, 100].map((v, i) => [x(i * 10), y(v)]);
  b.push(path(ps, {
    w: 2.2
  }));
  for (const [u, v] of ps) b.push(circle(u, v, 3, {
    stroke: '#222',
    fill: '#222'
  }));
  for (let t = 0; t <= 60; t += 10) b.push(text(x(t), 220, t, {
    size: 11
  }));
  b.push(text(227, 241, 'Delay before voicing begins (ms)', {
    size: 12
  }));
  return doc(450, 254, b);
}

function arterialDamping2604() {
  const b = [],
    x = t => 73 + 326 * t,
    y = v => 201 - (v - 60) * 2.04;
  b.push(text(236, 20, 'Simultaneous arterial pressure recordings', {
    size: 15,
    bold: true
  }));
  for (const v of [60, 70, 80, 90, 100, 110, 120, 130]) b.push(line(x(0), y(v), x(1), y(v), {
    stroke: '#ddd',
    w: 1
  }), text(62, y(v) + 4, v, {
    size: 11,
    anchor: 'end'
  }));
  b.push(line(x(0), y(60), x(0), y(130)), line(x(0), y(60), x(1), y(60)), text(19, 131, 'Pressure (mm Hg)', {
    rotate: -90,
    size: 12
  }));
  const ts = [0, .07, .12, .17, .22, .29, .4, .47, .5, .53, .60, .75, .9, 1],
    ref = [70, 76, 95, 118, 125, 119, 105, 100, 94, 98, 96, 87, 77, 70],
    tube = [81, 82, 89, 98, 107, 109, 104, 101, 99, 98, 97, 92, 85, 81];
  for (const [a, d] of [[ref, ''], [tube, '6 4']]) b.push(path(a.map((v, i) => [x(ts[i]), y(v)]), {
    w: 2.1,
    dash: d || undefined
  }));
  for (const v of [0, .25, .5, .75, 1]) b.push(text(x(v), 220, v, {
    size: 11
  }));
  b.push(text(238, 241, 'Time in one beat (s)', {
    size: 12
  }));
  for (const [u, d, l] of [[83, '', 'Reference'], [238, '6 4', 'Fluid-filled']]) b.push(line(u, 259, u + 24, 259, {
    w: 2,
    dash: d || undefined
  }), text(u + 30, 263, l, {
    size: 11,
    anchor: 'start'
  }));
  return doc(453, 277, b);
}
function regionalAttenuation2604() {
  const b = [],
    x = i => 134 + i * 177,
    y = v => 192 - (v + 900) * .38;
  b.push(text(231, 20, 'CT attenuation in matched lung regions', {
    bold: true,
    size: 15
  }));
  for (const v of [-900, -800, -700, -600, -500]) b.push(line(78, y(v), 365, y(v), {
    stroke: '#ddd',
    w: 1
  }), text(66, y(v) + 4, String(v), {
    anchor: 'end',
    size: 11
  }));
  b.push(line(78, y(-900), 78, y(-500)), line(78, y(-900), 365, y(-900)), text(19, 120, 'Attenuation (HU)', {
    rotate: -90,
    size: 12
  }));
  for (const [a, d, l] of [[[-875, -852], '', 'X'], [[-820, -575], '6 4', 'Y']]) {
    const ps = a.map((v, i) => [x(i), y(v)]);
    b.push(path(ps, {
      w: 2,
      dash: d || undefined
    }));
    for (const [u, v] of ps) b.push(circle(u, v, 3.2, {
      fill: d ? 'white' : '#222',
      stroke: '#222'
    }));
    b.push(text(x(1) + 11, y(a[1]) + 4, l, {
      size: 12,
      anchor: 'start',
      bold: true
    }));
  }
  b.push(text(x(0), 215, 'Inspiration', {
    size: 12
  }), text(x(1), 215, 'Expiration', {
    size: 12
  }));
  return doc(450, 232, b);
}

function quantile2600() {
  const e = [-2.2, -1.7, -1.25, -.9, -.55, -.25, 0, .25, .55, .9, 1.25, 1.7, 2.2],
    o = [-3.35, -2.3, -1.5, -.96, -.55, -.24, 0, .26, .55, .95, 1.5, 2.3, 3.35],
    x = z => 207 + z * 50,
    y = z => 132 - z * 25;
  let a = '';
  for (const n of [-3, -2, -1, 0, 1, 2, 3]) a += '<path d="M62 ' + y(n) + ' H353" stroke="#dbe3e5"/><text x="51" y="' + (y(n) + 4) + '" text-anchor="end">' + n + '</text>';
  for (const n of [-2, -1, 0, 1, 2]) a += '<text x="' + x(n) + '" y="239" text-anchor="middle">' + n + '</text>';
  a += '<path d="M' + x(-2.5) + ' ' + y(-2.5) + ' L' + x(2.5) + ' ' + y(2.5) + '" stroke="#86553d" stroke-width="2" stroke-dasharray="5 3"/>';
  for (let k = 0; k < e.length; k++) a += '<circle cx="' + x(e[k]) + '" cy="' + y(o[k]) + '" r="3.8" fill="#235a70"/>';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 408 278" width="408" height="278"><rect width="408" height="278" fill="white"/><g font-family="Arial,sans-serif" font-size="13" fill="#263c46"><text x="15" y="24">Observed residual quantile</text>' + a + '<path d="M62 35 V218 H353" fill="none" stroke="#415661"/><text x="208" y="259" text-anchor="middle">Expected standard normal quantile</text></g></svg>';
}

function binauralTest2644() {
  const body = [text(246, 21, 'Left–right sound localization', {
      size: 16,
      bold: true
    })],
    y = p => 218 - p * 1.6;
  for (const v of [0, 25, 50, 75, 100]) body.push(line(65, y(v), 435, y(v), {
    stroke: '#ddd',
    w: 1
  }), text(54, y(v) + 4, v, {
    anchor: 'end',
    size: 11
  }));
  body.push(line(65, y(0), 435, y(0)), line(65, y(100), 65, y(0)), text(14, 140, 'Correct responses (%)', {
    rotate: -90,
    size: 12
  }));
  const shades = ['#333', '#aaa', '#fff'];
  for (const [i, values] of [[0, [92, 55, 87]], [1, [92, 88, 54]]]) {
    values.forEach((value, j) => {
      const x = 103 + i * 187 + j * 32;
      body.push(rect(x, y(value), 28, 218 - y(value), {
        fill: shades[j]
      }), text(x + 14, y(value) - 6, value, {
        size: 10
      }));
    });
    body.push(text(149 + 187 * i, 238, i ? '5,000 Hz' : '500 Hz', {
      bold: true,
      size: 12
    }));
  }
  for (const [i, c] of ['Both cues', 'No fine timing', 'No level difference'].entries()) {
    const x = [56, 188, 335][i];
    body.push(rect(x, 260, 12, 11, {
      fill: shades[i]
    }), text(x + 17, 270, c, {
      anchor: 'start',
      size: 11
    }));
  }
  return doc(480, 287, body);
}

function internalNuclei2644() {
  const b = [text(227, 20, 'Nuclei inside the sarcolemma', {
      size: 15,
      bold: true
    })],
    y = v => 217 - v * .74;
  for (const v of [0, 50, 100, 150, 200, 250]) b.push(line(67, y(v), 390, y(v), {
    stroke: '#ddd',
    w: 1
  }), text(56, y(v) + 4, v, {
    size: 11,
    anchor: 'end'
  }));
  b.push(line(67, y(0), 390, y(0)), line(67, y(250), 67, y(0)), text(14, 133, 'Nuclei per 100 fibers', {
    size: 12,
    rotate: -90
  }));
  for (const [i, group] of [[0, [0, 200]], [1, [65, 215]]]) {
    for (const [j, v] of group.entries()) {
      const x = 109 + 144 * i + 37 * j;
      if (v) b.push(rect(x, y(v), 34, y(0) - y(v), {
        fill: j ? '#fff' : '#555'
      }));
      b.push(text(x + 17, y(v) - 6, v, {
        size: 11
      }));
    }
    b.push(text(145 + 144 * i, 237, i ? 'After injury' : 'Baseline', {
      size: 12
    }));
  }
  b.push(rect(102, 254, 11, 11, {
    fill: '#555'
  }), text(119, 264, 'Marked', {
    anchor: 'start',
    size: 12
  }), rect(250, 254, 11, 11), text(267, 264, 'Unmarked', {
    anchor: 'start',
    size: 12
  }));
  return doc(439, 282, b);
}
function arterialClosure2644() {
  const b = [text(257, 22, 'Simultaneous central recordings', {
      bold: true,
      size: 15
    })],
    x = t => 101 + t * .63;
  const defs = [[[0, 0], [35, .03], [65, .62], [110, 1.0], [175, .56], [250, .85], [293, .64], [325, .4], [330, .32], [345, .41], [410, .27], [510, .12], [580, .02]], [[0, 0], [35, .03], [65, .62], [110, 1], [175, .82], [250, .65], [300, .48], [325, .4], [330, .25], [380, .56], [440, .34], [510, .13], [580, .02]]];
  for (const [i, pts] of defs.entries()) {
    const p = 105 + 134 * i,
      h = p + 36;
    b.push(text(25, p - 24, i ? 'B' : 'A', {
      bold: true,
      size: 17
    }), text(92, p - 19, 'Pressure', {
      size: 11,
      anchor: 'end'
    }), text(92, h + 4, 'Sound', {
      size: 11,
      anchor: 'end'
    }), smooth(pts.map(([t, v]) => [x(t), p - 55 * v]), {
      w: 2.2
    }), line(x(0), h, x(580), h, {
      stroke: '#888',
      w: .8
    }));
    const burst = [[317, 0], [320, -2], [324, 7], [327, -10], [330, 12], [333, -7], [336, 3], [340, 0]].map(([t, v]) => [x(t), h + v]);
    b.push(path(burst, {
      w: 1.4
    }), text(x(330) + 18, h + 17, 'A2', {
      size: 10
    }), line(x(330), p - 61, x(330), h - 12, {
      dash: '2 4',
      stroke: '#999',
      w: .8
    }));
  }
  b.push(line(x(0), 305, x(580), 305));
  for (let t = 0; t <= 500; t += 100) b.push(line(x(t), 305, x(t), 309), text(x(t), 322, t, {
    size: 10
  }));
  b.push(text(278, 342, 'Time (ms)', {
    size: 12
  }));
  return doc(505, 354, b);
}
function electricalMarks2644() {
  const b = [text(266, 22, 'Intracardiac event timing', {
      bold: true,
      size: 15
    })],
    x = t => 85 + t * .159;
  for (const [i, times] of [[0, [0, 800, 1600, 2400]], [1, [160, 960, 1280, 1840, 2560]]]) {
    const y = 78 + i * 78;
    b.push(text(76, y + 4, i ? 'Ventricle' : 'Atrium', {
      anchor: 'end',
      size: 12
    }), line(x(0), y, x(2650), y, {
      stroke: '#999',
      w: 1
    }));
    for (const t of times) {
      b.push(line(x(t), y, x(t), y - 19, {
        w: t === 1280 ? 4 : 2
      }), text(x(t), y - 25, t, {
        size: 10
      }));
      if (t === 1280) b.push(text(x(t), y + 17, 'Ectopic', {
        size: 10
      }));
    }
  }
  b.push(line(x(0), 200, x(2650), 200));
  for (const t of [0, 400, 800, 1200, 1600, 2000, 2400]) b.push(line(x(t), 200, x(t), 205), text(x(t), 219, t, {
    size: 10
  }));
  b.push(text(285, 241, 'Time (ms)', {
    size: 12
  }));
  return doc(534, 253, b);
}

function pressure2626() {
  const vol = [.1, .2, .3, .4, .5],
    base = [.53, .50, .44, .34, .20],
    higher = [.83, .80, .69, .55, .36],
    same = [.54, .50, .44, .35, .20];
  let a = '';
  for (let j = 0; j < 2; j++) {
    let l = 48 + j * 207,
      x = v => l + (v - .1) * 355,
      y = f => 185 - f * 140;
    a += '<text x="' + (l + 73) + '" y="27" text-anchor="middle" font-weight="bold">Patient ' + (j ? 'Y' : 'X') + '</text>';
    for (const n of [0, .4, .8]) a += '<path d="M' + l + ' ' + y(n) + ' h143" stroke="#d7e0e2"/><text x="' + (l - 8) + '" y="' + (y(n) + 4) + '" text-anchor="end">' + n.toFixed(1) + '</text>';
    for (const n of [.1, .3, .5]) a += '<text x="' + x(n) + '" y="204" text-anchor="middle">' + n.toFixed(1) + '</text>';
    for (const [arr, c, d] of [[base, '#29586b', ''], [j ? same : higher, '#b15f35', '6 4']]) a += '<polyline points="' + arr.map((v, i) => x(vol[i]) + ',' + y(v)).join(' ') + '" stroke="' + c + '" stroke-width="3" stroke-dasharray="' + d + '" fill="none"/>';
    a += '<path d="M' + l + ' 47 V185 h143" stroke="#425763" fill="none"/>';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 424 271" width="424" height="271"><rect width="424" height="271" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#263e48"><text x="8" y="39">Flow (L/s)</text>' + a + '<text x="212" y="225" text-anchor="middle">Volume expired from start of breath (L)</text><path d="M43 250 h25" stroke="#29586b" stroke-width="3"/><text x="75" y="254">Usual breath</text><path d="M209 250 h25" stroke="#b15f35" stroke-dasharray="6 4" stroke-width="3"/><text x="241" y="254">Negative mouth pressure</text></g></svg>';
}

function wallCounts2684() {
  const b = [text(230, 23, 'Platelets adhering under flow', {
      bold: true,
      size: 16
    })],
    y = v => 212 - v * 2.8;
  for (const v of [0, 10, 20, 30, 40, 50, 60]) b.push(line(82, y(v), 401, y(v), {
    stroke: '#ddd',
    w: 1
  }), text(72, y(v) + 4, v, {
    anchor: 'end',
    size: 11
  }));
  b.push(line(82, y(0), 82, y(60)), line(82, y(0), 401, y(0)), text(17, 136, 'Adherent cells per unit area', {
    rotate: -90,
    size: 12
  }));
  for (const [i, v] of [24, 37, 48].entries()) {
    const x = 117 + 96 * i;
    b.push(rect(x, y(v), 49, 212 - y(v), {
      fill: '#888'
    }), text(x + 24.5, y(v) - 7, v, {
      size: 12
    }), text(x + 24.5, 232, [20, 30, 40][i] + '%', {
      size: 12
    }));
  }
  b.push(text(237, 255, 'Hematocrit', {
    size: 12
  }));
  return doc(444, 268, b);
}
function matchedLoudness2684() {
  const b = [text(269, 22, 'Levels judged equally loud', {
      bold: true,
      size: 16
    })],
    x = v => 81 + 3.27 * v,
    y = v => 228 - v * 1.8;
  for (const v of [0, 20, 40, 60, 80, 100]) b.push(line(x(0), y(v), x(104), y(v), {
    stroke: '#ddd',
    w: 1
  }), text(68, y(v) + 4, v, {
    anchor: 'end',
    size: 11
  }), line(x(v), y(0), x(v), y(0) + 4), text(x(v), 248, v, {
    size: 11
  }));
  b.push(line(x(0), y(0), x(0), y(100)), line(x(0), y(0), x(104), y(0)), line(x(0), y(0), x(100), y(100), {
    dash: '5 4',
    stroke: '#888',
    w: 1.2
  }), text(17, 139, 'Affected ear level (dB)', {
    rotate: -90,
    size: 12
  }), text(241, 273, 'Reference ear level (dB)', {
    size: 12
  }));
  const vals = [[20, 60], [40, 68], [60, 77], [80, 87], [90, 94]];
  b.push(path(vals.map(([a, c]) => [x(a), y(c)]), {
    w: 2
  }));
  vals.forEach(([a, c], i) => {
    b.push(circle(x(a), y(c), 3, {
      fill: '#333'
    }), text(x(a) + (i === 4 ? 3 : 0), y(c) - 10, String(c), {
      size: 10
    }));
  });
  b.push(line(111, 294, 137, 294, {
    dash: '5 4',
    stroke: '#888',
    w: 1.2
  }), text(144, 298, 'Identical levels', {
    anchor: 'start',
    size: 11
  }), line(261, 294, 284, 294, {
    w: 2
  }), text(290, 298, 'Measured match', {
    anchor: 'start',
    size: 11
  }));
  return doc(476, 313, b);
}

function regionalDelivery2684() {
  const b = [text(237, 21, 'Absolute regional myocardial perfusion', {
      size: 15,
      bold: true
    })],
    y = v => 220 - 65 * v;
  for (const v of [0, .5, 1, 1.5, 2, 2.5]) b.push(line(78, y(v), 417, y(v), {
    stroke: '#ddd',
    w: 1
  }), text(69, y(v) + 4, v.toFixed(1), {
    anchor: 'end',
    size: 11
  }));
  b.push(line(78, y(2.5), 78, y(0)), line(78, y(0), 417, y(0)), text(16, 133, 'Perfusion (mL/min/g)', {
    rotate: -90,
    size: 12
  }));
  for (const [i, vals] of [[0, [.9, .6]], [1, [1, 2.4]]]) {
    for (const [j, v] of vals.entries()) {
      const x = 118 + i * 155 + j * 40;
      b.push(rect(x, y(v), 35, y(0) - y(v), {
        fill: j ? '#555' : '#eee'
      }), text(x + 18, y(v) - 7, v.toFixed(1), {
        size: 11
      }));
    }
    b.push(text(155 + i * 155, 240, i ? 'Reference' : 'Collateral-dependent', {
      size: 12
    }));
  }
  b.push(rect(130, 256, 13, 12, {
    fill: '#eee'
  }), text(150, 266, 'Rest', {
    anchor: 'start',
    size: 12
  }), rect(251, 256, 13, 12, {
    fill: '#555'
  }), text(271, 266, 'Stress', {
    anchor: 'start',
    size: 12
  }));
  return doc(472, 283, b);
}
function heavyRNA2724() {
  const b = [text(254, 22, 'Heavy-chain precursor RNA', {
    size: 15,
    bold: true
  })];
  b.push(line(37, 102, 468, 102, {
    w: 1.6
  }), text(21, 106, '5′', {
    size: 12,
    bold: true
  }), text(482, 106, '3′', {
    size: 12,
    bold: true
  }));
  for (const [x, w, name] of [[47, 72, 'Variable'], [139, 109, 'Constant'], [318, 95, 'Membrane']]) b.push(rect(x, 89, w, 26, {
    fill: '#e7ebef'
  }), text(x + w / 2, 106, name, {
    size: 12
  }));
  for (const [x, name] of [[280, '1'], [443, '2']]) b.push(text(x, 57, 'Site ' + name, {
    size: 12,
    bold: true
  }), line(x, 64, x, 90), path([[x - 4, 84], [x, 90], [x + 4, 84]], {
    w: 1.3
  }));
  b.push(text(252, 154, 'Heavy-chain coding regions and alternative cleavage sites', {
    size: 12
  }));
  return doc(505, 174, b);
}
function aorticPressures2724() {
  const b = [text(255, 22, 'Static pressure at three outflow sites', {
      size: 16,
      bold: true
    })],
    y = v => 207 - v * .87;
  for (const v of [0, 40, 80, 120, 160, 200]) b.push(line(69, y(v), 443, y(v), {
    stroke: '#ddd',
    w: 1
  }), text(61, y(v) + 4, v, {
    size: 11,
    anchor: 'end'
  }));
  b.push(line(69, y(200), 69, y(0)), line(69, y(0), 443, y(0)), text(16, 130, 'Pressure (mm Hg)', {
    size: 12,
    rotate: -90
  }));
  for (const [i, v] of [160, 100, 120].entries()) {
    const x = 103 + 119 * i;
    b.push(rect(x, y(v), 56, 207 - y(v), {
      fill: ['#aaa', '#666', '#aaa'][i]
    }), text(x + 28, y(v) - 8, v, {
      size: 13,
      bold: true
    }), text(x + 28, 229, ['Left ventricle', 'Narrow jet', 'Ascending aorta'][i], {
      size: 12
    }));
  }
  b.push(line(121, 253, 384, 253, {
    w: 1.1
  }), path([[377, 249], [384, 253], [377, 257]], {
    w: 1.1
  }), text(252, 276, 'Direction of blood flow', {
    size: 12
  }));
  return doc(490, 292, b);
}

function albumin2706() {
  const datasets = [[1, 3, 2], [4, 1, 3]];
  let art = '';
  for (let i = 0; i < 2; i++) {
    const x0 = 45 + i * 211,
      y = v => 184 - 30 * v;
    art += '<text x="' + (x0 + 72) + '" y="24" text-anchor="middle" font-weight="bold">' + ['Filtrate / plasma albumin', 'Fraction excreted'][i] + '</text>';
    for (let n = 0; n <= 4; n++) art += '<path d="M' + x0 + ' ' + y(n) + 'h153" stroke="#dde3e4"/><text x="' + (x0 - 7) + '" y="' + (y(n) + 4) + '" text-anchor="end">' + n + '</text>';
    datasets[i].forEach((v, j) => {
      const x = x0 + 18 + 45 * j;
      art += '<rect x="' + x + '" y="' + y(v) + '" width="22" height="' + v * 30 + '" fill="' + ['#246574', '#8c613c'][i] + '"/><text x="' + (x + 11) + '" y="204" text-anchor="middle">' + ['A', 'B', 'C'][j] + '</text>';
    });
    art += '<path d="M' + x0 + ' 58V184h153" stroke="#344852" fill="none"/>';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 430 233" width="430" height="233"><rect width="430" height="233" fill="white"/><g fill="#243d49" font-family="Arial,sans-serif" font-size="12">' + art + '<text x="215" y="47" text-anchor="middle">Fold change from the same control group</text><text x="215" y="225" text-anchor="middle">Experimental group</text></g></svg>';
}
function turnover2711() {
  const sets = [[[100, 143, 177, 190], [100, 101, 115, 151]], [[100, 109, 129, 151], [100, 142, 173, 193]]],
    weeks = [0, 2, 4, 8];
  let art = '';
  sets.forEach((ds, i) => {
    const x0 = 46 + i * 208,
      x = t => x0 + t * 17,
      y = n => 180 - (n - 100) * 1.16;
    art += '<text x="' + (x0 + 68) + '" y="24" font-weight="bold" text-anchor="middle">Schedule ' + ['J', 'K'][i] + '</text>';
    [100, 140, 180].forEach(v => {
      art += '<path d="M' + x0 + ' ' + y(v) + 'h136" stroke="#dce3e5"/><text x="' + (x0 - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>';
    });
    [0, 2, 4, 8].forEach(v => {
      art += '<text x="' + x(v) + '" y="200" text-anchor="middle">' + v + '</text>';
    });
    ds.forEach((values, k) => {
      art += '<polyline points="' + values.map((v, j) => x(weeks[j]) + ',' + y(v)).join(' ') + '" fill="none" stroke="' + ['#296775', '#a3592d'][k] + '" stroke-width="3" stroke-dasharray="' + ['', '6 3'][k] + '"/>';
    });
    art += '<path d="M' + x0 + ' 59V180h137" fill="none" stroke="#40535f"/>';
  });
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 430 257" width="430" height="257"><rect width="430" height="257" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#263d49">' + art + '<text x="215" y="48" text-anchor="middle">Marker concentration (% of pretreatment value)</text><text x="215" y="220" text-anchor="middle">Week</text><path d="M74 239h26" stroke="#296775" stroke-width="3"/><text x="106" y="243">P1NP</text><path d="M250 239h26" stroke="#a3592d" stroke-width="3" stroke-dasharray="6 3"/><text x="282" y="243">CTX</text></g></svg>';
}

function twoCurves2724() {
  const x = v => 50 + v * 280,
    y = v => 179 - v * 134;
  const line = a => a.map((p, i) => (i ? 'L' : 'M') + x(p[0]) + ' ' + y(p[1])).join(' ');
  const p = [[0, 0], [.05, .43], [.1, .60], [.2, .66], [.4, .73], [.7, .89], [1, 1]],
    q = [[0, 0], [.05, .28], [.1, .40], [.2, .69], [.4, .91], [.7, .98], [1, 1]];
  const ticks = [0, .2, .4, .6, .8, 1];
  return '<svg xmlns="http://www.w3.org/2000/svg" width="371" height="226" viewBox="0 0 371 226"><rect width="371" height="226" fill="white"/><g font-family="Arial,sans-serif" fill="#243a42" font-size="11"><text x="16" y="16" font-weight="bold" font-size="14">Threshold performance in the validation cohort</text><path d="M59 31 h20" stroke="#175979" stroke-width="3"/><text x="84" y="35">P</text><path d="M123 31 h20" stroke="#98582e" stroke-width="3" stroke-dasharray="5,3"/><text x="148" y="35">Q</text>' + ticks.map(t => '<path d="M48 ' + y(t) + ' H330 M' + x(t) + ' 45 V181" stroke="#e2e7ea"/><text x="41" y="' + (y(t) + 3) + '" text-anchor="end">' + t.toFixed(1) + '</text><text x="' + x(t) + '" y="196" text-anchor="middle">' + t.toFixed(1) + '</text>').join('') + '<path d="M50 44 V179 H331" fill="none" stroke="#2b424d"/><path d="M' + x(.10) + ' 45 V179" stroke="#75858d" stroke-dasharray="2,3"/><text x="' + x(.10) + '" y="211" text-anchor="middle">0.10</text><path d="' + line(p) + '" stroke="#175979" stroke-width="2.8" fill="none"/><path d="' + line(q) + '" stroke="#98582e" stroke-dasharray="5,3" stroke-width="2.8" fill="none"/><text x="200" y="220" text-anchor="middle">False-positive fraction</text><text transform="translate(13,121) rotate(-90)" text-anchor="middle">Sensitivity</text></g></svg>';
}

function reticRecovery2764() {
  const b = [text(284, 22, 'Serial blood reticulocyte measurements', {
    size: 16,
    bold: true
  })];
  for (const [k, values, max, step, caption] of [[0, [6, 6, 7, 23], 30, 5, 'Absolute count (10⁹/L)'], [1, [8, 8, 35, 48], 60, 10, 'Immature fraction (%)']]) {
    const left = 48 + 279 * k,
      X = i => left + 20 + 55 * i,
      Y = v => 214 - v / max * 146;
    b.push(text(left + 98, 46, caption, {
      size: 13,
      bold: true
    }));
    for (let n = 0; n <= max; n += step) b.push(line(left, Y(n), left + 205, Y(n), {
      stroke: '#ddd',
      w: 1
    }), text(left - 7, Y(n) + 3, n, {
      anchor: 'end',
      size: 10
    }));
    b.push(line(left, Y(max), left, Y(0)), line(left, Y(0), left + 205, Y(0)));
    values.forEach((v, i) => {
      if (i) b.push(line(X(i - 1), Y(values[i - 1]), X(i), Y(v), {
        w: 2
      }));
      b.push(circle(X(i), Y(v), 3.8, {
        fill: '#164d60'
      }), text(X(i), Y(v) - 9, v, {
        size: 11
      }), text(X(i), 231, i + 1, {
        size: 11
      }));
    });
    b.push(text(left + 101, 250, 'Sampling day', {
      size: 12
    }));
  }
  return doc(561, 265, b);
}
function blinkModulation2764() {
  const b = [text(236, 23, 'Mean evoked blink amplitude', {
      size: 16,
      bold: true
    })],
    y = v => 214 - v * 1.35;
  for (let n = 0; n <= 100; n += 20) b.push(line(75, y(n), 419, y(n), {
    stroke: '#ddd',
    w: 1
  }), text(66, y(n) + 4, n, {
    size: 11,
    anchor: 'end'
  }));
  b.push(line(75, y(110), 75, y(0)), line(75, y(0), 419, y(0)), text(21, 142, 'Response (units)', {
    rotate: -90,
    size: 12
  }));
  for (const [i, v] of [[0, [100, 50]], [1, [100, 90]]]) {
    for (const [j, a] of v.entries()) {
      const x = 113 + 165 * i + 41 * j;
      b.push(rect(x, y(a), 34, y(0) - y(a), {
        fill: j ? '#596f79' : '#dfebed'
      }), text(x + 17, y(a) - 7, a, {
        size: 11
      }));
    }
    b.push(text(151 + 165 * i, 235, i ? 'Participant' : 'Controls', {
      size: 12
    }));
  }
  b.push(rect(65, 251, 13, 12, {
    fill: '#dfebed'
  }), text(84, 261, 'Startle alone', {
    size: 11,
    anchor: 'start'
  }), rect(225, 251, 13, 12, {
    fill: '#596f79'
  }), text(245, 261, 'Weak sound then startle', {
    size: 11,
    anchor: 'start'
  }));
  return doc(465, 278, b);
}

function flexorMotion2764() {
  const b = [text(275, 23, 'Flexor tendon position at a fixed joint angle', {
    size: 16,
    bold: true
  })];
  for (const [i, gap] of [[0, 48], [1, 72]]) {
    const left = 12 + i * 270,
      x = left + 117,
      y = 116,
      ty = y + gap;
    b.push(text(left + 123, 49, i ? 'After displacement' : 'Intact configuration', {
      size: 13,
      bold: true
    }), path([[left + 14, 111], [x - 12, 101], [x + 1, 100], [x + 9, 108], [left + 225, 91], [left + 228, 107], [x + 14, 129], [x + 2, 137], [x - 12, 132], [left + 14, 130]], {
      fill: '#e4e9eb',
      stroke: '#586975',
      w: 1.4,
      close: true
    }), circle(x, y, 4.4, {
      fill: '#273946'
    }), text(x - 3, y - 18, 'Axis', {
      size: 11,
      anchor: 'end'
    }), line(left + 13, ty, left + 232, ty, {
      stroke: '#186579',
      w: 3
    }), text(left + 122, ty + 20, 'Tendon line of pull', {
      size: 11
    }), line(x, y + 5, x, ty, {
      stroke: '#222',
      dash: '4 3',
      w: 1.6
    }), line(x, ty - 7, x + 7, ty - 7, {
      w: 1
    }), line(x + 7, ty - 7, x + 7, ty, {
      w: 1
    }), text(x + 14, (y + ty) / 2 + 4, i ? '12 mm' : '8 mm', {
      size: 12,
      anchor: 'start'
    }));
  }
  return doc(546, 232, b);
}
function returnResistance2764() {
  const b = [text(231, 24, 'Systemic venous return at steady state', {
      size: 15,
      bold: true
    })],
    X = x => 78 + x * 36,
    Y = y => 242 - y * 21;
  for (const n of [0, 2, 4, 6, 8]) {
    b.push(line(X(0), Y(n), X(9), Y(n), {
      stroke: '#ddd',
      w: 1
    }), text(X(0) - 8, Y(n) + 4, n, {
      anchor: 'end',
      size: 11
    }), line(X(n), Y(0), X(n), Y(0) + 5, {
      w: 1
    }), text(X(n), Y(0) + 19, n, {
      size: 11
    }));
  }
  b.push(line(X(0), Y(8.6), X(0), Y(0)), line(X(0), Y(0), X(9), Y(0)), line(X(0), Y(8), X(8), Y(0), {
    stroke: '#17465d',
    w: 2.6
  }), line(X(0), Y(4), X(8), Y(0), {
    stroke: '#555',
    w: 2.6,
    dash: '7 4'
  }), text(X(2) - 5, Y(6) - 13, 'I', {
    size: 14,
    bold: true
  }), text(X(2) + 6, Y(3) + 19, 'II', {
    size: 14,
    bold: true
  }), text(25, 151, 'Venous return (L/min)', {
    rotate: -90,
    size: 12
  }), text(243, 285, 'Right atrial pressure (mm Hg)', {
    size: 12
  }));
  return doc(449, 302, b);
}

function relaxation2748() {
  const sets = [[[57, 57, 54, 7, 5, 49, 57], [55, 55, 60, 65, 63, 56, 55]], [[56, 56, 52, 8, 5, 46, 55], [55, 55, 55, 10, 7, 48, 55]]];
  let a = '';
  sets.forEach((v, j) => {
    const l = 47 + 209 * j,
      x = t => l + 23 * t,
      y = p => 176 - p * 1.55;
    a += '<text x="' + (l + 69) + '" y="24" text-anchor="middle" font-weight="bold">Person ' + ['P', 'Q'][j] + '</text>';
    [0, 20, 40, 60].forEach(n => {
      a += '<path d="M' + l + ' ' + y(n) + 'h138" stroke="#dce2e4"/><text x="' + (l - 7) + '" y="' + (y(n) + 4) + '" text-anchor="end">' + n + '</text>';
    });
    a += '<path d="M' + x(2) + ' 62V176" stroke="#7c8991" stroke-dasharray="2 3"/>';
    v.forEach((arr, i) => {
      a += '<polyline fill="none" stroke="' + ['#315e75', '#ae5f31'][i] + '" stroke-width="3" stroke-dasharray="' + ['', '6 3'][i] + '" points="' + arr.map((n, k) => x(k) + ',' + y(n)).join(' ') + '"/>';
    });
    a += '<path d="M' + l + ' 61V176h139" fill="none" stroke="#364b56"/>';
    [0, 2, 4, 6].forEach(t => {
      a += '<text x="' + x(t) + '" y="194" text-anchor="middle">' + t + '</text>';
    });
  });
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 430 250" width="430" height="250"><rect width="430" height="250" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#263f4b">' + a + '<text x="215" y="47" text-anchor="middle">Upper esophageal sphincter pressure (mm Hg)</text><text x="215" y="214" text-anchor="middle">Time (s); event at dotted line</text><path d="M52 234h24" stroke="#315e75" stroke-width="3"/><text x="82" y="238">Liquid swallow</text><path d="M228 234h24" stroke="#ae5f31" stroke-width="3" stroke-dasharray="6 3"/><text x="258" y="238">Gas arrival below sphincter</text></g></svg>';
}
function repair2764() {
  const x = t => 60 + 2.55 * t,
    y = t => 175 - 1.65 * t;
  const xs = [0, 20, 40, 60, 80, 100],
    ys = [0, 20, 40, 60, 60, 60];
  let s = '<svg xmlns="http://www.w3.org/2000/svg" width="373" height="222" viewBox="0 0 373 222"><rect width="373" height="222" fill="white"/><g font-family="Arial,sans-serif" fill="#263c45" font-size="11"><text x="13" y="20" font-size="14" font-weight="bold">Repair by a fixed amount of purified protein</text>';
  [0, 20, 40, 60, 80].forEach(n => {
    s += '<path d="M60 ' + y(n) + ' H320" stroke="#dce3e5"/><text x="52" y="' + (y(n) + 4) + '" text-anchor="end">' + n + '</text>';
  });
  xs.forEach(n => {
    s += '<text x="' + x(n) + '" y="192" text-anchor="middle">' + n + '</text>';
  });
  s += '<path d="M60 40 V175 H320" stroke="#344950" fill="none"/><path d="' + xs.map((n, i) => (i ? 'L' : 'M') + x(n) + ' ' + y(ys[i])).join(' ') + '" stroke="#20627a" fill="none" stroke-width="2.4"/>';
  xs.forEach((n, i) => s += '<circle cx="' + x(n) + '" cy="' + y(ys[i]) + '" r="3.5" fill="#20627a"/>');
  return s + '<text x="186" y="211" text-anchor="middle">Modified DNA bases supplied (pmol)</text><text transform="translate(18 109) rotate(-90)" text-anchor="middle">Bases repaired (pmol)</text></g></svg>';
}
function clinics2764() {
  let s = '<svg xmlns="http://www.w3.org/2000/svg" width="407" height="206" viewBox="0 0 407 206"><rect width="407" height="206" fill="white"/><g font-family="Arial,sans-serif" fill="#273c43" font-size="12"><text x="14" y="20" font-size="15" font-weight="bold">Patients selected from four clinics</text><text x="122" y="43" text-anchor="middle">Design X</text><text x="285" y="43" text-anchor="middle">Design Y</text>';
  const left = [[0, 2, 4], [1, 2, 5], [0, 3, 5], [2, 3, 4]];
  for (let j = 0; j < 4; j++) {
    const yy = 63 + j * 29;
    s += '<text x="15" y="' + (yy + 4) + '">Clinic ' + (j + 1) + '</text>';
    for (let h = 0; h < 2; h++) {
      const xx = h ? 226 : 69;
      s += '<rect x="' + xx + '" y="' + (yy - 11) + '" width="111" height="22" rx="3" fill="#f6f8f8" stroke="#c5ced2"/>';
      for (let i = 0; i < 6; i++) {
        const sel = h ? j === 1 || j === 3 : left[j].includes(i);
        s += '<circle cx="' + (xx + 11 + i * 18) + '" cy="' + yy + '" r="5.5" stroke="#29586b" fill="' + (sel ? '#29586b' : 'white') + '"/>';
      }
    }
  }
  return s + '<circle cx="88" cy="184" r="5.5" fill="#29586b"/><text x="99" y="188">Selected</text><circle cx="209" cy="184" r="5.5" stroke="#29586b" fill="white"/><text x="220" y="188">Not selected</text></g></svg>';
}

function storedCells2804() {
  const b = [text(257, 23, 'Oxygen equilibrium in labeled donor cells', {
      bold: true,
      size: 16
    })],
    X = v => 68 + 4.2 * v,
    Y = v => 245 - 1.78 * v;
  for (const v of [0, 25, 50, 75, 100]) b.push(line(X(0), Y(v), X(90), Y(v), {
    stroke: '#d7d7d7',
    w: 1
  }), text(X(0) - 8, Y(v) + 4, v, {
    size: 11,
    anchor: 'end'
  }));
  b.push(line(X(0), Y(0), X(90), Y(0)), line(X(0), Y(0), X(0), Y(100)), text(19, 154, 'Oxygen saturation (%)', {
    rotate: -90,
    size: 12
  }), text(252, 285, 'Oxygen tension (mm Hg)', {
    size: 12
  }));
  for (const v of [0, 10, 20, 30, 40, 50, 60, 70, 80, 90]) b.push(line(X(v), Y(0), X(v), Y(0) + 5, {
    w: 1
  }), text(X(v), Y(0) + 18, v, {
    size: 10
  }));
  for (const [p50, stroke, dash] of [[19, '#11516f', undefined], [26, '#844a28', '6 4']]) {
    const pts = [];
    for (let p = 0; p <= 90; p += 1) pts.push([X(p), Y(100 * Math.pow(p, 2.75) / (Math.pow(p50, 2.75) + Math.pow(p, 2.75)))]);
    b.push(path(pts, {
      stroke,
      w: 2.4,
      dash
    }), circle(X(p50), Y(50), 3, {
      fill: stroke,
      stroke
    }), line(X(p50), Y(50) + 4, X(p50), Y(0), {
      stroke,
      w: 1,
      dash: '2 4'
    }));
  }
  b.push(line(103, 45, 132, 45, {
    stroke: '#11516f'
  }), text(140, 49, 'Unit', {
    anchor: 'start',
    size: 12
  }), line(224, 45, 253, 45, {
    stroke: '#844a28',
    dash: '6 4'
  }), text(261, 49, 'Recovered at 2 days', {
    anchor: 'start',
    size: 12
  }));
  return doc(482, 302, b);
}
function rowCue2804() {
  const b = [text(237, 24, 'Letters correctly reported from the cued row', {
      size: 15,
      bold: true
    })],
    X = v => 66 + .35 * v,
    Y = v => 242 - 44 * v;
  for (let v = 0; v <= 4; v++) b.push(line(X(0), Y(v), X(960), Y(v), {
    stroke: '#ddd',
    w: 1
  }), text(X(0) - 9, Y(v) + 4, v, {
    size: 11,
    anchor: 'end'
  }));
  b.push(line(X(0), Y(4), X(0), Y(0)), line(X(0), Y(0), X(960), Y(0)), text(19, 151, 'Letters (maximum 4)', {
    rotate: -90,
    size: 12
  }), text(241, 282, 'Cue delay after array offset (ms)', {
    size: 12
  }));
  const vals = [[0, 3.6], [100, 3.1], [300, 2.2], [900, 1.4]];
  b.push(path(vals.map(([x, y]) => [X(x), Y(y)]), {
    stroke: '#1d6173',
    w: 2.1
  }));
  for (const [x, y] of vals) b.push(circle(X(x), Y(y), 4, {
    fill: '#1d6173'
  }), text(X(x) + 8, Y(y) - 9, y.toFixed(1), {
    size: 11
  }), line(X(x), Y(0), X(x), Y(0) + 5, {
    w: 1
  }), text(X(x), Y(0) + 18, x, {
    size: 11
  }));
  return doc(449, 303, b);
}

function mitralEquilibration2804() {
  const b = [text(256, 22, 'Transmitral pressure difference', {
      size: 15,
      bold: true
    })],
    X = v => 69 + v * .86,
    Y = v => 237 - v * 10;
  for (const v of [0, 4, 8, 12, 16]) b.push(line(X(0), Y(v), X(420), Y(v), {
    stroke: '#ddd',
    w: 1
  }), text(X(0) - 8, Y(v) + 4, v, {
    size: 11,
    anchor: 'end'
  }));
  for (const v of [0, 100, 200, 300, 400]) b.push(line(X(v), Y(0), X(v), Y(0) + 5, {
    w: 1
  }), text(X(v), Y(0) + 18, v, {
    size: 11
  }));
  b.push(line(X(0), Y(16.5), X(0), Y(0)), line(X(0), Y(0), X(420), Y(0)), text(16, 145, 'Pressure gradient (mm Hg)', {
    rotate: -90,
    size: 12
  }), text(252, 278, 'Time after valve opening (ms)', {
    size: 12
  }));
  for (const [h, color, dash, label] of [[200, '#195370', undefined, 'I'], [100, '#9b5531', '6 4', 'II']]) {
    const pts = [];
    for (let v = 0; v <= 410; v += 5) pts.push([X(v), Y(16 * Math.pow(.5, v / h))]);
    b.push(path(pts, {
      stroke: color,
      dash,
      w: 2.6
    }), circle(X(h), Y(8), 3.5, {
      fill: color,
      stroke: color
    }), line(X(h), Y(8) + 5, X(h), Y(0), {
      stroke: color,
      w: 1,
      dash: '2 4'
    }), text(X(h === 200 ? 345 : 237), Y(16 * Math.pow(.5, (h === 200 ? 345 : 237) / h)) + (h === 200 ? -10 : 16), 'Run ' + label, {
      size: 12,
      bold: true
    }));
  }
  return doc(472, 295, b);
}
function femoralTiming2804() {
  const b = [text(250, 24, 'Common femoral venous forward velocity', {
      size: 15,
      bold: true
    })],
    X = v => 72 + 39 * v;
  b.push(rect(147, 38, 16, 10, {
    fill: '#e4ebec',
    stroke: '#e4ebec'
  }), text(172, 47, 'Inspiratory phase', {
    size: 12,
    anchor: 'start'
  }));
  for (const [i, side] of ['Right', 'Left'].entries()) {
    const y0 = 162 + 139 * i,
      Y = v => y0 - v * 4.8;
    for (const start of [1.5, 4.5, 7.5]) b.push(rect(X(start), Y(18), X(1.5) - X(0), Y(0) - Y(18), {
      fill: '#e4ebec',
      stroke: '#e4ebec',
      w: 1
    }));
    for (const v of [0, 8, 16]) b.push(line(X(0), Y(v), X(10), Y(v), {
      stroke: '#ddd',
      w: 1
    }), text(X(0) - 7, Y(v) + 4, v, {
      size: 10,
      anchor: 'end'
    }));
    b.push(line(X(0), Y(18), X(0), Y(0)), line(X(0), Y(0), X(10), Y(0)), text(17, Y(9), side, {
      size: 12,
      bold: true
    }), text(X(0), Y(18) - 8, 'cm/s', {
      size: 10,
      anchor: 'start'
    }));
    const pts = [];
    for (let t = 0; t <= 10; t += .03) {
      const v = i ? 7 + .15 * Math.cos(t * 9) : 9 + 5.8 * Math.cos((t - .75) * Math.PI * 2 / 3);
      pts.push([X(t), Y(v)]);
    }
    b.push(path(pts, {
      stroke: '#1c526b',
      w: 2.2
    }));
    for (const v of [0, 2, 4, 6, 8, 10]) b.push(line(X(v), Y(0), X(v), Y(0) + 4, {
      w: 1
    }), text(X(v), Y(0) + 16, v, {
      size: 10
    }));
  }
  b.push(text(266, 340, 'Time (s)', {
    size: 12
  }));
  return doc(493, 353, b);
}

function arouse2786() {
  const traces = [[-10, -12, -9, -11, -13], [-27, -24, -28, -26, -25]],
    colors = ['#315f76', '#a65b35'];
  let art = '';
  const x = v => 68 + v * 67,
    y = v => 56 - v * 4.2;
  [0, -10, -20, -30].forEach(n => art += '<path d="M52 ' + y(n) + 'H363" stroke="#d6dfe2"/><text x="44" y="' + (y(n) + 4) + '" text-anchor="end">' + n + '</text>');
  traces.forEach((vals, k) => {
    vals.forEach((v, i) => {
      let px = x(i) + (k ? 6 : -6),
        py = y(v);
      art += k ? '<rect x="' + (px - 3.8) + '" y="' + (py - 3.8) + '" width="7.6" height="7.6" fill="' + colors[k] + '"/>' : '<circle cx="' + px + '" cy="' + py + '" r="4.2" fill="' + colors[k] + '"/>';
      art += '<text x="' + (px + 8) + '" y="' + (py + 4) + '" font-size="11">' + v + '</text>';
    });
  });
  for (let i = 0; i < 5; i++) art += '<text x="' + x(i) + '" y="205" text-anchor="middle">' + (i + 1) + '</text>';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 259" width="400" height="259"><rect width="400" height="259" fill="white"/><g font-family="Arial,sans-serif" font-size="13" fill="#283e49"><text x="200" y="23" text-anchor="middle" font-weight="bold">Last obstructed breath before EEG arousal</text><text x="54" y="44">Epiglottic pressure (cm H₂O)</text>' + art + '<path d="M52 56V183h311" fill="none" stroke="#3b505a"/><text x="200" y="224" text-anchor="middle">Event number</text><circle cx="101" cy="242" r="4" fill="#315f76"/><text x="110" y="246">Person H</text><rect x="237" y="238" width="8" height="8" fill="#a65b35"/><text x="251" y="246">Person J</text></g></svg>';
}
function duration2790() {
  const x = t => 49 + t * 3.3,
    y = v => 190 - v * 1.42;
  let a = '';
  [0, 25, 50, 75, 100].forEach(n => {
    a += '<path d="M49 ' + y(n) + 'h317" stroke="' + (n === 50 ? '#71848e' : '#d9e1e4') + '" stroke-dasharray="' + (n === 50 ? '4 3' : '') + '"/><text x="42" y="' + (y(n) + 4) + '" text-anchor="end">' + n + '</text>';
  });
  [0, 12, 24, 36, 48, 60, 72, 84, 96].forEach(n => a += '<text x="' + x(n) + '" y="209" text-anchor="middle">' + n + '</text>');
  [24, 60].forEach((h, i) => {
    const pts = [];
    for (let t = 0; t <= 96; t += 2) pts.push(x(t) + ',' + y(100 * Math.pow(.5, t / h)));
    a += '<polyline points="' + pts.join(' ') + '" fill="none" stroke="' + ['#315e75', '#a25c36'][i] + '" stroke-width="3" stroke-dasharray="' + ['', '6 3'][i] + '"/>';
  });
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 259" width="400" height="259"><rect width="400" height="259" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#283e4a"><text x="200" y="24" text-anchor="middle">Plasma concentration (% of initial sample)</text>' + a + '<path d="M49 46V190h317" stroke="#405661" fill="none"/><text x="205" y="228" text-anchor="middle">Hours after initial sample</text><path d="M67 246h24" stroke="#315e75" stroke-width="3"/><text x="96" y="250">Trace X</text><path d="M238 246h24" stroke="#a25c36" stroke-width="3" stroke-dasharray="6 3"/><text x="267" y="250">Trace Y</text></g></svg>';
}

function choices2804() {
  const y = t => 175 - 75 * t;
  let s = '<svg xmlns="http://www.w3.org/2000/svg" width="394" height="230" viewBox="0 0 394 230"><rect width="394" height="230" fill="white"/><g font-family="Arial,sans-serif" font-size="11" fill="#283d45"><text x="12" y="19" font-size="15" font-weight="bold">Digestible amino acids per gram of protein</text><rect x="70" y="27" width="12" height="9" fill="#265f79"/><text x="86" y="36">Source V</text><rect x="161" y="27" width="12" height="9" fill="#ad7139"/><text x="177" y="36">Source W</text>';
  [0, .5, 1, 1.5].forEach(v => s += '<path d="M52 ' + y(v) + ' H374" stroke="' + (v === 1 ? '#677983' : '#dce2e6') + '" stroke-dasharray="' + (v === 1 ? '4,3' : 'none') + '"/><text x="47" y="' + (y(v) + 3) + '" text-anchor="end">' + v.toFixed(1) + '</text>');
  [[.50, 1.40], [1.50, .70]].forEach((set, j) => set.forEach((v, k) => {
    const x = 88 + 143 * j + 39 * k;
    s += '<rect x="' + x + '" y="' + y(v) + '" width="32" height="' + (175 - y(v)) + '" fill="' + (k ? '#ad7139' : '#265f79') + '"/><text x="' + (x + 16) + '" y="' + (y(v) - 5) + '" text-anchor="middle">' + v.toFixed(2) + '</text>';
  }));
  return s + '<path d="M52 53 V175 H374" stroke="#344952" fill="none"/><text x="125" y="194" text-anchor="middle">Lysine</text><text x="267" y="194" text-anchor="middle">Methionine + cysteine</text><text x="199" y="217" text-anchor="middle">1.00 = target amount per gram of protein</text><text transform="translate(15 114) rotate(-90)" text-anchor="middle">Fraction of target</text></g></svg>';
}

function polymerDelay2844() {
  const b = [text(239, 22, 'Polymer signal at a fixed low oxygen tension', {
      size: 15,
      bold: true
    })],
    X = t => 68 + t * 90,
    Y = s => 228 - s * 155;
  for (const s of [0, .25, .5, .75, 1]) b.push(line(X(0), Y(s), X(4), Y(s), {
    stroke: '#ddd',
    w: 1
  }), text(X(0) - 7, Y(s) + 4, s.toFixed(2), {
    anchor: 'end',
    size: 11
  }));
  for (const t of [0, 1, 2, 3, 4]) b.push(line(X(t), Y(0), X(t), Y(0) + 4, {
    w: 1
  }), text(X(t), Y(0) + 17, t, {
    size: 11
  }));
  b.push(line(X(0), Y(1), X(0), Y(0)), line(X(0), Y(0), X(4), Y(0)), text(19, 149, 'Signal (relative units)', {
    rotate: -90,
    size: 12
  }), text(255, 273, 'Time at low oxygen tension (s)', {
    size: 12
  }));
  const pts = [[0, 0], [.4, 0], [.8, 0], [1.2, 0], [1.4, .035], [1.6, .09], [1.8, .16], [2, .27], [2.2, .39], [2.4, .5], [2.6, .61], [2.8, .7], [3, .78], [3.2, .83], [3.4, .87], [3.6, .89], [3.8, .90], [4, .91]];
  b.push(path(pts.map(([t, s]) => [X(t), Y(s)]), {
    w: 2.7,
    stroke: '#185767'
  }));
  return doc(463, 292, b);
}

function stressedVolume2844() {
  const b = [text(246, 22, 'Pressure during reservoir filling', {
      size: 15,
      bold: true
    })],
    X = v => 68 + (v - 140) * 2.8,
    Y = v => 240 - 13 * v;
  for (const p of [0, 2, 4, 6, 8, 10, 12]) b.push(line(X(140), Y(p), X(280), Y(p), {
    stroke: '#ddd',
    w: 1
  }), text(X(140) - 8, Y(p) + 4, p, {
    anchor: 'end',
    size: 11
  }));
  for (const v of [140, 160, 180, 200, 220, 240, 260, 280]) b.push(line(X(v), Y(0), X(v), Y(0) + 4, {
    w: 1
  }), text(X(v), Y(0) + 17, v, {
    size: 10
  }));
  b.push(line(X(140), Y(12.5), X(140), Y(0)), line(X(140), Y(0), X(280), Y(0)), text(21, 147, 'Transmural pressure (mm Hg)', {
    rotate: -90,
    size: 12
  }), text(261, 282, 'Reservoir volume (mL)', {
    size: 12
  }));
  for (const [start, sty, label] of [[200, {
    stroke: '#345269',
    w: 2.5
  }, 'I'], [160, {
    stroke: '#8e572b',
    w: 2.5,
    dash: '6 3'
  }, 'II']]) {
    b.push(line(X(start), Y(0), X(278), Y((278 - start) / 10), sty), text(X(256), Y((256 - start) / 10) - 19, 'Condition ' + label, {
      size: 11
    }));
  }
  return doc(489, 300, b);
}
function markerVolume2844() {
  const b = [text(243, 23, 'Plasma marker concentration after injection', {
      size: 15,
      bold: true
    })],
    X = t => 75 + t * 21,
    Y = c => 236 - c * 16;
  for (const c of [0, 2, 4, 6, 8, 10, 12]) b.push(line(X(0), Y(c), X(16), Y(c), {
    stroke: '#ddd',
    w: 1
  }), text(X(0) - 8, Y(c) + 4, c, {
    anchor: 'end',
    size: 11
  }));
  for (const t of [0, 5, 10, 15]) b.push(line(X(t), Y(0), X(t), Y(0) + 4, {
    w: 1
  }), text(X(t), Y(0) + 16, t, {
    size: 11
  }));
  b.push(line(X(0), Y(12), X(0), Y(0)), line(X(0), Y(0), X(16), Y(0)), text(21, 147, 'Marker (mg/L)', {
    rotate: -90,
    size: 12
  }), text(245, 277, 'Time after injection (minutes)', {
    size: 12
  }));
  const V = t => 10 * Math.pow(.6, t / 15);
  for (const [lo, hi, dash] of [[0, 5, '5 4'], [5, 15, undefined]]) {
    const pts = [];
    for (let t = lo; t <= hi + .01; t += .25) pts.push([X(t), Y(V(t))]);
    b.push(path(pts, {
      stroke: '#22596d',
      w: 2.4,
      dash
    }));
  }
  for (const t of [5, 10, 15]) b.push(circle(X(t), Y(V(t)), 4, {
    fill: '#22596d',
    stroke: '#22596d'
  }));
  b.push(line(155, 189, 180, 189, {
    stroke: '#22596d',
    dash: '5 4'
  }), text(187, 193, 'Extrapolated fit', {
    size: 11,
    anchor: 'start'
  }), circle(156, 210, 3.5, {
    fill: '#22596d',
    stroke: '#22596d'
  }), text(168, 214, 'Measured sample', {
    size: 11,
    anchor: 'start'
  }));
  return doc(457, 295, b);
}

function stages2830() {
  let art = '';
  [76, 216, 356].forEach((cx, i) => {
    art += '<text x="' + cx + '" y="26" text-anchor="middle" font-weight="bold">Specimen ' + ['K', 'L', 'M'][i] + '</text>';
    if (i < 2) art += '<circle cx="' + cx + '" cy="100" r="47" fill="#fcf1d8" stroke="#977651" stroke-width="5"/>';else art += '<path d="M' + (cx + 37) + ' 72 A47 47 0 1 0 ' + (cx + 37) + ' 128" fill="none" stroke="#977651" stroke-width="5"/>';
    if (i === 0) {
      for (const [x, y] of [[-18, -17], [0, -22], [18, -17], [-25, 0], [-7, -2], [12, 0], [26, 2], [-17, 18], [1, 20], [18, 17]]) art += '<circle cx="' + (cx + x) + '" cy="' + (100 + y) + '" r="11" fill="#8ab4b1" stroke="#326765"/>';
      return;
    }
    art += '<ellipse cx="' + cx + '" cy="100" rx="38" ry="37" fill="#dcedf1" stroke="#3a7474" stroke-width="5"/>';
    for (const deg of [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330]) {
      const ang = deg * Math.PI / 180;
      art += '<circle cx="' + (cx + 38 * Math.cos(ang)).toFixed(1) + '" cy="' + (100 + 37 * Math.sin(ang)).toFixed(1) + '" r="2" fill="#2e545b"/>';
    }
    for (const [x, y] of [[-21, -14], [-28, -4], [-17, -2], [-20, 9]]) art += '<circle cx="' + (cx + x) + '" cy="' + (100 + y) + '" r="6.7" fill="#7d9aab" stroke="#466071"/>';
    if (i === 2) art += '<path d="M' + (cx + 32) + ' 82 Q' + (cx + 45) + ' 90 ' + (cx + 52) + ' 81 Q' + (cx + 67) + ' 81 ' + (cx + 66) + ' 97 Q' + (cx + 66) + ' 114 ' + (cx + 53) + ' 116 Q' + (cx + 47) + ' 111 ' + (cx + 32) + ' 116" fill="#dcedf1" stroke="#3a7474" stroke-width="4"/>';
  });
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 436 186" width="436" height="186"><rect width="436" height="186" fill="white"/><g font-family="Arial,sans-serif" font-size="13" fill="#293f4a">' + art + '<path d="M72 166h23" stroke="#977651" stroke-width="5"/><text x="100" y="170">Outer coat</text><path d="M238 166h23" stroke="#3a7474" stroke-width="5"/><text x="265" y="170">Outer cellular layer</text></g></svg>';
}

function cellActivity2884() {
  const b = [text(247, 21, 'Red-cell enzyme activity, 80 measured cells', {
      size: 15,
      bold: true
    })],
    y = v => 228 - v * 5.05,
    X = i => 69 + i * 39;
  for (const v of [0, 5, 10, 15, 20, 25, 30]) b.push(line(65, y(v), 428, y(v), {
    stroke: '#ddd',
    w: 1
  }), text(56, y(v) + 4, v, {
    anchor: 'end',
    size: 11
  }));
  b.push(line(65, y(30), 65, y(0)), line(65, y(0), 428, y(0)), text(18, 144, 'Number of cells', {
    rotate: -90,
    size: 12
  }));
  for (const [i, v] of [4, 20, 8, 0, 0, 0, 8, 28, 12].entries()) {
    if (v) b.push(rect(X(i), y(v), 37, y(0) - y(v), {
      fill: i < 3 ? '#74a2b2' : '#a2a8ac'
    }), text(X(i) + 18, y(v) - 6, v, {
      size: 11
    }));
  }
  for (const [a, z, l] of [[0, 2, 'Low control range'], [6, 8, 'Normal control range']]) b.push(line(X(a), 239, X(z) + 37, 239, {
    w: 1
  }), text((X(a) + X(z) + 37) / 2, 257, l, {
    size: 12
  }));
  b.push(text(248, 282, 'Increasing activity per erythrocyte →', {
    size: 12
  }));
  return doc(477, 298, b);
}
function targetAccuracy2884() {
  const b = [text(235, 21, 'Discrimination of disk contrast', {
      size: 15,
      bold: true
    })],
    X = t => 74 + t * 1.9,
    Y = v => 228 - (v - 50) * 3.25;
  for (const v of [50, 60, 70, 80, 90, 100]) b.push(line(X(0), Y(v), X(183), Y(v), {
    stroke: '#ddd',
    w: 1
  }), text(X(0) - 8, Y(v) + 4, v, {
    size: 11,
    anchor: 'end'
  }));
  b.push(line(X(0), Y(100), X(0), Y(50)), line(X(0), Y(50), X(183), Y(50)), text(21, 143, 'Accuracy (%)', {
    rotate: -90,
    size: 12
  }), text(247, 273, 'Ring onset after disk onset (ms)', {
    size: 12
  }));
  const vals = [[0, 88], [30, 73], [60, 55], [100, 71], [180, 89]];
  b.push(path(vals.map(([t, v]) => [X(t), Y(v)]), {
    stroke: '#2c5b6c',
    w: 2.4
  }));
  for (const [t, v] of vals) b.push(circle(X(t), Y(v), 3.7, {
    fill: '#2c5b6c'
  }), text(X(t) + 5, Y(v) - 9, v, {
    size: 11
  }), line(X(t), Y(50), X(t), Y(50) + 4, {
    w: 1
  }), text(X(t), Y(50) + 18, t, {
    size: 11
  }));
  return doc(458, 292, b);
}

function ventricularTiming2884() {
  const b = [text(255, 23, 'Surface ventricular events and device output', {
      size: 15,
      bold: true
    })],
    X = t => 55 + .198 * t;
  b.push(text(252, 48, 'Spikes denote pacing stimuli. S marks a native QRS.', {
    size: 12
  }));
  const v = [];
  for (const t of [0, 600, 1000, 2000]) {
    const p = X(t);
    if (t === 0) v.push([p - 10, 135]);
    v.push([p, 135], [p + 2, 141], [p + 6, t === 600 ? 83 : 90], [p + 10, 152], [p + 15, 130], [p + 21, 135], [p + 33, 135], [p + 40, 125], [p + 48, 135]);
  }
  v.push([492, 135]);
  b.push(path(v, {
    stroke: '#214d62',
    w: 1.9
  }));
  for (const t of [0, 1000, 2000]) {
    const p = X(t);
    b.push(line(p - 3, 135, p - 3, 68, {
      stroke: '#97502c',
      w: 1.8
    }));
  }
  b.push(text(X(600) + 6, 69, 'S', {
    size: 14,
    bold: true
  }), line(X(0), 179, X(2100), 179, {
    w: 1
  }));
  for (const t of [0, 600, 1000, 1500, 2000]) b.push(line(X(t), 179, X(t), 184, {
    w: 1
  }), text(X(t), 199, t, {
    size: 11
  }));
  b.push(text(259, 223, 'Time (ms)', {
    size: 12
  }));
  return doc(515, 240, b);
}
function limbPressure2884() {
  const b = [text(258, 23, 'Systolic pressure before and after walking', {
      size: 15,
      bold: true
    })],
    Y = p => 233 - p * .99;
  for (const v of [0, 40, 80, 120, 160]) b.push(line(64, Y(v), 466, Y(v), {
    stroke: '#ddd',
    w: 1
  }), text(56, Y(v) + 4, v, {
    anchor: 'end',
    size: 11
  }));
  b.push(line(64, Y(160), 64, Y(0)), line(64, Y(0), 466, Y(0)), text(19, 147, 'Systolic pressure (mm Hg)', {
    rotate: -90,
    size: 12
  }));
  for (const [i, [a, z, caption]] of [[125, 150, 'Arm'], [128, 151, 'Right ankle'], [126, 84, 'Left ankle']].entries()) {
    const x = 91 + 128 * i;
    for (const [j, v] of [a, z].entries()) {
      const k = x + 39 * j;
      b.push(rect(k, Y(v), 32, Y(0) - Y(v), {
        fill: j ? '#97714a' : '#7b9dac'
      }), text(k + 16, Y(v) - 7, v, {
        size: 11
      }));
    }
    b.push(text(x + 37, 253, caption, {
      size: 12
    }));
  }
  b.push(rect(114, 271, 15, 11, {
    fill: '#7b9dac'
  }), text(136, 281, 'Rest', {
    anchor: 'start',
    size: 12
  }), rect(235, 271, 15, 11, {
    fill: '#97714a'
  }), text(257, 281, 'After walking', {
    anchor: 'start',
    size: 12
  }));
  return doc(497, 300, b);
}
function pericardium2884() {
  const b = [text(245, 22, 'Pericardial reflections and adjacent structures', {
    size: 15,
    bold: true
  }), text(249, 43, 'Anterior', {
    size: 12,
    bold: true
  })];
  b.push(path([[75, 110], [74, 81], [101, 67], [391, 67], [416, 81], [416, 135], [397, 158], [404, 200], [397, 270], [373, 283], [111, 283], [86, 269], [84, 204], [95, 159], [76, 140]], {
    close: true,
    fill: '#f3f5f5',
    stroke: '#78878b',
    w: 1.8
  }));
  b.push(rect(112, 98, 126, 52, {
    fill: '#d7e3e7',
    stroke: '#5d727a',
    w: 1.4
  }), rect(253, 98, 122, 52, {
    fill: '#d7e3e7',
    stroke: '#5d727a',
    w: 1.4
  }), text(175, 127, 'Ascending aorta', {
    size: 12
  }), text(314, 127, 'Pulmonary trunk', {
    size: 12
  }));
  b.push(rect(137, 191, 213, 51, {
    fill: '#d7e3e7',
    stroke: '#5d727a',
    w: 1.4
  }), text(244, 221, 'Left atrium', {
    size: 13,
    bold: true
  }));
  for (const [x, l] of [[95, 'PV'], [351, 'PV']]) b.push(rect(x, 207, 41, 17, {
    fill: '#d7e3e7',
    stroke: '#5d727a',
    w: 1
  }), text(x + 20, 220, l, {
    size: 10
  }));
  for (const [y, l] of [[83, 'C'], [171, 'A'], [263, 'B']]) b.push(circle(245, y, 11, {
    fill: '#fff',
    stroke: '#2f444b',
    w: 1.3
  }), text(245, y + 4, l, {
    size: 12,
    bold: true
  }));
  b.push(text(245, 303, 'Posterior', {
    size: 12,
    bold: true
  }), text(245, 323, 'PV = pulmonary venous reflection', {
    size: 11
  }));
  return doc(488, 341, b);
}

function tgf2866() {
  const data = [[43, 41, 37, 34], [43, 43, 42.5, 42]],
    x = i => 65 + 95 * i,
    y = v => 181 - (v - 32) * 10.5;
  let a = '';
  [32, 34, 36, 38, 40, 42, 44].forEach(n => {
    a += '<path d="M65 ' + y(n) + 'h285" stroke="#dce3e5"/><text x="58" y="' + (y(n) + 4) + '" text-anchor="end">' + n + '</text>';
  });
  ['Lowest', '2', '3', 'Highest'].forEach((v, i) => a += '<text x="' + x(i) + '" y="201" text-anchor="middle">' + v + '</text>');
  data.forEach((line, j) => {
    a += '<polyline points="' + line.map((v, i) => x(i) + ',' + y(v)).join(' ') + '" fill="none" stroke="' + ['#315e75', '#aa6236'][j] + '" stroke-width="3" stroke-dasharray="' + ['', '6 3'][j] + '"/>';
  });
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 410 252" width="410" height="252"><rect width="410" height="252" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#2a3d49"><text x="205" y="26" text-anchor="middle">Pressure measurement (mm Hg)</text>' + a + '<path d="M65 51v130h285" stroke="#445864" fill="none"/><text x="208" y="220" text-anchor="middle">Distal solute delivery (ordered levels)</text><path d="M85 237h22" stroke="#315e75" stroke-width="3"/><text x="113" y="241">Trace X</text><path d="M248 237h22" stroke="#aa6236" stroke-width="3" stroke-dasharray="6 3"/><text x="276" y="241">Trace Y</text></g></svg>';
}
function duct2869() {
  let a = '';
  for (let j = 0; j < 2; j++) {
    const o = 11 + j * 209;
    let tail = j === 0;
    a += '<g transform="translate(' + o + ',0)"><text x="95" y="25" text-anchor="middle" font-weight="bold">Study ' + ['P', 'Q'][j] + '</text><path d="M88 62 Q40 51 34 84 Q20 121 46 143 Q62 153 90 140" fill="none" stroke="#c6a175" stroke-width="14" stroke-linecap="round"/><ellipse cx="175" cy="72" rx="10" ry="18" fill="#a87f8b"/><path d="M64 79 Q51 85 48 102 Q44 121 55 132 Q72 139 88 125 L75 122 Q62 124 67 114 ' + (tail ? 'Q94 101 117 95 Q142 87 160 78 Q165 69 154 69 Q126 76 104 74 Q79 70 64 79' : 'Q85 96 77 88 Q73 81 64 79') + 'Z" fill="#88b6ae" stroke="#3b716c" stroke-width="1.8"/>';
    if (tail) {
      a += '<path d="M155 76 Q126 84 105 84 Q72 82 41 91 M80 115 Q61 112 40 115" stroke="#204e65" stroke-width="2" fill="none"/>';
    } else {
      a += '<path d="M77 115 Q60 113 39 114" stroke="#204e65" stroke-width="2" fill="none"/>';
    }
    a += '</g>';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 424 205" width="424" height="205"><rect width="424" height="205" fill="white"/><g font-family="Arial,sans-serif" fill="#263e48" font-size="12">' + a + '<rect x="32" y="169" width="15" height="11" fill="#88b6ae"/><text x="52" y="179">Pancreas</text><path d="M139 174h19" stroke="#204e65" stroke-width="2"/><text x="162" y="179">Duct</text><path d="M226 174h17" stroke="#c6a175" stroke-width="7"/><text x="251" y="179">Duodenum</text><ellipse cx="342" cy="174" rx="5" ry="8" fill="#a87f8b"/><text x="353" y="179">Spleen</text></g></svg>';
}

function cells2884() {
  const Y = t => 162 - t * 1.12;
  let s = '<svg xmlns="http://www.w3.org/2000/svg" width="402" height="222" viewBox="0 0 402 222"><rect width="402" height="222" fill="white"/><g font-family="Arial,sans-serif" fill="#233a43" font-size="11"><text x="14" y="19" font-size="15" font-weight="bold">Granule protein release by human eosinophils</text>';
  [0, 25, 50, 75, 100].forEach(n => s += '<path d="M53 ' + Y(n) + ' H375" stroke="#dce3e6"/><text x="47" y="' + (Y(n) + 4) + '" text-anchor="end">' + n + '</text>');
  [['1', 7], ['2', 80], ['3', 10], ['4', 77]].forEach(([v, h], i) => {
    const x = 79 + i * 76;
    s += '<rect x="' + x + '" y="' + Y(h) + '" width="36" height="' + (162 - Y(h)) + '" fill="#3e768a"/><text x="' + (x + 18) + '" y="' + (Y(h) - 5) + '" text-anchor="middle">' + h + '</text><text x="' + (x + 18) + '" y="182" text-anchor="middle">' + v + '</text>';
  });
  return s + '<path d="M53 44 V162 H375" stroke="#344a52" fill="none"/><text x="220" y="203" text-anchor="middle">Condition number (see stem)</text><text transform="translate(15 107) rotate(-90)" text-anchor="middle">Release (arbitrary units)</text></g></svg>';
}
function clinicScore2884() {
  let s = '<svg xmlns="http://www.w3.org/2000/svg" width="398" height="226" viewBox="0 0 398 226"><rect width="398" height="226" fill="white"/><g font-family="Arial,sans-serif" fill="#233a43" font-size="11"><text x="13" y="18" font-size="15" font-weight="bold">Cumulative patients at or below each score</text><path d="M86 33 h20" stroke="#26627b" stroke-width="3"/><text x="111" y="37">Clinic J</text><path d="M211 33 h20" stroke="#a95c30" stroke-width="3" stroke-dasharray="5,3"/><text x="237" y="37">Clinic K</text>';
  const v1 = [1, 3, 10, 14, 15],
    v2 = [4, 8, 13, 22, 26],
    x = i => 66 + 67 * i,
    y = v => 173 - 4.2 * v;
  [0, 5, 10, 15, 20, 25].forEach(n => {
    s += '<path d="M50 ' + y(n) + ' H349" stroke="#dfe5e8"/><text x="45" y="' + (y(n) + 3) + '" text-anchor="end">' + n + '</text>';
  });
  [v1, v2].forEach((v, j) => {
    const color = j ? '#a95c30' : '#26627b';
    s += '<path d="' + v.map((t, i) => (i ? 'L' : 'M') + x(i) + ' ' + y(t)).join(' ') + '" fill="none" stroke="' + color + '" stroke-width="2"' + (j ? ' stroke-dasharray="5,3"' : '') + '/>';
    v.forEach((t, i) => s += '<circle cx="' + x(i) + '" cy="' + y(t) + '" r="3" fill="' + color + '"/><text x="' + (x(i) + (j ? 6 : -6)) + '" y="' + (y(t) + (j ? -4 : 10)) + '" text-anchor="' + (j ? 'start' : 'end') + '" fill="' + color + '">' + t + '</text>');
  });
  for (let i = 0; i < 5; i++) s += '<text x="' + x(i) + '" y="191" text-anchor="middle">' + i + '</text>';
  return s + '<path d="M50 50 V173 H350" fill="none" stroke="#344a52"/><text x="209" y="211" text-anchor="middle">Score</text><text transform="translate(14 113) rotate(-90)" text-anchor="middle">Cumulative count</text></g></svg>';
}

function recallPositions2924() {
  const b = [text(240, 21, 'Word recall by list position', {
      bold: true,
      size: 16
    })],
    X = i => 103 + i * 126,
    Y = v => 244 - v * 1.7;
  for (const v of [0, 20, 40, 60, 80, 100]) b.push(line(77, Y(v), 386, Y(v), {
    stroke: '#d7d7d7',
    w: 1
  }), text(68, Y(v) + 4, v, {
    anchor: 'end',
    size: 11
  }));
  b.push(line(76, Y(100), 76, Y(0)), line(76, Y(0), 386, Y(0)), text(20, 151, 'Words recalled (%)', {
    rotate: -90,
    size: 12
  }));
  for (const [vs, col, ds, vert] of [[[75, 40, 85], '#264f62', null, -8], [[70, 38, 40], '#555', '5 4', 17]]) {
    b.push(path(vs.map((v, i) => [X(i), Y(v)]), {
      stroke: col,
      w: 2.5,
      dash: ds
    }));
    for (const [i, v] of vs.entries()) b.push(circle(X(i), Y(v), 3.8, {
      fill: col
    }), text(X(i), Y(v) + vert, v, {
      size: 12
    }));
  }
  for (const [i, l] of ['First', 'Middle', 'Final'].entries()) b.push(text(X(i), 264, l, {
    size: 13
  }));
  b.push(line(83, 42, 111, 42, {
    stroke: '#264f62',
    w: 2.5
  }), text(117, 46, 'Immediate', {
    anchor: 'start',
    size: 12
  }), line(227, 42, 255, 42, {
    stroke: '#555',
    dash: '5 4',
    w: 2.5
  }), text(261, 46, 'After counting', {
    anchor: 'start',
    size: 12
  }), text(232, 288, 'Third of presented list', {
    size: 12
  }));
  return doc(452, 301, b);
}

function legSamples2924() {
  const b = [text(241, 24, 'Phenylalanine across a leg', {
      bold: true,
      size: 16
    })],
    Y = v => 233 - 1.8 * v;
  for (const v of [0, 20, 40, 60, 80, 100]) b.push(line(75, Y(v), 411, Y(v), {
    stroke: '#ddd',
    w: 1
  }), text(66, Y(v) + 4, v, {
    anchor: 'end',
    size: 11
  }));
  for (const [x, v, c] of [[128, 55, '#456a7d'], [166, 65, '#adb8ba'], [289, 80, '#456a7d'], [327, 60, '#adb8ba']]) b.push(rect(x, Y(v), 33, Y(0) - Y(v), {
    fill: c
  }), text(x + 17, Y(v) - 6, v, {
    size: 12
  }));
  b.push(line(75, Y(100), 75, Y(0)), line(75, Y(0), 411, Y(0)), text(20, 147, 'Concentration (µmol/L)', {
    rotate: -90,
    size: 12
  }), text(165, 253, 'Before meal', {
    size: 13
  }), text(325, 253, 'After meal', {
    size: 13
  }), rect(114, 270, 14, 10, {
    fill: '#456a7d'
  }), text(133, 279, 'Arterial', {
    anchor: 'start',
    size: 12
  }), rect(252, 270, 14, 10, {
    fill: '#adb8ba'
  }), text(272, 279, 'Venous', {
    anchor: 'start',
    size: 12
  }));
  return doc(465, 295, b);
}
function vessels2905() {
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 490 275" width="490" height="275"><rect width="490" height="275" fill="white"/><g font-family="Arial,sans-serif" fill="#172e3d" font-size="14"><text x="245" y="22" text-anchor="middle" font-weight="bold">Pulmonary arterial anatomy</text><text x="245" y="44" text-anchor="middle">Anterior</text><text x="245" y="257" text-anchor="middle">Posterior</text><text x="18" y="145">R</text><text x="458" y="145">L</text><path d="M296 75 Q244 76 196 106 Q142 138 65 137" fill="none" stroke="#327286" stroke-width="17" stroke-linecap="round"/><path d="M139 131 Q120 157 160 171 Q212 189 273 175 T423 138" fill="none" stroke="#327286" stroke-width="14" stroke-linecap="round"/><ellipse cx="243" cy="137" rx="29" ry="21" fill="#cdd7db" stroke="#364d5b" stroke-width="3"/><ellipse cx="244" cy="213" rx="23" ry="11" fill="#efd4aa" stroke="#986e40" stroke-width="2"/><text x="311" y="79">Pulmonary trunk</text><text x="285" y="135">Trachea</text><text x="280" y="218">Esophagus</text><text x="45" y="115">Right hilum</text><text x="364" y="116">Left hilum</text></g></svg>';
}

function oxygen2924() {
  const X = t => 55 + 2.68 * t,
    Y = t => 178 - 1.22 * t;
  let s = '<svg xmlns="http://www.w3.org/2000/svg" width="375" height="232" viewBox="0 0 375 232"><rect width="375" height="232" fill="white"/><g font-family="Arial,sans-serif" fill="#293e47" font-size="11"><text x="12" y="16" font-size="14" font-weight="bold">Occupancy among ferrous heme sites</text><path d="M43 34h17" stroke="#9b6038" stroke-dasharray="4 3" stroke-width="3"/><text x="65" y="37">Untreated</text><path d="M157 34h17" stroke="#255c7a" stroke-width="3"/><text x="180" y="37">Partially oxidized</text>';
  [0, 20, 40, 60, 80, 100].forEach(n => s += '<path d="M53 ' + Y(n) + ' H326 M' + X(n) + ' 56 V178" stroke="#e0e6e8"/><text x="47" y="' + (Y(n) + 4) + '" text-anchor="end">' + n + '</text><text x="' + X(n) + '" y="194" text-anchor="middle">' + n + '</text>');
  const xs = [0, 5, 10, 20, 30, 40, 60, 80, 100];
  [[0, 2, 7, 31, 58, 74, 89, 95, 97], [0, 13, 32, 63, 80, 89, 95, 97, 99]].forEach((series, j) => {
    const c = j ? '#255c7a' : '#9b6038';
    s += '<path d="' + series.map((t, i) => (i ? 'L' : 'M') + X(xs[i]) + ' ' + Y(t)).join(' ') + '" fill="none" stroke="' + c + '" stroke-width="2.8"' + (j ? '' : ' stroke-dasharray="4,3"') + '/>';
  });
  return s + '<path d="M55 54V178H325" stroke="#344a50" fill="none"/><path d="M' + X(30) + ' 56V178" stroke="#667c84" stroke-dasharray="2,3"/><text x="' + X(30) + '" y="206" text-anchor="middle">30</text><text x="215" y="222" text-anchor="middle">Oxygen partial pressure (mm Hg)</text><text transform="translate(14 122) rotate(-90)" text-anchor="middle">Ferrous sites occupied (%)</text></g></svg>';
}
function deaths2924() {
  let s = '<svg xmlns="http://www.w3.org/2000/svg" width="372" height="221" viewBox="0 0 372 221"><rect width="372" height="221" fill="white"/><g font-family="Arial,sans-serif" fill="#273c44" font-size="11"><text x="12" y="18" font-size="15" font-weight="bold">Deaths recorded in two years</text><rect x="68" y="29" width="13" height="10" fill="#29647b"/><text x="85" y="38">Cardiovascular</text><rect x="209" y="29" width="13" height="10" fill="#c48c58"/><text x="226" y="38">Other causes</text>';
  const y = t => 178 - t * .59;
  [0, 50, 100, 150, 200].forEach(n => s += '<path d="M55 ' + y(n) + ' H339" stroke="#dfe5e7"/><text x="48" y="' + (y(n) + 4) + '" text-anchor="end">' + n + '</text>');
  [[40, 160], [40, 60]].forEach(([a, b], j) => {
    const x = 94 + j * 134;
    s += '<rect x="' + x + '" y="' + y(a) + '" width="66" height="' + a * .59 + '" fill="#29647b"/><rect x="' + x + '" y="' + y(a + b) + '" width="66" height="' + b * .59 + '" fill="#c48c58"/><text x="' + (x + 33) + '" y="' + (y(a / 2) + 4) + '" text-anchor="middle" fill="white">' + a + '</text><text x="' + (x + 33) + '" y="' + (y(a + b / 2) + 4) + '" text-anchor="middle">' + b + '</text><text x="' + (x + 33) + '" y="197" text-anchor="middle">Year ' + (j + 1) + '</text>';
  });
  return s + '<path d="M55 54V178H341" stroke="#314950" fill="none"/><text transform="translate(15 118) rotate(-90)" text-anchor="middle">Deaths</text></g></svg>';
}

function soundEstimates2964() {
  const b = [text(291, 23, 'Auditory-only estimates for a midline source', {
      bold: true,
      size: 16
    })],
    X = x => 337 + 14 * x;
  for (const x of [-8, -4, 0, 4, 8]) b.push(line(X(x), 50, X(x), 194, {
    stroke: x === 0 ? '#68777c' : '#ddd',
    dash: x === 0 ? '4 3' : null,
    w: 1
  }), line(X(x), 194, X(x), 199), text(X(x), 217, x > 0 ? '+' + x : String(x), {
    size: 12
  }));
  for (const [i, x, l] of [[0, 0, 'Before exposure'], [1, -4, 'After left-offset light'], [2, 6, 'After right-offset light']]) {
    const y = 70 + i * 48;
    b.push(text(187, y + 4, l, {
      anchor: 'end',
      size: 13
    }), line(X(-8), y, X(8), y, {
      stroke: '#e3e3e3',
      w: 1
    }), circle(X(x), y, 5, {
      fill: '#416c7a'
    }), text(X(x) + 13, y - 8, x > 0 ? '+' + x : String(x), {
      size: 12
    }));
  }
  b.push(line(X(-8), 194, X(8), 194), text(336, 243, 'Mean reported direction (degrees)', {
    size: 13
  }), text(229, 267, 'Left', {
    size: 12
  }), text(442, 267, 'Right', {
    size: 12
  }));
  return doc(490, 282, b);
}

function valves() {
  const x = t => 89 + t * .77;
  let s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 455 225" width="455" height="225"><rect width="455" height="225" fill="white"/><g font-family="Arial,sans-serif" fill="#233a45"><text x="12" y="20" font-size="15" font-weight="bold">Left ventricular valve events</text><g font-size="11"><rect x="88" y="32" width="15" height="10" fill="#295e78"/><text x="108" y="41">Mitral valve closed</text><rect x="230" y="32" width="15" height="10" fill="#a65a2d"/><text x="250" y="41">Aortic valve open</text>';
  for (const [i, [name, a, b, c]] of [['J', 50, 300, 340], ['K', 70, 320, 400]].entries()) {
    const y = 64 + i * 60;
    s += '<text x="13" y="' + (y + 17) + '">Cycle ' + name + '</text>';
    for (const [j, [f, t]] of [[0, c], [a, b]].entries()) {
      let yy = y + j * 18;
      s += '<rect x="' + x(f) + '" y="' + yy + '" width="' + (x(t) - x(f)) + '" height="12" fill="' + (j ? '#a65a2d' : '#295e78') + '"/><text x="' + (x(f) - 4) + '" text-anchor="end" y="' + (yy + 10) + '">' + f + '</text><text x="' + (x(t) + 4) + '" y="' + (yy + 10) + '">' + t + '</text>';
    }
  }
  s += '<path d="M89 177H397" stroke="#647984"/>';
  for (let t = 0; t <= 400; t += 100) {
    let z = x(t);
    s += '<path d="M' + z + ' 175v5" stroke="#647984"/><text x="' + z + '" y="195" text-anchor="middle">' + t + '</text>';
  }
  return s + '<text x="250" y="214" text-anchor="middle">Time from mitral closure (ms)</text></g></g></svg>';
}

function challenges2953() {
  const colors = ['#234e70', '#a15a32', '#476d4e'],
    names = ['Oral glucose', 'IV glucose', 'IV GIP'],
    rows = [[3, 9, 15, 17], [3, 3, 3, 3], [3, 11, 18, 22]],
    xs = [62, 156, 250, 344],
    y = v => 173 - v * 5.6;
  let c = '';
  [0, 5, 10, 15, 20, 25].forEach(v => c += '<path d="M62 ' + y(v) + 'h282" stroke="#dce1e3"/><text x="53" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>');
  rows.forEach((r, j) => {
    c += '<polyline fill="none" stroke="' + colors[j] + '" stroke-width="2.8" stroke-dasharray="' + ['', '6 3', '2 3'][j] + '" points="' + r.map((v, i) => xs[i] + ',' + y(v)).join(' ') + '"/>';
    r.forEach((v, i) => c += '<circle cx="' + xs[i] + '" cy="' + y(v) + '" r="2.5" fill="' + colors[j] + '"/>');
    let x = [36, 162, 284][j];
    c += '<path d="M' + x + ' 226h18" stroke="' + colors[j] + '" stroke-width="3" stroke-dasharray="' + ['', '6 3', '2 3'][j] + '"/><text x="' + (x + 24) + '" y="230">' + names[j] + '</text>';
  });
  xs.forEach((x, i) => c += '<text x="' + x + '" y="188" text-anchor="middle">' + i * 20 + '</text>');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 410 244" width="410" height="244"><rect width="410" height="244" fill="white"/><g font-family="Arial,sans-serif" fill="#263b43" font-size="12"><text x="201" y="22" text-anchor="middle">Serum cortisol (µg/dL)</text>' + c + '<path d="M62 33v140h282" stroke="#40525b" fill="none"/><text x="205" y="206" text-anchor="middle">Time after stimulus (minutes)</text></g></svg>';
}

function days2964() {
  const x = d => 61 + (d - 1) * 10;
  let s = '<svg xmlns="http://www.w3.org/2000/svg" width="396" height="196" viewBox="0 0 396 196"><rect width="396" height="196" fill="white"/><g font-family="Arial,sans-serif" font-size="11" fill="#263c46"><text x="12" y="18" font-size="15" font-weight="bold">Two patients during 30-day follow-up</text><rect x="62" y="30" width="14" height="13" fill="#295e79"/><text x="80" y="41">In hospital</text><rect x="159" y="30" width="14" height="13" fill="#d8a876"/><text x="178" y="41">At home</text><text x="255" y="41">×  Death</text>';
  function bar(a, b, yy, home) {
    const width = (b - a + 1) * 10;
    return '<rect x="' + x(a) + '" y="' + yy + '" height="24" width="' + width + '" fill="' + (home ? '#d8a876' : '#295e79') + '" stroke="white"/><text x="' + (x(a) + width / 2) + '" y="' + (yy + 16) + '" text-anchor="middle" font-size="10" fill="' + (home ? '#273c44' : 'white') + '">' + a + '–' + b + '</text>';
  }
  s += '<text x="12" y="86">Patient J</text><text x="12" y="126">Patient K</text>' + bar(1, 5, 69, false) + bar(6, 13, 69, true) + bar(14, 17, 69, false) + bar(18, 30, 69, true) + bar(1, 2, 110, false) + bar(3, 9, 110, true);
  s += '<text x="' + (x(10) + 4) + '" y="129" text-anchor="middle" font-size="20">×</text><text x="' + (x(10) + 19) + '" y="127">Day 10</text><path d="M61 148H361" stroke="#536b74"/>';
  [1, 5, 10, 15, 20, 25, 30].forEach(d => s += '<path d="M' + (x(d) + 5) + ' 147v5" stroke="#536b74"/><text x="' + (x(d) + 5) + '" y="165" text-anchor="middle">' + d + '</text>');
  return s + '<text x="210" y="185" text-anchor="middle">Study day</text></g></svg>';
}

function contact2970() {
  const dat = [[121, 95, 64, 39], [122, 120, 118, 118]],
    times = [2, 5, 10, 20],
    x = v => 51 + (v - 2) * 16,
    y = v => 172 - (v - 20) * 1.2;
  let s = '';
  [20, 40, 60, 80, 100, 120].forEach(v => s += '<path d="M51 ' + y(v) + 'h289" stroke="#dce1e4"/><text x="44" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>');
  dat.forEach((r, j) => {
    s += '<polyline points="' + r.map((v, i) => x(times[i]) + ',' + y(v)).join(' ') + '" fill="none" stroke="' + ['#2f607b', '#a8683a'][j] + '" stroke-width="3" stroke-dasharray="' + ['', '6 3'][j] + '"/>';
    r.forEach((v, i) => s += '<circle cx="' + x(times[i]) + '" cy="' + y(v) + '" r="2.5" fill="' + ['#2f607b', '#a8683a'][j] + '"/>');
  });
  times.forEach(v => s += '<text x="' + x(v) + '" y="190" text-anchor="middle">' + v + '</text>');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 402 239" width="402" height="239"><rect width="402" height="239" fill="white"/><g font-family="Arial,sans-serif" fill="#263b46" font-size="12"><text x="201" y="22" text-anchor="middle">Activated partial thromboplastin time (seconds)</text>' + s + '<path d="M51 45v127h289" stroke="#40545e" fill="none"/><text x="202" y="208" text-anchor="middle">Contact preincubation (minutes)</text><path d="M85 226h21" stroke="#2f607b" stroke-width="3"/><text x="112" y="230">Sample P</text><path d="M237 226h21" stroke="#a8683a" stroke-width="3" stroke-dasharray="5 2"/><text x="264" y="230">Sample Q</text></g></svg>';
}
function tendon() {
  let s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 418 215" width="418" height="215"><rect width="418" height="215" fill="white"/><g font-family="Arial,sans-serif" fill="#203e4d"><text x="14" y="20" font-size="15" font-weight="bold">Tendon during reversible loading</text><g font-size="11"><path d="M66 40V170H390" fill="none" stroke="#52616a"/><text x="225" y="204" text-anchor="middle">Tensile strain (%)</text><text transform="translate(17,107) rotate(-90)" text-anchor="middle">Tensile stress (MPa)</text>';
  for (const [y, t] of [[170, '0'], [130, '10'], [90, '20'], [50, '30']]) s += '<path d="M63 ' + y + 'H389" stroke="#d8e1e2"/><text x="57" y="' + (y + 4) + '" text-anchor="end">' + t + '</text>';
  for (const [x, t] of [[66, 0], [144, 1], [222, 2], [300, 3], [378, 4]]) s += '<text x="' + x + '" y="185" text-anchor="middle">' + t + '</text>';
  return s + '<path d="M66 170Q145 169 183 153Q203 145 222 132L372 42" fill="none" stroke="#246282" stroke-width="3"/><path d="M222 47V170" stroke="#88959b" stroke-dasharray="3 4"/><text x="135" y="78" text-anchor="middle">Region I</text><text x="312" y="115" text-anchor="middle">Region II</text></g></g></svg>';
}
function pressure() {
  let s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 450 210" width="450" height="210"><rect width="450" height="210" fill="white"/><g font-family="Arial,sans-serif" fill="#203e4d"><text x="12" y="20" font-size="15" font-weight="bold">Arterial pressure during and after strain</text><g font-size="11"><rect x="119" y="35" width="147" height="124" fill="#ecf2f4"/><text x="192" y="49" text-anchor="middle">Sustained strain</text><text transform="translate(14,104) rotate(-90)" text-anchor="middle">Mean pressure (mm Hg)</text>';
  for (const [y, t] of [[54, 120], [84, 100], [114, 80], [144, 60]]) s += '<path d="M55 ' + y + 'H428" stroke="#d5dcde"/><text x="49" y="' + (y + 4) + '" text-anchor="end">' + t + '</text>';
  s += '<path d="M56 34V159H429" fill="none" stroke="#53656d"/><path d="M56 99H117L126 77Q134 79 140 104Q152 142 167 139Q184 137 205 118Q225 103 264 104L272 137Q278 146 285 120Q298 66 313 58Q324 55 338 80Q350 101 376 100L425 99" fill="none" stroke="#2b6481" stroke-width="3"/><circle cx="316" cy="58" r="3.5" fill="#8f4323"/><text x="326" y="49" font-weight="bold">X</text>';
  for (const [x, t] of [[82, 'Before'], [119, 'Onset'], [266, 'Release'], [386, 'Recovery']]) s += '<text x="' + x + '" y="177" text-anchor="middle">' + t + '</text>';
  return s + '<text x="241" y="197" text-anchor="middle">Time →</text></g></g></svg>';
}

function hormone2991() {
  const dat = [[20, 48, 72, 80], [22, 23, 21, 22]],
    xs = [58, 151, 244, 337],
    y = v => 165 - v * 1.35;
  let s = '';
  [0, 20, 40, 60, 80].forEach(v => s += '<path d="M58 ' + y(v) + 'h279" stroke="#d6dfe2"/><text x="50" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>');
  dat.forEach((r, j) => {
    s += '<polyline points="' + r.map((v, i) => xs[i] + ',' + y(v)).join(' ') + '" fill="none" stroke="' + ['#335e70', '#a46741'][j] + '" stroke-width="3" stroke-dasharray="' + ['', '5 3'][j] + '"/>';
  });
  xs.forEach((x, i) => s += '<text x="' + x + '" y="184" text-anchor="middle">' + i * 2 + '</text>');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 404 237" width="404" height="237"><rect width="404" height="237" fill="white"/><g font-family="Arial,sans-serif" fill="#213b48" font-size="12"><text x="202" y="25" text-anchor="middle">Serum inhibin B (pg/mL)</text>' + s + '<path d="M58 43v122h279" stroke="#40545e" fill="none"/><text x="200" y="202" text-anchor="middle">Weeks of treatment</text><path d="M90 221h22" stroke="#335e70" stroke-width="3"/><text x="117" y="225">Patient X</text><path d="M230 221h22" stroke="#a46741" stroke-width="3" stroke-dasharray="5 3"/><text x="257" y="225">Patient Y</text></g></svg>';
}

function vitamins() {
  let s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 430 190" width="430" height="190"><rect width="430" height="190" fill="white"/><g font-family="Arial,sans-serif" fill="#243942"><text x="12" y="20" font-size="15" font-weight="bold">Vitamin recovery at the infusion outlet</text><g font-size="12"><rect x="118" y="31" width="13" height="11" fill="#286483"/><text x="135" y="41">Covered</text><rect x="219" y="31" width="13" height="11" fill="#a85222"/><text x="235" y="41">Illuminated</text>';
  for (const [i, [label, a, b]] of [['Thiamine', 98, 96], ['Riboflavin', 98, 34], ['Pyridoxine', 97, 94]].entries()) {
    const y = 53 + i * 35;
    s += '<text x="12" y="' + (y + 15) + '">' + label + '</text>';
    for (const [j, v] of [a, b].entries()) {
      const z = y + j * 12;
      s += '<rect x="93" y="' + z + '" width="' + v * 2.63 + '" height="10" fill="' + (j ? '#a85222' : '#286483') + '"/><text x="' + (97 + v * 2.63) + '" y="' + (z + 9) + '" font-size="10">' + v + '%</text>';
    }
  }
  return s + '<text x="212" y="178" text-anchor="middle">Percentage of inlet vitamin recovered</text></g></g></svg>';
}
function crossings() {
  let s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 460 174" width="460" height="174"><rect width="460" height="174" fill="white"/><g font-family="Arial,sans-serif" fill="#223d49"><text x="12" y="21" font-weight="bold" font-size="15">Change in referral category with the new rule</text><rect x="10" y="36" width="438" height="31" fill="#e6eff2"/><g font-size="12"><text x="18" y="56">Outcome at follow-up</text>';
  for (const [x, t] of [[231, 'Moved up'], [312, 'Stayed'], [400, 'Moved down']]) s += '<text text-anchor="middle" x="' + x + '" y="56">' + t + '</text>';
  for (const [i, [t, ...nums]] of [['Developed disease', 22, 71, 7], ['Did not develop disease', 24, 162, 14]].entries()) {
    let y = 91 + 36 * i;
    s += '<text x="18" y="' + y + '">' + t + '</text>';
    nums.forEach((n, j) => s += '<text text-anchor="middle" x="' + [231, 312, 400][j] + '" y="' + y + '">' + n + '</text>');
    s += '<path d="M10 ' + (y + 11) + 'h438" stroke="#c6d3d8"/>';
  }
  return s + '<text x="14" y="160" font-size="11">Counts represent individual patients. Up = newly assigned higher risk.</text></g></g></svg>';
}

function swallowLatencies() {
  const values = [3.4, 3.7, 3.9, 4.1, 5.1, 5.3, 5.55, 5.8, 6.05, 6.35];
  const x = (seconds) => 83 + (seconds - 3) * 75;
  const body = [
    line(x(4.5), 15, x(4.5), 88, { dash: '4 3' }),
    line(x(3), 90, x(6.5), 90),
    text(212, 133, 'Distal latency (s)'),
  ];
  for (const [position, y] of [['Supine', 36], ['Upright', 68]]) {
    body.push(text(64, y + 4, position, { anchor: 'end' }));
    for (const latency of values) body.push(circle(x(latency), y, 3.3, { fill: '#222' }));
  }
  for (const tick of [3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5]) {
    body.push(line(x(tick), 90, x(tick), 95), text(x(tick), 110, String(tick)));
  }
  return doc(362, 144, body);
}

// Distinguish paired series in grayscale. The same rules reach every data
// rectangle and its matching key, including very short bars and stacked counts.
function openAndSolidBars(draw, solidFill, openFill) {
  return () => {
    const styles = '<style>' +
      'rect[fill="' + solidFill + '"]{fill:#425662;stroke:#253540;stroke-width:1}' +
      'rect[fill="' + openFill + '"]{fill:white;stroke:#253540;stroke-width:1.6}' +
      '</style>';
    return draw().replace('<rect', styles + '<rect');
  };
}

function lightTiming3182() {
  const observations = [[-8, -0.2], [-6, -0.7], [-4, -1.8], [-2, -1.1], [0, 0], [2, 1.5], [4, 0.9], [6, 0.4], [8, 0.1]];
  const x = hour => 76 + (hour + 8) * 27;
  const y = shift => 106 - shift * 36;
  const line = (x1, y1, x2, y2, stroke = '#444') => '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + stroke + '"/>';
  const tick = (xx, yy, value) => '<text x="' + xx + '" y="' + yy + '" text-anchor="middle">' + value + '</text>';
  const grid = [-2, -1, 0, 1, 2].map(k => line(76, y(k), 508, y(k), k === 0 ? '#222' : '#ddd') + tick(52, y(k) + 4, k > 0 ? '+' + k : String(k)));
  const ticks = [-8, -6, -4, -2, 0, 2, 4, 6, 8].map(k => line(x(k), 179, x(k), 184) + tick(x(k), 200, k > 0 ? '+' + k : String(k)));
  const path = observations.map(([hour, shift]) => x(hour) + ',' + y(shift)).join(' ');
  const points = observations.map(([hour, shift]) => '<circle cx="' + x(hour) + '" cy="' + y(shift) + '" r="3.7" fill="#222"/>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="550" height="246" viewBox="0 0 550 246"><rect width="550" height="246" fill="white"/><g font-family="Arial,sans-serif" font-size="13" fill="#222">' + grid.join('') + line(76, 34, 76, 179) + line(76, 179, 508, 179) + ticks.join('') + '<polyline points="' + path + '" fill="none" stroke="#222" stroke-width="2"/>' + points + '<text transform="translate(18,110) rotate(-90)" text-anchor="middle">Phase shift (hours)</text>' + tick(292, 225, 'Light pulse relative to body temperature minimum (hours)') + '</g></svg>';
}
function segments3183() {
  const rows = [['Homolog 1', ['A', 'B', 'C', '●', 'D', 'E', 'F']], ['Homolog 2', ['A', 'E', 'D', '●', 'C', 'B', 'F']]];
  const drawings = rows.map(([name, segments], row) => {
    const mid = 40 + 46 * row;
    const cells = segments.map((segment, i) => {
      const xx = 122 + 45 * i;
      if (segment === '●') return '<circle cx="' + (xx + 21) + '" cy="' + mid + '" r="7" fill="#252525"/>';
      return '<rect x="' + xx + '" y="' + (mid - 13) + '" width="42" height="26" fill="white" stroke="#424242"/><text x="' + (xx + 21) + '" y="' + (mid + 5) + '" text-anchor="middle">' + segment + '</text>';
    }).join('');
    return '<text x="13" y="' + (mid + 5) + '">' + name + '</text><path d="M120 ' + mid + ' H435" stroke="#555"/>' + cells;
  });
  return '<svg xmlns="http://www.w3.org/2000/svg" width="468" height="145" viewBox="0 0 468 145"><rect width="468" height="145" fill="white"/><g font-family="Arial,sans-serif" font-size="15" fill="#222">' + drawings.join('') + '<circle cx="157" cy="124" r="6" fill="#252525"/><text x="171" y="129">Centromere</text></g></svg>';
}

function reoxygenationCalciumCourse() {
  const xs = [75, 141, 207, 273, 339, 405];
  const ticks = ['−4', '−2', '0', '2', '4', '6'];
  const timeLabels = xs.map((x, i) => '<path d="M' + x + ' 178v5" stroke="#333"/><text x="' + x + '" y="199" text-anchor="middle">' + ticks[i] + '</text>').join('');
  const yLabels = [[158, '1'], [113, '2'], [68, '3']].map(([y, label]) => '<path d="M68 ' + y + 'h7" stroke="#333"/><text x="61" y="' + (y + 4) + '" text-anchor="end">' + label + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 240" width="440" height="240"><rect width="440" height="240" fill="white"/><g font-family="Arial,sans-serif" font-size="14" fill="#171717"><text x="22" y="118" text-anchor="middle" transform="rotate(-90 22 118)">Cytosolic Ca²⁺ (relative units)</text><text x="240" y="227" text-anchor="middle">Time (min)</text><path d="M75 40v138h334" fill="none" stroke="#333" stroke-width="1.5"/>' + timeLabels + yLabels + '<path d="M207 42v136" stroke="#666" stroke-dasharray="4 4"/><text x="211" y="23" text-anchor="middle">Flow restored</text><path d="M207 27v9m-3-4 3 4 3-4" stroke="#555" fill="none"/><path d="M75 154 C105 153 124 150 142 147 S186 141 207 136 C211 128 214 97 222 62 S234 44 245 65 S264 104 279 117 S309 137 338 144 S384 151 405 153" fill="none" stroke="#191919" stroke-width="2.7" stroke-linecap="round"/></g></svg>';
}

function muscleProteinDoseResponse() {
  const x = [86, 151, 216, 281, 346, 411];
  const xt = x.map((a, i) => '<path d="M' + a + ' 181v5" stroke="#252525"/><text x="' + a + '" y="201" text-anchor="middle">' + [0, 10, 20, 30, 40, 50][i] + '</text>').join('');
  const ys = [[171, '0'], [135, '25'], [99, '50'], [63, '75'], [27, '100']];
  const yt = ys.map(([a, label]) => '<path d="M80 ' + a + 'h6" stroke="#333"/><text x="73" y="' + (a + 4) + '" text-anchor="end">' + label + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 460 245" width="460" height="245"><rect width="460" height="245" fill="#fff"/><g font-family="Arial,sans-serif" font-size="13" fill="#171717"><text x="23" y="104" text-anchor="middle" transform="rotate(-90 23 104)">Change in muscle protein</text><text x="42" y="104" text-anchor="middle" transform="rotate(-90 42 104)">synthesis (relative units)</text><text x="247" y="230" text-anchor="middle">Protein dose (g)</text><path d="M86 22v159h335" fill="none" stroke="#252525" stroke-width="1.4"/>' + xt + yt + '<path d="M86 171L151 93L216 45L281 31L346 31L411 31" fill="none" stroke="#222" stroke-width="2.4"/><path d="M86 171L151 143L216 90L281 45L346 31L411 31" fill="none" stroke="#555" stroke-width="2.4" stroke-dasharray="7 4"/><rect x="285" y="101" width="154" height="51" fill="white"/><path d="M291 112h32" stroke="#222" stroke-width="2.4"/><text x="330" y="116">Younger adults</text><path d="M291 136h32" stroke="#555" stroke-width="2.4" stroke-dasharray="7 4"/><text x="330" y="140">Older adults</text></g></svg>';
}

function solidBreakfastGlucoseProfile() {
  const xs = [0, 1, 2, 3, 4, 5];
  const ys = [50, 100, 150, 200, 250];
  const x = h => 70 + h * 66;
  const y = v => 202 - (v - 50) * 0.82;
  const xTicks = xs.map(h => '<path d="M' + x(h) + ' 202v5"/><text x="' + x(h) + '" y="224" text-anchor="middle">' + h + '</text>').join('');
  const yTicks = ys.map(v => '<path d="M65 ' + y(v) + 'h5"/><text x="59" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
  const points = [[0, 119], [0.3, 110], [0.6, 91], [0.9, 77], [1.2, 72], [1.5, 76], [1.8, 90], [2.1, 117], [2.4, 145], [2.7, 175], [3, 196], [3.3, 214], [3.6, 221], [3.9, 218], [4.2, 208], [4.5, 198], [4.8, 183], [5, 167]].map(([h, v]) => x(h) + ',' + y(v)).join(' ');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 438 260" width="438" height="260"><rect width="438" height="260" fill="#fff"/><g font-family="Arial,sans-serif" font-size="14" fill="#111"><path d="M70 28v174h334" fill="none" stroke="#333" stroke-width="1.4"/><g stroke="#333" stroke-width="1">' + xTicks.replaceAll('<text ', '<text stroke="none" ') + yTicks.replaceAll('<text ', '<text stroke="none" ') + '</g><text x="235" y="250" text-anchor="middle">Time after solid breakfast (hours)</text><text x="18" y="122" text-anchor="middle" transform="rotate(-90 18 122)">Glucose (mg/dL)</text><polyline points="' + points + '" fill="none" stroke="#222" stroke-width="2.6"/></g></svg>';
}

function anklePressures3318() {
  const labels = ['Rest', '1 min', '3 min', '8 min'];
  const right = [1.11, 1.08, 1.10, 1.12],
    left = [1.09, 0.54, 0.79, 1.06];
  const x = i => 92 + 105 * i,
    y = v => 185 - (v - 0.4) * 157;
  const line = (x1, y1, x2, y2, color) => '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + color + '"/>';
  const txt = (a, b, v) => '<text x="' + a + '" y="' + b + '" text-anchor="middle">' + v + '</text>';
  const ticks = [0.4, 0.6, 0.8, 1.0, 1.2].map(v => line(76, y(v), 421, y(v), '#dedede') + txt(55, y(v) + 5, v.toFixed(1))).join('');
  function series(rows, open) {
    return '<polyline points="' + rows.map((v, i) => x(i) + ',' + y(v)).join(' ') + '" fill="none" stroke="#222" stroke-width="2" ' + (open ? 'stroke-dasharray="4 4"' : '') + '/>' + rows.map((v, i) => '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="4.5" stroke="#222" fill="' + (open ? 'white' : '#222') + '"/>').join('');
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="455" height="248" viewBox="0 0 455 248"><rect width="455" height="248" fill="white"/><g font-family="Arial,sans-serif" font-size="14" fill="#222">' + ticks + line(76, y(1.2), 76, 185, '#333') + line(76, 185, 422, 185, '#333') + labels.map((v, i) => txt(x(i), 206, v)).join('') + series(left, false) + series(right, true) + '<text transform="translate(20,126) rotate(-90)" text-anchor="middle">Ankle–brachial index</text>' + txt(256, 231, 'Time after exercise') + '<circle cx="122" cy="29" r="4.5" fill="#222"/><text x="133" y="34">Left leg</text><circle cx="245" cy="29" r="4.5" fill="white" stroke="#222"/><text x="256" y="34">Right leg</text></g></svg>';
}

function respiratoryVentricularPressures() {
  const points = [96, 224, 352, 480, 608];
  const ordinate = v => 118 - v * 4.8;
  const lines = a => a.map((v, i) => points[i] + ',' + ordinate(v)).join(' ');
  const rv = [0, 7, 0, 8, 0],
    lv = [0, -11, 0, -12, 0];
  const ticks = [-15, -10, -5, 0, 5, 10].map(v => '<path d="M85 ' + ordinate(v) + ' H621" stroke="' + (v === 0 ? '#919191' : '#dedede') + '" /><text x="77" y="' + (ordinate(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
  const phases = ['Expiration', 'Inspiration', 'Expiration', 'Inspiration', 'Expiration'].map((v, i) => '<text x="' + points[i] + '" y="215" text-anchor="middle">' + v + '</text>').join('');
  const rvMarkers = rv.map((v, i) => '<circle cx="' + points[i] + '" cy="' + ordinate(v) + '" r="4.5" fill="#202020"/>').join('');
  const lvMarkers = lv.map((v, i) => '<rect x="' + (points[i] - 3.5) + '" y="' + (ordinate(v) - 3.5) + '" width="7" height="7" fill="white" stroke="#5f5f5f" stroke-width="2"/>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="680" height="235" viewBox="0 0 680 235"><rect width="680" height="235" fill="white"/><g fill="#202020" font-family="Arial, sans-serif" font-size="13"><text x="24" y="19">Change in peak systolic pressure from initial expiration (mm Hg)</text><path d="M140 42 h28" stroke="#202020" stroke-width="2.5"/><circle cx="154" cy="42" r="4" fill="#202020"/><text x="174" y="47">Right ventricle</text><path d="M368 42 h30" stroke="#5f5f5f" stroke-width="2.5" stroke-dasharray="6 4"/><rect x="379" y="38.5" width="7" height="7" fill="white" stroke="#5f5f5f" stroke-width="2"/><text x="405" y="47">Left ventricle</text>' + ticks + '<polyline fill="none" stroke="#202020" stroke-width="2.5" points="' + lines(rv) + '"/><polyline fill="none" stroke="#5f5f5f" stroke-width="2.5" stroke-dasharray="6 4" points="' + lines(lv) + '"/>' + rvMarkers + lvMarkers + phases + '</g></svg>';
}

function postBleachThresholds() {
  const x = value => 66 + 9.2 * value;
  const y = value => 36 + (0.3 - value) * 37;
  const ticks = [];
  for (const time of [0, 5, 10, 15, 20, 25, 30, 35]) {
    ticks.push('<path d="M' + x(time) + ' 216v5"/><text x="' + x(time) + '" y="238" text-anchor="middle">' + time + '</text>');
  }
  for (const level of [0, -1, -2, -3, -4]) {
    ticks.push('<path d="M61 ' + y(level) + 'h5"/><text x="55" y="' + (y(level) + 5) + '" text-anchor="end">' + level + '</text>');
  }
  const series = (pairs, dash) => '<polyline fill="none" stroke="#222" stroke-width="2.6" ' + (dash ? 'stroke-dasharray="7 4"' : '') + ' points="' + pairs.map(([t, v]) => x(t) + ',' + y(v)).join(' ') + '"/>';
  const normal = [[0, 0], [1, -.56], [3, -1.12], [5, -1.49], [7, -1.65], [8.5, -1.72], [11, -2.28], [14, -2.95], [17, -3.48], [21, -3.88], [25, -4.09], [30, -4.19], [35, -4.2]];
  const patient = [[0, 0], [1, -.53], [3, -1.1], [5, -1.49], [7, -1.65], [9, -1.7], [12, -1.73], [18, -1.75], [25, -1.76], [35, -1.76]];
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 280" width="448" height="280"><rect width="448" height="280" fill="white"/><g font-family="Arial,sans-serif" font-size="14" fill="#111"><path d="M66 31v185h336" fill="none" stroke="#333" stroke-width="1.3"/><g stroke="#555">' + ticks.join('').replaceAll('<text ', '<text stroke="none" ') + '</g>' + series(normal, false) + series(patient, true) + '<path d="M246 21h26" stroke="#222" stroke-width="2.6"/><text x="278" y="26">Control</text><path d="M334 21h26" stroke="#222" stroke-width="2.6" stroke-dasharray="7 4"/><text x="365" y="26">Patient</text><text x="235" y="263" text-anchor="middle">Minutes in darkness</text><text x="19" y="127" transform="rotate(-90 19 127)" text-anchor="middle">Log detection threshold</text></g></svg>';
}

function growthRates3419() {
  const ages = [-1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2];
  const height = [55, 70, 88, 100, 80, 56, 36, 19],
    mineral = [34, 47, 68, 86, 100, 90, 65, 43];
  const xx = i => 76 + i * 60,
    yy = v => 218 - v * 1.5;
  const line = (a, b, c, d, stroke) => '<line x1="' + a + '" y1="' + b + '" x2="' + c + '" y2="' + d + '" stroke="' + stroke + '"/>';
  const label = (x, y, t) => '<text x="' + x + '" y="' + y + '" text-anchor="middle">' + t + '</text>';
  const grid = [0, 25, 50, 75, 100].map(k => line(72, yy(k), 499, yy(k), '#ddd') + label(51, yy(k) + 4, k)).join('');
  function series(values, open) {
    return '<polyline fill="none" stroke="#222" stroke-width="2" ' + (open ? 'stroke-dasharray="6 4" ' : '') + 'points="' + values.map((v, i) => xx(i) + ',' + yy(v)).join(' ') + '"/>' + values.map((v, i) => '<circle cx="' + xx(i) + '" cy="' + yy(v) + '" r="4" stroke="#222" fill="' + (open ? 'white' : '#222') + '"/>').join('');
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="540" height="287" viewBox="0 0 540 287"><rect width="540" height="287" fill="white"/><g font-family="Arial,sans-serif" font-size="13" fill="#222">' + grid + line(72, 64, 72, 218, '#333') + line(72, 218, 499, 218, '#333') + ages.map((v, i) => label(xx(i), 239, v > 0 ? '+' + v : v)).join('') + series(height, false) + series(mineral, true) + '<circle cx="110" cy="29" r="4" fill="#222"/><text x="120" y="34">Height gain</text><circle cx="248" cy="29" r="4" fill="white" stroke="#222"/><text x="259" y="34">Bone mineral gain</text>' + label(285, 268, 'Years relative to peak height velocity') + '<text transform="translate(18,143) rotate(-90)" text-anchor="middle">Rate (% of its own peak)</text></g></svg>';
}

function conductionAtDifferentRates() {
  const x = [99, 199, 299, 399, 499],
    y = v => 208 - (v - 80) * 2.2;
  const toPoints = a => a.map((v, i) => x[i] + ',' + y(v)).join(' ');
  const treatment = [99, 105, 115, 129, 143],
    baseline = [92, 93, 94, 96, 98];
  const ticks = [80, 100, 120, 140, 160].map(v => '<path d="M80 ' + y(v) + ' H515" stroke="#dedede"/><text x="72" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
  const rates = [60, 80, 100, 120, 140].map((v, i) => '<text x="' + x[i] + '" y="230" text-anchor="middle">' + v + '</text>').join('');
  const markers = (v, filled) => v.map((a, i) => '<circle cx="' + x[i] + '" cy="' + y(a) + '" r="4" fill="' + (filled ? '#252525' : 'white') + '" stroke="#252525" stroke-width="1.5"/>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="610" height="262" viewBox="0 0 610 262"><rect width="610" height="262" fill="white"/><g fill="#222" font-family="Arial, sans-serif" font-size="14"><text x="19" y="18">QRS duration (ms)</text>' + ticks + '<polyline fill="none" stroke="#252525" stroke-width="2.5" points="' + toPoints(treatment) + '"/>' + markers(treatment, true) + '<polyline fill="none" stroke="#555" stroke-width="2.5" stroke-dasharray="6 4" points="' + toPoints(baseline) + '"/>' + markers(baseline, false) + '<text x="510" y="' + (y(143) + 4) + '">On drug</text><text x="510" y="' + (y(98) + 5) + '">Baseline</text>' + rates + '<text x="300" y="252" text-anchor="middle">Atrial pacing rate (beats/min)</text></g></svg>';
}

function quadrantFields3500() {
  function field(x, label) {
    return '<g transform="translate(' + x + ' 91)"><circle r="59" fill="white" stroke="#333" stroke-width="2"/><path d="M0 0 H-59 A59 59 0 0 1 0 -59 Z" fill="#666"/><path d="M-59 0 H59 M0 -59 V59" stroke="#444"/><circle r="3" fill="#111"/><text y="85" text-anchor="middle">' + label + '</text></g>';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="420" height="217" viewBox="0 0 420 217"><rect width="420" height="217" fill="white"/><g font-family="Arial,sans-serif" font-size="15" fill="#222">' + field(112, 'Left eye') + field(308, 'Right eye') + '<rect x="106" y="190" width="15" height="12" fill="#666"/><text x="131" y="201">Stimuli not perceived</text></g></svg>';
}

function ventricularFrequencyResponse() {
  const x = [95, 220, 345, 470],
    y = v => 224 - (v - 60) * 1.51;
  const points = a => a.map((v, i) => x[i] + ',' + y(v)).join(' ');
  const control = [100, 127, 150, 164],
    failing = [100, 95, 87, 78];
  const ticks = [60, 80, 100, 120, 140, 160, 180].map(v => '<path d="M78 ' + y(v) + ' H486" stroke="#dedede"/><text x="72" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
  const rates = ['0.5', '1.0', '1.5', '2.0'].map((v, i) => '<text x="' + x[i] + '" y="245" text-anchor="middle">' + v + '</text>').join('');
  const markers = (a, fill) => a.map((v, i) => '<circle cx="' + x[i] + '" cy="' + y(v) + '" r="4" fill="' + fill + '" stroke="#252525" stroke-width="1.5"/>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="590" height="280" viewBox="0 0 590 280"><rect width="590" height="280" fill="white"/><g fill="#222" font-family="Arial,sans-serif" font-size="14"><text x="18" y="21">Twitch force (% of force at 0.5 Hz)</text>' + ticks + '<polyline fill="none" stroke="#252525" stroke-width="2.5" points="' + points(control) + '"/>' + markers(control, '#252525') + '<polyline fill="none" stroke="#555" stroke-width="2.5" stroke-dasharray="6 4" points="' + points(failing) + '"/>' + markers(failing, 'white') + '<text x="481" y="' + (y(164) + 4) + '">Nonfailing</text><text x="481" y="' + (y(78) + 4) + '">Failing</text>' + rates + '<text x="275" y="269" text-anchor="middle">Stimulation frequency (Hz)</text></g></svg>';
}

function mesentericArches3564() {
  const line = (x, y, u, v) => '<path d="M' + x + ' ' + y + ' L' + u + ' ' + v + '"/>';
  function segment(dx, multiple) {
    const starts = [24, 66, 108, 150];
    let paths = line(12, 28, 159, 28);
    starts.forEach(x => paths += line(x, 28, x, 47));
    const mids = [45, 87, 129];
    mids.forEach(x => paths += '<path d="M' + (x - 21) + ' 47 Q' + (x - 14) + ' 62 ' + x + ' 65 Q' + (x + 14) + ' 62 ' + (x + 21) + ' 47"/>');
    let terminals = mids.map(x => [x, 65]);
    if (multiple) {
      const forks = [24, 45, 66, 87, 108, 129, 150];
      starts.forEach(x => paths += line(x, 47, x, 65));
      const lower = [];
      for (let i = 0; i < forks.length - 1; i++) {
        const x = forks[i] + 10.5;
        lower.push(x);
        paths += '<path d="M' + forks[i] + ' 65 Q' + forks[i] + ' 77 ' + x + ' 82 Q' + forks[i + 1] + ' 77 ' + forks[i + 1] + ' 65"/>';
      }
      terminals = [];
      for (let i = 0; i < lower.length - 1; i++) {
        const x = lower[i] + 10.5;
        paths += '<path d="M' + lower[i] + ' 82 Q' + lower[i] + ' 93 ' + x + ' 99 Q' + lower[i + 1] + ' 93 ' + lower[i + 1] + ' 82"/>';
        terminals.push([x, 99]);
      }
    }
    terminals.forEach(([x, y]) => {
      paths += line(x, y, x, 122);
      paths += line(x, y, x - 11, 122);
    });
    return '<g transform="translate(' + dx + ' 0)"><rect x="11" y="123" width="154" height="15" rx="5" fill="#e1e1e1" stroke="#444"/><g fill="none" stroke="#222" stroke-width="1.8">' + paths + '</g></g>';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="440" height="190" viewBox="0 0 440 190"><rect width="440" height="190" fill="white"/>' + segment(20, false) + segment(240, true) + '<g font-family="Arial,sans-serif" font-size="15" text-anchor="middle"><text x="107" y="163">Segment A</text><text x="327" y="163">Segment B</text></g></svg>';
}

function monitor3767() {
  const weekly = [7, 8, 7.5, 8.5, 10, 9.5, 11, 12, 11.7, 13, 14, 14.8];
  const left = 88,
    bottom = 326,
    width = 525,
    height = 280;
  const x = i => left + i * width / 11,
    y = v => bottom - v * height / 16;
  const values = weekly.map((v, i) => x(i).toFixed(1) + ',' + y(v).toFixed(1)).join(' ');
  let ticks = '';
  for (const v of [0, 4, 8, 12, 16]) {
    ticks += '<path d="M' + (left - 5) + ' ' + y(v) + 'H' + (left + width) + '" stroke="#d1d1d1"/>';
    ticks += '<text x="' + (left - 13) + '" y="' + (y(v) + 5) + '" text-anchor="end">' + v + '</text>';
  }
  for (const i of [0, 2, 4, 6, 8, 11]) {
    ticks += '<path d="M' + x(i) + ' ' + bottom + 'v6" stroke="#333"/>';
    ticks += '<text x="' + x(i) + '" y="' + (bottom + 24) + '" text-anchor="middle">' + (i + 1) + '</text>';
  }
  const points = weekly.map((v, i) => '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="4" fill="#222"/>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 670 398" role="img"><rect width="670" height="398" fill="white"/><g font-family="Arial,sans-serif" font-size="17" fill="#222">' + ticks + '<path d="M88 46V326H613" fill="none" stroke="#222" stroke-width="2"/><polyline points="' + values + '" fill="none" stroke="#222" stroke-width="2.5"/>' + points + '<text x="350" y="386" text-anchor="middle">Calendar week</text><text transform="translate(28 188) rotate(-90)" text-anchor="middle">Mean concentration (µg/m³)</text></g></svg>';
}

function portalInsulinProfiles() {
  const x = t => 93 + 15 * t;
  const y = c => 225 - 1.45 * c;
  const pt = (t, c) => x(t) + ',' + y(c);
  let pulses = 'M' + pt(0, 0);
  for (let t = 0; t < 24; t += 6) {
    pulses += ' L' + pt(t + 1, 0) + ' L' + pt(t + 1, 90) + ' L' + pt(t + 3, 90) + ' L' + pt(t + 3, 0) + ' L' + pt(t + 6, 0);
  }
  const ticks = [0, 6, 12, 18, 24].map(t => '<path d="M' + x(t) + ' 225 v5" stroke="#252525"/><text x="' + x(t) + '" y="247" text-anchor="middle">' + t + '</text>').join('');
  const grid = [0, 30, 60, 90].map(c => '<path d="M93 ' + y(c) + ' H453" stroke="#d0d0d0"/><text x="82" y="' + (y(c) + 5) + '" text-anchor="end">' + c + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="500" height="282" viewBox="0 0 500 282"><rect width="500" height="282" fill="white"/><g font-family="Arial,sans-serif" font-size="14" fill="#252525"><text x="16" y="22">Portal insulin concentration (arbitrary units)</text><path d="M94 52 h34" stroke="#202020" stroke-width="3"/><text x="138" y="57">Protocol A</text><path d="M262 52 h34" stroke="#303030" stroke-width="3" stroke-dasharray="7 4"/><text x="305" y="57">Protocol B</text>' + grid + '<path d="M93 82 V225 H453" fill="none" stroke="#252525" stroke-width="1.5"/><path d="' + pulses + '" fill="none" stroke="#202020" stroke-width="3"/><path d="M93 ' + y(30) + ' H453" fill="none" stroke="#303030" stroke-width="3" stroke-dasharray="7 4"/>' + ticks + '<text x="273" y="270" text-anchor="middle">Time (min)</text></g></svg>';
}

function recovery4053() {
  const x = t => 88 + t * 3;
  const y = v => 334 - (v - 40) * 4.4;
  const labels = [];
  for (const t of [0, 30, 60, 90, 120, 150]) {
    labels.push('<path d="M' + x(t) + ' 334v6"/><text x="' + x(t) + '" y="358" text-anchor="middle">' + t + '</text>');
  }
  for (const v of [40, 60, 80, 100]) {
    labels.push('<path d="M82 ' + y(v) + 'h6"/><text x="75" y="' + (y(v) + 5) + '" text-anchor="end">' + v + '</text>');
  }
  const trace = tau => Array.from({
    length: 151
  }, (_, t) => (t ? 'L' : 'M') + x(t).toFixed(1) + ' ' + y(100 - 55 * Math.exp(-t / tau)).toFixed(1)).join(' ');
  return '<svg viewBox="0 0 600 410" xmlns="http://www.w3.org/2000/svg"><rect width="600" height="410" fill="white"/><g font-family="Arial, sans-serif" font-size="16" fill="#151515"><g stroke="#242424" fill="none" stroke-width="1.6"><path d="M88 57V334H543"/></g><g stroke="#333" stroke-width="0.25">' + labels.join('') + '</g><g fill="none" stroke-width="3.5" stroke="#222"><path d="' + trace(32) + '"/><path stroke-dasharray="9 6" d="' + trace(91) + '"/></g><g font-size="16"><path d="M118 24h40" stroke="#222" stroke-width="3.5"/><text x="166" y="29">Volunteer</text><path d="M305 24h40" stroke="#222" stroke-width="3.5" stroke-dasharray="9 6"/><text x="353" y="29">Patient</text></g><text x="319" y="391" text-anchor="middle">Time after exercise (seconds)</text><text transform="translate(24 195) rotate(-90)" text-anchor="middle">Phosphocreatine (% of baseline)</text></g></svg>';
}

function build4099() {
  const X = d => 370 + d * 2.45;
  const rows = [['Right eye · control', -60, 95, 65], ['Right eye · patient', -60, 65, 106], ['Left eye · control', -95, 60, 168], ['Left eye · patient', -95, 60, 209]];
  const lines = rows.map(([label, lo, hi, y]) => '<text x="13" y="' + (y - 12) + '" font-size="15">' + label + '</text><path stroke="#222" stroke-width="4" d="M' + X(lo) + ' ' + y + 'H' + X(hi) + '"/><g fill="#222"><circle cx="' + X(lo) + '" cy="' + y + '" r="4"/><circle cx="' + X(hi) + '" cy="' + y + '" r="4"/></g>').join('');
  const ticks = [-100, -75, -50, -25, 0, 25, 50, 75, 100].map(t => '<path d="M' + X(t) + ' 250v6" stroke="#222"/><text x="' + X(t) + '" y="274" text-anchor="middle" font-size="13">' + t + '</text>').join('');
  return '<svg viewBox="0 0 655 324" xmlns="http://www.w3.org/2000/svg"><rect width="655" height="324" fill="white"/><g font-family="Arial,sans-serif" fill="#151515"><text x="330" y="23" text-anchor="middle" font-size="16">Range in which moving target is detected</text><path d="M370 35V249" stroke="#999" stroke-dasharray="4 5"/>' + lines + '<path d="M125 250H615" stroke="#222"/>' + ticks + '<text x="370" y="296" text-anchor="middle" font-size="14">Degrees from fixation</text><text x="125" y="315" font-size="13">Patient’s left</text><text x="615" y="315" font-size="13" text-anchor="end">Patient’s right</text></g></svg>';
}

function fiberLength4118() {
  const left = 85,
    right = 620,
    top = 75,
    bottom = 325;
  const x = length => left + (length - 24) * (right - left) / 44;
  const y = force => bottom - force * (bottom - top) / 100;
  const text = (cx, cy, value, anchor = "middle") => '<text x="' + cx + '" y="' + cy + '" text-anchor="' + anchor + '">' + value + '</text>';
  let axes = '';
  for (const force of [0, 25, 50, 75, 100]) {
    axes += '<path d="M' + left + ' ' + y(force) + 'H' + right + '" stroke="#d5d5d5"/>' + text(left - 10, y(force) + 5, force, 'end');
  }
  for (const length of [24, 32, 40, 48, 56, 64]) {
    axes += '<path d="M' + x(length) + ' ' + bottom + 'v5" stroke="#333"/>' + text(x(length), bottom + 24, length);
  }
  function curve(optimum, dash) {
    const points = [];
    for (let length = 24; length <= 68; length += 0.5) {
      const delta = (length / optimum - 1) / 0.43;
      const force = 100 * (1 - delta * delta);
      if (force >= 0) points.push(x(length).toFixed(1) + ',' + y(force).toFixed(1));
    }
    return '<polyline points="' + points.join(' ') + '" fill="none" stroke="#222" stroke-width="3" stroke-dasharray="' + dash + '"/>';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 670 405" role="img"><rect width="670" height="405" fill="white"/><g fill="#222" font-family="Arial,sans-serif" font-size="17">' + axes + '<path d="M85 75V325H620" stroke="#222" stroke-width="2" fill="none"/>' + curve(40, 'none') + curve(50, '9 6') + '<path d="M135 31h36 M342 31h36" stroke="#222" stroke-width="3" fill="none"/><path d="M342 31h36" stroke="white" stroke-width="4"/><path d="M342 31h36" stroke="#222" stroke-width="3" stroke-dasharray="9 6"/>' + text(178, 37, 'Control', 'start') + text(385, 37, 'Lengthened position', 'start') + text(355, 385, 'Fiber length (mm)') + '<text transform="translate(25 200) rotate(-90)" text-anchor="middle">Force (% of control maximum)</text></g></svg>';
}

function build4136() {
  const baseline = 218;
  const scale = 56;
  const ticks = [0, 1, 2, 3].map(value => {
    const y = baseline - value * scale;
    return '<path d="M75 ' + y + 'H520" stroke="#cfcfcf"/><text x="65" y="' + (y + 5) + '" text-anchor="end">' + value + '</text>';
  }).join('');
  const bars = [[142, 0.8, '#fff'], [204, 2.8, '#333'], [348, 1.4, '#fff'], [410, 2.8, '#333']].map(([x, value, fill]) => {
    const height = scale * value;
    return '<rect x="' + x + '" y="' + (baseline - height) + '" width="43" height="' + height + '" fill="' + fill + '" stroke="#222" stroke-width="2"/><text x="' + (x + 21.5) + '" y="' + (baseline - height - 8) + '" text-anchor="middle">' + value.toFixed(1) + '</text>';
  }).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 555 265"><rect width="555" height="265" fill="white"/><g font-family="Arial,sans-serif" font-size="14" fill="#171717"><rect x="130" y="6" width="14" height="14" fill="#fff" stroke="#222" stroke-width="2"/><text x="151" y="18">At rest</text><rect x="251" y="6" width="14" height="14" fill="#333"/><text x="273" y="18">Maximal vasodilation</text>' + ticks + '<path d="M75 40V218H520" fill="none" stroke="#222" stroke-width="2"/>' + bars + '<text x="194" y="245" text-anchor="middle">Visit 1</text><text x="400" y="245" text-anchor="middle">Visit 2</text><text transform="translate(25 137) rotate(-90)" text-anchor="middle">Myocardial flow (mL/min/g)</text></g></svg>';
}

function mitral4138() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 570 390" role="img"><rect width="570" height="390" fill="white"/><g stroke="#292929" stroke-linejoin="round" stroke-linecap="round"><path d="M122 145 C74 93 134 35 232 36 C321 29 391 66 386 145" fill="#f5f5f5" stroke-width="5"/><path d="M121 145 C102 190 102 236 145 289 Q217 381 284 350 C336 330 381 230 387 145" fill="#fafafa" stroke-width="6"/><path d="M122 145 Q166 153 219 211 Q162 174 121 156 Z M387 145 Q344 154 272 209 Q350 174 388 154 Z" fill="#9a9a9a" stroke-width="3"/><path d="M219 211 L232 272 M191 185 L228 270 M161 171 L224 271 M272 209 L237 271 M304 187 L241 272 M348 170 L244 273" stroke-width="2.6" fill="none"/><path d="M176 322 Q205 303 217 280 Q232 251 244 272 Q253 291 249 309 L251 353 Q207 351 176 322 Z" fill="#a6a6a6" stroke-width="3"/><path d="M377 100 H424 M365 230 H423" fill="none" stroke-width="1.6"/></g><g font-family="Arial,sans-serif" fill="#222" font-size="17"><text x="430" y="106">Left atrium</text><text x="430" y="235">Left ventricle</text></g></svg>`;
}

function build4178() {
  const x = s => 190 + s;
  const readings = [[164, 73, 'Soon after protamine', 'Standard'], [310, 132, '3 hours later', 'Standard'], [161, 184, '3 hours later', 'With heparinase']];
  const markers = readings.map(([s, y, time, channel]) => '<text x="12" y="' + (y - 4) + '">' + time + '</text><text x="12" y="' + (y + 12) + '" font-size="12">' + channel + '</text><path d="M190 ' + y + 'H550" stroke="#c7c7c7" stroke-dasharray="3 4"/><circle cx="' + x(s) + '" cy="' + y + '" r="5" fill="#222"/><text x="' + x(s) + '" y="' + (y - 10) + '" text-anchor="middle">' + s + '</text>').join('');
  const ticks = [0, 60, 120, 180, 240, 300, 360].map(t => '<path d="M' + x(t) + ' 208v5" stroke="#222"/><text x="' + x(t) + '" y="229" text-anchor="middle" font-size="12">' + t + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 590 266"><rect width="590" height="266" fill="white"/><g font-family="Arial,sans-serif" fill="#191919" font-size="14"><text x="12" y="28" font-weight="bold">Sample and assay channel</text><text x="366" y="28" text-anchor="middle" font-weight="bold">Time to clot initiation</text>' + markers + '<path d="M190 208H550" stroke="#222"/>' + ticks + '<text x="370" y="252" text-anchor="middle">Seconds</text></g></svg>';
}

function cortical4203() {
  const X = t => 105 + (t + 80) * 4.3;
  const path = (points, base) => points.map(([t, v], i) => (i ? 'L' : 'M') + X(t).toFixed(1) + ',' + (base - v).toFixed(1)).join(' ');
  const eeg = [[-80, 0], [-70, -1], [-57, 1], [-48, -1], [-34, 0], [-24, 1], [-21, 0], [-18, 18], [-16, 25], [-14, 1], [-11, -9], [-7, -4], [-2, -1], [8, 1], [18, -1], [34, 0], [40, 1]];
  const emg = [[-80, 0], [-60, 0], [-40, 0], [-20, 0], [-4, 0], [0, 0], [1, 10], [2, -15], [3, 13], [4, -18], [5, 22], [6, -13], [7, 11], [8, -8], [9, 9], [10, -6], [11, 3], [12, -1], [13, 0], [25, 0], [40, 0]];
  const ticks = [-80, -60, -40, -20, 0, 20, 40].map(t => '<path d="M' + X(t) + ' 238v5" stroke="#222"/><text x="' + X(t) + '" y="264" text-anchor="middle">' + t + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 670 320" role="img"><rect width="670" height="320" fill="white"/><g font-family="Arial,sans-serif" font-size="17" fill="#222"><text x="18" y="88">EEG</text><text x="18" y="185">EMG</text><path d="M' + X(0) + ' 43V228" stroke="#888" stroke-dasharray="4 5"/><g fill="none" stroke="#222" stroke-width="2"><path d="' + path(eeg, 85) + '"/><path d="' + path(emg, 181) + '"/><path d="M105 238H621"/></g>' + ticks + '<text x="355" y="301" text-anchor="middle">Time relative to onset of muscle activity (ms)</text></g></svg>';
}

function build4250() {
  const x = seconds => 140 + seconds * 2.10;
  const bars = [[75, 15, '#fff'], [103, 75, '#333'], [160, 15, '#fff'], [188, 180, '#333']].map(([y, value, fill]) => '<rect x="140" y="' + y + '" width="' + (x(value) - 140) + '" height="19" fill="' + fill + '" stroke="#222" stroke-width="2"/><text x="' + (x(value) + 7) + '" y="' + (y + 15) + '">' + value + '</text>').join('');
  const ticks = [0, 30, 60, 90, 120, 150, 180].map(v => '<path d="M' + x(v) + ' 222v6" stroke="#222"/><text x="' + x(v) + '" y="245" text-anchor="middle">' + v + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 565 285"><rect width="565" height="285" fill="#fff"/><g font-family="Arial,sans-serif" font-size="14" fill="#111"><rect x="105" y="15" width="15" height="15" fill="#fff" stroke="#222" stroke-width="2"/><text x="128" y="28">Bulk liquid cleared</text><rect x="310" y="15" width="15" height="15" fill="#333"/><text x="334" y="28">Surface pH recovered</text><text x="123" y="102" text-anchor="end">Usual saliva</text><text x="123" y="187" text-anchor="end">Reduced saliva</text><path d="M140 55V222H528" fill="none" stroke="#222" stroke-width="2"/>' + bars + ticks + '<text x="332" y="272" text-anchor="middle">Time after reflux (seconds)</text></g></svg>';
}

function build4294() {
  const values = [[2, 26], [5, 14], [10, 6], [20, 4], [50, 3], [100, 3]];
  const yy = value => 220 - value * 6;
  const points = values.map(([x, y], i) => '<circle cx="' + (88 + 72 * i) + '" cy="' + yy(y) + '" r="5" fill="#1c1c1c"/><text text-anchor="middle" x="' + (88 + 72 * i) + '" y="' + (yy(y) - 11) + '">' + y + '</text><text text-anchor="middle" x="' + (88 + 72 * i) + '" y="240">' + x + '</text>').join('');
  const ticks = [0, 5, 10, 15, 20, 25, 30].map(y => '<path d="M60 ' + yy(y) + 'H478" stroke="#ddd"/><text x="50" y="' + (yy(y) + 5) + '" text-anchor="end">' + y + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 510 285"><rect width="510" height="285" fill="white"/><g font-family="Arial,sans-serif" font-size="14" fill="#111">' + ticks + '<path d="M60 36V220H478" fill="none" stroke="#222" stroke-width="2"/>' + points + '<text transform="translate(19 128) rotate(-90)" text-anchor="middle">Fecal fat (g/day)</text><text x="267" y="269" text-anchor="middle">Visit by stimulated lipase output (% of reference)</text></g></svg>';
}

function build4344() {
  const x = t => 77 + 60 * t;
  const y = v => 220 - 1.72 * v;
  const sets = [[100, 80, 66, 52], [100, 50, 26, 13]];
  const curves = sets.map((v, k) => {
    const p = v.map((h, i) => [x(i * 2), y(h)]);
    return '<polyline fill="none" stroke="#222" stroke-width="2.5" ' + (k ? 'stroke-dasharray="8 5"' : '') + ' points="' + p.map(a => a.join(',')).join(' ') + '"/>' + p.map(([xx, yy], j) => k ? '<rect x="' + (xx - 3.5) + '" y="' + (yy - 3.5) + '" width="7" height="7" fill="#222"/>' : '<circle cx="' + xx + '" cy="' + yy + '" r="4" fill="#fff" stroke="#222" stroke-width="2"/>').join('') + '<text x="449" y="' + (y(v[3]) + 5) + '">' + v[3] + '%</text>';
  }).join('');
  const yt = [0, 25, 50, 75, 100].map(v => '<path d="M77 ' + y(v) + 'H441" stroke="#ddd"/><text x="66" y="' + (y(v) + 5) + '" text-anchor="end">' + v + '</text>').join('');
  const xt = [0, 2, 4, 6].map(t => '<text x="' + x(t) + '" y="241" text-anchor="middle">' + t + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 505 280"><rect width="505" height="280" fill="white"/><g font-family="Arial,sans-serif" font-size="14" fill="#111"><path d="M118 19h30 M278 19h30" stroke="#222" stroke-width="2"/><circle cx="133" cy="19" r="4" fill="white" stroke="#222"/><rect x="290" y="16" width="7" height="7"/><text x="156" y="24">Sample 1</text><text x="315" y="24">Sample 2</text>' + yt + '<path d="M77 43V220H441" fill="none" stroke="#222" stroke-width="2"/>' + curves + xt + '<text x="257" y="266" text-anchor="middle">Time (minutes)</text><text transform="translate(22 140) rotate(-90)" text-anchor="middle">Initial binding remaining (%)</text></g></svg>';
}

function sensing4359() {
  const x = t => 169 + 184 * t;
  const event = (t, y, h) => '<path d="M' + x(t).toFixed(1) + ' ' + (y - h) + 'v' + 2 * h + '" stroke="#161616" stroke-width="2"/>';
  const noise = Array.from({
    length: 13
  }, (_, i) => event(.70 + i * .058333, 69, 8)).join('');
  const pacing = [0, 2.4].map(t => event(t, 123, 10)).join('');
  const qrs = [0, 2.4].map(t => event(t, 177, 10)).join('');
  const ticks = [0, .5, 1, 1.5, 2, 2.5].map(t => '<path d="M' + x(t) + ' 213v5" stroke="#191919"/><text x="' + x(t) + '" y="237" text-anchor="middle">' + t.toFixed(1) + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 290" role="img"><rect width="680" height="290" fill="white"/><g fill="#1a1a1a" font-size="17" font-family="Arial,sans-serif"><text x="12" y="37" font-weight="bold">Event markers</text><text x="12" y="74">Device sensed</text><text x="12" y="128">Device paced</text><text x="12" y="182">External QRS</text><path d="M163 69H639 M163 123H639 M163 177H639" stroke="#999"/>' + noise + pacing + qrs + '<path d="M169 213H629" stroke="#222"/>' + ticks + '<text x="398" y="272" text-anchor="middle">Time (seconds)</text></g></svg>';
}

function build4410() {
  const left = 77,
    right = 480,
    top = 47,
    bottom = 220;
  const x = t => left + t * (right - left) / 430;
  const y = s => top - s * (bottom - top) / 18;
  const values = [[0, 0], [65, -1], [120, -3], [190, -6], [250, -9], [280, -12], [315, -15], [340, -14], [370, -10], [405, -5], [430, -2]];
  const grid = [0, -3, -6, -9, -12, -15, -18].map(v => '<path d="M' + left + ' ' + y(v) + 'H' + right + '" stroke="#ddd"/><text x="65" y="' + (y(v) + 5) + '" text-anchor="end">' + v + '</text>').join('');
  const ticks = [0, 100, 200, 300, 400].map(t => '<text x="' + x(t) + '" y="242" text-anchor="middle">' + t + '</text>').join('');
  const dots = [values[4], values[6]].map(([t, s]) => '<circle cx="' + x(t) + '" cy="' + y(s) + '" r="4" fill="#222"/>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 530 280"><rect width="530" height="280" fill="white"/><g font-family="Arial,sans-serif" font-size="14" fill="#222">' + grid + ticks + '<path d="M77 47V220H480" fill="none" stroke="#222" stroke-width="2"/><path d="M' + x(250) + ' 36V220" stroke="#555" stroke-dasharray="5 4"/><text x="' + x(250) + '" y="26" text-anchor="middle">Aortic valve closure</text><polyline fill="none" stroke="#111" stroke-width="3" stroke-linejoin="round" points="' + values.map(([t, s]) => x(t) + ',' + y(s)).join(' ') + '"/>' + dots + '<text x="281" y="266" text-anchor="middle">Time from onset of systole (ms)</text><text transform="translate(19 137) rotate(-90)" text-anchor="middle">Regional strain (%)</text></g></svg>';
}

function latency4418() {
  const x = t => 92 + (t + 50) * 6,
    y = n => 237 - n * 3.7;
  let ticks = '',
    bars = '';
  for (let n = 0; n <= 50; n += 10) ticks += '<path d="M86 ' + y(n) + 'h6" stroke="#222"/><text x="78" y="' + (y(n) + 5) + '" text-anchor="end">' + n + '</text>';
  for (const t of [-50, -40, -30, -20, -10, 0, 10]) ticks += '<path d="M' + x(t) + ' 237v5" stroke="#222"/><text x="' + x(t) + '" y="262" text-anchor="middle">' + t + '</text>';
  for (const [t, n] of [[-45, 2], [-35, 14], [-25, 48], [-15, 13], [-5, 2], [5, 1]]) bars += '<rect x="' + (x(t) - 24) + '" y="' + y(n) + '" width="48" height="' + n * 3.7 + '" stroke="#222" fill="#999"/>';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 570 308"><rect width="570" height="308" fill="white"/><g fill="#191919" font-family="Arial,sans-serif" font-size="17"><path d="M92 39V237H475" stroke="#222" fill="none"/>' + ticks + bars + '<path d="M' + x(0) + ' 43V237" stroke="#555" stroke-dasharray="5 4"/><text x="281" y="293" text-anchor="middle">Cortical discharge relative to EMG pause onset (ms)</text><text x="28" y="144" transform="rotate(-90 28 144)" text-anchor="middle">Number of events</text></g></svg>';
}

function effect4442() {
  const x = t => 132 + (t + 20) * 17,
    y1 = 80,
    y2 = 149;
  const ci = (lo, mid, hi, y) => '<path d="M' + x(lo) + ' ' + y + 'H' + x(hi) + ' M' + x(lo) + ' ' + (y - 6) + 'v12 M' + x(hi) + ' ' + (y - 6) + 'v12" fill="none" stroke="#222" stroke-width="2.6"/><rect x="' + (x(mid) - 5) + '" y="' + (y - 5) + '" width="10" height="10" fill="#222"/>';
  const ticks = [-20, -15, -10, -5, 0, 5, 10].map(t => '<path d="M' + x(t) + ' 196v6" stroke="#222"/><text x="' + x(t) + '" y="225" text-anchor="middle">' + (t < 0 ? '−' + Math.abs(t) : t) + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 664 285" role="img"><rect width="664" height="285" fill="#fff"/><g fill="#222" font-family="Arial,sans-serif" font-size="17"><text x="15" y="85">Younger group</text><text x="15" y="154">Older group</text><path d="M' + x(0) + ' 38V190" stroke="#888" stroke-dasharray="5 4"/>' + ci(-12, -8, -4, y1) + ci(-17, -7, 3, y2) + '<path d="M132 196H642" stroke="#222"/>' + ticks + '<text x="371" y="258" text-anchor="middle">Treatment − control risk difference (percentage points)</text></g></svg>';
}

function build4453() {
  const x = t => 100 + t * 32;
  const groups = [[3, 7, 10], [6, 11], [], [], [3], [6], [], []];
  const lines = groups.map((events, i) => {
    const y = 46 + i * 27 + (i >= 4 ? 11 : 0);
    return '<text x="83" y="' + (y + 4) + '" text-anchor="end">' + (i < 4 ? 'A' : 'B') + (i % 4 + 1) + '</text><path d="M100 ' + y + 'H484" stroke="#a5a5a5"/>' + events.map(t => '<circle cx="' + x(t) + '" cy="' + y + '" r="4.5" fill="#202020"/>').join('');
  }).join('');
  const ticks = [0, 3, 6, 9, 12].map(t => '<text x="' + x(t) + '" y="284" text-anchor="middle">' + t + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 550 320"><rect width="550" height="320" fill="white"/><g font-size="14" fill="#151515" font-family="Arial,sans-serif"><text x="83" y="22" text-anchor="end">Patient</text><circle cx="298" cy="18" r="4.5"/><text x="310" y="23">Hospital admission</text>' + lines + '<path d="M100 260H484" stroke="#333" stroke-width="1.5"/>' + ticks + '<text x="292" y="307" text-anchor="middle">Months after randomization</text></g></svg>';
}

function pedigree4462() {
  const sq = (x, y, on) => '<rect x="' + (x - 12) + '" y="' + (y - 12) + '" width="24" height="24" fill="' + (on ? '#252525' : 'white') + '" stroke="#202020" stroke-width="2"/>';
  const ci = (x, y, on) => '<circle cx="' + x + '" cy="' + y + '" r="12" fill="' + (on ? '#252525' : 'white') + '" stroke="#202020" stroke-width="2"/>';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 638 335" role="img"><rect width="638" height="335" fill="white"/><g font-family="Arial,sans-serif" font-size="17" fill="#222"><text x="26" y="53">I</text><text x="26" y="154">II</text><text x="26" y="247">III</text><g fill="none" stroke="#242424" stroke-width="2"><path d="M244 47H352 M298 47V95 M165 95H423 M165 95V148 M294 95V148 M423 95V148 M423 148H518 M470.5 148V193 M402 193H535 M402 193V241 M535 193V241"/></g>' + sq(244, 47, true) + ci(352, 47, false) + sq(165, 148, false) + sq(294, 148, false) + ci(423, 148, false) + sq(518, 148, false) + sq(402, 241, true) + sq(535, 241, true) + '<text x="243" y="77" text-anchor="middle">1</text><text x="351" y="77" text-anchor="middle">2</text><text x="165" y="177" text-anchor="middle">1</text><text x="294" y="177" text-anchor="middle">2</text><text x="423" y="177" text-anchor="middle">3</text><text x="518" y="177" text-anchor="middle">4</text><text x="401" y="271" text-anchor="middle">1</text><text x="535" y="271" text-anchor="middle">2</text>' + sq(58, 306, true) + '<text x="80" y="312">Persistent microcytosis with increased iron stores</text></g></svg>';
}

function localSkinDose4493() {
  const parts = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 630 335" width="630" height="335">', '<rect width="630" height="335" fill="white"/>', '<g font-family="Arial, sans-serif" fill="#202020" font-size="15">', '<text x="64" y="24">Absorbed dose at skin (Gy)</text>'];
  const colors = ['#454545', '#bcbcbc'];
  for (const [index, x, label] of [[0, 320, 'First procedure'], [1, 468, 'Second procedure']]) {
    parts.push('<rect x="' + x + '" y="12" width="14" height="14" fill="' + colors[index] + '" stroke="#303030"/>');
    parts.push('<text x="' + (x + 21) + '" y="25">' + label + '</text>');
  }
  for (let level = 0; level <= 4; level++) {
    const y = 272 - 53 * level;
    parts.push('<line x1="57" x2="605" y1="' + y + '" y2="' + y + '" stroke="#d0d0d0"/>');
    parts.push('<text x="48" y="' + (y + 5) + '" text-anchor="end">' + level + '</text>');
  }
  const exposures = [[3.1, 0.3], [1, 2], [2.3, 2.2], [0.4, 3.4]];
  exposures.forEach((pair, region) => {
    const center = 130 + 133 * region;
    pair.forEach((dose, procedure) => {
      const x = center + [-34, 2][procedure];
      const height = 53 * dose;
      const y = 272 - height;
      parts.push('<rect x="' + x + '" y="' + y.toFixed(1) + '" width="31" height="' + height.toFixed(1) + '" fill="' + colors[procedure] + '" stroke="#303030"/>');
      parts.push('<text x="' + (x + 15.5) + '" y="' + (y - 6).toFixed(1) + '" text-anchor="middle">' + dose.toFixed(1) + '</text>');
    });
    parts.push('<text x="' + center + '" y="298" text-anchor="middle">' + 'ABCD'[region] + '</text>');
  });
  parts.push('<text x="330" y="325" text-anchor="middle">Skin region</text>', '</g></svg>');
  return parts.join('\n') + '\n';
}

function water4521() {
  const x = d => 100 + (d - 1) * 104,
    y = v => 213 - 5.5 * v;
  let grid = '<path d="M100 31V213H543" fill="none" stroke="#222"/>';
  for (const n of [0, 10, 20, 30]) grid += '<text x="82" y="' + (y(n) + 6) + '" text-anchor="end">' + n + '</text><path d="M95 ' + y(n) + 'h5" stroke="#111"/>';
  for (const d of [1, 2, 3, 4, 5]) grid += '<text x="' + x(d) + '" y="238" text-anchor="middle">' + d + '</text><path d="M' + x(d) + ' 213v6" stroke="#111"/>';
  const pts = [10, 12, 19, 24, 27].map((v, i) => [x(i + 1), y(v)]),
    curve = '<polyline points="' + pts.map(p => p.join(',')).join(' ') + '" fill="none" stroke="#111" stroke-width="2.6"/>' + pts.map(p => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4.5"/>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 660 287"><rect width="660" height="287" fill="#fff"/><g font-family="Arial,sans-serif" font-size="17" fill="#111">' + grid + curve + '<path d="M100 ' + y(30) + 'H530" stroke="#555" stroke-dasharray="7 4"/><text x="535" y="' + (y(30) + 5) + '">Intake</text><text x="535" y="' + (y(27) + 22) + '">Urine output</text><text x="315" y="272" text-anchor="middle">Day of infusion</text><text x="32" y="132" transform="rotate(-90 32 132)" text-anchor="middle">Volume (mL/day)</text></g></svg>';
}

function gastricActivation4569() {
  const parts = ['<svg viewBox="0 0 685 292" xmlns="http://www.w3.org/2000/svg" width="685" height="292">', '<rect width="685" height="292" fill="white"/>', '<g font-family="Arial, sans-serif" fill="#202124" font-size="16">'];
  const xAt = time => 127 + 10 * time;
  for (let time = 0; time <= 50; time += 5) {
    const x = xAt(time);
    parts.push('<line x1="' + x + '" x2="' + x + '" y1="36" y2="219" stroke="#dedede"/>');
    parts.push('<text x="' + x + '" y="244" text-anchor="middle">' + time + '</text>');
  }
  const sites = [['Proximal', 8], ['Middle', 5], ['Distal', 2]];
  sites.forEach(([site, initial], index) => {
    const y = 62 + 65 * index;
    parts.push('<text x="109" y="' + (y + 5) + '" text-anchor="end">' + site + '</text>');
    parts.push('<line x1="127" x2="627" y1="' + y + '" y2="' + y + '" stroke="#949494"/>');
    for (const time of [initial, initial + 20, initial + 40]) {
      const x = xAt(time);
      parts.push('<circle cx="' + x + '" cy="' + y + '" r="6.5" fill="#202124"/>');
      parts.push('<text x="' + x + '" y="' + (y - 11) + '" font-size="13" text-anchor="middle">' + time + '</text>');
    }
  });
  parts.push('<text x="377" y="278" text-anchor="middle">Time from start of recording (s)</text>', '</g></svg>');
  return parts.join('\n') + '\n';
}

function build4578() {
  const x = p => 74 + p * 4.6;
  const y = f => 211 - f * 24;
  const xTicks = [0, 20, 40, 60, 80].map(p => '<path d="M' + x(p) + ' 211v5" stroke="#222"/><text x="' + x(p) + '" y="236" text-anchor="middle">' + p + '</text>').join('');
  const yTicks = [0, 2, 4, 6].map(f => '<path d="M74 ' + y(f) + 'H466" stroke="#ddd"/><text x="60" y="' + (y(f) + 5) + '" text-anchor="end">' + f + '</text>').join('');
  const lines = [[20, 6, 'A', false], [40, 4, 'B', true]].map(([start, end, name, dash]) => {
    const dots = Array.from({
      length: (80 - start) / 20 + 1
    }, (_, i) => '<circle cx="' + x(start + 20 * i) + '" cy="' + y(i * 2) + '" r="3.8" fill="#222"/>').join('');
    return '<path d="M' + x(start) + ' 211L' + x(80) + ' ' + y(end) + '" fill="none" stroke="#222" stroke-width="2.7" ' + (dash ? 'stroke-dasharray="7 4"' : '') + '/>' + dots + '<text x="' + (x(80) + 12) + '" y="' + (y(end) + 4) + '">' + name + '</text>';
  }).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 280"><rect width="500" height="280" fill="white"/><g font-family="Arial,sans-serif" font-size="15" fill="#222">' + yTicks + xTicks + '<path d="M74 44V211H466" fill="none" stroke="#222" stroke-width="2"/>' + lines + '<text x="265" y="264" text-anchor="middle">Arterial inflow pressure (mm Hg)</text><text transform="translate(21 134) rotate(-90)" text-anchor="middle">Blood flow (mL/min)</text></g></svg>';
}

function right4604() {
  const x = t => 72 + 450 * t,
    y = n => 218 - 5.1 * n;
  function line(points, attrs) {
    return '<polyline points="' + points.map(p => x(p[0]) + ',' + y(p[1])).join(' ') + '" fill="none" stroke="#222" stroke-width="2.7" ' + attrs + '/>';
  }
  const rv = [[0, 6], [.035, 19], [.08, 26], [.14, 29], [.23, 27], [.29, 23], [.34, 12], [.37, 4], [.42, 3], [.5, 3.3], [.7, 4], [.84, 4.5], [.95, 6], [1, 6]],
    ra = [[0, 15], [.035, 12], [.08, 11], [.18, 11.4], [.28, 12.4], [.36, 13.5], [.42, 12], [.62, 12], [.81, 12.6], [.92, 15.4], [1, 15]];
  let ticks = '';
  for (let n = 0; n <= 30; n += 5) ticks += '<path d="M67 ' + y(n) + 'h5" stroke="#222"/><text x="59" y="' + (y(n) + 6) + '" text-anchor="end">' + n + '</text>';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 292"><rect width="700" height="292" fill="white"/><g font-family="Arial,sans-serif" font-size="17" fill="#171717"><path d="M72 47V218H526" stroke="#222" fill="none"/>' + ticks + '<path d="M239 45V218" stroke="#aaa" stroke-dasharray="3 4"/><text x="152" y="37" text-anchor="middle">Ventricular systole</text><text x="380" y="37" text-anchor="middle">Diastole</text>' + line(rv, '') + line(ra, 'stroke-dasharray="8 4"') + '<path d="M535 106h28" stroke="#222" stroke-width="2.7" stroke-dasharray="8 4"/><text x="570" y="111">Right atrium</text><path d="M535 138h28" stroke="#222" stroke-width="2.7"/><text x="570" y="143">Right ventricle</text><text x="298" y="256" text-anchor="middle">Time within one cardiac cycle</text><text x="19" y="138" text-anchor="middle" transform="rotate(-90 19 138)">Pressure (mm Hg)</text></g></svg>';
}

function build4612() {
  const left = 115,
    right = 452,
    x = t => left + (right - left) * t / 300;
  const t = [0, 63, 70, 87, 104, 119, 132, 151, 167, 183, 198, 218, 238, 245, 300];
  const h = [0, 0, 0, 6, -4, 3, -5, 6, -2, 4, -3, 5, -2, 0, 0];
  const v = [0, 0, 0, -3, 5, -2, 4, -5, 2, -3, 5, -1, 3, 0, 0];
  const trace = (value, center, label) => '<line x1="' + left + '" x2="' + right + '" y1="' + center + '" y2="' + center + '" stroke="#ccc"/><text x="99" y="' + (center + 5) + '" text-anchor="end">' + label + '</text><polyline fill="none" stroke="#222" stroke-width="2.6" points="' + value.map((a, i) => x(t[i]) + ',' + (center - 4 * a)).join(' ') + '"/>';
  const ticks = [0, 50, 100, 150, 200, 250, 300].map(t => '<path d="M' + x(t) + ' 193v4" stroke="#222"/><text x="' + x(t) + '" y="214" text-anchor="middle">' + t + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 490 249"><rect width="490" height="249" fill="white"/><g font-family="Arial,sans-serif" font-size="14" fill="#222"><text x="115" y="22">Eye position</text>' + trace(h, 71, 'Horizontal') + trace(v, 146, 'Vertical') + '<path d="M115 193H452" fill="none" stroke="#222"/>' + ticks + '<text x="285" y="238" text-anchor="middle">Time (ms)</text><path d="M464 134v20m-3 -20h6m-6 20h6" fill="none" stroke="#333"/><text x="463" y="124" text-anchor="middle">5°</text></g></svg>';
}

function doseCycle4665() {
  const x = time => 61 + time * 3.2;
  const y = (level, base) => base - level * 43;
  const levels = [[0, 1, 2, 1.5, 1, 0.5, 0.2, 0.1], [0, 0.2, 0.5, 1, 2, 1.7, 1.4, 1]];
  const parts = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 566 398"><rect width="566" height="398" fill="white"/><g font-family="Arial,sans-serif" font-size="14" fill="#161616">', '<text x="48" y="21">Plasma levodopa (µg/mL)</text>'];
  levels.forEach((values, panel) => {
    const base = panel === 0 ? 153 : 310;
    parts.push('<text x="62" y="' + (base - 102) + '" font-weight="bold">Day ' + (panel + 1) + '</text>');
    for (const level of [0, 0.5, 1, 1.5, 2]) {
      const v = y(level, base);
      parts.push('<path d="M57 ' + v + 'H512" fill="none" stroke="#ddd"/><text x="49" y="' + (v + 5) + '" text-anchor="end">' + level.toFixed(1) + '</text>');
    }
    parts.push('<path d="M61 ' + (base - 91) + 'V' + base + 'H513" fill="none" stroke="#222"/>');
    const points = values.map((value, index) => x(index * 20) + ',' + y(value, base)).join(' ');
    parts.push('<polyline points="' + points + '" fill="none" stroke="#353535" stroke-width="2"/>');
    values.forEach((value, index) => {
      const t = index * 20,
        cx = x(t),
        cy = y(value, base);
      parts.push('<path d="M' + cx + ' ' + base + 'v5" stroke="#222"/><text x="' + cx + '" y="' + (base + 22) + '" text-anchor="middle">' + t + '</text>');
      if (panel === 0 && (index === 1 || index === 4)) {
        parts.push('<path d="M' + cx + ' ' + (cy - 6) + 'l6 6 -6 6 -6 -6z" fill="#111"/>');
      } else {
        parts.push('<circle cx="' + cx + '" cy="' + cy + '" r="3.2" fill="white" stroke="#222" stroke-width="1.7"/>');
      }
    });
  });
  parts.push('<text x="286" y="357" text-anchor="middle">Time after dose (minutes)</text>', '<path d="M120 374l6 6 -6 6 -6 -6z" fill="#111"/><text x="136" y="385">Involuntary leg movements observed</text>', '</g></svg>');
  return parts.join('\n') + '\n';
}

function uptake4686() {
  const x = v => 75 + (v - 3) * 36,
    y = v => 229 - v * 52,
    marks = [[4, 1.52], [5.5, 2.09], [7, 2.67], [8, 2.98], [9, 3.0], [12, 3.0], [15, 3.0]];
  const curve = '<polyline points="' + marks.map(p => x(p[0]) + ',' + y(p[1])).join(' ') + '" fill="none" stroke="#222" stroke-width="2.8"/>';
  let ticks = '';
  for (const v of [4, 6, 8, 10, 12, 14]) ticks += '<path d="M' + x(v) + ' 229v6" stroke="#222"/><text x="' + x(v) + '" y="254" text-anchor="middle">' + v + '</text>';
  for (const v of [0, 1, 2, 3, 4]) ticks += '<path d="M69 ' + y(v) + 'h6" stroke="#222"/><text x="62" y="' + (y(v) + 5) + '" text-anchor="end">' + v + '</text>';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 580 304"><rect width="580" height="304" fill="white"/><g font-family="Arial,sans-serif" fill="#171717" font-size="17"><path d="M75 19V229H520" fill="none" stroke="#222"/>' + ticks + curve + '<circle cx="' + x(5.5) + '" cy="' + y(2.09) + '" r="5"/><text x="' + (x(5.5) - 15) + '" y="' + (y(2.09) - 12) + '">P</text><circle cx="' + x(12) + '" cy="' + y(3) + '" r="5"/><text x="' + x(12) + '" y="' + (y(3) - 12) + '" text-anchor="middle">Q</text><text x="304" y="288" text-anchor="middle">Oxygen delivery (mL/kg/min)</text><text x="22" y="142" text-anchor="middle" transform="rotate(-90 22 142)">O₂ uptake (mL/kg/min)</text></g></svg>';
}

function build4688() {
  const panels = [{
    x: 79,
    max: 600,
    step: 200,
    values: [600, 400],
    name: 'Superior mesenteric artery'
  }, {
    x: 319,
    max: 90,
    step: 30,
    values: [60, 80],
    name: 'Forearm'
  }];
  const content = panels.map(p => {
    const y = n => 209 - 142 * n / p.max;
    let ticks = '';
    for (let n = 0; n <= p.max; n += p.step) ticks += '<path d="M' + p.x + ' ' + y(n) + 'h152" stroke="#ddd"/><text x="' + (p.x - 9) + '" y="' + (y(n) + 5) + '" text-anchor="end">' + n + '</text>';
    const bars = p.values.map((n, i) => '<rect x="' + (p.x + 27 + i * 63) + '" y="' + y(n) + '" width="34" height="' + (209 - y(n)) + '" fill="' + (i ? '#444' : 'white') + '" stroke="#222"/><text x="' + (p.x + 44 + i * 63) + '" y="230" text-anchor="middle">' + (i ? 'Octreotide' : 'Placebo') + '</text>').join('');
    return ticks + bars + '<path d="M' + p.x + ' 58V209h152" fill="none" stroke="#222"/><text x="' + (p.x + 76) + '" y="35" text-anchor="middle">' + p.name + '</text>';
  }).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 249"><rect width="512" height="249" fill="white"/><g font-family="Arial,sans-serif" font-size="14" fill="#222">' + content + '<text transform="translate(16 138) rotate(-90)" text-anchor="middle">Flow (mL/min)</text></g></svg>';
}

function pressure4699() {
  const x = t => 70 + t * 300,
    y = p => 237 - p * 10;
  let marks = '';
  for (const t of [0, 0.25, 0.50, 0.75, 1, 1.25, 1.5]) marks += '<path d="M' + x(t) + ' 237v5" stroke="#222"/><text x="' + x(t) + '" y="262" text-anchor="middle">' + t + '</text>';
  for (const p of [0, 5, 10, 15, 20]) marks += '<path d="M64 ' + y(p) + 'h6" stroke="#222"/><text x="58" y="' + (y(p) + 5) + '" text-anchor="end">' + p + '</text>';
  const pts = [];
  for (let j = 0; j <= 140; j++) {
    const t = j / 100,
      p = 6.625 + 6 * t * t;
    pts.push(x(t) + ',' + y(p));
  }
  for (const [t, p, l] of [[0.25, 7, 'A'], [0.75, 10, 'B'], [1.25, 16, 'C']]) marks += '<circle cx="' + x(t) + '" cy="' + y(p) + '" r="4.5"/><text x="' + (x(t) - 7) + '" y="' + (y(p) - 10) + '" text-anchor="end">' + l + '</text>';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 580 310"><rect width="580" height="310" fill="white"/><g font-family="Arial,sans-serif" font-size="16" fill="#161616"><path d="M70 22V237H534" fill="none" stroke="#222"/><polyline points="' + pts.join(' ') + '" fill="none" stroke="#242424" stroke-width="2.5"/>' + marks + '<text x="295" y="291" text-anchor="middle">Inspiratory time (s)</text><text x="20" y="141" text-anchor="middle" transform="rotate(-90 20 141)">Airway pressure (cm H₂O)</text></g></svg>';
}

function build4738() {
  const scores = [[76, 45, 15, 6, 3], [8, 26, 64, 33, 5]],
    x = n => 73 + n * 1.47,
    y = n => 237 - n * 2.1;
  let grid = '';
  for (let z = 0; z <= 80; z += 20) grid += '<path d="M73 ' + y(z) + 'h377" stroke="#ddd"/><text x="65" y="' + (y(z) + 4) + '" text-anchor="end">' + z + '</text>';
  for (const z of [0, 50, 100, 150, 200, 250]) grid += '<text x="' + x(z) + '" y="260" text-anchor="middle">' + z + '</text>';
  const curves = scores.map((s, j) => '<polyline points="' + s.map((v, k) => x([0, 50, 100, 150, 250][k]) + ',' + y(v)).join(' ') + '" fill="none" stroke="#222" stroke-width="2.5" ' + (j ? 'stroke-dasharray="7 4"' : '') + '/>' + s.map((v, k) => j ? '<rect x="' + (x([0, 50, 100, 150, 250][k]) - 3) + '" y="' + (y(v) - 3) + '" width="6" height="6" fill="white" stroke="#222"/>' : '<circle cx="' + x([0, 50, 100, 150, 250][k]) + '" cy="' + y(v) + '" r="3.5" fill="#222"/>').join('')).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 507 294"><rect width="507" height="294" fill="white"/><g font-family="Arial,sans-serif" font-size="14" fill="#222">' + grid + '<path d="M73 62V237h377" fill="none" stroke="#222"/>' + curves + '<path d="M90 22h31" stroke="#222" stroke-width="2"/><circle cx="105" cy="22" r="3"/><text x="128" y="27">Apoptotic</text><path d="M226 22h31" stroke="#222" stroke-width="2" stroke-dasharray="7 4"/><rect x="239" y="19" width="6" height="6" fill="white" stroke="#222"/><text x="264" y="27">Expressing ligand</text><text x="258" y="283" text-anchor="middle">Distance from crack (µm)</text><text transform="translate(18 156) rotate(-90)" text-anchor="middle">Osteocytes positive (%)</text></g></svg>';
}

function water4765() {
  let ticks = '';
  for (let n = 0; n <= 35; n += 5) {
    let y = 222 - n * 5;
    ticks += '<path d="M79 ' + y + 'h7" stroke="#222"/><text x="69" y="' + (y + 5) + '" text-anchor="end">' + n + '</text>';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 295"><rect width="520" height="295" fill="white"/><g fill="#191919" font-family="Arial,sans-serif" font-size="17"><path d="M86 35V222H463" stroke="#222" fill="none"/>' + ticks + '<rect x="143" y="122" width="78" height="100" fill="#969696" stroke="#222"/><rect x="324" y="72" width="78" height="150" fill="#969696" stroke="#222"/><text x="182" y="248" text-anchor="middle">Nasal</text><text x="363" y="248" text-anchor="middle">Oral</text><text x="270" y="280" text-anchor="middle">Breathing route</text><text x="27" y="134" text-anchor="middle" transform="rotate(-90 27 134)">Net water added (mg/L)</text></g></svg>';
}

function build4772() {
  const sites = [['Left upper pole', 0.145, 0.54], ['Left lower pole', 0.048, 0.89], ['Right upper pole', 0.047, 0.9], ['Right lower pole', 0.05, 0.87]];
  const parts = sites.map(([title, t, a], j) => {
    const ox = 62 + 241 * (j % 2),
      oy = 112 + 119 * Math.floor(j / 2),
      width = 185,
      span = .30;
    const dots = [[0, .22], [t * .32, .22 + a * .18], [t * .7, .22 + a * .65], [t, .22 + a], [t + .018, .22 + a * .98], [t + .07, .22 + a * .57], [.26, .22 + a * .37], [.30, .22 + a * .27]];
    const pts = dots.map(([n, y]) => (ox + width * n / span).toFixed(1) + ',' + (oy - y * 62).toFixed(1)).join(' ');
    const ticks = [0, 100, 200, 300].map(n => '<path d="M' + (ox + width * n / 300) + ' ' + oy + 'v4" stroke="#222"/><text x="' + (ox + width * n / 300) + '" y="' + (oy + 15) + '" text-anchor="middle">' + n + '</text>').join('');
    return '<text x="' + (ox + width / 2) + '" y="' + (oy - 76) + '" font-size="15" text-anchor="middle">' + title + '</text><path d="M' + ox + ' ' + (oy - 70) + 'v70h' + width + '" stroke="#333" fill="none"/>' + ticks + '<polyline points="' + pts + '" fill="none" stroke="#222" stroke-width="2.6"/>';
  }).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 525 281"><rect width="525" height="281" fill="white"/><g font-family="Arial,sans-serif" font-size="12" fill="#222">' + parts + '<text transform="translate(20 140) rotate(-90)" text-anchor="middle" font-size="14">Arterial velocity (same scale)</text><text x="275" y="271" text-anchor="middle" font-size="14">Time from onset of systole (ms)</text></g></svg>';
}

function spring4782() {
  const x = L => 82 + (L - 1.5) * 550,
    y = F => 150 - F * 40;
  let ticks = '';
  for (const l of [1.5, 1.7, 1.9, 2.1, 2.3]) ticks += '<path d="M' + x(l) + ' 248v5" stroke="#222"/><text x="' + x(l) + '" y="274" text-anchor="middle">' + l + '</text>';
  for (const v of [-2, -1, 0, 1, 2]) ticks += '<path d="M76 ' + y(v) + 'h6" stroke="#222"/><text x="70" y="' + (y(v) + 5) + '" text-anchor="end">' + v + '</text>';
  const pts = [];
  for (let i = 0; i <= 80; i++) {
    let l = 1.5 + i * .01,
      dx = l - 1.9,
      f = 4 * dx + 8 * dx ** 3;
    pts.push(x(l) + ',' + y(f));
  }
  let marks = '';
  for (const [l, n] of [[1.7, 'X'], [2.1, 'Y']]) {
    const dx = l - 1.9,
      cy = y(4 * dx + 8 * dx ** 3);
    marks += '<circle cx="' + x(l) + '" cy="' + cy + '" r="5"/><text x="' + (x(l) - 6) + '" y="' + (cy - 11) + '" text-anchor="end">' + n + '</text>';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 584 320"><rect width="584" height="320" fill="white"/><g fill="#161616" font-family="Arial,sans-serif" font-size="17"><path d="M82 37V248H540" fill="none" stroke="#222"/><path d="M82 150H535" stroke="#777" stroke-dasharray="4 4"/>' + ticks + '<polyline points="' + pts.join(' ') + '" fill="none" stroke="#222" stroke-width="2.5"/>' + marks + '<text x="297" y="305" text-anchor="middle">Sarcomere length (μm)</text><text x="25" y="146" transform="rotate(-90 25 146)" text-anchor="middle">Passive force (relative units)</text></g></svg>';
}

function pullback4822() {
  const xs = [0, 1, 2, 3, 4, 5, 6, 7, 8],
    series = [[.70, .71, .72, .73, .93, .95, .97, .98, 1], [.70, .74, .78, .81, .85, .89, .92, .96, 1]];
  const X = x => 76 + 53 * x,
    Y = y => 204 - (y - .65) * 450;
  const parts = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 620 291"><rect width="620" height="291" fill="white"/><g font-family="Arial,sans-serif" font-size="14" fill="#181818">'];
  [.70, .80, .90, 1].forEach(v => parts.push('<path d="M76 ' + Y(v) + 'H500" stroke="#ddd"/><text x="66" y="' + (Y(v) + 5) + '" text-anchor="end">' + v.toFixed(2) + '</text>'));
  parts.push('<path d="M76 40V204H500" fill="none" stroke="#222"/>');
  xs.forEach(v => parts.push('<path d="M' + X(v) + ' 204v5" stroke="#222"/><text x="' + X(v) + '" y="226" text-anchor="middle">' + v + '</text>'));
  series.forEach((s, i) => {
    const color = i === 0 ? '#222' : '#666',
      dash = i ? ' stroke-dasharray="8 5"' : '';
    parts.push('<polyline fill="none" stroke="' + color + '" stroke-width="2.7"' + dash + ' points="' + xs.map((x, k) => X(x) + ',' + Y(s[k])).join(' ') + '"/>');
    const ly = 89 + i * 29;
    parts.push('<path d="M514 ' + ly + 'h26" stroke="' + color + '" stroke-width="2.7"' + dash + '/><text x="547" y="' + (ly + 5) + '">Artery ' + (i ? 'B' : 'A') + '</text>');
  });
  parts.push('<text x="289" y="258" text-anchor="middle">Distance pulled back toward coronary origin (cm)</text><text x="18" y="121" text-anchor="middle" transform="rotate(-90 18 121)">Coronary / aortic pressure</text></g></svg>');
  return parts.join('\n') + '\n';
}

function release4843() {
  const x = t => 79 + t * 52,
    y = v => 232 - v * 22;
  let ticks = '';
  for (let t = 0; t <= 8; t += 2) ticks += '<path d="M' + x(t) + ' 232v5" stroke="#222"/><text x="' + x(t) + '" y="256" text-anchor="middle">' + t + '</text>';
  for (let v = 0; v <= 8; v += 2) ticks += '<path d="M73 ' + y(v) + 'h6" stroke="#222"/><text x="64" y="' + (y(v) + 5) + '" text-anchor="end">' + v + '</text>';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 580 308"><rect width="580" height="308" fill="white"/><g font-family="Arial,sans-serif" font-size="16" fill="#161616"><path d="M79 35V232H520" fill="none" stroke="#222"/>' + ticks + '<path d="M79 232L131 100L287 232" fill="none" stroke="#222" stroke-width="3"/><path d="M79 232L235 188L495 232" fill="none" stroke="#444" stroke-dasharray="7 5" stroke-width="3"/><text x="127" y="87">A</text><text x="240" y="180">B</text><text x="288" y="289" text-anchor="middle">Time after flow begins to return (h)</text><text x="22" y="146" transform="rotate(-90 22 146)" text-anchor="middle">Release rate (units/h)</text></g></svg>';
}

function build4855() {
  const x = n => 65 + 4.05 * n,
    y = n => 234 - 1.78 * n;
  const colors = ['#111', '#444'];
  const curves = [0.80, 0.65].map((s, j) => {
    const p50 = 30 * Math.pow((1 - s) / s, 1 / 2.7);
    let pts = [];
    for (let n = 0; n <= 100; n += 1) {
      let f = 100 * Math.pow(n, 2.7) / (Math.pow(p50, 2.7) + Math.pow(n, 2.7));
      pts.push(x(n).toFixed(1) + ',' + y(f).toFixed(1));
    }
    return '<polyline points="' + pts.join(' ') + '" stroke="' + colors[j] + '" stroke-width="2.8" fill="none" ' + (j ? 'stroke-dasharray="6 4"' : '') + '/>';
  }).join('');
  let ticks = '';
  for (const n of [0, 20, 40, 60, 80, 100]) {
    ticks += '<path d="M65 ' + y(n) + 'H470" stroke="#ddd"/><text x="56" y="' + (y(n) + 4) + '" text-anchor="end">' + n + '</text><text x="' + x(n) + '" y="254" text-anchor="middle">' + n + '</text>';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 503 291"><rect width="503" height="291" fill="white"/><g font-family="Arial,sans-serif" font-size="14" fill="#222">' + ticks + '<path d="M65 53V234h405" fill="none" stroke="#222"/><path d="M' + x(30) + ' 55V234" stroke="#999" stroke-dasharray="3 5"/>' + curves + '<path d="M89 27h36" stroke="#111" stroke-width="2.8"/><text x="134" y="32">Before</text><path d="M265 27h36" stroke="#444" stroke-width="2.8" stroke-dasharray="6 4"/><text x="310" y="32">After</text><text x="268" y="280" text-anchor="middle">Oxygen tension (mm Hg)</text><text transform="translate(20 143) rotate(-90)" text-anchor="middle">Oxygen saturation (%)</text></g></svg>';
}

function saccades4890() {
  const xs = [92, 234, 376, 518];
  const y = value => 210 - (value - 9) * 70;
  const a = [10, 11, 10.8, 10.1],
    b = [10, 9.2, 9.3, 9.9];
  const series = (values, dashed) => {
    const points = values.map((value, index) => xs[index] + ',' + y(value)).join(' ');
    const line = '<polyline points="' + points + '" fill="none" stroke="' + (dashed ? '#586577' : '#172c47') + '" stroke-width="3"' + (dashed ? ' stroke-dasharray="7 4"' : '') + '/>';
    return line + values.map((v, i) => dashed ? '<rect x="' + (xs[i] - 4) + '" y="' + (y(v) - 4) + '" width="8" height="8" fill="white" stroke="#586577" stroke-width="2"/>' : '<circle cx="' + xs[i] + '" cy="' + y(v) + '" r="4.5" fill="#172c47"/>').join('');
  };
  const grid = [9, 9.5, 10, 10.5, 11].map(value => '<path d="M70 ' + y(value) + ' H544" stroke="#d8dde1"/><text x="61" y="' + (y(value) + 5) + '" text-anchor="end">' + value.toFixed(1) + '</text>').join('');
  const labels = [['Baseline', ''], ['Lenses on', 'late'], ['Lenses off', 'monocular'], ['Lenses off', 'after recovery']];
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 590 300"><rect width="590" height="300" fill="white"/><g fill="#182434" font-family="Arial,sans-serif" font-size="14">' + grid + '<path d="M70 55 V212 H545" fill="none" stroke="#273a4e"/><text x="19" y="132" text-anchor="middle" transform="rotate(-90 19 132)">Saccade amplitude (degrees)</text>' + series(a, false) + series(b, true) + labels.map((a, i) => '<text x="' + xs[i] + '" y="235" text-anchor="middle">' + a[0] + '<tspan x="' + xs[i] + '" dy="17">' + a[1] + '</tspan></text>').join('') + '<path d="M193 28 h29" stroke="#172c47" stroke-width="3"/><circle cx="208" cy="28" r="4" fill="#172c47"/><text x="230" y="33">Eye 1</text><path d="M313 28 h29" stroke="#586577" stroke-width="3" stroke-dasharray="7 4"/><rect x="324" y="24" width="8" height="8" fill="white" stroke="#586577"/><text x="350" y="33">Eye 2</text></g></svg>';
}

function rehabilitationIntervals4902() {
  const left = 183;
  const x = value => left + 18 * (value + 5);
  const rows = [{
    name: 'A · Mean effect',
    low: 5,
    high: 7,
    y: 57
  }, {
    name: 'A · New clinic',
    low: -4,
    high: 16,
    y: 96
  }, {
    name: 'B · Mean effect',
    low: 4,
    high: 8,
    y: 149
  }, {
    name: 'B · New clinic',
    low: 3,
    high: 9,
    y: 188
  }];
  const intervals = rows.map(row => {
    const {
      name,
      low,
      high,
      y
    } = row;
    return '<text x="11" y="' + (y + 5) + '">' + name + '</text>' + '<path d="M' + x(low) + ' ' + (y - 7) + 'v14m0 -7H' + x(high) + 'm0 -7v14" fill="none" stroke="#234b6c" stroke-width="3"/>' + '<circle cx="' + x(6) + '" cy="' + y + '" r="4.5" fill="#192a3b"/>';
  }).join('');
  const axis = [-4, -2, 0, 2, 4, 6, 8, 10, 12, 14, 16].map(value => '<path d="M' + x(value) + ' 212v6" stroke="#334355"/><text x="' + x(value) + '" y="236" text-anchor="middle">' + value + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 603 274"><rect width="603" height="274" fill="white"/><g fill="#192a3b" font-family="Arial,sans-serif" font-size="15">' + '<path d="M' + x(2) + ' 29v176" stroke="#7b7371" stroke-dasharray="5 4"/><text x="' + x(2) + '" y="19" text-anchor="middle">Clinical minimum</text>' + intervals + '<path d="M' + left + ' 212H580" stroke="#334355"/>' + axis + '<text x="380" y="264" text-anchor="middle">Improvement over usual care (walking-score points)</text></g></svg>';
}

function build4927() {
  const vals = [[1600, 800], [1100, 820]],
    x = n => 111 + n * .185;
  let out = '';
  vals.forEach((v, j) => {
    let y = 77 + 76 * j;
    out += '<text x="100" y="' + (y + 15) + '" text-anchor="end">' + (j ? 'Patient' : 'Control') + '</text>';
    v.forEach((n, k) => {
      out += '<rect x="111" y="' + (y - 12 + 24 * k) + '" width="' + .185 * n + '" height="17" stroke="#222" fill="' + (k ? '#555' : 'white') + '"/><text x="' + (x(n) + 6) + '" y="' + (y + 2 + 24 * k) + '">' + n + '</text>';
    });
  });
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 470 245"><rect width="470" height="245" fill="white"/><g font-family="Arial,sans-serif" font-size="14" fill="#222"><rect x="54" y="14" width="16" height="12" fill="white" stroke="#222"/><text x="79" y="25">Without thrombomodulin</text><rect x="275" y="14" width="16" height="12" fill="#555"/><text x="299" y="25">With thrombomodulin</text>' + out + '<path d="M111 53V190h299" fill="none" stroke="#222"/><text x="111" y="209" text-anchor="middle">0</text><text x="259" y="209" text-anchor="middle">800</text><text x="407" y="209" text-anchor="middle">1600</text><text x="260" y="236" text-anchor="middle">Integrated thrombin generation (arbitrary units)</text></g></svg>';
}

function spectralPower4941() {
  const xs = [3, 4, 5, 6, 7, 8, 9],
    powers = [[3, 10, 89, 12, 4, 2, 1], [3, 4, 5, 4, 2, 3, 2], [2, 9, 82, 12, 4, 2, 1]];
  const panels = ['Hand supported at rest', 'Arm extended, first 3 seconds', 'Arm extended, seconds 12–15'];
  const parts = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 650 269"><rect width="650" height="269" fill="#fff"/><g font-family="Arial,sans-serif" fill="#191919">'];
  panels.forEach((label, p) => {
    const left = 65 + 195 * p,
      right = left + 155,
      base = 190;
    parts.push('<text x="' + (left + 76) + '" y="25" text-anchor="middle" font-size="12" font-weight="bold">' + label + '</text>');
    [0, 50, 100].forEach(v => {
      const y = base - 1.36 * v;
      parts.push('<path d="M' + left + ' ' + y + 'H' + right + '" stroke="#ddd"/>');
      if (p === 0) parts.push('<text x="' + (left - 7) + '" y="' + (y + 4) + '" text-anchor="end" font-size="12">' + v + '</text>');
    });
    parts.push('<path d="M' + left + ' 54V' + base + 'H' + right + '" fill="none" stroke="#222"/>');
    xs.forEach((f, i) => {
      const x = left + 12 + i * 21,
        h = 1.36 * powers[p][i];
      parts.push('<rect x="' + (x - 5) + '" y="' + (base - h) + '" width="10" height="' + h + '" fill="#464646"/><text x="' + x + '" y="209" font-size="12" text-anchor="middle">' + f + '</text>');
    });
  });
  parts.push('<text x="334" y="243" text-anchor="middle" font-size="14">Frequency (Hz)</text><text x="17" y="128" text-anchor="middle" transform="rotate(-90 17 128)" font-size="13">Spectral power (relative units)</text></g></svg>');
  return parts.join('\n') + '\n';
}

function marrow4957() {
  const X = i => 85 + i * 41,
    y0 = 204,
    Y = v => y0 - 2.5 * v;
  const curves = [[0, 4, 20, 50, 30, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 12, 39, 48, 12]];
  const parts = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 590 274"><rect width="590" height="274" fill="white"/><g fill="#161616" font-family="Arial,sans-serif" font-size="14">'];
  parts.push('<path d="M85 55V204H514" stroke="#333" fill="none"/><path d="M316 57V204" stroke="#666" stroke-dasharray="4 5"/><text x="316" y="48" text-anchor="middle">Positive threshold</text>');
  curves.forEach((v, j) => parts.push('<polyline fill="none" stroke="' + (j ? '#646464' : '#172832') + '" stroke-width="3" ' + (j ? 'stroke-dasharray="9 4"' : '') + ' points="' + v.map((n, i) => X(i) + ',' + Y(n)).join(' ') + '"/>'));
  parts.push('<path d="M78 18h24" stroke="#172832" stroke-width="3"/><text x="108" y="23">Abnormal blasts</text><path d="M350 18h24" stroke="#646464" stroke-width="3" stroke-dasharray="9 4"/><text x="382" y="23">Mature neutrophils</text><text x="85" y="224">Low</text><text x="508" y="224" text-anchor="end">High</text><text x="296" y="250" text-anchor="middle">Intracellular myeloperoxidase fluorescence</text><text x="26" y="133" text-anchor="middle" transform="rotate(-90 26 133)">Relative cell count</text></g></svg>');
  return parts.join('\n') + '\n';
}

function build4968() {
  const xs = [143, 290],
    y = v => 116 - 4.4 * v;
  let art = '';
  [[0, 10], [-14, -4]].forEach((group, j) => group.forEach((v, k) => {
    const x = xs[j] + k * 38;
    art += '<rect x="' + (x - 14) + '" y="' + Math.min(y(v), y(0)) + '" width="28" height="' + Math.max(1, Math.abs(y(v) - y(0))) + '" stroke="#222" fill="' + (k ? '#555' : 'white') + '"/><text x="' + x + '" y="' + (v >= 0 ? y(v) - 6 : y(v) + 15) + '" text-anchor="middle">' + (v > 0 ? '+' : '') + v + '</text>';
  }));
  let ticks = '';
  [-15, -10, -5, 0, 5, 10].forEach(n => {
    ticks += '<path d="M65 ' + y(n) + 'h6" stroke="#333"/><text x="58" y="' + (y(n) + 4) + '" text-anchor="end">' + n + '</text>';
  });
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 430 240"><rect width="430" height="240" fill="white"/><g fill="#222" font-family="Arial,sans-serif" font-size="13"><rect x="74" y="10" width="14" height="12" fill="white" stroke="#222"/><text x="94" y="21">Vehicle only</text><rect x="220" y="10" width="14" height="12" fill="#555"/><text x="240" y="21">Vehicle + agonist</text><path d="M70 45v159M70 116h320" fill="none" stroke="#333"/>' + ticks + art + '<text transform="translate(21 124) rotate(-90)" text-anchor="middle">Change in FEV1 (%)</text><text x="161" y="227" text-anchor="middle">No preservative</text><text x="309" y="227" text-anchor="middle">With preservative</text></g></svg>';
}

function congestion4984() {
  const x = t => 78 + 65 * t,
    y = v => 213 - 45 * v;
  const parts = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 620 285"><rect width="620" height="285" fill="white"/><g font-family="Arial,sans-serif" fill="#202020" font-size="14">'];
  for (const v of [0, 1, 2, 3, 4]) parts.push('<path d="M78 ' + y(v) + 'H476" stroke="#ddd"/><text x="67" y="' + (y(v) + 5) + '" text-anchor="end">' + v + '</text>');
  parts.push('<path d="M78 28V213H476" stroke="#333" fill="none"/>');
  for (let t = 0; t <= 6; t++) parts.push('<path d="M' + x(t) + ' 213v5" stroke="#222"/><text x="' + x(t) + '" y="237" text-anchor="middle">' + t + '</text>');
  for (const [series, style, legend] of [[[0, 1.7, 2, 2.3, 2.6, 2.9, 3.2], '', 'Total limb'], [[0, 1.7, 2, 2, 2, 2, 2], 'stroke-dasharray="7 4"', 'Intravascular']]) {
    const c = style ? '#666' : '#141414',
      last = y(series[6]);
    parts.push('<polyline points="' + series.map((v, i) => x(i) + ',' + y(v)).join(' ') + '" fill="none" stroke="' + c + '" stroke-width="3" ' + style + '/>');
    parts.push('<text x="484" y="' + (last + 5) + '">' + legend + '</text>');
  }
  parts.push('<text x="275" y="267" text-anchor="middle">Time after cuff inflation (min)</text><text x="21" y="119" text-anchor="middle" transform="rotate(-90 21 119)">Volume change (mL/100 mL)</text></g></svg>');
  return parts.join('\n') + '\n';
}

function segmentalDucts5002() {
  const labels = [[46, 38, 'Right posterior'], [173, 38, 'Right anterior'], [334, 38, 'IV'], [474, 38, 'II'], [552, 62, 'III']];
  const sites = [[189, 163, 211, 143, 'A'], [329, 168, 330, 196, 'B'], [373, 103, 346, 109, 'C'], [435, 116, 436, 150, 'D'], [506, 87, 510, 113, 'E']];
  const out = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 614 280"><rect width="614" height="280" fill="white"/><g font-family="Arial,sans-serif" fill="#171717" text-anchor="middle">'];
  for (const [x, y, label] of labels) out.push('<text x="' + x + '" y="' + y + '" font-size="14">' + label + '</text>');
  out.push('<g fill="none" stroke="#36454d" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"><path d="M56 52L144 132L260 208V254 M170 52L144 132 M335 52L400 133L260 208 M473 52L466 100L400 133 M550 74L466 100"/></g>');
  for (const [x, y, cx, cy, label] of sites) {
    out.push('<line x1="' + x + '" y1="' + y + '" x2="' + cx + '" y2="' + cy + '" stroke="#222" stroke-width="1.4"/>');
    out.push('<circle cx="' + x + '" cy="' + y + '" r="3" fill="white" stroke="#111"/><circle cx="' + cx + '" cy="' + cy + '" r="10" fill="white" stroke="#333"/><text x="' + cx + '" y="' + (cy + 4.5) + '" font-size="13">' + label + '</text>');
  }
  out.push('<text x="298" y="257" font-size="13" text-anchor="start">To duodenum</text></g></svg>');
  return out.join('\n') + '\n';
}

function build5009() {
  const frame = '<path d="M74 47v140h241" fill="none" stroke="#333"/>';
  let tick = '';
  for (let i = 0; i <= 6; i += 2) {
    let y = 187 - i * 22;
    tick += '<path d="M69 ' + y + 'h5" stroke="#333"/><text x="61" y="' + (y + 4) + '" text-anchor="end">' + i + '</text>';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 430 238"><rect width="430" height="238" fill="white"/><g font-family="Arial,sans-serif" font-size="13" fill="#222"><path d="M84 18h30" stroke="#222" stroke-width="2"/><text x="121" y="23">Replayed sounds</text><path d="M255 18h30" stroke="#222" stroke-width="2" stroke-dasharray="6 4"/><text x="291" y="23">Unreplayed</text>' + frame + tick + '<path d="M116 121L270 114.4" fill="none" stroke="#222" stroke-width="2"/><path d="M116 121L270 72.6" fill="none" stroke="#222" stroke-width="2" stroke-dasharray="6 4"/><circle cx="116" cy="121" r="3.5"/><circle cx="270" cy="114.4" r="3.5"/><rect x="267" y="69.6" width="6" height="6" fill="#222"/><text x="95" y="115">3.0</text><text x="280" y="78">5.2</text><text x="280" y="120">3.3</text><text x="116" y="213" text-anchor="middle">Before nap</text><text x="270" y="213" text-anchor="middle">After nap</text><text transform="translate(25 118) rotate(-90)" text-anchor="middle">Mean placement error (cm)</text></g></svg>';
}

function utricularBundles5024() {
  const labels = '<g font-family="Arial,sans-serif" text-anchor="middle" fill="#202124"><text x="120" y="31" font-size="19">Site P</text><text x="365" y="31" font-size="19">Site Q</text><text x="240" y="229" font-size="14">Direction of imposed bundle displacement</text></g>';
  const bases = '<g fill="#f3f3f3" stroke="#242424" stroke-width="2"><path d="M63 153h114v14q0 31-57 31t-57-31z"/><path d="M308 153h114v14q0 31-57 31t-57-31z"/></g>';
  const bundles = [[77, 122], [90, 115], [103, 106], [116, 97], [129, 88], [142, 77], [155, 61], [330, 61], [343, 77], [356, 88], [369, 97], [382, 106], [395, 115], [408, 122]];
  const hairs = bundles.map(([x, y]) => '<path d="M' + x + ' 151V' + y + '" fill="none" stroke="#252525" stroke-width="6" stroke-linecap="round"/>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 486 257"><rect width="486" height="257" fill="white"/>' + labels + bases + hairs + '<path d="M132 246h207m-14-7 14 7-14 7" fill="none" stroke="#252525" stroke-width="2.7" stroke-linejoin="round"/></svg>\n';
}

function build5053() {
  const pointsJ = '75,53 115,90 155,118 195,135 235,147 275,158 315,164 355,167 395,168';
  const pointsK = '75,53 115,77 155,91 195,99 235,103 275,105 315,106 355,106 395,106';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 465 222"><rect width="465" height="222" fill="white"/><g fill="#222" font-family="Arial,sans-serif" font-size="13"><text x="236" y="20" text-anchor="middle">Temporary lobar bronchial occlusion</text><path d="M75 46v124h325 M70 53h5 M70 112h5 M70 170h5 M75 170v5 M235 170v5 M395 170v5" fill="none" stroke="#222"/><text x="63" y="58" text-anchor="end">100</text><text x="63" y="116" text-anchor="end">50</text><text x="63" y="174" text-anchor="end">0</text><text x="75" y="191" text-anchor="middle">0</text><text x="235" y="191" text-anchor="middle">45</text><text x="395" y="191" text-anchor="middle">90</text><text x="232" y="214" text-anchor="middle">Time after occlusion (s)</text><text transform="translate(23 114) rotate(-90)" text-anchor="middle">Outflow (mL/min)</text><polyline points="' + pointsJ + '" fill="none" stroke="#222" stroke-width="2.3"/><polyline points="' + pointsK + '" fill="none" stroke="#222" stroke-width="2.3" stroke-dasharray="7 4"/><text x="403" y="108">K</text><text x="403" y="169">J</text></g></svg>';
}

function handgripPressure5083() {
  const x = t => 66 + (t + 30) * 2.5,
    y = p => 214 - (p - 80) * 4;
  const coords = points => points.map(([t, p]) => x(t) + ',' + y(p)).join(' ');
  const common = [[-30, 90], [-25, 94], [-20, 101], [-15, 105], [-10, 110], [-5, 113], [0, 115]];
  const occluded = common.concat([[5, 112], [15, 111], [30, 112], [45, 111], [60, 110], [65, 99], [75, 92], [90, 90]]);
  const free = common.concat([[5, 102], [15, 94], [30, 91], [45, 90], [60, 90], [65, 90], [75, 90], [90, 90]]);
  const tx = (a, b, s, anchor = 'middle') => '<text x="' + a + '" y="' + b + '" text-anchor="' + anchor + '">' + s + '</text>';
  const xt = [-30, 0, 30, 60, 90].map(t => '<path d="M' + x(t) + ' 214v5"/>' + tx(x(t), 237, t)).join('');
  const yt = [80, 90, 100, 110, 120].map(p => '<path d="M61 ' + y(p) + 'h5"/>' + tx(54, y(p) + 5, p, 'end')).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 280"><rect width="420" height="280" fill="white"/><g font-family="Arial,sans-serif" font-size="13" fill="#222">' + tx(101, 28, 'Handgrip') + tx(216, 28, 'Cuff inflated in trial 2') + '<g stroke="#555" stroke-width="1.2"><path d="M66 41v-6h75v6M143 41v-6h148v6" fill="none"/><path d="M66 48v166h305" fill="none"/>' + xt + yt + '</g><g fill="none" stroke="#222" stroke-width="2.2"><polyline points="' + coords(occluded) + '"/><polyline points="' + coords(free) + '" stroke-dasharray="6 4"/></g>' + tx(246, 79, 'Trial 2') + tx(246, 189, 'Trial 1') + tx(216, 266, 'Time relative to release of handgrip (s)') + '<text transform="translate(15 134) rotate(-90)" text-anchor="middle">Mean arterial pressure (mm Hg)</text></g></svg>\n';
}

function riskGroups5113() {
  const x = p => 70 + p * 2.4,
    y = p => 280 - p * 2.4;
  const tick = t => '<path d="M' + x(t) + ' 280v5M65 ' + y(t) + 'h5"/><text x="' + x(t) + '" y="303" text-anchor="middle">' + t + '</text><text x="58" y="' + (y(t) + 5) + '" text-anchor="end">' + t + '</text>';
  const points = [[10, 25], [30, 40], [70, 60], [90, 75]];
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 356 347"><rect width="356" height="347" fill="white"/><g font-family="Arial,sans-serif" fill="#222" font-size="15"><g fill="none" stroke="#202124" stroke-width="1.6"><path d="M70 37v243h243"/><path d="M70 280L310 40" stroke-dasharray="6 5" stroke-width="1.2"/></g><g stroke="#222" stroke-width="0.55">' + [0, 25, 50, 75, 100].map(tick).join('') + '</g>' + points.map(([a, b]) => '<circle cx="' + x(a) + '" cy="' + y(b) + '" r="4.5" fill="#222"/>').join('') + '<text x="192" y="333" text-anchor="middle">Predicted risk (%)</text><text transform="translate(20 157) rotate(-90)" text-anchor="middle">Observed risk (%)</text></g></svg>\n';
}

function build5133() {
  const x = [83, 211, 339];
  const y = value => 176 - value * 0.18;
  function trace(values, label, dashed) {
    const points = values.map((v, i) => x[i] + ',' + y(v)).join(' ');
    return '<polyline points="' + points + '" stroke="#202020" stroke-width="2" fill="none" ' + (dashed ? 'stroke-dasharray="6 4"' : '') + '/>' + values.map((v, i) => '<circle cx="' + x[i] + '" cy="' + y(v) + '" r="3.5" fill="' + (dashed ? 'white' : '#202020') + '" stroke="#202020"/>').join('') + '<text x="351" y="' + (y(values[2]) + 5) + '">' + label + '</text>';
  }
  const ticks = [0, 200, 400, 600, 800].map(v => '<path d="M70 ' + y(v) + 'h-4" stroke="#222"/><text x="60" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 410 235"><rect width="410" height="235" fill="white"/><g font-family="Arial,sans-serif" font-size="13" fill="#222"><text x="210" y="16" text-anchor="middle">Single-contact pitch matching</text><path d="M70 27v149h279" fill="none" stroke="#222"/>' + ticks + x.map((coord, i) => '<path d="M' + coord + ' 176v5" stroke="#222"/><text x="' + coord + '" y="199" text-anchor="middle">' + [100, 200, 300][i] + '</text>').join('') + '<text x="207" y="222" text-anchor="middle">Stimulation rate (pulses/s)</text><text transform="translate(16 106) rotate(-90)" text-anchor="middle">Matched tone (Hz)</text>' + trace([250, 330, 420], 'J', false) + trace([530, 640, 740], 'K', true) + '</g></svg>';
}

function build5168() {
  const x = [76, 155, 234, 313, 392];
  const y = v => 183 - v * 22;
  function curve(values, label, dash, dy) {
    return '<polyline points="' + values.map((v, i) => x[i] + ',' + y(v)).join(' ') + '" fill="none" stroke="#222" stroke-width="2" ' + (dash ? 'stroke-dasharray="6 4"' : '') + '/>' + values.map((v, i) => '<circle cx="' + x[i] + '" cy="' + y(v) + '" r="3" stroke="#222" fill="' + (dash ? 'white' : '#222') + '"/>').join('') + '<text x="92" y="' + dy + '">' + label + '</text>';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 249"><rect width="440" height="249" fill="white"/><g fill="#222" font-family="Arial,sans-serif" font-size="13"><text x="220" y="17" text-anchor="middle">Red-cell suspensions at equal hematocrit</text><path d="M65 25v158h334" fill="none" stroke="#222"/>' + [0, 2, 4, 6].map(v => '<path d="M65 ' + y(v) + 'h-4" stroke="#222"/><text x="55" y="' + (y(v) + 5) + '" text-anchor="end">' + v + '</text>').join('') + x.map((v, i) => '<path d="M' + v + ' 183v5" stroke="#222"/><text x="' + v + '" y="204" text-anchor="middle">' + [1, 2, 4, 8, 16][i] + '</text>').join('') + '<text x="227" y="231" text-anchor="middle">Shear rate (s⁻¹, logarithmic scale)</text><text transform="translate(17 108) rotate(-90)" text-anchor="middle">Apparent viscosity (mPa·s)</text>' + curve([6.9, 5.2, 4, 3.35, 3.1], 'Patient plasma', false, 31) + curve([4.15, 3.75, 3.4, 3.15, 3.05], 'Control plasma', true, 119) + '</g></svg>';
}

function diaphragmPressure5220() {
  const width = 585,
    height = 345;
  const x = v => 96 + 136 * v,
    y = v => 258 - 10 * v;
  const labels = ['<text x="304" y="316" text-anchor="middle">Evoked diaphragm response (mV)</text>', '<text transform="translate(27,158) rotate(-90)" text-anchor="middle">Transdiaphragmatic pressure</text>', '<text transform="translate(47,158) rotate(-90)" text-anchor="middle">(cm H₂O)</text>'];
  const strokes = ['<path d="M96 51V258H520" fill="none" stroke="#222" stroke-width="2"/>'];
  for (const v of [0, 5, 10, 15, 20]) {
    strokes.push('<path d="M90 ' + y(v) + 'h6" stroke="#222"/>');
    labels.push('<text text-anchor="end" x="83" y="' + (y(v) + 5) + '">' + v + '</text>');
  }
  for (const v of [0, 1, 2, 3]) {
    strokes.push('<path d="M' + x(v) + ' 258v6" stroke="#222"/>');
    labels.push('<text text-anchor="middle" x="' + x(v) + '" y="282">' + v + '</text>');
  }
  for (const line of [{
    vals: [0, 3, 6, 9],
    name: 'Before repletion',
    dash: '5 4',
    y: 229
  }, {
    vals: [0, 6, 12, 18],
    name: 'After repletion',
    dash: 'none',
    y: 68
  }]) {
    strokes.push('<polyline fill="none" stroke="#222" stroke-width="2.4" stroke-dasharray="' + line.dash + '" points="' + line.vals.map((n, i) => x(i) + ',' + y(n)).join(' ') + '"/>');
    line.vals.forEach((n, i) => strokes.push('<circle cx="' + x(i) + '" cy="' + y(n) + '" r="3.5" fill="' + (line.dash === 'none' ? '#222' : 'white') + '" stroke="#222" stroke-width="1.5"/>'));
    labels.push('<text x="493" y="' + line.y + '" text-anchor="end">' + line.name + '</text>');
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + width + ' ' + height + '"><rect width="100%" height="100%" fill="white"/>' + strokes.join('') + '<g fill="#181818" font-family="Arial,sans-serif" font-size="16">' + labels.join('') + '</g></svg>\n';
}

function thyroidBioassay5228() {
  const y = v => 203 - v * 1.72;
  const groups = [[112, 10, 62, 'Control'], [248, 50, 78, 'First visit'], [384, 10, 22, 'Later visit']];
  const axes = '<path d="M63 35V203H454" stroke="#222" fill="none"/>';
  const ticks = [0, 20, 40, 60, 80].map(v => '<path d="M58 ' + y(v) + 'h5" stroke="#222"/><text x="50" y="' + (y(v) + 5) + '" text-anchor="end">' + v + '</text>').join('');
  const bars = groups.map(([x, a, b, name]) => '<rect x="' + (x - 19) + '" y="' + y(a) + '" width="19" height="' + (203 - y(a)) + '" fill="#555"/><rect x="' + (x + 2) + '" y="' + y(b) + '" width="19" height="' + (203 - y(b)) + '" fill="white" stroke="#222"/><text x="' + x + '" y="226" text-anchor="middle">' + name + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 476 280"><rect width="476" height="280" fill="white"/><g font-family="Arial,sans-serif" font-size="15" fill="#222">' + axes + ticks + bars + '<text transform="translate(19 126) rotate(-90)" text-anchor="middle">cAMP (relative units)</text><rect x="93" y="249" width="15" height="15" fill="#555"/><text x="116" y="262">IgG alone</text><rect x="238" y="249" width="15" height="15" fill="white" stroke="#222"/><text x="261" y="262">IgG + fixed TSH</text></g></svg>\n';
}

function build5246() {
  const x = i => 73 + i * 64,
    y = v => 170 - v * 1.28;
  const line = (vs, dashed) => '<polyline fill="none" stroke="#222" stroke-width="2.4" ' + (dashed ? 'stroke-dasharray="6 4"' : '') + ' points="' + vs.map((v, i) => x(i) + ',' + y(v)).join(' ') + '"/>';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 450 230"><rect width="450" height="230" fill="white"/><g font-family="Arial,sans-serif" fill="#222" font-size="13"><path d="M73 33v137h327" fill="none" stroke="#222"/>' + [0, 25, 50, 75, 100].map(v => '<path d="M73 ' + y(v) + 'h-5" stroke="#222"/><text x="61" y="' + (y(v) + 5) + '" text-anchor="end">' + v + '</text>').join('') + [0, 1, 2, 3, 4, 5].map(i => '<path d="M' + x(i) + ' 170v5" stroke="#222"/><text x="' + x(i) + '" y="191" text-anchor="middle">' + i + '</text>').join('') + '<text x="225" y="17" text-anchor="middle">Washout of initially marked blood</text><text x="241" y="215" text-anchor="middle">Cardiac cycles after marking</text><text transform="translate(18,106) rotate(-90)" text-anchor="middle">Fraction remaining (%)</text>' + line([100, 80, 66, 53, 45, 39], false) + line([100, 28, 9, 3, 1, 0], true) + '<text x="361" y="105">Region P</text><text x="340" y="154">Region Q</text></g></svg>';
}

function tracerRecovery5268() {
  const bars = [[85, 3, 'Glycerol', 'to glucose'], [202, 5, 'Glycerol', 'to TG backbone'], [321, 94, 'Alanine', 'to glucose']];
  const y = v => 210 - 1.55 * v;
  const ticks = [0, 25, 50, 75, 100].map(v => '<path d="M51 ' + y(v) + 'h6" stroke="#222"/><text x="45" y="' + (y(v) + 5) + '" text-anchor="end">' + v + '</text>').join('');
  const series = bars.map(([x, v, a, b]) => '<rect x="' + x + '" y="' + y(v) + '" width="43" height="' + (210 - y(v)) + '" fill="#555"/><text x="' + (x + 21) + '" y="232" text-anchor="middle">' + a + '</text><text x="' + (x + 21) + '" y="250" text-anchor="middle">' + b + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 413 270"><rect width="413" height="270" fill="white"/><g font-family="Arial,sans-serif" font-size="14"><path d="M57 34V210H393" stroke="#222" fill="none"/>' + ticks + series + '<text transform="translate(15 134) rotate(-90)" text-anchor="middle">Label recovery (% of control)</text></g></svg>\n';
}

function macrophageUptake5278() {
  const bars = [[200, 52], [252, 50], [420, 13], [472, 12]];
  const baseline = 248;
  const marks = [];
  const labels = [];
  for (const tick of [0, 10, 20, 30, 40, 50, 60]) {
    const y = baseline - 3.1 * tick;
    marks.push('<path d="M94 ' + y + 'h6" stroke="#222"/>');
    labels.push('<text x="86" y="' + (y + 5) + '" text-anchor="end">' + tick + '</text>');
  }
  bars.forEach(([x, value], index) => {
    const height = value * 3.1;
    marks.push('<rect x="' + x + '" y="' + (baseline - height) + '" width="40" height="' + height + '" fill="' + (index % 2 ? 'white' : '#454545') + '" stroke="#181818" stroke-width="1.8"/>');
  });
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 620 320"><rect width="620" height="320" fill="white"/><path d="M100 46V248H565" fill="none" stroke="#222" stroke-width="2"/>' + marks.join('') + '<rect x="112" y="14" width="16" height="14" fill="#454545"/><rect x="343" y="14" width="16" height="14" fill="white" stroke="#222"/><g font-family="Arial,sans-serif" font-size="16" fill="#191919"><text x="135" y="27">Healthy macrophages</text><text x="367" y="27">Patient macrophages</text>' + labels.join('') + '<text x="246" y="277" text-anchor="middle">Healthy serum</text><text x="466" y="277" text-anchor="middle">Patient serum</text><text transform="translate(30,150) rotate(-90)" text-anchor="middle">Macrophages ingesting</text><text transform="translate(52,150) rotate(-90)" text-anchor="middle">apoptotic cells (%)</text></g></svg>\n';
}

function build5293() {
  const x = [102, 230, 358],
    y = v => 171 - (v - 18) * 6.5;
  const curve = (values, dashed) => '<polyline fill="none" stroke="#222" stroke-width="2.4" ' + (dashed ? 'stroke-dasharray="6 4"' : '') + ' points="' + values.map((v, i) => x[i] + ',' + y(v)).join(' ') + '"/>' + values.map((v, i) => '<circle cx="' + x[i] + '" cy="' + y(v) + '" r="3.3" fill="' + (dashed ? 'white' : '#222') + '" stroke="#222"/>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 455 245"><rect width="455" height="245" fill="white"/><g font-family="Arial,sans-serif" fill="#222" font-size="13"><text x="231" y="19" text-anchor="middle">Pulmonary artery systolic pressure during matched hypoxia</text><path d="M69 33v138h322" fill="none" stroke="#222"/>' + [20, 25, 30, 35, 40].map(v => '<path d="M69 ' + y(v) + 'h-4" stroke="#222"/><text x="59" y="' + (y(v) + 5) + '" text-anchor="end">' + v + '</text>').join('') + x.map((xi, i) => '<text x="' + xi + '" y="194" text-anchor="middle">' + ['Room air', '2 hours', '4 hours'][i] + '</text>').join('') + '<text x="228" y="225" text-anchor="middle">Time during hypoxic exposure</text><text transform="translate(19 99) rotate(-90)" text-anchor="middle">Pressure (mm Hg)</text>' + curve([24, 31, 37], false) + curve([24, 27, 29], true) + '<text x="341" y="39">Visit A</text><text x="345" y="117">Visit B</text></g></svg>';
}

function calciumBalance5323() {
  const x = v => 67 + (v - 600) * .26,
    y = v => 236 - v * .35;
  const rows = [[600, 90, 60], [900, 250, 150], [1200, 380, 235], [1500, 455, 275], [1800, 460, 280]];
  const xt = rows.map(([v]) => '<path d="M' + x(v) + ' 236v5" stroke="#222"/><text x="' + x(v) + '" y="255" text-anchor="middle">' + v + '</text>').join('');
  const yt = [0, 100, 200, 300, 400, 500].map(v => '<path d="M62 ' + y(v) + 'h5" stroke="#222"/><text x="56" y="' + (y(v) + 5) + '" text-anchor="end">' + v + '</text>').join('');
  const line = (i, dash) => '<polyline fill="none" stroke="#222" stroke-width="2.5" ' + dash + ' points="' + rows.map(r => x(r[0]) + ',' + y(r[i])).join(' ') + '"/>';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 462 290"><rect width="462" height="290" fill="white"/><g font-family="Arial,sans-serif" font-size="14" fill="#222"><path d="M67 41V236H393" stroke="#222" fill="none"/>' + xt + yt + line(1, '') + line(2, 'stroke-dasharray="7 4"') + '<text x="386" y="77">Earlier</text><text x="386" y="142">Later</text><text x="229" y="280" text-anchor="middle">Calcium intake (mg/day)</text><text transform="translate(16 140) rotate(-90)" text-anchor="middle">Net retention (mg/day)</text></g></svg>\n';
}

function build5329() {
  const xs = [93, 186, 279, 372],
    y = v => 186 - 1.40 * v;
  const cv = [52, 32, 18, 10],
    det = [76, 98, 100, 100];
  function line(vs, dashed) {
    return '<polyline fill="none" stroke="#222" stroke-width="2" ' + (dashed ? 'stroke-dasharray="6 4"' : '') + ' points="' + vs.map((v, i) => xs[i] + ',' + y(v)).join(' ') + '"/>' + vs.map((v, i) => '<circle cx="' + xs[i] + '" cy="' + y(v) + '" r="3.2" fill="' + (dashed ? 'white' : '#222') + '" stroke="#222"/>').join('');
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 445 245"><rect width="445" height="245" fill="white"/><g fill="#222" font-family="Arial,sans-serif" font-size="13"><text x="222" y="17" text-anchor="middle">Replicate performance of a clinical assay</text><path d="M67 32v154h331" fill="none" stroke="#222"/>' + [0, 20, 40, 60, 80, 100].map(v => '<path d="M67 ' + y(v) + 'h-4" stroke="#222"/><text x="57" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('') + xs.map((x, i) => '<path d="M' + x + ' 186v4" stroke="#222"/><text x="' + x + '" y="205" text-anchor="middle">' + [0.5, 1, 2, 4][i] + '</text>').join('') + '<text x="235" y="234" text-anchor="middle">Known concentration (units/mL, logarithmic scale)</text><text transform="translate(17 111) rotate(-90)" text-anchor="middle">Percent</text>' + line(det, false) + line(cv, true) + '<text x="226" y="37">Replicates detected</text><text x="211" y="128">Coefficient of variation</text></g></svg>';
}

function build5372() {
  const patients = Array.from({
    length: 12
  }, (_, i) => i + 1);
  const sections = [['A', 1], ['B', 2]];
  const x = i => 88 + (i - 1) * 31;
  const fill = (method, i, side) => method === 'A' ? i <= 3 : i <= 6 && side === i % 2;
  const marks = sections.map(([m, j]) => '<text x="22" y="' + (j * 48 + 17) + '">Test ' + m + '</text>' + patients.map(i => [0, 1].map(side => '<circle cx="' + (x(i) + (side ? 5 : -5)) + '" cy="' + (j * 48 + 12) + '" r="4.4" stroke="#222" stroke-width="1.2" fill="' + (fill(m, i, side) ? '#222' : 'white') + '"/>').join('')).join('')).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 464 171"><rect width="464" height="171" fill="white"/><g font-family="Arial,sans-serif" font-size="13" fill="#222"><text x="232" y="18" text-anchor="middle">Paired eye results in disease-free participants</text>' + patients.map(i => '<text x="' + x(i) + '" y="39" text-anchor="middle">' + i + '</text>').join('') + marks + '<circle cx="129" cy="147" r="4.4" fill="#222"/><text x="139" y="152">Positive eye</text><circle cx="255" cy="147" r="4.4" stroke="#222" fill="white"/><text x="265" y="152">Negative eye</text></g></svg>';
}

function airwayCaliber5387() {
  const circle = (cx, cy, r, panel, mm) => '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="#fff" stroke="#333" stroke-width="2.7"/><circle cx="' + cx + '" cy="' + cy + '" r="2.2" fill="#333"/><path d="M' + cx + ' ' + cy + 'h' + (r - 2) + 'm-7 -4l7 4 -7 4" fill="none" stroke="#333" stroke-width="1.5"/><text x="' + (cx + r / 2 - 7) + '" y="' + (cy - 11) + '" text-anchor="middle">' + mm + ' mm</text><text x="' + cx + '" y="199" text-anchor="middle">Airway ' + panel + '</text>';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 398 218"><rect width="398" height="218" fill="white"/><g font-family="Arial,sans-serif" fill="#222" font-size="15">' + circle(92, 102, 36, 'A', 3) + circle(280, 102, 72, 'B', 6) + '</g></svg>\n';
}

function build5407() {
  const rows = [['Upper esophagus', 0.4, 1.8], ['Middle esophagus', 0.7, 1.6], ['Lower esophagus', 1.0, 1.3], ['Upper stomach', null, null]];
  const x = t => 141 + 112 * t;
  const body = rows.map(([name, start, end], i) => {
    const b = 61 + 39 * i;
    const path = start === null ? 'M 141 ' + b + ' H ' + x(2.5) : 'M 141 ' + b + ' H ' + x(start) + ' V ' + (b - 20) + ' H ' + x(end) + ' V ' + b + ' H ' + x(2.5);
    return '<text x="130" y="' + (b + 2) + '" text-anchor="end">' + name + '</text><path d="' + path + '" fill="none" stroke="#202020" stroke-width="2.6"/>';
  }).join('');
  const ticks = [0, 0.5, 1, 1.5, 2, 2.5].map(t => '<path d="M ' + x(t) + ' 194 v5" stroke="#333"/><text x="' + x(t) + '" y="214" text-anchor="middle">' + t + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="470" height="243" viewBox="0 0 470 243"><rect width="470" height="243" fill="white"/><g font-family="Arial, sans-serif" font-size="13" fill="#222"><text x="235" y="18" text-anchor="middle">Change in impedance during one episode</text>' + body + '<path d="M 141 194 H 421" fill="none" stroke="#333"/>' + ticks + '<text x="281" y="236" text-anchor="middle">Time (seconds)</text></g></svg>';
}

function cancellationRecord5460() {
  const rows = [['right', 'closed', 'left', 'closed', 'right', 'left'], ['left', 'right', 'closed', 'left', 'closed', 'right'], ['closed', 'left', 'right', 'right', 'left', 'closed']];
  const shapes = [];
  rows.forEach((row, iy) => row.forEach((type, ix) => {
    const x = 45 + 81 * ix;
    const y = 39 + 91 * iy;
    if (type === 'closed') shapes.push('<circle cx="' + x + '" cy="' + y + '" r="20"/>');else {
      const rotate = type === 'left' ? 180 : 0;
      shapes.push('<path transform="translate(' + x + ' ' + y + ') rotate(' + rotate + ')" d="M18.13 8.45 A20 20 0 1 1 18.13 -8.45"/>');
    }
    if (type !== 'right') shapes.push('<path d="M' + (x - 6) + ' ' + (y + 29) + 'l12 12m0 -12l-12 12" stroke-width="2.2"/>');
  }));
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 496 273"><rect width="496" height="273" fill="white"/><g fill="none" stroke="#202020" stroke-width="3" stroke-linecap="round">' + shapes.join('') + '</g></svg>\n';
}

function seleniumResponse() {
  const x = v => 77 + (v - 15) * 5.4,
    y = v => 231 - v * 1.77;
  const doses = [15, 35, 50, 75],
    gpx = [50, 97, 99, 100],
    sep = [36, 68, 97, 100];
  const points = a => doses.map((v, i) => x(v) + ',' + y(a[i])).join(' ');
  let svg = '<svg xmlns="http://www.w3.org/2000/svg" width="500" height="302" viewBox="0 0 500 302"><rect width="500" height="302" fill="white"/><g font-family="Arial, sans-serif" fill="#222" font-size="13">';
  svg += '<path d="M77 43V231H415" fill="none" stroke="#292929" stroke-width="1.5"/>';
  for (const v of [0, 25, 50, 75, 100]) svg += '<path d="M72 ' + y(v) + 'h5" stroke="#333"/><text x="66" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>';
  for (const v of doses) svg += '<path d="M' + x(v) + ' 231v5" stroke="#333"/><text x="' + x(v) + '" y="252" text-anchor="middle">' + v + '</text>';
  svg += '<path d="M77 ' + y(95) + 'H415" stroke="#999" stroke-dasharray="3 4"/><text x="421" y="' + (y(95) + 4) + '">95%</text>';
  svg += '<polyline points="' + points(gpx) + '" fill="none" stroke="#111" stroke-width="2"/><polyline points="' + points(sep) + '" fill="none" stroke="#333" stroke-width="2" stroke-dasharray="5 3"/>';
  doses.forEach((d, i) => {
    svg += '<circle cx="' + x(d) + '" cy="' + y(gpx[i]) + '" r="4.3" fill="#111"/><rect x="' + (x(d) - 3.3) + '" y="' + (y(sep[i]) - 3.3) + '" width="6.6" height="6.6" fill="white" stroke="#333" stroke-width="1.6"/>';
  });
  svg += '<line x1="77" y1="20" x2="106" y2="20" stroke="#111" stroke-width="2"/><circle cx="92" cy="20" r="3.6"/><text x="113" y="25">Glutathione peroxidase</text><line x1="281" y1="20" x2="309" y2="20" stroke="#333" stroke-dasharray="5 3"/><rect x="292" y="17" width="6" height="6" fill="white" stroke="#333"/><text x="315" y="25">Selenoprotein P</text><text x="242" y="283" text-anchor="middle">Dietary selenium (µg/day)</text><text transform="translate(21 139) rotate(-90)" text-anchor="middle">Highest-intake value (%)</text></g></svg>';
  return svg;
}

function build5474() {
  const marks = [[65, 85, 'Clock'], [65, 160, 'Fountain'], [333, 85, 'Arch'], [333, 160, 'Kiosk']];
  const labels = marks.map(([x, y, n]) => '<rect x="' + (x - 4) + '" y="' + (y - 4) + '" width="8" height="8" fill="#222"/><text x="' + x + '" y="' + (y + 20) + '" text-anchor="middle">' + n + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="259" viewBox="0 0 400 259"><rect width="400" height="259" fill="white"/><g font-family="Arial,sans-serif" fill="#222" font-size="15"><rect x="27" y="42" width="346" height="161" fill="none" stroke="#555" stroke-width="2"/><text x="200" y="24" text-anchor="middle">North entrance</text><path d="M 200 31 V 61 l -5 -8 M 200 61 l 5 -8" stroke="#333" fill="none" stroke-width="2"/>' + labels + '<path d="M 200 216 V 184 l -5 8 M 200 184 l 5 8" stroke="#333" fill="none" stroke-width="2"/><text x="200" y="240" text-anchor="middle">South entrance</text></g></svg>';
}

function uprightPressure5499() {
  const times = [-2, 0, 1, 2, 3, 4, 5, 6, 7, 8];
  const y = n => 218 - (n - 60) * 2;
  const x = n => 176 + n * 42;
  const series = [[128, 128, 126, 124, 122, 117, 107, 99, 96, 96], [78, 78, 77, 76, 76, 73, 66, 63, 62, 62]];
  const ticks = [];
  for (let i = 60; i <= 140; i += 20) ticks.push('<path d="M87 ' + y(i) + 'h7" stroke="#222"/><text x="81" y="' + (y(i) + 5) + '" text-anchor="end">' + i + '</text>');
  for (let i = -2; i <= 8; i += 1) ticks.push('<path d="M' + x(i) + ' 219v5" stroke="#222"/><text x="' + x(i) + '" y="244" text-anchor="middle">' + i + '</text>');
  const curves = series.map((values, n) => '<polyline points="' + values.map((v, i) => x(times[i]) + ',' + y(v)).join(' ') + '" fill="none" stroke="#252525" stroke-width="2.5" ' + (n ? 'stroke-dasharray="7 5"' : '') + '/>' + values.map((v, i) => n ? '<rect x="' + (x(times[i]) - 3) + '" y="' + (y(v) - 3) + '" width="6" height="6" fill="white" stroke="#222"/>' : '<circle cx="' + x(times[i]) + '" cy="' + y(v) + '" r="3.4" fill="#222"/>').join('')).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 570 290"><rect width="570" height="290" fill="white"/><g font-family="Arial,sans-serif" font-size="16" fill="#171717"><path d="M92 44V219H526" stroke="#222" stroke-width="2" fill="none"/><path d="M176 49V218" stroke="#777" stroke-dasharray="2 4"/><text x="174" y="40" text-anchor="middle">Stand</text><path d="M285 32h29" stroke="#222" stroke-width="2.5"/><text x="320" y="37">Systolic</text><path d="M400 32h28" stroke="#222" stroke-width="2.5" stroke-dasharray="7 5"/><text x="433" y="37">Diastolic</text>' + ticks.join('') + curves + '<text x="308" y="273" text-anchor="middle">Time relative to standing (min)</text><text transform="translate(27,134) rotate(-90)" text-anchor="middle">Pressure (mm Hg)</text></g></svg>\n';
}

function chainSizes() {
  const x0 = 73,
    y0 = 171,
    y = v => 171 - 1.5 * v;
  const chart = [[113, 70, 0], [148, 20, 1], [254, 30, 0], [289, 80, 1]].map(([x, v, s]) => '<rect x="' + x + '" y="' + y(v) + '" width="31" height="' + (y0 - y(v)) + '" fill="' + (s ? 'white' : '#424242') + '" stroke="#222"/>').join('');
  const ticks = [0, 20, 40, 60, 80].map(v => '<line x1="72" y1="' + y(v) + '" x2="350" y2="' + y(v) + '" stroke="#ddd"/><text x="65" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 476 235"><rect width="476" height="235" fill="white"/><g font-family="Arial,sans-serif" font-size="14" fill="#222">' + ticks + '<path d="M 73 36 V 171 H 351" fill="none" stroke="#222" stroke-width="1.5"/>' + chart + '<text x="146" y="193" text-anchor="middle">1</text><text x="286" y="193" text-anchor="middle">4</text><text x="219" y="221" text-anchor="middle">Chain mass (millions of daltons)</text><text x="19" y="107" transform="rotate(-90 19 107)" text-anchor="middle">Polymer mass (%)</text><rect x="353" y="58" width="14" height="14" fill="#424242" stroke="#222"/><text x="374" y="70">Flare</text><rect x="353" y="87" width="14" height="14" fill="white" stroke="#222"/><text x="374" y="99">Recovery</text></g></svg>';
}

function fillingRecord5581() {
  const x = t => 110 + t * 5.5,
    y = v => 230 - v * 4;
  const curves = [[32, 28, 22, 20, 29, 32], [28, 28, 29, 28, 28, 28]];
  const times = [0, 10, 20, 30, 45, 60];
  const ticks = [0, 10, 20, 30, 40].map(v => '<path d="M104 ' + y(v) + 'h6" stroke="#222"/><text x="98" y="' + (y(v) + 5) + '" text-anchor="end">' + v + '</text>').join('') + [0, 15, 30, 45, 60].map(v => '<path d="M' + x(v) + ' 231v5" stroke="#222"/><text x="' + x(v) + '" y="252" text-anchor="middle">' + v + '</text>').join('');
  const series = curves.map((values, k) => '<polyline points="' + values.map((v, i) => x(times[i]) + ',' + y(v)).join(' ') + '" fill="none" stroke="#222" stroke-width="2.6" ' + (k ? 'stroke-dasharray="8 6"' : '') + '/>' + values.map((v, i) => k ? '<rect x="' + (x(times[i]) - 3.2) + '" y="' + (y(v) - 3.2) + '" width="6.4" height="6.4" fill="white" stroke="#222"/>' : '<circle cx="' + x(times[i]) + '" cy="' + y(v) + '" r="3.6" fill="#222"/>').join('')).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 294"><rect width="500" height="294" fill="white"/><g font-family="Arial,sans-serif" font-size="16" fill="#161616"><path d="M110 67V230H450" fill="none" stroke="#222" stroke-width="2"/><path d="M72 31h28" stroke="#222" stroke-width="2.6"/><circle cx="86" cy="31" r="3" fill="#222"/><text x="106" y="36">Left atrium</text><path d="M250 31h28" stroke="#222" stroke-width="2.6" stroke-dasharray="8 6"/><rect x="261" y="28" width="6" height="6" stroke="#222" fill="white"/><text x="284" y="36">Right atrium</text>' + ticks + series + '<text x="280" y="281" text-anchor="middle">Time after meal (min)</text><text transform="translate(34,149) rotate(-90)" text-anchor="middle">Atrial volume (mL)</text></g></svg>\n';
}

function wallProfiles() {
  const x = d => 82 + 125 * d,
    y = v => 195 - 140 * v;
  const ticksY = [0, 0.25, 0.5, 0.75, 1].map(v => '<path d="M82 ' + y(v) + ' H355" stroke="#ddd"/><text x="72" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
  const ticksX = [0, 1, 2].map(d => '<path d="M' + x(d) + ' 195 v5" stroke="#222"/><text x="' + x(d) + '" y="217" text-anchor="middle">' + d + '</text>').join('');
  const line = (vs, dash) => '<polyline fill="none" stroke="#222" stroke-width="3" ' + (dash ? 'stroke-dasharray="8 5"' : '') + ' points="' + vs.map((v, i) => x(i) + ',' + y(v)).join(' ') + '"/>';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 486 260"><rect width="486" height="260" fill="white"/><g font-family="Arial,sans-serif" font-size="15" fill="#222">' + ticksY + ticksX + '<path d="M82 47 V195 H355" fill="none" stroke="#222"/>' + line([0, .50, 1], false) + line([0, .20, .40], true) + '<text x="195" y="246" text-anchor="middle">Distance inward from wall (mm)</text><text x="19" y="125" transform="rotate(-90 19 125)" text-anchor="middle">Axial velocity (m/s)</text><path d="M359 78 h38" stroke="#222" stroke-width="3"/><text x="403" y="84">Site A</text><path d="M359 109 h38" stroke="#222" stroke-width="3" stroke-dasharray="8 5"/><text x="403" y="115">Site B</text></g></svg>';
}

function field5698() {
  const x = value => 88 + value * 8;
  const ticks = [0, 10, 20, 30, 40].map(value => '<path d="M' + x(value) + ' 187v6" stroke="#171717"/><text x="' + x(value) + '" y="214" text-anchor="middle">' + value + '</text>').join('');
  const rows = [[78, 30, '1 m'], [138, 31, '2 m']].map(([y, value, label]) => '<text x="73" y="' + (y + 6) + '" text-anchor="end">' + label + '</text><path d="M88 ' + y + 'H' + x(value) + '" stroke="#333" stroke-width="8"/><text x="' + (x(value) + 12) + '" y="' + (y + 6) + '">' + value + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 470 263"><rect width="470" height="263" fill="white"/><g fill="#171717" font-family="Arial,sans-serif" font-size="18"><text x="18" y="28">Screen distance</text><path d="M88 48v139h320" fill="none" stroke="#171717" stroke-width="1.8"/>' + rows + ticks + '<text x="248" y="247" text-anchor="middle">Reported field diameter (cm)</text></g></svg>\n';
}

function coronary5780() {
  const x = n => 314 + n * 6.5;
  const ticks = [-15, -10, -5, 0, 5, 10, 15, 20].map(n => '<path d="M' + x(n) + ' 220v5" stroke="#222"/><text x="' + x(n) + '" y="246" text-anchor="middle">' + n + '</text>').join('');
  const bars = [[65, 8], [98, -12], [161, 20], [194, 10]].map(([y, n], i) => '<text x="193" y="' + (y + 6) + '" text-anchor="end">' + (i % 2 ? 'Former aneurysm' : 'Adjacent') + '</text><path d="M314 ' + y + 'H' + x(n) + '" stroke="' + (i % 2 ? '#222' : '#777') + '" stroke-width="13"/>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 285"><rect width="480" height="285" fill="white"/><g font-family="Arial,sans-serif" font-size="16" fill="#161616"><text x="14" y="35" font-weight="bold">Acetylcholine</text><text x="14" y="134" font-weight="bold">Nitrate</text><path d="M314 43v177M216.5 220H444" stroke="#303030" fill="none"/>' + bars + ticks + '<text x="292" y="274" text-anchor="middle">Change in coronary diameter (%)</text></g></svg>\n';
}

function coronaryPullback5788() {
  const y = p => 212 - (p - 75) * 4.6;
  const tx = (x, yy, v, anchor = 'middle') => '<text x="' + x + '" y="' + yy + '" text-anchor="' + anchor + '">' + v + '</text>';
  const grid = [75, 80, 85, 90, 95, 100].map(v => '<path d="M64 ' + y(v) + 'H396" stroke="#dedede"/>' + tx(55, y(v) + 4, v, 'end')).join('');
  const readout = (x, p, delta) => '<circle cx="' + x + '" cy="' + y(p) + '" r="3.6"/>' + tx(x, y(p) + delta, p);
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 455 265"><rect width="455" height="265" fill="white"/><g font-family="Arial,sans-serif" font-size="13" fill="#222">' + grid + '<path d="M64 73V213H399" stroke="#222" fill="none"/><path d="M70 ' + y(100) + 'H390" stroke="#555" stroke-width="2.5" stroke-dasharray="8 5"/><path d="M70 ' + y(79) + 'H175L288 ' + y(97) + 'H390" fill="none" stroke="#222" stroke-width="2.8"/>' + readout(115, 79, -8) + readout(345, 97, 20) + tx(345, y(100) - 9, 100) + tx(117, 238, 'Wire distal') + tx(335, 238, 'Wire beside reference') + '<path d="M79 25h25" stroke="#222" stroke-width="2.8"/>' + tx(109, 29, 'Wire', 'start') + '<path d="M193 25h25" stroke="#555" stroke-width="2.5" stroke-dasharray="7 4"/>' + tx(224, 29, 'Aortic reference', 'start') + '<text transform="translate(15 145) rotate(-90)" text-anchor="middle">Pressure (mm Hg)</text></g></svg>\n';
}

function retinal5819() {
  const y = v => 190 - v * .46;
  const ticks = [0, 100, 200, 300].map(n => '<path d="M73 ' + y(n) + 'h7" stroke="#222"/><text x="65" y="' + (y(n) + 5) + '" text-anchor="end">' + n + '</text>').join('');
  const bars = [[130, 150], [170, 145], [287, 300], [327, 70]].map(([x, v], i) => '<rect x="' + x + '" y="' + y(v) + '" width="28" height="' + v * .46 + '" fill="' + (i % 2 ? '#222' : '#aaa') + '"/><text x="' + (x + 14) + '" y="' + (y(v) - 6) + '" text-anchor="middle">' + v + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 265"><rect width="440" height="265" fill="white"/><g font-family="Arial,sans-serif" font-size="16" fill="#141414"><text x="18" y="23">Amplitude magnitude (μV)</text><path d="M80 42v148h300" fill="none" stroke="#222"/>' + ticks + bars + '<text x="163" y="214" text-anchor="middle">a-wave</text><text x="322" y="214" text-anchor="middle">b-wave</text><rect x="65" y="235" width="15" height="15" fill="#aaa"/><text x="87" y="248">Unaffected brother</text><rect x="259" y="235" width="15" height="15" fill="#222"/><text x="281" y="248">Affected boy</text></g></svg>\n';
}

function assay5856() {
  const x = n => 69 + n * 1.42,
    y = n => 264 - n * .92;
  const marks = [0, 50, 100, 150, 200].map(n => '<path d="M' + x(n) + ' 264v5M64 ' + y(n) + 'h5" stroke="#222"/><text x="' + x(n) + '" y="287" text-anchor="middle">' + n + '</text><text x="55" y="' + (y(n) + 5) + '" text-anchor="end">' + n + '</text>').join('');
  const pts = [[50, 55], [100, 110], [200, 220]].map(([a, b]) => '<circle cx="' + x(a) + '" cy="' + y(b) + '" r="5" fill="#171717"/><text x="' + (x(a) - 8) + '" y="' + (y(b) - 8) + '" text-anchor="end">' + b + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 430 331"><rect width="430" height="331" fill="white"/><g fill="#151515" font-family="Arial,sans-serif" font-size="16"><text x="17" y="24">Mean analyzer reading (units/L)</text><path d="M69 42v222h318" stroke="#222" fill="none"/><path d="M69 264L374.3 66.2" stroke="#777" stroke-width="2" stroke-dasharray="7 4"/>' + marks + pts + '<text x="220" y="315" text-anchor="middle">Reference concentration (units/L)</text></g></svg>\n';
}

function reactiveFlow5922() {
  const label = (x, y, s, a = 'middle') => '<text x="' + x + '" y="' + y + '" text-anchor="' + a + '">' + s + '</text>';
  const y = v => 215 - v * 3.4;
  const axes = [0, 15, 30, 45].map(v => '<path d="M58 ' + y(v) + ' H444" stroke="#ddd"/>' + label(51, y(v) + 4, v, 'end')).join('');
  const values = [[45, 35], [35, 35], [25, 30], [15, 30]];
  const bars = values.map(([a, b], i) => {
    const x = 82 + 95 * i;
    return '<rect x="' + x + '" y="' + y(a) + '" width="24" height="' + (215 - y(a)) + '" fill="#555"/><rect x="' + (x + 25) + '" y="' + y(b) + '" width="24" height="' + (215 - y(b)) + '" fill="#ddd" stroke="#333"/>' + label(x + 12, y(a) - 4, a) + label(x + 37, y(b) - 4, b) + label(x + 25, 235, 15 * i + '–' + 15 * (i + 1));
  }).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 470 270"><rect width="470" height="270" fill="white"/><g font-family="Arial,sans-serif" font-size="13" fill="#222">' + axes + bars + '<path d="M58 50V215H448" stroke="#222" fill="none"/><rect x="130" y="13" width="17" height="12" fill="#555"/>' + label(152, 24, 'Condition A', 'start') + '<rect x="248" y="13" width="17" height="12" fill="#ddd" stroke="#333"/>' + label(271, 24, 'Condition B', 'start') + label(248, 257, 'Seconds after release') + '<text transform="translate(15 137) rotate(-90)" text-anchor="middle">Mean flow (mL/min)</text></g></svg>\n';
}

function diastolicGradient5958() {
  const xForTime = time => 80 + 320 * time / 400;
  const yForPressure = pressure => 222 - pressure * 1.72;
  const elements = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 460 282"><rect width="460" height="282" fill="white"/><g font-family="Arial,sans-serif" font-size="13" fill="#222">', '<path d="M80 41V222H401" fill="none" stroke="#222" stroke-width="1.5"/>'];
  for (const time of [0, 100, 200, 300, 400]) {
    const x = xForTime(time).toFixed(1);
    elements.push('<path d="M' + x + ' 222v5" stroke="#222"/><text x="' + x + '" y="244" text-anchor="middle">' + time + '</text>');
  }
  for (const pressure of [0, 25, 50, 75, 100]) {
    const y = yForPressure(pressure);
    elements.push('<path d="M75 ' + y.toFixed(1) + 'h5" stroke="#222"/><text x="69" y="' + (y + 4).toFixed(1) + '" text-anchor="end">' + pressure + '</text>');
  }
  for (const halfTime of [300, 150]) {
    const points = [];
    for (let time = 0; time <= 400; time += 5) {
      const pressure = 100 * Math.exp(-Math.log(2) * time / halfTime);
      points.push(xForTime(time).toFixed(1) + ',' + yForPressure(pressure).toFixed(1));
    }
    const dash = halfTime === 150 ? ' stroke-dasharray="6 4"' : '';
    elements.push('<polyline points="' + points.join(' ') + '" fill="none" stroke="#222" stroke-width="2.5"' + dash + '/>');
  }
  elements.push('<path d="M120 24h27 M240 24h27" stroke="#222" stroke-width="2.3" fill="none"/><path d="M240 24h27" stroke="white" stroke-width="3"/><path d="M240 24h27" stroke="#222" stroke-width="2.3" stroke-dasharray="6 4"/><text x="153" y="28">Trial 1</text><text x="273" y="28">Trial 2</text><text x="240" y="269" text-anchor="middle">Time in diastole (ms)</text><text transform="translate(18 132) rotate(-90)" text-anchor="middle">Aorta − LV pressure (mm Hg)</text></g></svg>');
  return elements.join('');
}

function flow5969() {
  const x = flow => 69 + flow * 44;
  const y = pressure => 207 - 6 * (pressure - 15);
  const label = (xx, yy, s, anchor = 'middle') => '<text x="' + xx + '" y="' + yy + '" text-anchor="' + anchor + '">' + s + '</text>';
  const values = [[38, 38, 37, 37], [37, 32, 26, 21]];
  const series = values.map((v, i) => '<polyline points="' + v.map((p, k) => x(1 + 2 * k) + ',' + y(p)).join(' ') + '" stroke="#222" stroke-width="2.5" fill="none" ' + (i ? 'stroke-dasharray="6 3"' : '') + '/>' + v.map((p, k) => '<circle cx="' + x(1 + 2 * k) + '" cy="' + y(p) + '" r="3.2" stroke="#222" fill="' + (i ? 'white' : '#222') + '"/>').join('') + label(393, y(v[3]) + 4, i ? 'B' : 'A')).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 263"><rect width="440" height="263" fill="white"/><g font-family="Arial,sans-serif" fill="#222" font-size="14">' + [15, 20, 25, 30, 35, 40].map(p => '<path d="M65 ' + y(p) + ' H388" stroke="#ddd"/>' + label(58, y(p) + 4, p, 'end')).join('') + '<path d="M69 37 V207 H390" fill="none" stroke="#222"/>' + [1, 3, 5, 7].map(f => label(x(f), 229, f)).join('') + label(225, 252, 'Supplemental oxygen flow (L/min)') + '<text transform="translate(21 124) rotate(-90)" text-anchor="middle">End-tidal CO₂ (mm Hg)</text>' + series + '</g></svg>\n';
}

function respiration5996() {
  const left = 150,
    x = t => left + t * 87,
    pulses = [0.5, 1.3, 2.1, 2.9, 3.7];
  const pulseShape = t => t < 0 ? 0 : t < 0.065 ? t / 0.065 : t < 0.34 ? Math.exp(-(t - 0.065) / 0.096) : 0;
  const trace = (y, fn) => Array.from({
    length: 481
  }, (_, i) => {
    const t = i / 120;
    return x(t).toFixed(2) + ',' + (y - fn(t)).toFixed(2);
  }).join(' ');
  const artery = trace(90, t => pulses.reduce((s, p) => s + 32 * pulseShape(t - p), 0));
  const flow = trace(185, t => pulses.reduce((s, p, i) => s + (i % 2 === 1 ? 25 : 14) * pulseShape(t - p - 0.038), 0));
  const ticks = [0, 1, 2, 3, 4].map(i => '<path d="M' + x(i) + ' 215v5" stroke="#111"/><text x="' + x(i) + '" y="240" text-anchor="middle">' + i + '</text>').join('');
  const marks = [1.3, 2.9].map(i => {
    const a = x(i + .112);
    return '<path d="M' + (a - 5) + ' 128h10l-5 9z" fill="#111"/>';
  }).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 545 292"><rect width="545" height="292" fill="white"/><g font-family="Arial,sans-serif" font-size="16" fill="#171717"><text x="12" y="76">Arterial pressure</text><text x="12" y="181">Flow at trigger</text><path d="M150 165H498" stroke="#555" stroke-dasharray="5 4"/><text x="149" y="32">▼ Assisted breath</text><text x="323" y="32">– – Trigger threshold</text><polyline points="' + artery + '" fill="none" stroke="#161616" stroke-width="2.2"/><polyline points="' + flow + '" fill="none" stroke="#161616" stroke-width="2.2"/>' + marks + '<path d="M150 215H498" stroke="#111"/>' + ticks + '<text x="324" y="271" text-anchor="middle">Time (seconds)</text></g></svg>\n';
}

function positions6015() {
  const xs = [124, 285, 446];
  function panel(top, label, units, min, max, values) {
    const y = v => top + 90 - (v - min) * 90 / (max - min);
    const mid = (min + max) / 2;
    const ticks = [min, mid, max].map(v => '<path d="M95 ' + y(v) + 'H467" stroke="#d4d4d4"/><text x="86" y="' + (y(v) + 5) + '" text-anchor="end">' + v + '</text>').join('');
    const points = values.map((v, i) => xs[i] + ',' + y(v)).join(' ');
    const dots = values.map((v, i) => '<circle cx="' + xs[i] + '" cy="' + y(v) + '" r="4" fill="#222"/><text x="' + xs[i] + '" y="' + (y(v) - 11) + '" text-anchor="middle">' + v + '</text>').join('');
    return '<text x="22" y="' + (top - 18) + '" font-weight="bold">' + label + ' (' + units + ')</text>' + ticks + '<polyline fill="none" stroke="#222" stroke-width="2.3" points="' + points + '"/>' + dots;
  }
  const labels = ['Neutral', 'Rotated right', 'Neutral again'].map((s, i) => '<text x="' + xs[i] + '" y="474" text-anchor="middle">' + s + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 525 492"><rect width="525" height="492" fill="white"/><g font-family="Arial,sans-serif" font-size="16" fill="#151515">' + panel(42, 'Basilar mean velocity', 'cm/s', 0, 60, [44, 16, 43]) + panel(197, 'Middle cerebral mean velocity', 'cm/s', 0, 80, [56, 55, 56]) + panel(351, 'Mean arterial pressure', 'mm Hg', 60, 120, [92, 91, 92]) + labels + '</g></svg>\n';
}

function exerciseOxygen6048() {
  const pts = [{
    title: 'Oxygen uptake per heartbeat',
    unit: 'mL O₂/beat',
    v: [10, 10]
  }, {
    title: 'Arterial–mixed venous O₂ difference',
    unit: 'mL O₂/dL blood',
    v: [10, 15]
  }];
  const panels = pts.map((p, i) => {
    const left = 68 + i * 312,
      base = 204,
      y = v => base - v * 8;
    const ticks = [0, 5, 10, 15].map(n => '<path d="M' + (left - 4) + ' ' + y(n) + 'h4" stroke="#252525"/><text x="' + (left - 9) + '" y="' + (y(n) + 4) + '" text-anchor="end">' + n + '</text>').join('');
    const bars = p.v.map((v, j) => {
      const xpos = left + 41 + j * 96;
      return '<rect x="' + xpos + '" y="' + y(v) + '" width="48" height="' + (base - y(v)) + '" fill="#c7c7c7" stroke="#252525"/><text x="' + (xpos + 24) + '" y="225" text-anchor="middle">' + (j ? '80 W' : '40 W') + '</text>';
    }).join('');
    return '<text x="' + (left + 96) + '" y="26" text-anchor="middle" font-size="16">' + p.title + '</text><text x="' + (left + 96) + '" y="49" text-anchor="middle">' + p.unit + '</text><path d="M' + left + ' 64V204h204" fill="none" stroke="#252525"/>' + ticks + bars;
  }).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 658 262"><rect width="658" height="262" fill="white"/><g font-family="Arial,sans-serif" font-size="15" fill="#242424">' + panels + '<text x="329" y="252" text-anchor="middle">Bicycle workload</text></g></svg>\n';
}

function recovery6057() {
  const left = 100;
  const top = 45;
  const bottom = 255;
  const step = 22;
  const y = value => bottom - value * (bottom - top) / 100;
  const x = minute => left + (minute + 4) * step;
  const series = values => values.map(([t, v]) => [x(t), y(v)].join(',')).join(' ');
  const vehicle = [[-4, 40], [-2, 37], [0, 34], [1, 50], [2, 64], [3, 45], [4, 27], [6, 16], [8, 12], [10, 10], [12, 10]];
  const inhibitor = [[-4, 40], [-2, 37], [0, 34], [1, 51], [2, 66], [3, 75], [4, 83], [6, 89], [8, 91], [10, 90], [12, 90]];
  const xticks = [-4, 0, 4, 8, 12].map(t => '<path d="M' + x(t) + ' ' + bottom + 'v5" stroke="black"/><text x="' + x(t) + '" y="280" text-anchor="middle">' + t + '</text>').join('');
  const yticks = [0, 25, 50, 75, 100].map(v => '<path d="M95 ' + y(v) + 'h5" stroke="black"/><text x="86" y="' + (y(v) + 5) + '" text-anchor="end">' + v + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 585 333"><rect width="585" height="333" fill="white"/><g fill="#191919" font-family="Arial, sans-serif" font-size="15"><path d="M100 41V255H456" stroke="#191919" stroke-width="1.7" fill="none"/>' + xticks + yticks + '<path d="M188 40V255" stroke="#888" stroke-dasharray="3 4"/><text x="188" y="28" text-anchor="middle">Reoxygenation</text><polyline points="' + series(vehicle) + '" stroke="black" stroke-width="2.5" fill="none"/><polyline points="' + series(inhibitor) + '" stroke="black" stroke-width="2.5" stroke-dasharray="7 4" fill="none"/><text x="464" y="' + (y(90) + 5) + '">With inhibitor</text><text x="464" y="' + (y(10) + 5) + '">Vehicle</text><text x="276" y="312" text-anchor="middle">Time relative to reoxygenation (min)</text><text transform="translate(26 147) rotate(-90)" text-anchor="middle">Potential (% of baseline)</text></g></svg>';
}

function portalPlate6126() {
  const labels = [['A', 75], ['B', 161], ['C', 204], ['D', 247], ['E', 297]].map(([x, y]) => '<path d="M55 ' + y + 'H106" stroke="#555" stroke-dasharray="3 4"/><text x="34" y="' + (y + 5) + '" text-anchor="middle">' + x + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 355"><rect width="560" height="355" fill="white"/><g font-family="Arial,sans-serif" font-size="17" fill="#222"><path d="M95 44Q160 0 283 28Q356 32 421 84L379 139Q333 166 295 163L252 162Q162 157 104 122Z" fill="#f0f0f0" stroke="#555" stroke-width="2"/><path d="M252 163Q257 216 232 270L261 280Q289 214 283 163Z" fill="#ccc" stroke="#555" stroke-width="2"/><path d="M102 292Q179 263 247 273Q308 282 374 260L384 289Q304 316 247 304Q166 291 116 323Z" fill="#f2f2f2" stroke="#555" stroke-width="2"/><g fill="none" stroke="#222" stroke-width="3"><path d="M145 56l27 19 20 9 21 22 26 24 16 22 1 8M187 44l-15 31M216 48l-24 36M241 61l-28 45M294 45l-13 27-14 31-7 28 0 28M338 57l-30 17-28-2M349 95l-33 8-22 14-17 20-9 23M375 107l-23 18-30 4-25 11-22 21"/></g>' + labels + '<g stroke="#555" stroke-dasharray="3 4" fill="none"><path d="M106 75h223M106 161h191M106 204h182M106 247h160M106 297h185"/></g><text x="436" y="85">Liver</text><text x="321" y="211">Fibrous remnant</text><text x="399" y="282">Duodenum</text><text x="278" y="342" text-anchor="middle">Schematic longitudinal section</text></g></svg>\n';
}

function valsalva6140() {
  const baseline = [80, 80, 80, 92, 83, 77, 73, 74, 76, 79, 80, 72, 83, 86, 84, 82, 80];
  const amps = [36, 36, 36, 37, 29, 23, 19, 17, 16, 17, 17, 25, 44, 47, 42, 39, 36];
  const reserve = [80, 80, 80, 92, 91, 90, 89, 90, 90, 91, 91, 76, 80, 81, 80, 80, 80];
  const keep = [36, 36, 36, 38, 37, 36, 36, 37, 36, 35, 35, 32, 35, 36, 36, 36, 36];
  const wave = [[0, 0], [.08, .82], [.16, 1], [.25, .84], [.38, .53], [.43, .58], [.54, .4], [.70, .20], [.88, .06]];
  function panel(name, y0, diastolic, amplitude) {
    const y = p => y0 - (p - 60) * .94,
      x = t => 85 + t * 22.5;
    const points = diastolic.flatMap((d, j) => wave.map(([pd, f]) => x(j + pd).toFixed(1) + ',' + y(d + amplitude[j] * f).toFixed(1))).join(' ');
    const ticks = [60, 90, 120].map(n => '<text x="67" y="' + (y(n) + 5) + '" text-anchor="end">' + n + '</text>').join('');
    const gates = [3, 11].map(t => '<path d="M' + x(t) + ' ' + (y0 - 77) + 'v78" stroke="#666" stroke-dasharray="4 3"/>').join('');
    return '<text x="20" y="' + (y0 - 36) + '">' + name + '</text><path d="M78 ' + (y0 - 77) + 'V' + y0 + 'H473" fill="none" stroke="#444"/>' + ticks + gates + '<polyline points="' + points + '" stroke="#191919" stroke-width="1.8" fill="none"/>';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 550 310"><rect width="550" height="310" fill="white"/><g font-family="Arial,sans-serif" font-size="15" fill="#222"><text x="280" y="25" text-anchor="middle">Arterial pressure (mm Hg)</text>' + panel('A', 136, baseline, amps) + panel('B', 242, reserve, keep) + '<text x="153" y="267" text-anchor="middle">Strain begins</text><text x="332" y="267" text-anchor="middle">Strain ends</text><text x="281" y="292" text-anchor="middle">Time</text></g></svg>\n';
}

function auditoryMasking6273() {
  const left = 84,
    bottom = 254;
  const x = gap => left + gap * 0.98;
  const y = threshold => bottom - threshold * 6.25;
  const gaps = [0, 100, 200, 400];
  const path = values => values.map((v, i) => (i ? 'L' : 'M') + x(gaps[i]) + ' ' + y(v)).join(' ');
  const series = (values, dashed) => {
    const stroke = dashed ? ' stroke-dasharray="7 5"' : '';
    const markers = values.map((v, i) => dashed ? '<rect x="' + (x(gaps[i]) - 3) + '" y="' + (y(v) - 3) + '" width="6" height="6" fill="white" stroke="#222"/>' : '<circle cx="' + x(gaps[i]) + '" cy="' + y(v) + '" r="3.5" fill="#222"/>').join('');
    return '<path d="' + path(values) + '" fill="none" stroke="#222" stroke-width="2.2"' + stroke + '/>' + markers;
  };
  const xticks = [0, 100, 200, 300, 400].map(g => '<path d="M' + x(g) + ' 254v5" stroke="#222"/><text x="' + x(g) + '" y="281" text-anchor="middle">' + g + '</text>').join('');
  const yticks = [0, 5, 10, 15, 20, 25, 30].map(v => '<path d="M79 ' + y(v) + 'h5" stroke="#222"/><text x="72" y="' + (y(v) + 5) + '" text-anchor="end">' + v + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 630 326"><rect width="630" height="326" fill="white"/><g font-family="Arial,sans-serif" font-size="16" fill="#222"><text x="300" y="25" text-anchor="middle" font-size="18">Detection of a 1000-Hz tone in noise</text><path d="M84 62V254h402" stroke="#222" fill="none"/>' + xticks + yticks + series([26, 13, 5, 1], false) + series([26, 22, 16, 8], true) + '<text x="482" y="210">Affected ear</text><text x="482" y="251">Healthy ear</text><text x="285" y="312" text-anchor="middle">Width of silent frequency band (Hz)</text><text transform="translate(22 160) rotate(-90)" text-anchor="middle">Threshold elevation (dB)</text></g></svg>\n';
}

function arch6298() {
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 650 340"><rect width="650" height="340" fill="white"/><g fill="none" stroke="#555" stroke-linecap="round"><path d="M111 276V234C111 128 194 112 318 152S478 202 480 279" stroke-width="37"/><path d="M182 144L129 67M243 141L221 55M287 148L309 57M348 165L419 123" stroke-width="20"/><path d="M419 123L441 109" stroke-width="7"/><path d="M441 109L515 68" stroke-width="20"/></g><g font-family="Arial,sans-serif" font-size="17" fill="#181818"><text x="13" y="48">Brachiocephalic</text><text x="33" y="68">trunk</text><text x="164" y="22">Left common</text><text x="182" y="41">carotid</text><text x="278" y="35">Left vertebral</text><text x="469" y="40">Left subclavian</text><text x="528" y="85">To arm</text><text x="437" y="153">X</text><path d="M443 136L433 120" stroke="#222" stroke-width="2"/><text x="25" y="313">Ascending aorta</text><text x="408" y="313">Descending aorta</text></g></svg>\n';
}

function placentalFlow6310() {
  const rows = [[110, 'A', 90, 120], [215, 'B', 160, 130]];
  const vessels = rows.map(([y, name, incoming, outgoing]) => '<path d="M86 ' + y + 'H465" stroke="#393939" stroke-width="5" fill="none"/>' + [173, 409].map(x => '<path d="M' + (x - 9) + ' ' + (y - 7) + 'l11 7 -11 7" stroke="#333" stroke-width="3" fill="none"/>').join('') + '<text x="66" y="' + (y + 6) + '" text-anchor="middle">' + name + '</text>' + '<text x="157" y="' + (y - 16) + '" text-anchor="middle">' + incoming + '</text>' + '<text x="407" y="' + (y - 16) + '" text-anchor="middle">' + outgoing + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 545 273"><rect width="545" height="273" fill="white"/><g font-family="Arial,sans-serif" font-size="18" fill="#222"><text x="272" y="28" text-anchor="middle">Mean arterial flow (mL/min)</text><text x="112" y="58" text-anchor="middle" font-size="16">From fetus</text><text x="425" y="58" text-anchor="middle" font-size="16">Toward placenta</text><path d="M277 110V215" stroke="#393939" stroke-width="5"/>' + vessels + '<text x="292" y="168">X</text></g></svg>\n';
}

function exerciseOxygen6351() {
  const values = [0.8, 1.4, 1.8, 2.0];
  const labels = ['0–30', '30–60', '60–90', '90–120'];
  const centers = [145, 240, 335, 430];
  const y = value => 238 - value * 80;
  const ticks = [0, 0.5, 1.0, 1.5, 2.0, 2.5].map(value => '<path d="M70 ' + y(value) + 'h8" stroke="#222"/><text x="62" y="' + (y(value) + 5) + '" text-anchor="end">' + value.toFixed(1) + '</text>').join('');
  const bars = values.map((value, i) => '<rect x="' + (centers[i] - 24) + '" y="' + y(value) + '" width="48" height="' + (238 - y(value)) + '" fill="#686868"/><text x="' + centers[i] + '" y="' + (y(value) + 20) + '" fill="white" text-anchor="middle">' + value.toFixed(1) + '</text><text x="' + centers[i] + '" y="263" text-anchor="middle">' + labels[i] + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 610 310"><rect width="610" height="310" fill="white"/><g font-family="Arial,sans-serif" font-size="16" fill="#222"><path d="M78 34V238h437" fill="none" stroke="#222"/>' + ticks + bars + '<path d="M78 78h440" stroke="#222" stroke-width="2" stroke-dasharray="6 4"/><text x="519" y="73" font-size="14">Required</text><text x="295" y="294" text-anchor="middle">Exercise interval (seconds)</text><text transform="translate(22 138) rotate(-90)" text-anchor="middle">Oxygen uptake (L/min)</text></g></svg>\n';
}

function field6364() {
  const spacing = 14,
    side = 196,
    y0 = 43,
    paths = [];
  function point(x, y, affected) {
    const weight = affected ? Math.exp(-((x - 115) ** 2 + (y - 98) ** 2) / 630) : 0;
    return [x + 12 * weight, y - 7 * weight];
  }
  for (const [offset, affected] of [[29, false], [255, true]]) {
    for (let edge = 0; edge <= side; edge += spacing) {
      for (const vertical of [false, true]) {
        const pts = [];
        for (let k = 0; k <= side; k += 2) {
          const [x, y] = point(vertical ? edge : k, vertical ? k : edge, affected);
          pts.push((offset + x).toFixed(1) + ',' + (y0 + y).toFixed(1));
        }
        paths.push('<polyline points="' + pts.join(' ') + '"/>');
      }
    }
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 260"><rect width="480" height="260" fill="white"/><g font-family="Arial,sans-serif" font-size="16" fill="#181818" text-anchor="middle"><text x="127" y="28">Right eye</text><text x="353" y="28">Left eye</text></g><g stroke="#242424" stroke-width="1.05" fill="none">' + paths.join('') + '</g><g fill="#111"><circle cx="127" cy="141" r="2.6"/><circle cx="353" cy="141" r="2.6"/></g></svg>\n';
}

function audiogram6378() {
  const xs = [84, 154, 224, 294, 364, 434],
    hz = [250, 500, 1000, 2000, 4000, 8000],
    air = [10, 10, 15, 35, 50, 55],
    bone = [5, 5, 5, 10, 10],
    y = d => 53 + 2.6 * d;
  const a = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 495 278"><rect width="495" height="278" fill="white"/><g font-family="Arial,sans-serif" fill="#181818" font-size="13">'];
  for (let d = 0; d <= 60; d += 10) a.push('<path stroke="#ddd" d="M75 ' + y(d) + 'h368"/><text x="62" y="' + (y(d) + 4) + '" text-anchor="end">' + d + '</text>');
  xs.forEach((x, i) => a.push('<path stroke="#e0e0e0" d="M' + x + ' 49v165"/><text x="' + x + '" y="236" text-anchor="middle">' + hz[i] + '</text>'));
  a.push('<text x="246" y="262" text-anchor="middle">Frequency (Hz)</text><text transform="translate(19 137) rotate(-90)" text-anchor="middle">Hearing threshold (dB HL)</text><text x="83" y="25">×  Air conduction</text><text x="255" y="25">]  Masked bone conduction</text>');
  a.push('<polyline fill="none" stroke="#222" stroke-width="1.5" points="' + xs.map((x, i) => x + ',' + y(air[i])).join(' ') + '"/>');
  xs.forEach((x, i) => a.push('<path stroke="#111" stroke-width="2" d="M' + (x - 4) + ' ' + (y(air[i]) - 4) + 'l8 8m-8 0l8 -8"/>'));
  bone.forEach((v, i) => a.push('<path fill="none" stroke="#111" stroke-width="2" d="M' + (xs[i] - 2) + ' ' + (y(v) - 5) + 'h7v10h-7"/>'));
  return a.join('') + '</g></svg>\n';
}

function inflow6408() {
  const labels = [[201, 23, 'Common iliac'], [27, 62, 'Anterior thigh'], [317, 62, 'Posterior thigh'], [16, 115, 'External iliac'], [330, 108, 'Internal iliac'], [336, 187, 'Gluteal dilation'], [18, 217, 'Femoral branches'], [322, 307, 'Popliteal']];
  const text = labels.map(([x, y, t]) => '<text x="' + x + '" y="' + y + '">' + t + '</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 485 330"><rect width="485" height="330" fill="white"/><g fill="none" stroke="#414141" stroke-linecap="round" stroke-linejoin="round"><path d="M238 31V64L154 109C148 138 149 164 157 197" stroke-width="10"/><path d="M157 197L147 224M157 197L165 216M157 197L180 208" stroke-width="3"/><path d="M238 64L296 100Q314 124 305 153V267Q305 286 307 304" stroke-width="11"/><path d="M307 304L292 320M307 304L320 319" stroke-width="5"/><path d="M302 161Q316 156 320 174Q323 191 305 199Q294 194 291 182Q287 167 302 161Z" fill="#414141" stroke-width="2"/></g><g font-family="Arial,sans-serif" font-size="15" fill="#161616">' + text + '</g><g fill="none" stroke="#777" stroke-width="1.1"><path d="M110 111h34M328 105h-21M336 182h-14M140 210h-11M320 303h-9"/></g></svg>\n';
}

function follicleGrowth6698() {
  const diameters = [10, 14, 20];
  const recentDays = [5, 7, 10];
  const earlierDays = [9, 11, 14];
  const diameterTicks = [5, 10, 15, 20];
  const dayTicks = [4, 6, 8, 10, 12, 14, 16];
  const x = day => 83 + (day - 4) * 41;
  const y = diameter => 343 - diameter * 13;
  const points = days => days.map((day, index) => [x(day), y(diameters[index])]);
  const path = days => points(days).map(([cx, cy], index) => `${['M', 'L', ' '][index]}${cx} ${cy}`).join('');
  const grid = diameterTicks.map(diameter => `M83 ${y(diameter)}H577`).join(' ');
  const yLabels = diameterTicks.map(value => `<text x="69" y="${y(value) + 6}">${value}</text>`).join('');
  const dayMarks = dayTicks.map(day => `M${x(day)} 305v6`).join(' ');
  const xLabels = dayTicks.map(day => `<text x="${x(day)}" y="331">${day}</text>`).join('');
  const circles = points(recentDays).map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="5"/>`).join('');
  const squares = points(earlierDays).map(([cx, cy]) => `<rect x="${cx - 4}" y="${cy - 4}" width="8" height="8"/>`).join('');
  const describe = values => `${values[0]}, ${values[1]} and ${values[2]}`;
  return ['<svg xmlns="http://www.w3.org/2000/svg" width="640" height="380" viewBox="0 0 640 380" role="img" aria-labelledby="t d">', `<title id="t">Dominant follicle diameter by cycle day</title><desc id="d">In the recent cycle diameters of ${describe(diameters)} mm occur at days ${describe(recentDays)}. In the earlier cycle these values occur at days ${describe(earlierDays)}.</desc>`, '<rect width="640" height="380" fill="white"/>', `<g stroke="#d6dade" stroke-width="1"><path d="${grid}"/></g>`, '<path d="M83 42V305H577" fill="none" stroke="#25292c" stroke-width="2"/>', `<g fill="#202428" font-family="Arial,sans-serif" font-size="16" text-anchor="end">${yLabels}</g>`, `<g stroke="#25292c" stroke-width="1.5"><path d="${dayMarks}"/></g>`, `<g fill="#202428" font-family="Arial,sans-serif" font-size="16" text-anchor="middle">${xLabels}<text x="329" y="362" font-size="18">Cycle day</text><text transform="translate(25 177) rotate(-90)" font-size="18">Follicle diameter (mm)</text></g>`, `<path d="${path(recentDays)}" fill="none" stroke="#151719" stroke-width="3"/>`, `<g fill="#151719">${circles}</g>`, `<path d="${path(earlierDays)}" fill="none" stroke="#3f4951" stroke-width="3" stroke-dasharray="8 5"/>`, `<g fill="white" stroke="#313a41" stroke-width="2.5">${squares}</g>`, '<g fill="#202428" font-family="Arial,sans-serif" font-size="17" text-anchor="middle"><text x="310" y="60">Recent cycle</text><text x="502" y="60">Earlier cycle</text></g>', '</svg>', ''].join('\n');
}

function forwardFlow6764() {
  const traceA = [[0, 0], [150, 2], [300, 0]];
  const traceB = [[0, 0], [100, 3], [200, 0]];
  const x = time => 82 + time * 1.55;
  const y = rate => 272 - 62 * rate;
  const flowTicks = [0, 1, 2, 3];
  const timeTicks = [0, 100, 200, 300];
  const curve = samples => samples.map(([t, f], i) => `${['M', 'L', ' '][i]}${x(t)} ${y(f)}`).join('');
  const grid = flowTicks.slice(1).map(f => `M82 ${y(f)}H573`).join(' ');
  const ticks = timeTicks.map(t => `M${x(t)} 272v7`).join(' ');
  const timeText = timeTicks.map(t => `<text x="${x(t)}" y="300">${t}</text>`).join('');
  const flowText = flowTicks.map(f => `<text x="64" y="${y(f) + 5}">${f}</text>`).join('');
  return ['<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360" role="img" aria-labelledby="t d">', `<title id="t">Forward transvalvular flow</title><desc id="d">Triangular flows during settings A and B start at zero. A peaks at ${traceA[1][1]} units after ${traceA[1][0]} ms and ends at ${traceA[2][0]} ms. B peaks at ${traceB[1][1]} after ${traceB[1][0]} ms and ends at ${traceB[2][0]} ms.</desc>`, '<rect width="640" height="360" fill="white"/>', `<g stroke="#d6d9dc"><path d="${grid}"/></g>`, '<path d="M82 45V272H583" stroke="#20272b" stroke-width="2" fill="none"/>', `<g stroke="#20272b" fill="none"><path d="${ticks}"/></g>`, `<g fill="#1e262a" font-family="Arial,sans-serif" font-size="16" text-anchor="middle">${timeText}<text x="330" y="335" font-size="18">Time since ejection began (ms)</text>${flowText}<text transform="translate(25 170) rotate(-90)" font-size="18">Flow (arbitrary units)</text></g>`, `<path d="${curve(traceA)}" stroke="#20272b" stroke-width="3.5" fill="none"/>`, `<path d="${curve(traceB)}" stroke="#3c454b" stroke-width="3.5" stroke-dasharray="9 5" fill="none"/>`, '<g fill="#20272b" font-family="Arial,sans-serif" font-size="18"><text x="237" y="67" text-anchor="middle">B</text><text x="327" y="143">A</text></g>', '</svg>', ''].join('\n');
}

function rotatingListener6779() {
  const center = {
    x: 219,
    y: 214
  };
  const radius = 145;
  const rotation = -30;
  const speakers = [['K', 0], ['J', -90], ['M', 90], ['L', 180]];
  function position(angle, distance, rounded = true) {
    const rad = angle * Math.PI / 180;
    const x = center.x + distance * Math.sin(rad),
      y = center.y - distance * Math.cos(rad);
    return rounded ? [Math.round(x), Math.round(y)] : [Number(x.toFixed(1)), Number(y.toFixed(1))];
  }
  const symbols = speakers.map(([label, angle]) => {
    const [x, y] = position(angle, radius);
    return {
      circle: `<circle cx="${x}" cy="${y}" r="19"/>`,
      label: `<text x="${x}" y="${y + 7}">${label}</text>`
    };
  });
  const [tipX, tipY] = position(rotation, 114);
  const [lineX, lineY] = position(rotation, 102);
  const [arcX, arcY] = position(rotation, 51, false);
  const {
    x,
    y
  } = center;
  return ['<svg xmlns="http://www.w3.org/2000/svg" width="660" height="434" viewBox="0 0 660 434">', '<rect width="660" height="434" fill="white"/>', '', `<g fill="none" stroke="#a1a7aa" stroke-width="1.5"><circle cx="${x}" cy="${y}" r="${radius}" stroke-dasharray="3 8"/></g>`, `<g fill="white" stroke="#26343a" stroke-width="2.5">${symbols.map(s => s.circle).join('')}</g>`, `<g font-family="Arial, sans-serif" font-size="20" font-weight="bold" fill="#182226" text-anchor="middle">${symbols.map(s => s.label).join('')}</g>`, `<g stroke="#1c2730" stroke-width="3"><path d="M${x} ${y}V${y - 102}" /></g>`, `<path d="M${x} ${y}L${lineX} ${lineY}" fill="none" stroke="#555" stroke-width="3" stroke-dasharray="7 4"/>`, `<path d="M${x} ${y - 112}l-8 16h16z" fill="#1c2730"/><path d="M${tipX - 1} ${tipY}l2 18 12-7z" fill="#555"/><path d="M${x} ${y - 51}A51 51 0 0 0 ${arcX} ${arcY}" fill="none" stroke="#333" stroke-width="1.5"/>`, `<g font-family="Arial,sans-serif" fill="#182226"><text x="190" y="148" font-size="15">${Math.abs(rotation)}°</text><circle cx="${x}" cy="${y}" r="5"/><text x="${x}" y="247" text-anchor="middle" font-size="17">Listener</text>`, '<text x="416" y="150" font-weight="bold" font-size="18">Facing direction</text><text x="459" y="190" font-size="16">Initial</text><text x="459" y="226" font-size="16">After rotation</text></g>', '<path d="M413 184h32" stroke="#1c2730" stroke-width="3"/><path d="M413 220h32" stroke="#555" stroke-width="3" stroke-dasharray="7 4"/>', '</svg>', ''].join('\n');
}

function chestWallMotion6809() {
  const parts = ['<svg xmlns="http://www.w3.org/2000/svg" width="720" height="360" viewBox="0 0 720 360"><title>Rib-cage and abdominal motion over time</title><rect width="720" height="360" fill="white"/><g font-family="Arial,sans-serif" fill="#161b1d">'];
  const sampleRate = 24,
    period = 3,
    amplitude = 45;
  for (const [left, label, lag] of [[81, 'X', 0.1], [412, 'Y', 0.8]]) {
    parts.push(`<text x="${left + 111}" y="39" text-anchor="middle" font-size="20" font-weight="bold">${label}</text>`, `<path d="M${left} 60v170h230" stroke="#30363a" stroke-width="1.7" fill="none"/>`);
    for (let second = 0; second <= 6; second++) {
      const x = left + second * 36;
      parts.push(`<path d="M${x} 230v5" fill="none" stroke="#30363a"/><text x="${x}" y="254" text-anchor="middle" font-size="14">${second}</text>`);
    }
    for (const [delay, color, dash] of [[0, '#222', ''], [lag, '#535d65', ' stroke-dasharray="7 4"']]) {
      const curve = Array.from({
        length: 6 * sampleRate + 1
      }, (_, frame) => {
        const time = frame / sampleRate;
        const y = 150 - amplitude * Math.sin(2 * Math.PI * (time - 1 - delay) / period + Math.PI / 2);
        return `${frame ? 'L' : 'M'}${(left + 36 * time).toFixed(1)},${y.toFixed(1)}`;
      }).join(' ');
      parts.push(`<path d="${curve}" stroke="${color}" stroke-width="2.8" fill="none"${dash}/>`);
    }
    parts.push(`<text x="${left + 110}" y="279" font-size="16" text-anchor="middle">Time (s)</text>`);
  }
  parts.push('<text transform="translate(26 160) rotate(-90)" text-anchor="middle" font-size="15">Outward excursion</text><path d="M183 319h44" stroke="#222" stroke-width="3"/><text x="237" y="324" font-size="16">Abdomen</text><path d="M370 319h44" stroke="#535d65" stroke-width="3" stroke-dasharray="7 4"/><text x="424" y="324" font-size="16">Rib cage</text></g></svg>');
  return parts.join('\n');
}

// Two-year recurrences per 100 at the four original clinical risk scores.
function recurrenceByRisk6827() {
  const frame = ["<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 660 330\">", "<rect width=\"660\" height=\"330\" fill=\"white\"/>", "<g fill=\"#202020\" font-family=\"Arial,sans-serif\" font-size=\"17\">", "<line x1=\"113\" y1=\"52\" x2=\"113\" y2=\"255\" stroke=\"#222\" stroke-width=\"2\" />", "<line x1=\"113\" y1=\"255\" x2=\"593\" y2=\"255\" stroke=\"#222\" stroke-width=\"2\" />", "<line x1=\"106\" y1=\"255\" x2=\"113\" y2=\"255\" stroke=\"#222\" stroke-width=\"2\" />", "<text x=\"98\" y=\"260\" text-anchor=\"end\">0</text>", "<line x1=\"106\" y1=\"210\" x2=\"113\" y2=\"210\" stroke=\"#222\" stroke-width=\"2\" />", "<text x=\"98\" y=\"215\" text-anchor=\"end\">5</text>", "<line x1=\"106\" y1=\"165\" x2=\"113\" y2=\"165\" stroke=\"#222\" stroke-width=\"2\" />", "<text x=\"98\" y=\"170\" text-anchor=\"end\">10</text>", "<line x1=\"106\" y1=\"120\" x2=\"113\" y2=\"120\" stroke=\"#222\" stroke-width=\"2\" />", "<text x=\"98\" y=\"125\" text-anchor=\"end\">15</text>", "<line x1=\"106\" y1=\"75\" x2=\"113\" y2=\"75\" stroke=\"#222\" stroke-width=\"2\" />", "<text x=\"98\" y=\"80\" text-anchor=\"end\">20</text>", "<line x1=\"150\" y1=\"255\" x2=\"150\" y2=\"262\" stroke=\"#222\" stroke-width=\"2\" />", "<text x=\"150\" y=\"283\" text-anchor=\"middle\">10</text>", "<line x1=\"280\" y1=\"255\" x2=\"280\" y2=\"262\" stroke=\"#222\" stroke-width=\"2\" />", "<text x=\"280\" y=\"283\" text-anchor=\"middle\">20</text>", "<line x1=\"410\" y1=\"255\" x2=\"410\" y2=\"262\" stroke=\"#222\" stroke-width=\"2\" />", "<text x=\"410\" y=\"283\" text-anchor=\"middle\">30</text>", "<line x1=\"540\" y1=\"255\" x2=\"540\" y2=\"262\" stroke=\"#222\" stroke-width=\"2\" />", "<text x=\"540\" y=\"283\" text-anchor=\"middle\">40</text>", "<text x=\"345\" y=\"316\" text-anchor=\"middle\">Baseline risk score</text>", "<text transform=\"translate(37,155) rotate(-90)\" text-anchor=\"middle\">Recurrences per 100</text>"].join('');
  const end = ["</g></svg>\n"].join('');
  const scores = [10, 20, 30, 40];
  const placebo = [8, 12, 16, 20],
    drug = [7, 9, 11, 13];
  const x = score => 20 + 13 * score;
  const y = events => 255 - 9 * events;
  const dash = 'stroke-dasharray="7 5"';
  const line = (x1, y1, x2, y2, style = '') => '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="#222" stroke-width="2" ' + style + '/>';
  const label = (x, y, align, v) => '<text x="' + x + '" y="' + y + '" text-anchor="' + align + '">' + v + '</text>';
  function series(values, style, fill) {
    const lines = values.slice(1).map((v, i) => line(x(scores[i]), y(values[i]), x(scores[i + 1]), y(v), style));
    const marks = values.map((v, i) => '<circle cx="' + x(scores[i]) + '" cy="' + y(v) + '" r="5" stroke="#222" stroke-width="2" fill="' + fill + '"/>');
    return lines.join('') + marks.join('');
  }
  const legend = line(187, 31, 224, 31) + label(233, 37, 'start', 'Placebo') + line(354, 31, 391, 31, dash) + label(402, 37, 'start', 'Drug');
  const values = scores.map((s, i) => label(x(s) - 9, y(placebo[i]) - 9, 'end', placebo[i]) + label(x(s) + 8, y(drug[i]) + 18, 'start', drug[i])).join('');
  return frame + series(placebo, '', '#222') + series(drug, dash, 'white') + legend + values + end;
}
// Each pair gives the measured shivering and sweating onset relative to baseline, in degrees Celsius.
function temperatureThresholds6829() {
  const frame = ["<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 660 300\">", "<rect width=\"660\" height=\"300\" fill=\"white\"/>", "<g fill=\"#202020\" font-family=\"Arial,sans-serif\" font-size=\"17\">", "<line x1=\"120.0\" y1=\"220\" x2=\"610.0\" y2=\"220\" stroke=\"#252525\" stroke-width=\"2\" />", "<line x1=\"365\" y1=\"44\" x2=\"365\" y2=\"220\" stroke=\"#252525\" stroke-width=\"2\" stroke-dasharray=\"5 5\"/>", "<text x=\"365\" y=\"280\" text-anchor=\"middle\">Change from baseline core temperature (°C)</text>", "<circle cx=\"174\" cy=\"25\" r=\"6\" stroke=\"#202020\" stroke-width=\"2\" fill=\"white\"/>", "<text x=\"190\" y=\"31\" text-anchor=\"start\">Shivering</text>", "<circle cx=\"363\" cy=\"25\" r=\"6\" stroke=\"#202020\" stroke-width=\"2\" fill=\"black\"/>", "<text x=\"379\" y=\"31\" text-anchor=\"start\">Sweating</text>", "<line x1=\"155.0\" y1=\"220\" x2=\"155.0\" y2=\"227\" stroke=\"#252525\" stroke-width=\"2\" />", "<text x=\"155.0\" y=\"249\" text-anchor=\"middle\">-0.3</text>", "<line x1=\"225.0\" y1=\"220\" x2=\"225.0\" y2=\"227\" stroke=\"#252525\" stroke-width=\"2\" />", "<text x=\"225.0\" y=\"249\" text-anchor=\"middle\">-0.2</text>", "<line x1=\"295.0\" y1=\"220\" x2=\"295.0\" y2=\"227\" stroke=\"#252525\" stroke-width=\"2\" />", "<text x=\"295.0\" y=\"249\" text-anchor=\"middle\">-0.1</text>", "<line x1=\"365\" y1=\"220\" x2=\"365\" y2=\"227\" stroke=\"#252525\" stroke-width=\"2\" />", "<text x=\"365\" y=\"249\" text-anchor=\"middle\">0</text>", "<line x1=\"435.0\" y1=\"220\" x2=\"435.0\" y2=\"227\" stroke=\"#252525\" stroke-width=\"2\" />", "<text x=\"435.0\" y=\"249\" text-anchor=\"middle\">+0.1</text>", "<line x1=\"505.0\" y1=\"220\" x2=\"505.0\" y2=\"227\" stroke=\"#252525\" stroke-width=\"2\" />", "<text x=\"505.0\" y=\"249\" text-anchor=\"middle\">+0.2</text>", "<line x1=\"575.0\" y1=\"220\" x2=\"575.0\" y2=\"227\" stroke=\"#252525\" stroke-width=\"2\" />", "<text x=\"575.0\" y=\"249\" text-anchor=\"middle\">+0.3</text>"].join('');
  const end = ["</g></svg>\n"].join('');
  const groups = [{
    name: 'Group A',
    row: 94,
    shivering: -0.10,
    sweating: 0.07
  }, {
    name: 'Group B',
    row: 161,
    shivering: -0.28,
    sweating: 0.24
  }];
  const x = change => (365 + 700 * change).toFixed(1);
  const circle = (cx, cy, fill) => '<circle cx="' + cx + '" cy="' + cy + '" r="6" stroke="#202020" stroke-width="2" fill="' + fill + '"/>';
  const markers = groups.map(({
    name,
    row,
    shivering,
    sweating
  }) => {
    const cold = x(shivering),
      hot = x(sweating);
    return '<text x="110" y="' + (row + 5) + '" text-anchor="end">' + name + '</text>' + '<line x1="' + cold + '" y1="' + row + '" x2="' + hot + '" y2="' + row + '" stroke="#252525" stroke-width="2" />' + circle(cold, row, 'white') + circle(hot, row, 'black');
  }).join('');
  return frame + markers + end;
}

// Inspired minus expired volume in milliliters; both traces share an origin.
function expiredGas6835() {
  const frame = ["<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"690\" height=\"405\" viewBox=\"0 0 690 405\">\n<rect width=\"690\" height=\"405\" fill=\"white\"/>\n<g stroke=\"#dadada\" stroke-width=\"1\">", "<path d=\"M94 291H596M94 244H596M94 197H596M94 150H596M94 103H596M94 56H596\"/></g>\n<g stroke=\"#222\" fill=\"none\" stroke-width=\"2\">", "<path d=\"M94 44V291H598M94 291v6M344 291v6M594 291v6\"/></g>\n<g font-family=\"Arial,sans-serif\" fill=\"#15171a\" font-size=\"17\">\n<g text-anchor=\"end\">", "<text x=\"83\" y=\"296\">0</text>", "<text x=\"83\" y=\"249\">100</text>", "<text x=\"83\" y=\"202\">200</text>", "<text x=\"83\" y=\"155\">300</text>", "<text x=\"83\" y=\"108\">400</text>", "<text x=\"83\" y=\"61\">500</text></g>\n<g text-anchor=\"middle\">", "<text x=\"94\" y=\"318\">0</text>", "<text x=\"344\" y=\"318\">1</text>", "<text x=\"594\" y=\"318\">2</text>", "<text x=\"344\" y=\"346\">Time (min)</text>", "<text transform=\"translate(24 174) rotate(-90)\">Volume difference (mL)</text></g>\n<text x=\"220\" y=\"383\">After CO₂ removal</text>", "<text x=\"486\" y=\"383\">Full expired gas</text></g>\n"].join('');
  const end = ["</svg>"].join('');
  const minutes = [0, 1, 2];
  const removed = [0, 250, 500],
    full = [0, 50, 100];
  const x = minute => 94 + 250 * minute;
  const y = ml => 291 - 0.47 * ml;
  const trace = values => values.map((v, i) => (i ? 'L' : 'M') + x(minutes[i]) + ' ' + y(v)).join('');
  const drawn = '<path d="' + trace(removed) + 'M165 377h45" stroke="#13181d" stroke-width="3" fill="none"/>\n' + '<path d="' + trace(full) + 'M432 377h44" stroke="#47515b" stroke-width="3" stroke-dasharray="7 5" fill="none"/>\n';
  const circles = removed.map((v, i) => '<circle cx="' + x(minutes[i]) + '" cy="' + y(v) + '" r="5"/>').join('');
  const squares = full.slice(1).map((v, i) => '<rect x="' + (x(minutes[i + 1]) - 4) + '" y="' + (y(v) - 4) + '" width="8" height="8"/>').join('');
  return frame + drawn + '<g fill="#13181d">' + circles + '</g>\n<g fill="white" stroke="#47515b" stroke-width="2.2">' + squares + '</g>' + end;
}

function descendingAorticFlow6846() {
  const parts = ['<svg xmlns="http://www.w3.org/2000/svg" width="760" height="354" viewBox="0 0 760 354"><title>Descending aortic velocity during one cardiac cycle</title><rect width="760" height="354" fill="white"/><g font-family="Arial,sans-serif" fill="#171d20">'];
  const panels = [[85, 'K', [0, 30, 75, 61, 26, 0, -35, -12, 1, 5, 6, 5, 5, 5, 5]], [427, 'L', [0, 29, 74, 60, 25, 0, -28, -28, -26, -25, -24, -24, -23, -22, -22]]];
  const y = velocity => 196 - 1.48 * velocity;
  for (const [left, label, measurements] of panels) {
    parts.push(`<text x="${left + 121}" y="32" font-size="20" font-weight="bold" text-anchor="middle">${label}</text>`);
    for (const tick of [-40, -20, 0, 20, 40, 60, 80]) {
      const color = tick === 0 ? '#363b3e' : '#dadee0';
      parts.push(`<path d="M${left} ${y(tick).toFixed(1)}h250" fill="none" stroke="${color}" stroke-width="1.1"/><text x="${left - 9}" y="${(y(tick) + 4).toFixed(1)}" text-anchor="end" font-size="13">${tick}</text>`);
    }
    const trace = measurements.map((value, i) => `${i ? 'L' : 'M'}${(left + i * 17.5).toFixed(1)},${y(value).toFixed(1)}`).join(' ');
    parts.push(`<path d="${trace}" stroke="#252b30" stroke-width="3" fill="none"/><path d="M${left} 64v198" stroke="#333"/><path d="M${left + 87.5} 52v211" stroke="#676e71" stroke-dasharray="4 4"/><text x="${left + 42}" y="288" text-anchor="middle" font-size="15">Systole</text><text x="${left + 168}" y="288" text-anchor="middle" font-size="15">Diastole</text>`);
  }
  parts.push('<text transform="translate(19 170) rotate(-90)" text-anchor="middle" font-size="16">Flow velocity (cm/s)</text><text x="380" y="326" font-size="15" text-anchor="middle">Time through one cardiac cycle</text></g></svg>');
  return parts.join('\n');
}

// Ileal reservoir pressures in cm H₂O at fixed volume; smooth segments illustrate timing between measurements.
function reservoirPressure6869() {
  const frame = ["<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"680\" height=\"408\" viewBox=\"0 0 680 408\">\n<rect width=\"680\" height=\"408\" fill=\"white\"/>", "<g stroke=\"#ddd\">", "<path d=\"M85 290H630M85 235H630M85 180H630M85 125H630M85 70H630\"/></g>", "<path d=\"M85 50V290H630\" fill=\"none\" stroke=\"#181818\" stroke-width=\"2\"/>\n<g font-family=\"Arial,sans-serif\" font-size=\"16\" fill=\"#17191b\">", "<g text-anchor=\"end\">", "<text x=\"74\" y=\"295\">0</text>", "<text x=\"74\" y=\"240\">10</text>", "<text x=\"74\" y=\"185\">20</text>", "<text x=\"74\" y=\"130\">30</text>", "<text x=\"74\" y=\"75\">40</text></g>", "<g text-anchor=\"middle\">", "<text transform=\"translate(22 175) rotate(-90)\">Reservoir pressure (cm H₂O)</text>", "<text x=\"85\" y=\"316\">0</text>", "<text x=\"266\" y=\"316\">20</text>", "<text x=\"448\" y=\"316\">40</text>", "<text x=\"630\" y=\"316\">60</text>", "<text x=\"358\" y=\"343\">Time (s)</text></g>", "<text x=\"217\" y=\"380\">Trace X</text>", "<text x=\"415\" y=\"380\">Trace Y</text></g>\n"].join('');
  const end = ["</svg>\n"].join('');
  // Pressure values drive the height of the original three smooth baseline-returning excursions.
  const resting = 10;
  const peaks = [{
    onset: 124,
    rise1: 140,
    rise2: 142,
    top: 166,
    fall: 189,
    returnAt: 214,
    cm: 32.4
  }, {
    onset: 286,
    rise1: 303,
    rise2: 311,
    top: 337,
    fall: 360,
    returnAt: 389,
    cm: 36
  }, {
    onset: 461,
    rise1: 481,
    rise2: 488,
    top: 510,
    fall: 537,
    returnAt: 563,
    cm: 33.3
  }];
  const y = cm => Math.round(290 - 5.5 * cm);
  const base = y(resting);
  const X = 'M86 ' + base + peaks.map(p => 'H' + p.onset + 'C' + p.rise1 + ' ' + base + ' ' + p.rise2 + ' ' + y(p.cm) + ' ' + p.top + ' ' + y(p.cm) + 'S' + p.fall + ' ' + base + ' ' + p.returnAt + ' ' + base).join('') + 'H630';
  // Abscissas are the control positions from the original drawing at constant chart velocity.
  const small = [[167, 193, 10], [235, 256, 13.1], [278, 314, 10.2], [358, 378, 12.55], [399, 434, 10.2], [487, 509, 13.1], [552, 580, 10.2], [610, 630, 11.6]];
  const Y = 'M86 ' + y(10.2) + 'C111 ' + y(10.2) + ' 116 ' + y(12) + ' 137 ' + y(12) + small.map(([control, finish, cm]) => 'S' + control + ' ' + y(cm) + ' ' + finish + ' ' + y(cm)).join('');
  return frame + '<path d="' + X + 'M157 374h49" fill="none" stroke="#222" stroke-width="3"/>\n' + '<path d="' + Y + 'M356 374h49" fill="none" stroke="#43525b" stroke-width="3" stroke-dasharray="7 5"/>' + end;
}

// Ventricular filling after mitral opening and the synchronized time of the recorded sound.
function diastolicFilling6875() {
  const frame = ["<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"655\" height=\"385\" viewBox=\"0 0 655 385\">", "<rect width=\"655\" height=\"385\" fill=\"white\"/>", "<g stroke=\"#ddd\">", "<path d=\"M95 285H598M95 237H598M95 189H598M95 141H598M95 93H598\"/></g>", "<path d=\"M95 50V285H599\" fill=\"none\" stroke=\"#222\" stroke-width=\"2\"/>", "<g font-family=\"Arial,sans-serif\" font-size=\"16\" fill=\"#191a1b\">", "<g text-anchor=\"end\">", "<text x=\"85\" y=\"290\">60</text>", "<text x=\"85\" y=\"242\">70</text>", "<text x=\"85\" y=\"194\">80</text>", "<text x=\"85\" y=\"146\">90</text>", "<text x=\"85\" y=\"98\">100</text></g>", "<g text-anchor=\"middle\">", "<text x=\"95\" y=\"309\">0</text>", "<text x=\"261.7\" y=\"309\">60</text>", "<text x=\"428.3\" y=\"309\">120</text>", "<text x=\"595\" y=\"309\">180</text>", "<text x=\"350\" y=\"351\">Time after mitral opening (ms)</text>", "<text transform=\"translate(28 170) rotate(-90)\">Ventricular volume (mL)</text>", "<text x=\"345\" y=\"37\">Recorded sound</text></g></g>"].join('');
  const end = ["</svg>\n"].join('');
  const x = ms => Math.round(95 + 500 * ms / 180);
  const y = ml => Math.round(285 - 4.8 * (ml - 60));
  const coord = pair => x(pair[0]) + ' ' + y(pair[1]);
  const onset = [0, 60],
    bend = [90, 100],
    finish = [180, 103];
  // Time (ms), volume (mL) pairs for the control points of the original illustrative rising trace.
  const contour = 'M' + coord(onset) + 'C' + [[19, 69.6], [37.8, 81.25], [55.8, 89.4]].map(coord).join(' ') + 'S' + [[79.9, 98.1], bend].map(coord).join(' ') + 'C' + [[109.8, 101], [142.2, 102.1], finish].map(coord).join(' ');
  const marker = '<path stroke="#595959" fill="none" stroke-width="1.7" stroke-dasharray="5 5" d="M' + x(bend[0]) + ' 47V284"/>';
  return frame + marker + '<path d="' + contour + '" fill="none" stroke="#17191b" stroke-width="3.5"/>' + '<circle cx="' + x(bend[0]) + '" cy="' + y(bend[1]) + '" r="4.2" fill="#19191b"/>' + end;
}

function tibialGrowthLines6895() {
  const parts = ['<svg xmlns="http://www.w3.org/2000/svg" width="760" height="395" viewBox="0 0 760 395" role="img"><rect width="760" height="395" fill="white"/><g font-family="Arial,sans-serif" fill="#16191e">', '<text x="380" y="34" text-anchor="middle" font-size="22">Tracings of the distal tibia</text>'];
  const positions = [65, 125, 200, 246];
  const followUps = [[45, 3, [140, 142, 143, 142]], [430, 10, [140, 127, 111, 96]]];
  for (const [left, month, heights] of followUps) {
    const points = positions.map((x, i) => `${x},${heights[i]}`).join(' ');
    parts.push(`<g transform="translate(${left} 45)"><text x="165" y="22" text-anchor="middle" font-size="19">${month} months</text>`, '<path d="M65 62 Q72 146 47 195 Q38 220 53 241 Q139 261 254 243 Q275 225 267 196 Q244 144 254 62" fill="#f4f5f6" stroke="#424952" stroke-width="3"/>', '<path d="M47 197 Q143 198 268 197" fill="none" stroke="black" stroke-width="5"/>', `<polyline points="${points}" transform="translate(0,45)" fill="none" stroke="#49515b" stroke-width="3.5" stroke-dasharray="9 5"/>`, '<text x="64" y="282" text-anchor="middle" font-size="15">Medial</text><text x="248" y="282" text-anchor="middle" font-size="15">Lateral</text></g>');
  }
  parts.push('<path d="M150 366 H205" stroke="black" stroke-width="5"/><text x="215" y="372" font-size="17">Physis</text><path d="M353 366 H408" stroke="#49515b" stroke-width="3.5" stroke-dasharray="9 5"/><text x="418" y="372" font-size="17">Metaphyseal line</text></g></svg>');
  return parts.join('');
}

// Original simultaneous arterial and draining venous potassium concentrations (mmol/L) with original decimal precision.
function exercisePotassium6909() {
  const frame = ["<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"680\" height=\"420\" viewBox=\"0 0 680 420\">", "<rect width=\"680\" height=\"420\" fill=\"white\"/>", "<g font-family=\"Arial,sans-serif\" font-size=\"16\" fill=\"#151515\">", "<text x=\"40\" y=\"32\" font-size=\"19\">Plasma potassium (mmol/L)</text>", "<line x1=\"74\" x2=\"616\" y1=\"332\" y2=\"332\" stroke=\"#d2d2d2\"/>", "<text x=\"57\" y=\"338\" text-anchor=\"end\">3</text>", "<line x1=\"74\" x2=\"616\" y1=\"258\" y2=\"258\" stroke=\"#d2d2d2\"/>", "<text x=\"57\" y=\"264\" text-anchor=\"end\">4</text>", "<line x1=\"74\" x2=\"616\" y1=\"184\" y2=\"184\" stroke=\"#d2d2d2\"/>", "<text x=\"57\" y=\"190\" text-anchor=\"end\">5</text>", "<line x1=\"74\" x2=\"616\" y1=\"110\" y2=\"110\" stroke=\"#d2d2d2\"/>", "<text x=\"57\" y=\"116\" text-anchor=\"end\">6</text>", "<line x1=\"74\" x2=\"616\" y1=\"36\" y2=\"36\" stroke=\"#d2d2d2\"/>", "<text x=\"57\" y=\"42\" text-anchor=\"end\">7</text>", "<path d=\"M74 43 V332 H616\" stroke=\"#222\" stroke-width=\"2\" fill=\"none\"/>", "<text x=\"105\" y=\"361\" text-anchor=\"middle\">Rest</text>", "<text x=\"254\" y=\"361\" text-anchor=\"middle\">Late exercise</text>", "<text x=\"402\" y=\"361\" text-anchor=\"middle\">Recovery, 2 min</text>", "<text x=\"552\" y=\"361\" text-anchor=\"middle\">Recovery, 10 min</text>"].join('');
  const end = ["<line x1=\"150\" x2=\"195\" y1=\"395\" y2=\"395\" stroke=\"#222\" stroke-width=\"2.5\"/>", "<circle cx=\"173\" cy=\"395\" r=\"5\" fill=\"white\" stroke=\"#222\" stroke-width=\"2\"/>", "<text x=\"202\" y=\"400\">Artery</text>", "<line x1=\"337\" x2=\"382\" y1=\"395\" y2=\"395\" stroke=\"#222\" stroke-width=\"2.5\" stroke-dasharray=\"8 5\"/>", "<rect x=\"354\" y=\"391\" width=\"8\" height=\"8\" fill=\"#222\"/>", "<text x=\"390\" y=\"400\">Draining vein</text></g></svg>"].join('');
  const times = [105, 254, 402, 552];
  const artery = ['4.1', '5.3', '4.2', '4.0'],
    vein = ['4.1', '6', '3.5', '4.0'];
  function y(value, offset = 0) {
    const coordinate = 332 - (Number(value) - 3) * 74 + offset;
    return value.includes('.') ? coordinate.toFixed(1) : String(coordinate);
  }
  function series(values, offset, dash, circles) {
    const xs = times.map(x => x + offset);
    const coordinates = values.map((v, i) => xs[i] + ',' + y(v)).join(' ');
    const markers = values.map((v, i) => circles ? '<circle cx="' + xs[i] + '" cy="' + y(v) + '" r="5" fill="white" stroke="#222" stroke-width="2"/>' : '<rect x="' + (xs[i] - 4) + '" y="' + y(v, -4) + '" width="8" height="8" fill="#222"/>').join('');
    return '<polyline points="' + coordinates + '" fill="none" stroke="#222" stroke-width="2.6" stroke-dasharray="' + dash + '"/>' + markers;
  }
  return frame + series(artery, -4, 'none', true) + series(vein, 4, '8 5', false) + end;
}

function interruptedArchBranches6937() {
  const elements = ['<svg xmlns="http://www.w3.org/2000/svg" width="810" height="435" viewBox="0 0 810 435">', '<title>Vessel connections on echocardiography</title><rect width="810" height="435" fill="white"/>', '<g font-family="Arial,sans-serif" fill="#171a1d"><text x="405" y="35" text-anchor="middle" font-size="23">Vessel connections</text>'];
  function vessel(path, color = '#4a5056', width = 9) {
    elements.push(`<path d="${path}" stroke="${color}" stroke-width="${width}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`);
  }
  function label(x, y, name, size = 17) {
    elements.push(`<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}">${name}</text>`);
  }
  // Each carotid joins the proximal arch. Both subclavian arteries join the distal segment.
  vessel('M153 342 V205 Q153 159 209 159 H371');
  for (const x of [241, 324]) vessel(`M${x} 159 V99`);
  vessel('M416 159 H559 Q610 159 610 220 V344');
  for (const x of [443, 554]) vessel(`M${x} 159 V99`);
  vessel('M332 341 V280 Q332 249 357 249 H427');
  vessel('M394 249 C451 244 499 210 546 158', '#333d49', 8);
  label(135, 379, 'Ascending aorta');
  label(344, 379, 'Main pulmonary artery');
  label(630, 379, 'Descending aorta');
  label(217, 83, 'Right carotid');
  label(330, 83, 'Left carotid');
  label(430, 68, 'Left subclavian');
  label(580, 89, 'Right subclavian');
  label(475, 285, 'Patent ductus');
  label(391, 136, 'Gap', 15);
  return elements.join('') + '</g></svg>';
}
function standingPressureComparison6939() {
  const elements = ['<svg xmlns="http://www.w3.org/2000/svg" width="720" height="410" viewBox="0 0 720 410">', '<title>Continuous systolic pressure after becoming upright</title><rect width="720" height="410" fill="white"/>', '<g font-family="Arial,sans-serif" fill="#202328"><text x="360" y="35" text-anchor="middle" font-size="22">Systolic pressure after becoming upright</text>'];
  const xForSeconds = seconds => 93 + seconds * 8.5;
  const yForPressure = pressure => 275 - (pressure - 50) * 2.25;
  // Keep the original decimal representation for integer-valued chart coordinates.
  const coordinate = v => Number.isInteger(v) ? v.toFixed(1) : String(v);
  for (const pressure of [60, 80, 100, 120]) {
    const y = yForPressure(pressure);
    elements.push(`<path d="M93 ${coordinate(y)} H620" fill="none" stroke="#d8dbdd"/><text x="80" y="${coordinate(y + 5)}" text-anchor="end" font-size="15">${pressure}</text>`);
  }
  for (const seconds of [0, 10, 20, 30, 40, 50, 60]) {
    elements.push(`<text x="${coordinate(xForSeconds(seconds))}" y="300" text-anchor="middle" font-size="15">${seconds}</text>`);
  }
  elements.push('<text x="98" y="73" font-size="16">mm Hg</text><path d="M93 87 V275 H621" stroke="#222" fill="none" stroke-width="2"/><text x="355" y="332" text-anchor="middle" font-size="17">Seconds upright</text>');
  const sampleSeconds = [0, 3, 6, 9, 13, 18, 25, 35, 60];
  const recordings = [{
    label: 'Active standing',
    pressures: [120, 118, 90, 72, 85, 107, 119, 118, 118],
    lineStyle: '',
    legendStart: 147,
    legendEnd: 192,
    labelStart: 204
  }, {
    label: 'Passive tilt',
    pressures: [120, 119, 116, 115, 115, 117, 119, 119, 120],
    lineStyle: ' stroke-dasharray="10 6"',
    legendStart: 390,
    legendEnd: 439,
    labelStart: 450
  }];
  for (const {
    pressures,
    lineStyle
  } of recordings) {
    const points = sampleSeconds.map((seconds, i) => `${coordinate(xForSeconds(seconds))},${coordinate(yForPressure(pressures[i]))}`).join(' ');
    elements.push(`<polyline points="${points}" fill="none" stroke="#303840" stroke-width="3.4"${lineStyle}/>`);
  }
  for (const {
    label,
    lineStyle,
    legendStart,
    legendEnd,
    labelStart
  } of recordings) {
    elements.push(`<path d="M${legendStart} 370 H${legendEnd}" stroke="#303840" stroke-width="3.4"${lineStyle}/><text x="${labelStart}" y="376" font-size="17">${label}</text>`);
  }
  return elements.join('') + '</g></svg>';
}

// Ventricular capture thresholds in volts at five measured pulse durations in milliseconds.
function ventricularCapture6962() {
  const frame = ["<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 680 420\" width=\"680\" height=\"420\">", "<rect width=\"680\" height=\"420\" fill=\"white\"/>", "<g font-family=\"Arial,sans-serif\" font-size=\"16\" fill=\"#161616\">", "<text x=\"48\" y=\"26\" font-size=\"18\">Ventricular capture threshold (V)</text>", "<path d=\"M75 335H616\" stroke=\"#d2d2d2\"/>", "<text x=\"62\" y=\"340\" text-anchor=\"end\">0</text>", "<path d=\"M75 259H616\" stroke=\"#d2d2d2\"/>", "<text x=\"62\" y=\"264\" text-anchor=\"end\">1</text>", "<path d=\"M75 183H616\" stroke=\"#d2d2d2\"/>", "<text x=\"62\" y=\"188\" text-anchor=\"end\">2</text>", "<path d=\"M75 107H616\" stroke=\"#d2d2d2\"/>", "<text x=\"62\" y=\"112\" text-anchor=\"end\">3</text>", "<path d=\"M75 31H616\" stroke=\"#d2d2d2\"/>", "<text x=\"62\" y=\"36\" text-anchor=\"end\">4</text>", "<path d=\"M78 31V335H616\" fill=\"none\" stroke=\"#222\" stroke-width=\"2\"/>"].join('');
  const end = ["<text x=\"340\" y=\"399\" text-anchor=\"middle\" font-size=\"18\">Pulse duration (ms)</text></g></svg>"].join('');
  const measured = [[0.10, 3.2], [0.20, 2.1], [0.40, 1.3], [0.75, 1.1], [1.50, 0.95]];
  const x = time => 78 + 340 * time;
  const y = volts => 335 - 76 * volts;
  const coordinates = measured.map(([t, v]) => x(t).toFixed(1) + ',' + y(v)).join(' ');
  const line = '<polyline points="' + coordinates + '" fill="none" stroke="#1c1c1c" stroke-width="2"/>';
  const points = measured.map(([t, v]) => {
    const px = x(t).toFixed(1),
      py = y(v);
    return '<circle cx="' + px + '" cy="' + py + '" r="4.5" fill="#202020"/>' + '<text x="' + (x(t) + 8).toFixed(1) + '" y="' + (py - 10) + '">' + v + '</text>' + '<path d="M' + px + ' 335v7" stroke="#222"/><text x="' + px + '" y="363" text-anchor="middle" font-size="14">' + t.toFixed(2) + '</text>';
  }).join('');
  return frame + line + points + end;
}

// Coordinate transforms and clinical measurements from the two original plots.
function twoTrialPlot7023(title) {
  const elements = ['<svg xmlns="http://www.w3.org/2000/svg" width="800" height="475" viewBox="0 0 800 475"><title>' + title + '</title><rect width="800" height="475" fill="white"/><g font-family="Arial,sans-serif" fill="#1c2528">'];
  const oneDecimal = new Intl.NumberFormat('en-US', {
    useGrouping: false,
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
    roundingMode: 'halfEven'
  });
  function label(x, y, text, size = 17, anchor = 'middle') {
    elements.push('<text x="' + x + '" y="' + y + '" font-size="' + size + '" text-anchor="' + anchor + '" >' + text + '</text>');
  }
  function line(d, attributes) {
    elements.push('<path d="' + d + '" ' + attributes + '/>');
  }
  function series(points, dash = 'none') {
    const coords = points.map(([x, y]) => oneDecimal.format(x) + ',' + oneDecimal.format(y)).join(' ');
    elements.push('<polyline points="' + coords + '" stroke="#222" stroke-width="3.5" fill="none" ' + 'stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="' + dash + '"/>');
  }
  function grid(y, value) {
    line('M110 ' + y.toFixed(1) + 'H735', 'stroke="#d9dbdb" fill="none"');
    label(92, (y + 6).toFixed(1), value, 17, 'end');
  }
  function legend(x, y, name, dash) {
    series([[x, y], [x + 45, y]], dash);
    label(x + 58, y + 6, name, 17, 'start');
  }
  label(400, 35, title, 23);
  return {
    label,
    line,
    series,
    grid,
    legend,
    finish: () => elements.join('') + '</g></svg>'
  };
}
function pupilTrials7009() {
  const plot = twoTrialPlot7023('Left pupil diameter in two separate trials');
  const xAt = seconds => 125 + 96 * seconds;
  const yAt = diameter => 326 - (diameter - 2.5) * 68;
  plot.label(110, 68, 'Diameter (mm)', 17, 'start');
  for (let d = 2.5; d <= 6; d += 0.5) plot.grid(yAt(d), d);
  plot.line('M110 81 V326 H735', 'fill="none" stroke="#333" stroke-width="2"');
  for (let t = 0; t <= 6; t++) plot.label(xAt(t), 351, t);
  plot.label(420, 381, 'Time (seconds)', 18);
  const seconds = [0, 0.8, 1, 1.2, 1.4, 1.8, 2.2, 2.5, 2.9, 3.5, 4.1, 4.8, 5.5, 6];
  const rightIlluminated = [5.5, 5.5, 5.5, 5.47, 5.1, 4, 3.15, 3, 3.2, 3.9, 4.6, 5.1, 5.35, 5.45];
  const leftIlluminated = [5.5, 5.5, 5.5, 5.48, 5.3, 4.95, 4.72, 4.7, 4.8, 5.04, 5.22, 5.38, 5.48, 5.5];
  const points = values => values.map((v, i) => [xAt(seconds[i]), yAt(v)]);
  plot.series(points(rightIlluminated));
  plot.series(points(leftIlluminated), '9 6');
  plot.line('M' + xAt(1) + ' 320V238', 'fill="none" stroke="#6a6a6a" stroke-width="1.5"');
  plot.label(xAt(1) + 6, 232, 'Flash', 15, 'start');
  plot.legend(120, 421, 'Right eye illuminated');
  plot.legend(445, 421, 'Left eye illuminated', '9 6');
  return plot.finish();
}
function ventricularRelaxation7010() {
  const plot = twoTrialPlot7023('Ventricular pressures during early relaxation');
  const xAt = millis => 135 + 5.7 * millis;
  const yAt = pressure => 307 - pressure * 2.25;
  plot.label(110, 68, 'Pressure (mm Hg)', 17, 'start');
  const ticks = [0, 20, 40, 60, 80, 100];
  for (const p of ticks) plot.grid(yAt(p), p);
  plot.line('M110 78 V307 H735', 'fill="none" stroke="#333" stroke-width="2"');
  for (const t of ticks) plot.label(xAt(t).toFixed(1), 330, t, 16);
  for (const [t, name] of [[0, 'Aortic closure'], [90, 'Mitral opening']]) {
    plot.line('M' + xAt(t).toFixed(1) + ' 89V306', 'fill="none" stroke="#8a8a8a" stroke-width="1.4" stroke-dasharray="3 4"');
    plot.label((xAt(t) + 3).toFixed(1), 358, name, 15);
  }
  const millis = [0, 10, 20, 35, 50, 65, 80, 90, 100];
  const apical = [83, 76, 64, 49, 36, 27, 16, 12, 11];
  const basal = [79, 55, 34, 17, 13, 11, 10, 9, 9];
  const points = values => values.map((v, i) => [xAt(millis[i]), yAt(v)]);
  plot.series(points(apical));
  plot.series(points(basal), '8 6');
  plot.label(408, 385, 'Time since aortic valve closure (ms)');
  plot.legend(145, 425, 'Apical cavity');
  plot.legend(429, 425, 'Basal cavity', '8 6');
  return plot.finish();
}

function temperaturesAfterRescue7049() {
  const ox = 92,
    oy = 330;
  const x = t => ox + 14 * t;
  const y = c => oy - (c - 28) * 34;
  const p = ['<svg xmlns="http://www.w3.org/2000/svg" width="750" height="425" viewBox="0 0 750 425"><title>Temperature measurements after leaving the water</title><rect width="750" height="425" fill="white"/><g fill="#151515" font-family="Arial,sans-serif" font-size="17">'];
  const label = (a, b, text, anchor = 'middle') => p.push('<text x="' + a + '" y="' + b + '" text-anchor="' + anchor + '">' + text + '</text>');
  const line = (a, b, c, d, color, width) => p.push('<line x1="' + a + '" y1="' + b + '" x2="' + c + '" y2="' + d + '" stroke="' + color + '" stroke-width="' + width + '"/>');
  for (let c = 28; c <= 36; c += 2) {
    line(ox, y(c), x(40), y(c), '#d4d4d4', 1);
    label(77, y(c) + 6, c, 'end');
  }
  line(ox, y(36), ox, oy, '#151515', 2);
  line(ox, oy, x(40), oy, '#151515', 2);
  for (let t = 0; t <= 40; t += 10) {
    line(x(t), oy, x(t), oy + 6, '#151515', 2);
    label(x(t), oy + 26, t);
  }
  label(95, 33, 'Temperature (°C)', 'start');
  label(376, 397, 'Minutes after removal from water');
  const series = (values, dash, open) => {
    const pts = values.map((v, i) => [x(i * 5), y(v)]);
    p.push('<polyline points="' + pts.map(a => a.join(',')).join(' ') + '" fill="none" stroke="#222" stroke-width="3" stroke-dasharray="' + dash + '"/>');
    for (const [a, b] of pts) {
      if (open) p.push('<rect x="' + (a - 4) + '" y="' + (b - 4) + '" width="8" height="8" fill="white" stroke="#222" stroke-width="2"/>');else p.push('<circle cx="' + a + '" cy="' + b + '" r="4" fill="#222"/>');
    }
  };
  series([34.8, 34.5, 34.2, 34.0, 34.0, 34.2, 34.5, 34.8, 35.0], 'none', false);
  series([28.6, 28.9, 29.2, 29.6, 29.9, 30.2, 30.5, 30.8, 31.0], '7 5', true);
  label(x(40) + 12, y(35.0) + 6, 'Core', 'start');
  label(x(40) + 12, y(31.0) + 6, 'Thigh', 'start');
  return p.join('') + '</g></svg>';
}

function cervicalFlow7059() {
  return "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 760 450\" width=\"760\" height=\"450\" role=\"img\" aria-labelledby=\"title desc\">\n<title id=\"title\">Maximal flow-volume loops</title><desc id=\"desc\">The expiratory contours are nearly identical. The inspiratory limb of the patient is flat near minus two liters per second. The reference inspiratory limb reaches minus five liters per second.</desc>\n<rect width=\"760\" height=\"450\" fill=\"white\"/>\n<g font-family=\"Arial, sans-serif\" fill=\"#152637\">\n<text x=\"91\" y=\"31\" font-size=\"20\" font-weight=\"bold\">Maximal flow–volume loops</text>\n<g font-size=\"15\"><path d=\"M420 27h36\" stroke=\"#174c70\" stroke-width=\"3.7\"/><text x=\"463\" y=\"33\">Patient</text><path d=\"M555 27h36\" stroke=\"#747e85\" stroke-width=\"2.9\" stroke-dasharray=\"7 5\"/><text x=\"599\" y=\"33\">Reference</text></g>\n<g stroke=\"#dce2e6\" stroke-width=\"1\"><path d=\"M106 74H669M106 120H669M106 166H669M106 212H669M106 304H669M106 350H669M106 396H669M243 62V396M380 62V396M517 62V396M654 62V396\"/></g>\n<path d=\"M106 58V396M106 258H669\" fill=\"none\" stroke=\"#273741\" stroke-width=\"1.6\"/>\n<g font-size=\"14\" text-anchor=\"end\"><text x=\"94\" y=\"79\">8</text><text x=\"94\" y=\"125\">6</text><text x=\"94\" y=\"171\">4</text><text x=\"94\" y=\"217\">2</text><text x=\"94\" y=\"263\">0</text><text x=\"94\" y=\"309\">−2</text><text x=\"94\" y=\"355\">−4</text><text x=\"94\" y=\"401\">−6</text></g>\n<g font-size=\"14\" text-anchor=\"middle\"><text x=\"106\" y=\"418\">0</text><text x=\"243\" y=\"418\">1</text><text x=\"380\" y=\"418\">2</text><text x=\"517\" y=\"418\">3</text><text x=\"654\" y=\"418\">4</text></g>\n<text x=\"380\" y=\"442\" font-size=\"16\" text-anchor=\"middle\">Volume expired (L)</text>\n<text transform=\"translate(38 230) rotate(-90)\" font-size=\"16\" text-anchor=\"middle\">Airflow (L/s)</text>\n<g font-size=\"13\"><text x=\"677\" y=\"162\">Expiration</text><text x=\"677\" y=\"330\">Inspiration</text></g>\n<path d=\"M106 258 Q127 158 170 89 C271 106 445 190 654 258 C590 337 497 373 380 373 C261 373 161 334 106 258Z\" fill=\"none\" stroke=\"#747e85\" stroke-width=\"3\" stroke-dasharray=\"8 5\"/>\n<path d=\"M106 258 Q126 166 173 96 C270 112 433 190 654 258 C646 280 626 303 599 304 L165 304 C137 303 116 285 106 258Z\" fill=\"none\" stroke=\"#174c70\" stroke-width=\"3.7\" stroke-linejoin=\"round\"/>\n</g></svg>";
}

function gripAtWristPositions7068() {
  const x = [140, 352, 565];
  const y = v => 305 - 8 * v;
  const elements = ['<svg xmlns="http://www.w3.org/2000/svg" width="760" height="405" viewBox="0 0 760 405"><title>Hand dynamometer readings by wrist position</title><rect width="760" height="405" fill="white"/><g font-family="Arial,sans-serif" font-size="17" fill="#161616">'];
  const line = (x1, y1, x2, y2, color, width) => elements.push('<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + color + '" stroke-width="' + width + '"/>');
  const label = (a, b, s, align = 'middle') => elements.push('<text x="' + a + '" y="' + b + '" text-anchor="' + align + '">' + s + '</text>');
  label(74, 32, 'Dynamometer reading (kg-force)', 'start');
  for (let tick = 0; tick <= 30; tick += 5) {
    line(82, y(tick), 595, y(tick), '#d2d2d2', 1);
    label(66, y(tick) + 5, tick, 'end');
  }
  line(82, y(30), 82, y(0), '#161616', 2);
  line(82, y(0), 595, y(0), '#161616', 2);
  ['30° flexion', 'Neutral', '20° extension'].forEach((s, i) => label(x[i], 338, s));
  label(346, 382, 'Splinted wrist position');
  for (const [name, points, dash] of [['Voluntary squeeze', [9, 19, 25], 'none'], ['Relaxed hand', [1, 2, 3], '6 5']]) {
    elements.push('<polyline points="' + points.map((v, i) => x[i] + ',' + y(v)).join(' ') + '" fill="none" stroke="#161616" stroke-width="3" stroke-dasharray="' + dash + '"/>');
    points.forEach((v, i) => elements.push('<circle cx="' + x[i] + '" cy="' + y(v) + '" r="4" stroke="#161616" stroke-width="2" fill="' + (dash === 'none' ? '#161616' : 'white') + '"/>'));
    label(591, y(points[2]) + 5, name, 'start');
  }
  return elements.join('') + '</g></svg>';
}

function passiveExpiration7090() {
  const x = t => 101 + t * 173;
  const y = f => 308 - f * 375;
  const elements = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 396" width="720" height="396"><title>Expiratory airflow while the next breath is delayed</title><rect width="720" height="396" fill="white"/><g font-family="Arial,sans-serif" font-size="16" fill="#161616">'];
  function line(x1, y1, x2, y2, color, dash = '') {
    elements.push('<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + color + '" stroke-width="1.4" stroke-dasharray="' + dash + '"/>');
  }
  function label(a, b, value, anchor = 'middle') {
    elements.push('<text x="' + a + '" y="' + b + '" text-anchor="' + anchor + '">' + value + '</text>');
  }
  label(50, 33, 'Outward flow (L/s)', 'start');
  for (const f of [0, .18, .36, .54]) {
    line(x(0), y(f), x(3.2), y(f), '#ddd');
    label(84, y(f) + 5, f === 0 ? '0' : f.toFixed(2), 'end');
  }
  line(x(0), y(.65), x(0), y(0), '#222');
  line(x(0), y(0), x(3.2), y(0), '#222');
  for (const t of [0, 1, 2, 3]) {
    line(x(t), y(0), x(t), y(0) + 6, '#222');
    label(x(t), y(0) + 25, t);
  }
  line(x(1), y(.55), x(1), y(0), '#555', '6 4');
  label(x(1) + 9, y(.56), 'Usual start of next breath', 'start');
  const points = [[0, 0], [.06, .60], [.18, .53], [.36, .42], [.60, .31], [.80, .23], [1, .18], [3, 0], [3.15, 0]];
  elements.push('<polyline points="' + points.map(([t, f]) => x(t) + ',' + y(f)).join(' ') + '" fill="none" stroke="#202020" stroke-width="3.5" stroke-linejoin="round"/>');
  label(365, 372, 'Time since start of expiration (s)');
  return elements.join('') + '</g></svg>';
}

function familyWithChild7110() {
  const parts = ['<svg xmlns="http://www.w3.org/2000/svg" width="720" height="390" viewBox="0 0 720 390"><title>Family pedigree</title><rect width="720" height="390" fill="white"/><g stroke="#171717" stroke-width="2.4" fill="none">'];
  function line(x1, y1, x2, y2) {
    parts.push('<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '"/>');
  }
  function person(x, y, sex, affected) {
    const fill = affected ? '#202020' : 'white';
    parts.push(sex === 'F' ? '<circle cx="' + x + '" cy="' + y + '" r="17" fill="' + fill + '"/>' : '<rect x="' + (x - 17) + '" y="' + (y - 17) + '" width="34" height="34" fill="' + fill + '"/>');
  }
  const words = [];
  function label(x, y, t) {
    words.push('<text x="' + x + '" y="' + y + '" text-anchor="middle">' + t + '</text>');
  }
  line(240, 47, 408, 47);
  line(324, 47, 324, 118);
  line(122, 118, 526, 118);
  for (const x of [122, 324, 526]) line(x, 118, x, 153);
  line(324, 170, 419, 170);
  line(371.5, 170, 371.5, 267);
  person(240, 47, 'M', true);
  label(240, 84, 'I-1');
  person(408, 47, 'F', false);
  label(408, 84, 'I-2');
  person(122, 170, 'F', true);
  label(122, 210, 'II-1');
  person(324, 170, 'F', false);
  label(324, 210, 'II-2');
  person(419, 170, 'M', false);
  label(419, 210, 'II-3');
  person(526, 170, 'M', false);
  label(526, 210, 'II-4');
  person(371.5, 283, 'M', false);
  label(371.5, 323, 'III-1');
  label(360, 375, 'Filled symbols indicate the clinical disorder.');
  return parts.join('') + '</g><g font-family="Arial,sans-serif" font-size="19" fill="#171717">' + words.join('') + '</g></svg>';
}

function regionalEmptying7117() {
  const systolicVolumes = [{
    label: 'Anterior region',
    initial: 25,
    followup: 34
  }, {
    label: 'Remaining ventricle',
    initial: 31,
    followup: 22
  }];
  const x = volume => 185 + 10 * volume;
  const svg = ['<svg xmlns="http://www.w3.org/2000/svg" width="640" height="290" viewBox="0 0 640 290" role="img" aria-labelledby="title desc">', '<title id="title">Regional end-systolic volume</title>', '<desc id="desc">Volumes in two nonoverlapping regions of the left ventricle before and after myocardial infarction.</desc>', '<rect width="640" height="290" fill="white"/>', '<g font-family="Arial, sans-serif" font-size="15" fill="#202328">', '<text x="20" y="26" font-size="19" font-weight="bold">End-systolic volume (mL)</text>', '<rect x="184" y="43" width="18" height="14" fill="#32383e"/><text x="210" y="56">Before infarction</text>', '<rect x="388" y="43" width="18" height="14" fill="white" stroke="#32383e"/><text x="414" y="56">After infarction</text>'];
  for (let t = 0; t <= 40; t += 10) {
    svg.push('<path d="M' + x(t) + ' 75 V230" fill="none" stroke="#d7dbdf"/>', '<text x="' + x(t) + '" y="251" text-anchor="middle">' + t + '</text>');
  }
  for (let i = 0; i < systolicVolumes.length; i++) {
    const v = systolicVolumes[i],
      y = 81 + i * 73;
    svg.push('<text x="170" y="' + (y + 23) + '" text-anchor="end">' + v.label + '</text>');
    for (const [j, value] of [v.initial, v.followup].entries()) {
      const top = y + 21 * j;
      svg.push('<rect x="185" y="' + top + '" width="' + (x(value) - 185) + '" height="17" fill="' + (j ? 'white' : '#32383e') + '" stroke="#32383e"/>', '<text x="' + (x(value) + 7) + '" y="' + (top + 14) + '">' + value + '</text>');
    }
  }
  svg.push('<path d="M185 75 V230 H585" fill="none" stroke="#202328"/>', '</g>', '</svg>');
  return svg.join('\n');
}

function expiration7167() {
  const x = pct => 84 + 5.7 * pct;
  const svg = ['<svg xmlns="http://www.w3.org/2000/svg" width="740" height="495" viewBox="0 0 740 495"><title>Expiratory airflow before and after bronchodilator</title><rect width="740" height="495" fill="white"/><g font-family="Arial,sans-serif" fill="#191919" font-size="16">'];
  function line(x1, y1, x2, y2, color) {
    svg.push('<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + color + '" stroke-width="1.3"/>');
  }
  function text(x, y, s, anchor = 'middle') {
    svg.push('<text x="' + x + '" y="' + y + '" text-anchor="' + anchor + '">' + s + '</text>');
  }
  function panel(title, base, points, marks) {
    const y = f => base - 22 * f;
    text(83, base - 143, title, 'start');
    for (const flow of [0, 2, 4, 6]) {
      line(x(0), y(flow), x(100), y(flow), '#d7d7d7');
      text(72, y(flow) + 5, flow, 'end');
    }
    line(x(0), y(6), x(0), y(0), '#222');
    line(x(0), base, x(100), base, '#222');
    for (const p of [0, 25, 50, 75, 100]) {
      line(x(p), base, x(p), base + 5, '#222');
      text(x(p), base + 24, p);
    }
    svg.push('<polyline points="' + points.map(([p, f]) => x(p) + ',' + y(f)).join(' ') + '" stroke="#202020" stroke-width="3.5" fill="none" stroke-linejoin="round"/>');
    for (const [p, f, s] of marks) {
      svg.push('<circle cx="' + x(p) + '" cy="' + y(f) + '" r="4.7" fill="#202020"/>');
      text(x(p), y(f) - 11, s);
    }
  }
  text(30, 22, 'Expiratory flow (L/s)', 'start');
  panel('Before inhaler   ·   FVC 3.0 L', 182, [[0, 0], [4, 4.8], [8, 5.1], [16, 4.1], [25, 3.05], [37.5, 2.12], [50, 1.46], [62.5, .98], [75, .62], [87.5, .32], [100, 0]], [[50, 1.46, 'X']]);
  panel('After inhaler   ·   FVC 4.0 L', 397, [[0, 0], [4, 5.4], [8, 5.9], [16, 5.1], [25, 4.12], [37.5, 3.10], [50, 2.29], [62.5, 1.60], [75, 1.04], [87.5, .48], [100, 0]], [[25, 4.12, 'P'], [37.5, 3.10, 'Q'], [50, 2.29, 'R'], [62.5, 1.60, 'S'], [75, 1.04, 'T']]);
  text(370, 469, 'Expired volume (% of FVC for that maneuver)');
  return svg.join('') + '</g></svg>';
}

function pairedDeadSpaceVolumes7179() {
  const parts = ['<svg xmlns="http://www.w3.org/2000/svg" width="700" height="405" viewBox="0 0 700 405"><title>Measurements during two breathing trials</title><rect width="700" height="405" fill="white"/><g font-family="Arial,sans-serif" fill="#202833">'];
  parts.push('<text x="40" y="35" font-size="20">Volume per breath (mL)</text>');
  const baseline = 310;
  for (let value = 0; value <= 240; value += 60) {
    const y = baseline - value;
    parts.push('<line x1="78" x2="643" y1="' + y + '" y2="' + y + '" stroke="#c8cdd2"/><text x="64" y="' + (y + 6) + '" text-anchor="end" font-size="16">' + value + '</text>');
  }
  const groups = [[190, 240, 150], [460, 210, 90]];
  for (const [x, total, airway] of groups) {
    for (const [offset, value, fill] of [[0, total, '#334e68'], [70, airway, '#a2b7c6']]) {
      parts.push('<rect x="' + (x + offset) + '" y="' + (baseline - value) + '" width="48" height="' + value + '" fill="' + fill + '"/><text x="' + (x + offset + 24) + '" y="' + (baseline - value - 7) + '" text-anchor="middle" font-size="17">' + value + '</text>');
    }
  }
  parts.push('<text x="249" y="341" font-size="19" text-anchor="middle">Trial 1</text><text x="519" y="341" font-size="19" text-anchor="middle">Trial 2</text><rect x="125" y="365" width="19" height="19" fill="#334e68"/><text x="153" y="381" font-size="17">Total dead space</text><rect x="375" y="365" width="19" height="19" fill="#a2b7c6"/><text x="403" y="381" font-size="17">Airway dead space</text></g></svg>');
  return parts.join('');
}

function venousFlow7209() {
  const svg = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 355" width="760" height="355"><title>Popliteal venous flow after calf cuff release</title><rect width="760" height="355" fill="white"/><g font-family="Arial, sans-serif" fill="#171717" font-size="15">'];
  const x = t => 120 + (t + 1) * 152,
    y = v => 170 - v * 2.9;
  function line(x1, y1, x2, y2, color, dash = '') {
    svg.push('<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + color + '" stroke-width="1.2" ' + (dash ? 'stroke-dasharray="' + dash + '"' : '') + '/>');
  }
  function label(xx, yy, s, anchor = 'middle') {
    svg.push('<text x="' + xx + '" y="' + yy + '" text-anchor="' + anchor + '">' + s + '</text>');
  }
  label(18, 24, 'Flow velocity (cm/s)', 'start');
  for (const v of [-40, -20, 0, 20, 40]) {
    line(x(-1), y(v), x(3), y(v), v === 0 ? '#222' : '#ddd');
    label(x(-1) - 12, y(v) + 5, v, 'end');
  }
  line(x(-1), y(-40), x(-1), y(40), '#222');
  for (const t of [-1, 0, 1, 2, 3]) {
    line(x(t), y(-40), x(t), y(-40) + 5, '#222');
    label(x(t), y(-40) + 24, t);
  }
  line(x(0), y(40), x(0), y(-40), '#666', '5 4');
  label(x(0), 42, 'Cuff release');
  function trace(points, color, dash) {
    svg.push('<polyline points="' + points.map(([t, v]) => x(t) + ',' + y(v)).join(' ') + '" fill="none" stroke="' + color + '" stroke-width="3.2" stroke-linejoin="round" ' + (dash ? 'stroke-dasharray="9 5"' : '') + '/>');
  }
  trace([[-1, 3], [-.8, 11], [-.58, 35], [-.22, 26], [0, 13], [.06, -9], [.18, -4], [.27, 1], [.6, 2], [1.5, 2], [2.5, 3], [3, 2]], '#555', true);
  trace([[-1, 3], [-.82, 6], [-.58, 14], [-.25, 11], [0, 6], [.10, -16], [.3, -25], [.68, -23], [1, -19], [1.42, -14], [1.72, -10], [1.94, -5], [2.08, 1], [2.5, 2], [3, 3]], '#111', false);
  line(x(2.1), 65, x(2.32), 65, '#111');
  label(x(2.38), 70, 'Left', 'start');
  line(x(2.1), 87, x(2.32), 87, '#555', '6 4');
  label(x(2.38), 92, 'Right', 'start');
  label(422, 338, 'Time relative to cuff release (seconds)');
  return svg.join('') + '</g></svg>';
}

function ovarianResponse7224() {
  const x = week => 86 + 22 * (week - 8);
  const y = concentration => 256 - 380 * concentration;
  const groups = [{
    label: 'Group P',
    dash: '',
    values: [0.46, 0.31, 0.19, 0.10, 0.06]
  }, {
    label: 'Group Q',
    dash: '7 5',
    values: [0.58, 0.45, 0.33, 0.20, 0.10]
  }];
  const svg = ['<svg xmlns="http://www.w3.org/2000/svg" width="615" height="350" viewBox="0 0 615 350" role="img"><title>Serum medroxyprogesterone concentration after the last injection</title><rect width="615" height="350" fill="white"/><g font-family="Arial,sans-serif" font-size="15" fill="#222"><text x="84" y="21">Serum medroxyprogesterone (ng/mL)</text>'];
  for (let i = 0; i <= 6; i++) {
    const yy = y(i / 10);
    svg.push('<path d="M80 ' + yy + ' H443" stroke="#d7d7d7"/><text x="72" y="' + (yy + 5) + '" text-anchor="end">' + (i / 10).toFixed(1) + '</text>');
  }
  svg.push('<path d="M86 28 V256 H442" stroke="#222" fill="none"/>');
  for (const week of [8, 12, 16, 20, 24]) {
    svg.push('<text x="' + x(week) + '" y="279" text-anchor="middle">' + week + '</text>');
  }
  groups.forEach((g, k) => {
    const points = g.values.map((v, i) => x(8 + 4 * i) + ',' + y(v)).join(' ');
    svg.push('<polyline points="' + points + '" stroke="#222" stroke-width="2.5" stroke-dasharray="' + g.dash + '" fill="none"/>');
    g.values.forEach((v, i) => {
      const xx = x(8 + 4 * i),
        yy = y(v);
      if (k === 0) svg.push('<circle cx="' + xx + '" cy="' + yy + '" r="4" fill="#222"/>');else svg.push('<rect x="' + (xx - 4) + '" y="' + (yy - 4) + '" width="8" height="8" fill="white" stroke="#222" stroke-width="2"/>');
    });
    const yy = 72 + 30 * k;
    svg.push('<path d="M466 ' + yy + ' h31" stroke="#222" stroke-width="2.5" stroke-dasharray="' + g.dash + '"/><text x="504" y="' + (yy + 5) + '">' + g.label + '</text>');
  });
  svg.push('<text x="262" y="314" text-anchor="middle">Weeks since last injection</text></g></svg>');
  return svg.join('');
}

function treatmentRisks7256() {
  const output = ['<svg xmlns="http://www.w3.org/2000/svg" width="680" height="340" viewBox="0 0 680 340"><title>Events by one year in randomized treatment and control groups</title><rect width="680" height="340" fill="white"/><g font-family="Arial,sans-serif" fill="#172c38"><text x="34" y="32" font-size="18">Patients with an event by one year (%)</text>'];
  for (let v = 0; v <= 40; v += 10) {
    const y = 243 - 4.6 * v;
    output.push('<line x1="64" x2="640" y1="' + y + '" y2="' + y + '" stroke="#c4cbd0"/><text x="52" y="' + (y + 5) + '" text-anchor="end" font-size="15">' + v + '</text>');
  }
  for (const [x, risk] of [[185, 8], [425, 32]]) {
    for (const [shift, value, color] of [[0, risk, '#34556c'], [60, 0.75 * risk, '#a0b3bf']]) {
      const y = 243 - 4.6 * value;
      output.push('<rect x="' + (x + shift) + '" y="' + y + '" width="42" height="' + (243 - y) + '" fill="' + color + '"/><text x="' + (x + shift + 21) + '" y="' + (y - 7) + '" text-anchor="middle" font-size="16">' + value + '%</text>');
    }
  }
  output.push('<text x="237" y="267" text-anchor="middle" font-size="18">Lower risk</text><text x="477" y="267" text-anchor="middle" font-size="18">Higher risk</text><rect x="193" y="298" width="17" height="17" fill="#34556c"/><text x="218" y="313" font-size="16">Usual care</text><rect x="354" y="298" width="17" height="17" fill="#a0b3bf"/><text x="379" y="313" font-size="16">Treatment</text></g></svg>');
  return output.join('');
}

function hormoneSampling7276() {
  const canvas = ['<svg xmlns="http://www.w3.org/2000/svg" width="760" height="380" viewBox="0 0 760 380"><title>Growth hormone concentration in one overnight record</title><rect width="760" height="380" fill="white"/><g font-family="Arial, sans-serif" font-size="15" fill="#171717">'];
  const x = minutes => 78 + minutes * 2.66;
  const y = level => 280 - level * 20;
  const mark = (tag, attrs) => '<' + tag + ' ' + attrs + '/>';
  const label = (xx, yy, txt, anchor = 'middle') => canvas.push('<text x="' + xx + '" y="' + yy + '" text-anchor="' + anchor + '">' + txt + '</text>');
  const line = (x1, y1, x2, y2, color) => canvas.push(mark('line', 'x1="' + x1 + '" x2="' + x2 + '" y1="' + y1 + '" y2="' + y2 + '" stroke="' + color + '"'));
  const circle = (xx, yy) => canvas.push(mark('circle', 'cx="' + xx + '" cy="' + yy + '" r="6" fill="white" stroke="#005c6a" stroke-width="3"'));
  const square = (xx, yy) => canvas.push(mark('rect', 'x="' + (xx - 5) + '" y="' + (yy - 5) + '" width="10" height="10" fill="#8a3815" stroke="white"'));
  label(30, 26, 'Growth hormone (ng/mL)', 'start');
  for (const v of [0, 2, 4, 6, 8, 10, 12]) {
    line(x(0), y(v), x(240), y(v), v ? '#d6d6d6' : '#222');
    label(x(0) - 12, y(v) + 5, v, 'end');
  }
  line(x(0), y(0), x(0), y(12), '#222');
  for (const t of [0, 40, 80, 120, 160, 200, 240]) {
    line(x(t), y(0), x(t), y(0) + 5, '#222');
    label(x(t), y(0) + 23, t);
  }
  label(402, 327, 'Minutes after the start of collection');
  const levels = [1, 1, 1.3, 2, 5, 10, 7, 4, 2, 1.2, 1, 1, 1, 1.2, 2, 4.5, 8, 6, 3.7, 2.1, 1.2, 1, 1, 1, 1];
  const points = levels.map((v, i) => x(i * 10) + ',' + y(v)).join(' ');
  canvas.push(mark('polyline', 'points="' + points + '" fill="none" stroke="#232323" stroke-width="3" stroke-linejoin="round"'));
  [5, 16].forEach(i => circle(x(i * 10), y(levels[i])));
  [10, 22].forEach(i => square(x(i * 10), y(levels[i])));
  circle(175, 355);
  label(192, 360, 'Investigator A', 'start');
  square(420, 355);
  label(437, 360, 'Investigator B', 'start');
  canvas.push('</g></svg>');
  return canvas.join('');
}

function maternalPressure7287() {
  const width = 720,
    height = 315;
  const svg = ['<svg xmlns="http://www.w3.org/2000/svg" width="720" height="315" viewBox="0 0 720 315"><title>Maternal arterial pressure by position</title><rect width="720" height="315" fill="white"/><g fill="#222" font-family="Arial, sans-serif" font-size="16">'];
  const y = pressure => 244 - (pressure - 60) * 2.7;
  const label = (x, yy, value, anchor = 'middle') => svg.push('<text x="' + x + '" y="' + yy + '" text-anchor="' + anchor + '">' + value + '</text>');
  const line = (x1, y1, x2, y2, color) => svg.push('<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + color + '" stroke-width="1.2"/>');
  label(28, 24, 'Arterial pressure (mm Hg)', 'start');
  for (const [start, heading, peak] of [[88, 'Supine', 105], [409, 'Left lateral', 120]]) {
    const end = start + 234;
    label((start + end) / 2, 55, heading);
    for (const pressure of [60, 75, 90, 105, 120]) {
      line(start, y(pressure), end, y(pressure), '#c3c7cc');
      label(start - 10, y(pressure) + 5, pressure, 'end');
    }
    line(start, y(120), start, y(60), '#444');
    const points = [];
    for (let beat = 0; beat < 3; beat++) {
      for (const [phase, fraction] of [[0, 0], [0.075, 0.68], [0.15, 1], [0.22, 0.91], [0.34, 0.61], [0.41, 0.48], [0.45, 0.54], [0.54, 0.39], [0.75, 0.17], [1, 0]]) {
        points.push((start + 78 * (beat + phase)).toFixed(1) + ',' + y(75 + (peak - 75) * fraction).toFixed(1));
      }
    }
    svg.push('<polyline points="' + points.join(' ') + '" fill="none" stroke="#263b52" stroke-linejoin="round" stroke-width="2.8"/>');
    label((start + end) / 2, 278, 'Three consecutive beats');
  }
  svg.push('</g></svg>');
  return svg.join('');
}

function gastricRetention7316() {
  const x = time => 92 + 126 * time;
  const y = percent => 296 - 2.25 * percent;
  const plot = ['<svg xmlns="http://www.w3.org/2000/svg" width="660" height="361" viewBox="0 0 660 361"><title>Solid meal retained in the stomach over time</title><rect width="660" height="361" fill="white"/><g font-family="Arial,sans-serif" font-size="15" fill="#222">'];
  function label(px, py, value, anchor = 'middle') {
    plot.push('<text x="' + px + '" y="' + py + '" text-anchor="' + anchor + '">' + value + '</text>');
  }
  function line(x1, y1, x2, y2, color, dash = '') {
    plot.push('<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + color + '" stroke-width="1.4" ' + dash + '/>');
  }
  label(92, 27, 'Initial meal retained (%)', 'start');
  for (const percent of [0, 25, 50, 75, 100]) {
    line(x(0), y(percent), x(4), y(percent), '#c2c7cb');
    label(x(0) - 9, y(percent) + 5, percent, 'end');
  }
  for (const time of [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4]) {
    line(x(time), y(0), x(time), y(0) + 4, '#333');
    label(x(time), y(0) + 21, time);
  }
  line(x(0), y(100), x(0), y(0), '#333');
  label(x(2), 348, 'Time after test meal (hours)');
  for (const [values, dashed] of [[[100, 92, 74, 50, 32, 20, 12, 6, 2], false], [[100, 98, 93, 80, 68, 50, 39, 32, 25], true]]) {
    const points = values.map((p, i) => x(i / 2) + ',' + y(p)).join(' ');
    plot.push('<polyline points="' + points + '" fill="none" stroke="#273d52" stroke-width="3.2" ' + (dashed ? 'stroke-dasharray="9,5"' : '') + '/>');
  }
  line(304, 22, 340, 22, '#273d52');
  label(347, 27, 'Before', 'start');
  line(449, 22, 485, 22, '#273d52', 'stroke-dasharray="7,4"');
  label(492, 27, 'On treatment', 'start');
  return plot.join('') + '</g></svg>';
}

function urineSodium7348() {
  const samples = [[0, 0.4], [1, 0.4], [2, 2.7], [3, 2.1], [4, 1.2], [5, 0.7], [6, 0.45]];
  const x = hour => 84 + hour * 82;
  const y = value => 228 - value * 56;
  const svg = ['<svg xmlns="http://www.w3.org/2000/svg" width="640" height="300" viewBox="0 0 640 300"><title>Urinary fractional sodium excretion over time</title><rect width="640" height="300" fill="white"/><g font-family="Arial,sans-serif" font-size="15" fill="#222">'];
  const label = (cx, cy, value, anchor = 'middle') => svg.push('<text x="' + cx + '" y="' + cy + '" text-anchor="' + anchor + '">' + value + '</text>');
  const line = (x1, y1, x2, y2, stroke) => svg.push('<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + stroke + '"/>');
  label(20, 25, 'Fractional excretion of sodium (%)', 'start');
  for (let i = 0; i <= 3; i++) {
    line(x(0), y(i), x(6), y(i), '#ccd2d5');
    label(x(0) - 12, y(i) + 5, i, 'end');
  }
  for (let i = 0; i <= 6; i++) {
    line(x(i), y(0), x(i), y(0) + 5, '#444');
    label(x(i), y(0) + 24, i);
  }
  line(x(0), y(3), x(0), y(0), '#444');
  svg.push('<line x1="' + x(1) + '" y1="54" x2="' + x(1) + '" y2="' + y(0) + '" stroke="#75614b" stroke-dasharray="5 4"/>');
  label(x(1), 45, 'Furosemide');
  const pts = samples.map(([t, v]) => x(t) + ',' + y(v)).join(' ');
  svg.push('<polyline points="' + pts + '" fill="none" stroke="#284865" stroke-width="3"/>');
  for (const [t, v] of samples) svg.push('<circle cx="' + x(t) + '" cy="' + y(v) + '" r="4" fill="#284865"/>');
  label((x(0) + x(6)) / 2, 280, 'Hours from first collection');
  svg.push('</g></svg>');
  return svg.join('');
}

function monocularFields7375() {
  const diagrams = [[136, 'Left eye'], [394, 'Right eye']];
  const svg = ['<svg xmlns="http://www.w3.org/2000/svg" width="530" height="278" viewBox="0 0 530 278"><title>Monocular visual field maps</title><rect width="530" height="278" fill="white"/><g font-family="Arial,sans-serif" fill="#202020" text-anchor="middle">'];
  for (const [cx, eye] of diagrams) {
    svg.push('<text x="' + cx + '" y="24" font-size="18">' + eye + '</text>');
    svg.push('<ellipse cx="' + cx + '" cy="132" rx="103" ry="87" fill="#fff" stroke="#292929" stroke-width="1.7"/>');
    svg.push('<path d="M' + cx + ' 132 h103 a103 87 0 0 1 -103 87 z" fill="#747474"/>');
    svg.push('<path d="M' + (cx - 103) + ' 132 h206 M' + cx + ' 45 v174" stroke="#363636" stroke-width="1.2"/>');
    svg.push('<circle cx="' + cx + '" cy="132" r="3.4" fill="#111"/>');
  }
  svg.push('<rect x="108" y="247" width="17" height="12" fill="#747474"/><text x="186" y="258" font-size="14">Field loss</text><circle cx="279" cy="253" r="3.4"/><text x="347" y="258" font-size="14">Fixation point</text></g></svg>');
  return svg.join('');
}

function exerciseVolumes7384() {
  const x = value => 82 + value * 49;
  const y = value => 250 - (value - 2) * 49;
  const svg = ['<svg xmlns="http://www.w3.org/2000/svg" width="650" height="310" viewBox="0 0 650 310"><title>Respiratory volume during exercise after albuterol</title><rect width="650" height="310" fill="white"/><g font-family="Arial,sans-serif" font-size="15" fill="#222">'];
  function label(cx, cy, value, anchor = 'middle') {
    svg.push('<text x="' + cx + '" y="' + cy + '" text-anchor="' + anchor + '">' + value + '</text>');
  }
  function line(x1, y1, x2, y2, stroke) {
    svg.push('<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + stroke + '"/>');
  }
  label(20, 23, 'Lung volume (L)', 'start');
  for (let v = 2; v <= 6; v++) {
    line(x(0), y(v), x(10), y(v), '#c8d2db');
    label(x(0) - 12, y(v) + 5, v, 'end');
  }
  for (let t = 0; t <= 10; t += 2) {
    line(x(t), y(2), x(t), y(2) + 5, '#444');
    label(x(t), y(2) + 23, t);
  }
  line(x(0), y(6), x(0), y(2), '#444');
  const levels = [[0, 3], [0.9, 4.1], [2, 3], [2.7, 4.15], [3.7, 3.12], [4.3, 4.35], [5.1, 3.4], [5.7, 4.55], [6.4, 3.6], [6.95, 4.7], [7.6, 3.7], [8.15, 4.8], [8.8, 3.8], [9.35, 4.9], [10, 3.8]];
  let path = 'M ' + x(levels[0][0]) + ' ' + y(levels[0][1]);
  for (let i = 1; i < levels.length; i++) {
    const [t0, v0] = levels[i - 1],
      [t1, v1] = levels[i];
    const dt = t1 - t0;
    path += ' C ' + x(t0 + dt * 0.34) + ' ' + y(v0) + ', ' + x(t0 + dt * 0.65) + ' ' + y(v1) + ', ' + x(t1) + ' ' + y(v1);
  }
  svg.push('<path d="' + path + '" fill="none" stroke="#254968" stroke-width="3.4"/>');
  svg.push('<path d="M ' + x(0) + ' ' + y(6) + ' H ' + x(10) + '" stroke="#535353" stroke-width="2" stroke-dasharray="6 4"/>');
  label(x(10), y(6) - 6, 'Measured total lung capacity', 'end');
  label(325, 295, 'Seconds during increase in exercise intensity');
  svg.push('</g></svg>');
  return svg.join('');
}

function oxygenUptake7427() {
  const s = ['<svg xmlns="http://www.w3.org/2000/svg" width="650" height="325" viewBox="0 0 650 325"><title>Arterial and draining venous oxygen content in a limb</title><rect width="650" height="325" fill="white"/><g font-family="Arial,sans-serif" font-size="15" fill="#222">'];
  const y = v => 244 - (v - 8) * 13;
  function label(x, yy, t, a = 'middle') {
    s.push('<text x="' + x + '" y="' + yy + '" text-anchor="' + a + '">' + t + '</text>');
  }
  function line(x1, y1, x2, y2, c, w = 1, extra = '') {
    s.push('<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + c + '" stroke-width="' + w + '" ' + extra + '/>');
  }
  label(22, 24, 'Oxygen content (mL/dL)', 'start');
  for (const v of [8, 10, 12, 14, 16, 18, 20]) {
    line(90, y(v), 545, y(v), '#d2d7db');
    label(78, y(v) + 5, v, 'end');
  }
  line(90, y(20), 90, y(8), '#444');
  line(180, y(19), 455, y(19), '#284766', 3);
  line(180, y(11), 455, y(15), '#7b4631', 3, 'stroke-dasharray="7 4"');
  for (const x of [180, 455]) s.push('<circle cx="' + x + '" cy="' + y(19) + '" r="5" fill="#284766"/>');
  for (const [x, v] of [[180, 11], [455, 15]]) s.push('<rect x="' + (x - 5) + '" y="' + (y(v) - 5) + '" width="10" height="10" fill="#7b4631"/>');
  label(180, 270, 'Initial study');
  label(455, 270, 'After flow restoration');
  line(139, 300, 171, 300, '#284766', 3);
  label(181, 305, 'Arterial', 'start');
  line(312, 300, 346, 300, '#7b4631', 3, 'stroke-dasharray="7 4"');
  label(355, 305, 'Draining vein', 'start');
  s.push('</g></svg>');
  return s.join('');
}

function repairedVenousPressure7471() {
  const content = ['<svg xmlns="http://www.w3.org/2000/svg" width="720" height="330" viewBox="0 0 720 330"><title>Mean invasive pressures after repair</title><rect width="720" height="330" fill="white"/><g font-family="Arial,sans-serif" font-size="15" fill="#202428">'];
  const x = v => 210 + v * 20;
  function label(a, b, t, k = 'middle') {
    content.push('<text x="' + a + '" y="' + b + '" text-anchor="' + k + '">' + t + '</text>');
  }
  for (const val of [0, 5, 10, 15, 20]) {
    content.push('<line x1="' + x(val) + '" y1="48" x2="' + x(val) + '" y2="234" stroke="#d0d7dc"/>');
    label(x(val), 258, val);
  }
  const labels = ['Upper SVC', 'Right atrium', 'Rerouted pulmonary vein', 'Left atrium'];
  const prior = [6, 5, 8, 7],
    now = [19, 6, 14, 13];
  labels.forEach((l, i) => {
    const y = 67 + i * 49;
    label(193, y + 4, l, 'end');
    content.push('<line x1="' + x(prior[i]) + '" y1="' + y + '" x2="' + x(now[i]) + '" y2="' + y + '" stroke="#9da5a9"/>', '<circle cx="' + x(prior[i]) + '" cy="' + y + '" r="6" fill="white" stroke="#283039" stroke-width="2"/>', '<rect x="' + (x(now[i]) - 5) + '" y="' + (y - 5) + '" width="10" height="10" fill="#244a6d"/>');
    label(x(prior[i]) - 9, y - 10, prior[i]);
    label(x(now[i]) + 9, y + 17, now[i]);
  });
  content.push('<circle cx="223" cy="20" r="5" fill="white" stroke="#283039" stroke-width="2"/>', '<rect x="387" y="15" width="10" height="10" fill="#244a6d"/>');
  label(236, 25, 'After surgery', 'start');
  label(404, 25, 'Current study', 'start');
  label(411, 303, 'Mean pressure (mm Hg)');
  content.push('</g></svg>');
  return content.join('');
}

function mesentericPressure7490() {
  const elements = ['<svg xmlns="http://www.w3.org/2000/svg" width="650" height="430" viewBox="0 0 650 430"><title>Mesenteric measurements during two episodes</title><rect width="650" height="430" fill="white"/><g font-family="Arial,sans-serif" font-size="15" fill="#202830">'];
  function label(x, y, value, anchor = 'middle') {
    elements.push('<text x="' + x + '" y="' + y + '" text-anchor="' + anchor + '">' + value + '</text>');
  }
  function line(x1, y1, x2, y2, stroke, width, dash = '') {
    elements.push('<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + stroke + '" stroke-width="' + width + '" stroke-dasharray="' + dash + '"/>');
  }
  const xs = [150, 340, 525],
    colors = ['#174a75', '#944d18'];
  function panel(title, top, low, high, a, b, ticks) {
    const y = v => top + 105 - (v - low) * 105 / (high - low);
    label(20, top - 12, title, 'start');
    for (const tick of ticks) {
      line(85, y(tick), 580, y(tick), '#d7dce0', 1);
      label(72, y(tick) + 5, tick, 'end');
    }
    for (const [j, values] of [a, b].entries()) {
      for (let i = 1; i < 3; i++) line(xs[i - 1], y(values[i - 1]), xs[i], y(values[i]), colors[j], 3, j ? '8 5' : '');
      for (let i = 0; i < 3; i++) elements.push(j ? '<rect x="' + (xs[i] - 4) + '" y="' + (y(values[i]) - 4) + '" width="8" height="8" fill="' + colors[j] + '"/>' : '<circle cx="' + xs[i] + '" cy="' + y(values[i]) + '" r="5" fill="' + colors[j] + '"/>');
    }
  }
  panel('Distal branch pressure (mm Hg)', 42, 30, 90, [86, 43, 85], [78, 40, 79], [30, 50, 70, 90]);
  panel('Open area at branch origin (mm²)', 215, 0, 24, [22, 4, 21], [18, 17, 18], [0, 8, 16, 24]);
  ['Before pain', 'During pain', 'After pain'].forEach((t, i) => label(xs[i], 348, t));
  line(130, 393, 168, 393, colors[0], 3);
  label(177, 398, 'Episode 1', 'start');
  line(365, 393, 403, 393, colors[1], 3, '8 5');
  label(412, 398, 'Episode 2', 'start');
  elements.push('</g></svg>');
  return elements.join('');
}

function digitalLatencies7498() {
  const elements = ['<svg xmlns="http://www.w3.org/2000/svg" width="660" height="320" viewBox="0 0 660 320"><title>Sensory peak latency over equal wrist-to-finger distances</title><rect width="660" height="320" fill="white"/><g font-family="Arial,sans-serif" font-size="17" fill="#202830">'];
  const left = 105,
    right = 590;
  const x = latency => left + (latency - 2) * (right - left) / 3;
  const text = (xx, yy, label, anchor = 'middle') => elements.push('<text x="' + xx + '" y="' + yy + '" text-anchor="' + anchor + '">' + label + '</text>');
  for (let tick = 2; tick <= 5; tick += .5) {
    elements.push('<line x1="' + x(tick) + '" x2="' + x(tick) + '" y1="54" y2="207" stroke="#d7dce0"/>');
    text(x(tick), 231, tick.toFixed(1));
  }
  function points(label, y, median, ulnar) {
    text(91, y + 5, label, 'end');
    elements.push('<circle cx="' + x(median) + '" cy="' + (y - 8) + '" r="7" fill="#294a66"/>');
    elements.push('<rect x="' + (x(ulnar) - 6) + '" y="' + (y + 3) + '" width="12" height="12" fill="white" stroke="#202830" stroke-width="2.5"/>');
  }
  points('Left hand', 89, 3.1, 3.0);
  points('Right hand', 164, 4.4, 3.1);
  text(348, 267, 'Peak latency (ms)');
  elements.push('<circle cx="213" cy="296" r="7" fill="#294a66"/>');
  text(227, 302, 'Median nerve', 'start');
  elements.push('<rect x="386" y="290" width="12" height="12" fill="white" stroke="#202830" stroke-width="2.5"/>');
  text(408, 302, 'Ulnar nerve', 'start');
  elements.push('</g></svg>');
  return elements.join('');
}

function serialSolutes7525() {
  const elements = ['<svg xmlns="http://www.w3.org/2000/svg" width="650" height="390" viewBox="0 0 650 390"><title>Plasma solutes over four hours</title><rect width="650" height="390" fill="white"/><g font-family="Arial,sans-serif" font-size="16" fill="#1e2b38">'];
  const xs = [133, 328, 523];
  function text(x, y, value, align = 'middle') {
    elements.push('<text x="' + x + '" y="' + y + '" text-anchor="' + align + '">' + value + '</text>');
  }
  function line(x1, y1, x2, y2, stroke, width) {
    elements.push('<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + stroke + '" stroke-width="' + width + '"/>');
  }
  function panel(title, top, lo, hi, values, ticks) {
    const y = v => top + 96 - 96 * (v - lo) / (hi - lo);
    text(25, top - 14, title, 'start');
    for (const tick of ticks) {
      line(87, y(tick), 583, y(tick), '#dce3ea', 1);
      text(72, y(tick) + 5, tick, 'end');
    }
    for (let i = 1; i < 3; i++) line(xs[i - 1], y(values[i - 1]), xs[i], y(values[i]), '#27567e', 3);
    for (let i = 0; i < 3; i++) {
      elements.push('<circle cx="' + xs[i] + '" cy="' + y(values[i]) + '" r="5" fill="#27567e"/>');
      text(xs[i] + 13, y(values[i]) - 7, values[i], 'start');
    }
  }
  panel('Plasma sodium (mmol/L)', 44, 138, 150, [140, 146, 147], [138, 144, 150]);
  panel('Plasma glucose (mmol/L)', 215, 20, 56, [50, 38, 26], [20, 32, 44, 56]);
  for (let i = 0; i < 3; i++) text(xs[i], 343, [0, 2, 4][i]);
  text(328, 374, 'Hours from first blood draw');
  elements.push('</g></svg>');
  return elements.join('');
}

function voidingPressures7542() {
  const elements = ['<svg xmlns="http://www.w3.org/2000/svg" width="620" height="330" viewBox="0 0 620 330"><title>Pressures at maximum urinary flow</title><rect width="620" height="330" fill="white"/><g font-family="Arial,sans-serif" font-size="16" fill="#202830">'];
  const y = pressure => 238 - 2.75 * pressure;
  function text(x, baseline, value, anchor = 'middle') {
    elements.push('<text x="' + x + '" y="' + baseline + '" text-anchor="' + anchor + '">' + value + '</text>');
  }
  for (let tick = 0; tick <= 70; tick += 10) {
    elements.push('<line x1="92" x2="574" y1="' + y(tick) + '" y2="' + y(tick) + '" stroke="#d4d9dc"/>');
    text(80, y(tick) + 5, tick, 'end');
  }
  elements.push('<text transform="translate(32 150) rotate(-90)" text-anchor="middle">Pressure (cm H₂O)</text>');
  for (const [center, abdominal, label] of [[214, 10, 'Before treatment'], [456, 40, 'After treatment']]) {
    elements.push('<rect x="' + (center - 44) + '" y="' + y(60) + '" width="40" height="' + (238 - y(60)) + '" fill="#314c61"/>');
    elements.push('<rect x="' + (center + 4) + '" y="' + y(abdominal) + '" width="40" height="' + (238 - y(abdominal)) + '" fill="#fff" stroke="#263945" stroke-width="2"/>');
    text(center, 263, label);
  }
  elements.push('<rect x="136" y="289" width="17" height="17" fill="#314c61"/>');
  text(161, 304, 'Vesical pressure', 'start');
  elements.push('<rect x="322" y="289" width="17" height="17" fill="white" stroke="#263945" stroke-width="2"/>');
  text(347, 304, 'Abdominal pressure', 'start');
  elements.push('</g></svg>');
  return elements.join('');
}

function supervisedMenuLipids7561() {
  const header = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"640\" height=\"338\" viewBox=\"0 0 640 338\"><title>LDL cholesterol on four supervised menus</title><rect width=\"640\" height=\"338\" fill=\"white\"/><g font-family=\"Arial, sans-serif\" font-size=\"16\" fill=\"#162a39\">";
  const axes = "<path d=\"M86 49V237H555\" fill=\"none\" stroke=\"#49545a\" stroke-width=\"2\"/><text x=\"19\" y=\"160\" transform=\"rotate(-90 19 160)\" text-anchor=\"middle\">Mean LDL (mg/dL)</text><text x=\"175\" y=\"263\" text-anchor=\"middle\">8</text><text x=\"460\" y=\"263\" text-anchor=\"middle\">16</text><text x=\"318\" y=\"290\" text-anchor=\"middle\">Saturated fat (g/day)</text>";
  const legend = "<rect x=\"102\" y=\"311\" width=\"10\" height=\"10\" fill=\"#1a6598\"/><text x=\"119\" y=\"321\">100 mg/day cholesterol</text><circle cx=\"359\" cy=\"316\" r=\"5\" fill=\"#aa4d18\"/><text x=\"370\" y=\"321\">400 mg/day cholesterol</text></g></svg>\n";
  const elements = [header];
  const yForLdl = value => 237 - (value - 124) * 7;
  for (let value = 125; value <= 150; value += 5) {
    const y = yForLdl(value);
    elements.push(`<line x1="86" x2="555" y1="${y}" y2="${y}" stroke="#d7dee3"/><text x="74" y="${y + 5}" text-anchor="end">${value}</text>`);
  }
  elements.push(axes);
  for (const [low, high, color, square] of [[128, 141, "#1a6598", true], [132, 145, "#aa4d18", false]]) {
    elements.push(`<line x1="175" y1="${yForLdl(low)}" x2="460" y2="${yForLdl(high)}" stroke="${color}" stroke-width="3"${square ? ' stroke-dasharray="9 5"' : ''}/>`);
    for (const [x, value] of [[175, low], [460, high]]) {
      const y = yForLdl(value);
      elements.push(square ? `<rect x="${x - 5}" y="${y - 5}" width="10" height="10" fill="${color}"/>` : `<circle cx="${x}" cy="${y}" r="5" fill="${color}"/>`);
      elements.push(`<text x="${x + (x === 175 ? -13 : 13)}" y="${y + 5}" text-anchor="${x === 175 ? 'end' : 'start'}">${value}</text>`);
    }
  }
  return elements.join('') + legend;
}

function breathCompartments7575() {
  const out = ['<svg xmlns="http://www.w3.org/2000/svg" width="600" height="310" viewBox="0 0 600 310"><title>Dead-space components per breath</title><rect width="600" height="310" fill="white"/><g font-family="Arial,sans-serif" font-size="15" fill="#21292b">'];
  const y = v => 220 - v;
  function label(x, yy, v, anchor = 'middle') {
    out.push('<text x="' + x + '" y="' + yy + '" text-anchor="' + anchor + '">' + v + '</text>');
  }
  for (const v of [0, 30, 60, 90, 120, 150, 180]) {
    out.push('<line x1="92" x2="548" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#d5dadc"/>');
    label(80, y(v) + 5, v, 'end');
  }
  out.push('<text transform="translate(29 133) rotate(-90)" text-anchor="middle">Volume per breath (mL)</text>');
  for (const [x, alv, t] of [[208, 150, 'Initial'], [428, 60, 'Later']]) {
    out.push('<rect x="' + (x - 46) + '" y="' + y(150) + '" width="42" height="150" fill="#38546a"/>');
    out.push('<rect x="' + (x + 4) + '" y="' + y(alv) + '" width="42" height="' + alv + '" fill="#fff" stroke="#283940" stroke-width="2"/>');
    label(x, 245, t);
  }
  out.push('<rect x="120" y="267" width="15" height="15" fill="#38546a"/>');
  label(145, 280, 'Conducting airways', 'start');
  out.push('<rect x="315" y="267" width="15" height="15" fill="white" stroke="#283940" stroke-width="2"/>');
  label(340, 280, 'Unperfused alveoli', 'start');
  out.push('</g></svg>');
  return out.join('');
}

function compartmentPorts7597() {
  const header = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"650\" height=\"335\" viewBox=\"0 0 650 335\"><title>Anterior, deep posterior and lateral compartment pressures</title><rect width=\"650\" height=\"335\" fill=\"#fff\"/><g font-family=\"Arial, sans-serif\" font-size=\"16\" fill=\"#20323d\">";
  const axis = "<text x=\"18\" y=\"143\" transform=\"rotate(-90 18 143)\" text-anchor=\"middle\">Tissue pressure (mm Hg)</text>";
  const legend = "<rect x=\"166\" y=\"298\" width=\"14\" height=\"14\" fill=\"#254c65\"/><text x=\"189\" y=\"311\">9 cm proximal</text><rect x=\"342\" y=\"298\" width=\"14\" height=\"14\" fill=\"#ad5a32\"/><text x=\"365\" y=\"311\">Beside fracture</text></g></svg>\n";
  const elements = [header];
  const yForPressure = value => 240 - value * 4;
  for (let pressure = 0; pressure <= 50; pressure += 10) {
    const y = yForPressure(pressure);
    elements.push(`<line x1="78" x2="620" y1="${y}" y2="${y}" stroke="#d9dfe4"/><text x="63" y="${y + 5}" text-anchor="end">${pressure}</text>`);
  }
  elements.push(axis);
  const sites = [["Anterior", 24, 19], ["Deep posterior", 12, 44], ["Lateral", 27, 27]];
  sites.forEach(([name, proximal, local], index) => {
    const base = 140 + index * 187;
    for (const [x, pressure, color] of [[base, proximal, "#254c65"], [base + 46, local, "#ad5a32"]]) {
      const y = yForPressure(pressure);
      elements.push(`<rect x="${x - 19}" y="${y}" width="38" height="${240 - y}" fill="${color}"/><text x="${x}" y="${y - 7}" text-anchor="middle">${pressure}</text>`);
    }
    elements.push(`<text x="${base + 23}" y="267" text-anchor="middle">${name}</text>`);
  });
  return elements.join('') + legend;
}

function spirometryEfforts7638() {
  const header = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"650\" height=\"344\" viewBox=\"0 0 650 344\"><title>Paired volumes in three accepted post-treatment efforts</title><rect width=\"650\" height=\"344\" fill=\"white\"/><g font-family=\"Arial,sans-serif\" font-size=\"16\" fill=\"#203442\">";
  const axes = "<path d=\"M93 26V255H587\" fill=\"none\" stroke=\"#203442\" stroke-width=\"2\"/><text x=\"323\" y=\"320\" text-anchor=\"middle\">Forced vital capacity (L)</text><text x=\"25\" y=\"139\" transform=\"rotate(-90 25 139)\" text-anchor=\"middle\">One-second volume (L)</text>";
  const close = "</g></svg>\n";
  const elements = [header];
  const yForVolume = value => 255 - (value - 2.20) * 750;
  const xForCapacity = value => 138 + (value - 3.60) * 2250;
  for (let k = 0; k <= 6; k++) {
    const volume = 2.20 + k * 0.05,
      y = yForVolume(volume);
    elements.push(`<path d="M93 ${y.toFixed(1)}H575" stroke="#e4e8ec"/><text x="80" y="${(y + 5).toFixed(1)}" text-anchor="end">${volume.toFixed(2)}</text>`);
  }
  for (let k = 0; k <= 4; k++) {
    const capacity = 3.60 + k * 0.05,
      x = xForCapacity(capacity).toFixed(1);
    elements.push(`<path d="M${x} 255v5" stroke="#203442"/><text x="${x}" y="280" text-anchor="middle">${capacity.toFixed(2)}</text>`);
  }
  elements.push(axes);
  for (const [name, capacity, volume] of [["A", 3.63, 2.36], ["B", 3.75, 2.27], ["C", 3.62, 2.24]]) {
    const x = xForCapacity(capacity),
      y = yForVolume(volume);
    elements.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6" fill="#225979"/><text x="${(x + 12).toFixed(1)}" y="${(y - 10).toFixed(1)}" font-weight="bold">${name} (${capacity.toFixed(2)}, ${volume.toFixed(2)})</text>`);
  }
  return elements.join('') + close;
}

function familialLdlHistory7652() {
  const elements = ["<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 710 380\" width=\"710\" height=\"380\">", "<title>LDL cholesterol by age</title>", "<rect width=\"710\" height=\"380\" fill=\"white\"/>", "<g font-family=\"Arial,sans-serif\" font-size=\"17\" fill=\"#182530\">", "<g stroke=\"#d1dce0\">", "<path d=\"M100 50H602 M100 95H602 M100 140H602 M100 185H602 M100 230H602 M100 275H602\"/>", "</g>", "<g text-anchor=\"end\">", "<text x=\"83\" y=\"56\">200</text>", "<text x=\"83\" y=\"101\">180</text>", "<text x=\"83\" y=\"146\">160</text>", "<text x=\"83\" y=\"191\">140</text>", "<text x=\"83\" y=\"236\">120</text>", "<text x=\"83\" y=\"281\">100</text>", "</g>", "<path d=\"M100 36V280H614\" stroke=\"#304651\" fill=\"none\" stroke-width=\"2\"/>", "<text x=\"22\" y=\"165\" transform=\"rotate(-90 22 165)\" text-anchor=\"middle\">Mean LDL (mg/dL)</text>", "<g text-anchor=\"middle\">", "<text x=\"135\" y=\"309\">20</text>", "<text x=\"350\" y=\"309\">30</text>", "<text x=\"565\" y=\"309\">40</text>", "<text x=\"350\" y=\"342\">Age (years)</text>", "</g>", "<path d=\"M135 50L350 185L565 275\" fill=\"none\" stroke=\"#164f72\" stroke-width=\"4\"/>", "<path d=\"M135 207.5L350 140L565 275\" fill=\"none\" stroke=\"#aa512c\" stroke-width=\"4\" stroke-dasharray=\"9 6\"/>", "<g fill=\"#164f72\">", "<circle cx=\"135\" cy=\"50\" r=\"5\"/>", "<circle cx=\"350\" cy=\"185\" r=\"5\"/>", "<circle cx=\"565\" cy=\"275\" r=\"5\"/>", "<text x=\"151\" y=\"43\">A · 200</text>", "<text x=\"342\" y=\"210\">140</text>", "</g>", "<g fill=\"#964426\">", "<path d=\"M135 200.5l7 7-7 7-7-7z M350 133l7 7-7 7-7-7z\" />", "<text x=\"148\" y=\"229\">B · 130</text>", "<text x=\"339\" y=\"127\">160</text>", "</g>", "<text x=\"582\" y=\"264\">A, B · 100</text>", "</g>", "</svg>"];
  return elements.join('');
}

function cystometryPressure7667() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="390" viewBox="0 0 760 390">
<title>Filling cystometry during a cough</title>
<rect width="760" height="390" fill="white"/>
<g font-family="Arial,sans-serif" font-size="15" fill="#203746">
<path d="M88 70v206h610" fill="none" stroke="#203746" stroke-width="2"/>
<path d="M88 220h610m-610 -56h610m-610 -56h610" fill="none" stroke="#d5dee2"/>
<g text-anchor="end"><text x="77" y="281">0</text><text x="77" y="225">20</text><text x="77" y="169">40</text><text x="77" y="113">60</text></g>
<text x="23" y="174" text-anchor="middle" transform="rotate(-90 23 174)">Pressure (cm H₂O)</text>
<g text-anchor="middle"><text x="98" y="299">0</text><text x="218" y="299">2</text><text x="338" y="299">4</text><text x="458" y="299">6</text><text x="578" y="299">8</text><text x="698" y="299">10</text><text x="398" y="368">Time (seconds)</text></g>
<path d="M98 234h105l15 -140 16 140h70q23 0 36 -35q18 -46 52 -47q30 -1 56 7q46 14 79 42q42 34 75 33h96" fill="none" stroke="#175b78" stroke-width="4"/>
<path d="M98 248h105l15 -140 16 140h464" fill="none" stroke="#aa482d" stroke-width="3.5" stroke-dasharray="8 5"/>
<path d="M218 75V88" stroke="#203746" stroke-width="2"/><text x="218" y="66" text-anchor="middle">Cough</text>
<path d="M346 317v8h159v-8" fill="none" stroke="#385039" stroke-width="2.5"/>
<text x="426" y="345" text-anchor="middle">Recorded urine leakage</text>
<path d="M305 28h38" stroke="#175b78" stroke-width="4"/><text x="352" y="33">Intravesical</text>
<path d="M476 28h38" stroke="#aa482d" stroke-width="3.5" stroke-dasharray="8 5"/><text x="524" y="33">Abdominal</text>
</g></svg>`;
}

function fixationRecovery7687() {
  const elements = ["<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"650\" height=\"340\" viewBox=\"0 0 650 340\">", "<title>Initial eye rotation by fixation distance</title>", "<rect width=\"650\" height=\"340\" fill=\"white\"/>", "<g font-family=\"Arial,sans-serif\" font-size=\"16\" fill=\"#20303a\">", "<path d=\"M85 55H603 M85 100H603 M85 145H603 M85 190H603 M85 235H603\" stroke=\"#dae1e6\" fill=\"none\"/>", "<path d=\"M85 40V235H603\" stroke=\"#344650\" stroke-width=\"2\" fill=\"none\"/>", "<g text-anchor=\"end\">", "<text x=\"71\" y=\"60\">4</text>", "<text x=\"71\" y=\"105\">3</text>", "<text x=\"71\" y=\"150\">2</text>", "<text x=\"71\" y=\"195\">1</text>", "<text x=\"71\" y=\"240\">0</text>", "</g>", "<text x=\"25\" y=\"145\" transform=\"rotate(-90 25 145)\" text-anchor=\"middle\">Eye rotation (degrees)</text>", "<rect x=\"170\" y=\"55\" width=\"54\" height=\"180\" fill=\"#1d5575\"/>", "<rect x=\"232\" y=\"145\" width=\"54\" height=\"90\" fill=\"#b35831\"/>", "<rect x=\"376\" y=\"190\" width=\"54\" height=\"45\" fill=\"#1d5575\"/>", "<rect x=\"438\" y=\"190\" width=\"54\" height=\"45\" fill=\"#b35831\"/>", "<g text-anchor=\"middle\">", "<text x=\"197\" y=\"46\">4</text>", "<text x=\"259\" y=\"136\">2</text>", "<text x=\"403\" y=\"181\">1</text>", "<text x=\"465\" y=\"181\">1</text>", "<text x=\"228\" y=\"261\">Near target</text>", "<text x=\"434\" y=\"261\">Far target</text>", "</g>", "<rect x=\"177\" y=\"295\" width=\"15\" height=\"15\" fill=\"#1d5575\"/>", "<text x=\"201\" y=\"308\">Required</text>", "<rect x=\"352\" y=\"295\" width=\"15\" height=\"15\" fill=\"#b35831\"/>", "<text x=\"377\" y=\"308\">Measured</text>", "</g>", "</svg>"];
  return elements.join('');
}

function aimingProbe7738() {
  const parts = ['<svg xmlns="http://www.w3.org/2000/svg" width="590" height="322" viewBox="0 0 590 322">', '<title>Hand direction during instructed training and the probe</title>', '<rect width="590" height="322" fill="white"/>', '<g font-family="Arial,sans-serif" font-size="16" fill="#24292c">'];
  const baseline = 236;
  const y = degrees => baseline - 6.5 * degrees;
  function label(x, height, value, anchor = 'middle') {
    parts.push('<text x="' + x + '" y="' + height + '" text-anchor="' + anchor + '">' + value + '</text>');
  }
  for (const value of [0, 5, 10, 15, 20, 25, 30]) {
    parts.push('<line x1="95" x2="536" y1="' + y(value) + '" y2="' + y(value) + '" stroke="#d0d5d7"/>');
    label(84, y(value) + 5, value, 'end');
  }
  parts.push('<text transform="translate(30 137) rotate(-90)" text-anchor="middle">Change in hand direction (degrees)</text>');
  for (const [x, first, second, title] of [[214, 24, 25, 'Instructed training'], [422, 2, 16, 'No-feedback probe']]) {
    parts.push('<rect x="' + (x - 45) + '" y="' + y(first) + '" width="42" height="' + (baseline - y(first)) + '" fill="#344953"/>');
    parts.push('<rect x="' + (x + 3) + '" y="' + y(second) + '" width="42" height="' + (baseline - y(second)) + '" fill="white" stroke="#344953" stroke-width="2"/>');
    label(x, 260, title);
  }
  parts.push('<rect x="120" y="286" width="16" height="16" fill="#344953"/>');
  label(145, 300, 'Participant X', 'start');
  parts.push('<rect x="324" y="286" width="16" height="16" fill="white" stroke="#344953" stroke-width="2"/>');
  label(349, 300, 'Participant Y', 'start');
  parts.push('</g></svg>');
  return parts.join('');
}

function stimulationWashout7750() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400" viewBox="0 0 800 400"><title>Motor examination after stimulation cessation</title><rect width="800" height="400" fill="white"/><g font-family="Arial,sans-serif" font-size="16" fill="#173441">
<text x="400" y="32" text-anchor="middle" font-size="21">Motor findings after subthalamic stimulation is switched off</text>
<path d="M100 282.0h641" stroke="#d4dfe4"/><text x="89" y="287.0" text-anchor="end">0</text>
<path d="M100 232.5h641" stroke="#d4dfe4"/><text x="89" y="237.5" text-anchor="end">25</text>
<path d="M100 183.0h641" stroke="#d4dfe4"/><text x="89" y="188.0" text-anchor="end">50</text>
<path d="M100 133.5h641" stroke="#d4dfe4"/><text x="89" y="138.5" text-anchor="end">75</text>
<path d="M100 84.0h641" stroke="#d4dfe4"/><text x="89" y="89.0" text-anchor="end">100</text>
<path d="M100 75v207h641" fill="none" stroke="#173441" stroke-width="2"/><text x="25" y="175" text-anchor="middle" transform="rotate(-90 25 175)">% of stable off-state value</text>
<text x="100.00" y="305" text-anchor="middle">0</text>
<text x="140.05" y="305" text-anchor="middle">15</text>
<text x="260.20" y="305" text-anchor="middle">60</text>
<text x="420.40" y="305" text-anchor="middle">120</text>
<text x="580.60" y="305" text-anchor="middle">180</text>
<text x="740.80" y="305" text-anchor="middle">240</text>
<text x="420" y="332" text-anchor="middle">Minutes since switching off stimulation</text>
<polyline points="100.0,234.5 113.3,131.5 140.1,99.8 180.1,88.0 260.2,84.0 420.4,84.0 580.6,84.0 740.8,84.0" fill="none" stroke="#244d75" stroke-width="3.5" />
<circle cx="100.0" cy="234.5" r="3" fill="#244d75"/>
<circle cx="113.3" cy="131.5" r="3" fill="#244d75"/>
<circle cx="140.1" cy="99.8" r="3" fill="#244d75"/>
<circle cx="180.1" cy="88.0" r="3" fill="#244d75"/>
<circle cx="260.2" cy="84.0" r="3" fill="#244d75"/>
<circle cx="420.4" cy="84.0" r="3" fill="#244d75"/>
<circle cx="580.6" cy="84.0" r="3" fill="#244d75"/>
<circle cx="740.8" cy="84.0" r="3" fill="#244d75"/>
<polyline points="100.0,238.4 113.3,230.5 140.1,218.6 180.1,196.9 260.2,167.2 420.4,117.7 580.6,84.0 740.8,84.0" fill="none" stroke="#a6481c" stroke-width="3.5" stroke-dasharray="8 5"/>
<circle cx="100.0" cy="238.4" r="3" fill="#a6481c"/>
<circle cx="113.3" cy="230.5" r="3" fill="#a6481c"/>
<circle cx="140.1" cy="218.6" r="3" fill="#a6481c"/>
<circle cx="180.1" cy="196.9" r="3" fill="#a6481c"/>
<circle cx="260.2" cy="167.2" r="3" fill="#a6481c"/>
<circle cx="420.4" cy="117.7" r="3" fill="#a6481c"/>
<circle cx="580.6" cy="84.0" r="3" fill="#a6481c"/>
<circle cx="740.8" cy="84.0" r="3" fill="#a6481c"/>
<path d="M150 366h44" stroke="#244d75" stroke-width="3.5"/><text x="205" y="371">Resting hand oscillation</text><path d="M469 366h44" stroke="#a6481c" stroke-width="3.5" stroke-dasharray="8 5"/><text x="524" y="371">Steps per half-turn</text></g></svg>`;
}

function toneThresholds7762() {
  const header = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"625\" height=\"360\" viewBox=\"0 0 625 360\"><title>Pure tone detection thresholds</title><rect width=\"625\" height=\"360\" fill=\"white\"/><g font-family=\"Arial,sans-serif\" font-size=\"15\" fill=\"#263743\"><text x=\"312\" y=\"29\" font-size=\"21\" text-anchor=\"middle\">Pure-tone detection thresholds</text>";
  const labels = "<text x=\"315\" y=\"337\" text-anchor=\"middle\">Frequency (kHz)</text><text x=\"25\" y=\"185\" transform=\"rotate(-90 25 185)\" text-anchor=\"middle\">Hearing level (dB)</text><circle cx=\"115\" cy=\"58\" r=\"5\" fill=\"#176a85\"/><text x=\"128\" y=\"63\">Quiet</text><rect x=\"205\" y=\"53\" width=\"10\" height=\"10\" fill=\"#ac4a28\"/><text x=\"224\" y=\"63\">With noise</text><path d=\"M350 58H377\" stroke=\"#1c2327\" stroke-width=\"2\" stroke-dasharray=\"6 5\"/><text x=\"384\" y=\"63\">Noise reference</text></g></svg>\n";
  const elements = [header];
  const xPositions = [135, 255, 375, 495];
  const yForLevel = level => 282 - (level - 50) * 5;
  for (let level = 50; level <= 90; level += 5) {
    const y = yForLevel(level);
    elements.push(`<path d="M90 ${y}H540" stroke="#e1e6e9"/><text x="78" y="${y + 5}" text-anchor="end">${level}</text>`);
  }
  elements.push(`<path d="M90 ${yForLevel(70)}H540" stroke="#1c2327" stroke-width="2" stroke-dasharray="6 6"/>`);
  for (const [levels, color, square] of [[[55, 70, 75, 65], "#176a85", false], [[75, 80, 80, 85], "#ac4a28", true]]) {
    const points = levels.map((level, i) => xPositions[i] + ',' + yForLevel(level)).join(' ');
    elements.push(`<polyline fill="none" stroke="${color}" stroke-width="2" points="${points}"/>`);
    levels.forEach((level, i) => {
      const y = yForLevel(level),
        x = xPositions[i];
      elements.push(square ? `<rect x="${x - 5}" y="${y - 5}" width="10" height="10" fill="${color}"/>` : `<circle cx="${x}" cy="${y}" r="6" fill="${color}"/>`);
    });
  }
  ["0.5", "1", "2", "4"].forEach((frequency, i) => elements.push(`<text x="${xPositions[i]}" y="306" text-anchor="middle">${frequency}</text>`));
  return elements.join('') + labels;
}

function withinDayEnergyBalance7770() {
  const elements = ["<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"700\" height=\"390\" viewBox=\"0 0 700 390\">", "<rect width=\"700\" height=\"390\" fill=\"white\"/>", "<g fill=\"#172536\" font-family=\"Arial,sans-serif\" font-size=\"16\">", "<text x=\"350\" y=\"28\" text-anchor=\"middle\" font-size=\"21\" font-weight=\"bold\">Within-day energy balance</text>", "<text x=\"103\" y=\"58\">A</text>", "<line x1=\"125\" y1=\"53\" x2=\"162\" y2=\"53\" stroke=\"#174a78\" stroke-width=\"3\"/>", "<text x=\"184\" y=\"58\">B</text>", "<line x1=\"206\" y1=\"53\" x2=\"243\" y2=\"53\" stroke=\"#ae531f\" stroke-width=\"3\" stroke-dasharray=\"8 4\"/>", "<text x=\"280\" y=\"58\">−300 kcal boundary</text>", "<line x1=\"438\" y1=\"53\" x2=\"481\" y2=\"53\" stroke=\"#53666d\" stroke-width=\"2\" stroke-dasharray=\"2 4\"/>", "<line x1=\"95\" y1=\"85.0\" x2=\"607\" y2=\"85.0\" stroke=\"#d5dce0\"/>", "<text x=\"83\" y=\"90.0\" text-anchor=\"end\">0</text>", "<line x1=\"95\" y1=\"135.0\" x2=\"607\" y2=\"135.0\" stroke=\"#d5dce0\"/>", "<text x=\"83\" y=\"140.0\" text-anchor=\"end\">-100</text>", "<line x1=\"95\" y1=\"185.0\" x2=\"607\" y2=\"185.0\" stroke=\"#d5dce0\"/>", "<text x=\"83\" y=\"190.0\" text-anchor=\"end\">-200</text>", "<line x1=\"95\" y1=\"235.0\" x2=\"607\" y2=\"235.0\" stroke=\"#d5dce0\"/>", "<text x=\"83\" y=\"240.0\" text-anchor=\"end\">-300</text>", "<line x1=\"95\" y1=\"285.0\" x2=\"607\" y2=\"285.0\" stroke=\"#d5dce0\"/>", "<text x=\"83\" y=\"290.0\" text-anchor=\"end\">-400</text>", "<line x1=\"95\" y1=\"335.0\" x2=\"607\" y2=\"335.0\" stroke=\"#d5dce0\"/>", "<text x=\"83\" y=\"340.0\" text-anchor=\"end\">-500</text>", "<line x1=\"95\" y1=\"85\" x2=\"95\" y2=\"335\" stroke=\"#e3e8ea\"/>", "<text x=\"95\" y=\"358\" text-anchor=\"middle\">0</text>", "<line x1=\"159\" y1=\"85\" x2=\"159\" y2=\"335\" stroke=\"#e3e8ea\"/>", "<text x=\"159\" y=\"358\" text-anchor=\"middle\">2</text>", "<line x1=\"223\" y1=\"85\" x2=\"223\" y2=\"335\" stroke=\"#e3e8ea\"/>", "<text x=\"223\" y=\"358\" text-anchor=\"middle\">4</text>", "<line x1=\"287\" y1=\"85\" x2=\"287\" y2=\"335\" stroke=\"#e3e8ea\"/>", "<text x=\"287\" y=\"358\" text-anchor=\"middle\">6</text>", "<line x1=\"351\" y1=\"85\" x2=\"351\" y2=\"335\" stroke=\"#e3e8ea\"/>", "<text x=\"351\" y=\"358\" text-anchor=\"middle\">8</text>", "<line x1=\"415\" y1=\"85\" x2=\"415\" y2=\"335\" stroke=\"#e3e8ea\"/>", "<text x=\"415\" y=\"358\" text-anchor=\"middle\">10</text>", "<line x1=\"479\" y1=\"85\" x2=\"479\" y2=\"335\" stroke=\"#e3e8ea\"/>", "<text x=\"479\" y=\"358\" text-anchor=\"middle\">12</text>", "<line x1=\"543\" y1=\"85\" x2=\"543\" y2=\"335\" stroke=\"#e3e8ea\"/>", "<text x=\"543\" y=\"358\" text-anchor=\"middle\">14</text>", "<line x1=\"607\" y1=\"85\" x2=\"607\" y2=\"335\" stroke=\"#e3e8ea\"/>", "<text x=\"607\" y=\"358\" text-anchor=\"middle\">16</text>", "<line x1=\"95\" y1=\"235\" x2=\"607\" y2=\"235\" stroke=\"#53666d\" stroke-width=\"2\" stroke-dasharray=\"2 4\"/>", "<text x=\"350\" y=\"382\" text-anchor=\"middle\">Hours since start of day</text>", "<text transform=\"translate(27 210) rotate(-90)\" text-anchor=\"middle\">Energy balance (kcal)</text>", "<polyline points=\"95,85 159,145 223,235 287,310 351,290 415,250 479,235 543,135 607,85\" fill=\"none\" stroke=\"#174a78\" stroke-width=\"3\" stroke-dasharray=\"\"/>", "<polyline points=\"95,85 159,125 223,175 287,235 351,295 415,235 479,175 543,120 607,85\" fill=\"none\" stroke=\"#ae531f\" stroke-width=\"3\" stroke-dasharray=\"8 4\"/>", "<circle cx=\"95\" cy=\"85.0\" r=\"4.1\" fill=\"#174a78\"/>", "<circle cx=\"159\" cy=\"145.0\" r=\"4.1\" fill=\"#174a78\"/>", "<circle cx=\"223\" cy=\"235.0\" r=\"4.1\" fill=\"#174a78\"/>", "<circle cx=\"287\" cy=\"310.0\" r=\"4.1\" fill=\"#174a78\"/>", "<circle cx=\"351\" cy=\"290.0\" r=\"4.1\" fill=\"#174a78\"/>", "<circle cx=\"415\" cy=\"250.0\" r=\"4.1\" fill=\"#174a78\"/>", "<circle cx=\"479\" cy=\"235.0\" r=\"4.1\" fill=\"#174a78\"/>", "<circle cx=\"543\" cy=\"135.0\" r=\"4.1\" fill=\"#174a78\"/>", "<circle cx=\"607\" cy=\"85.0\" r=\"4.1\" fill=\"#174a78\"/>", "<rect x=\"91.7\" y=\"81.7\" width=\"6.6\" height=\"6.6\" fill=\"#ae531f\"/>", "<rect x=\"155.7\" y=\"121.7\" width=\"6.6\" height=\"6.6\" fill=\"#ae531f\"/>", "<rect x=\"219.7\" y=\"171.7\" width=\"6.6\" height=\"6.6\" fill=\"#ae531f\"/>", "<rect x=\"283.7\" y=\"231.7\" width=\"6.6\" height=\"6.6\" fill=\"#ae531f\"/>", "<rect x=\"347.7\" y=\"291.7\" width=\"6.6\" height=\"6.6\" fill=\"#ae531f\"/>", "<rect x=\"411.7\" y=\"231.7\" width=\"6.6\" height=\"6.6\" fill=\"#ae531f\"/>", "<rect x=\"475.7\" y=\"171.7\" width=\"6.6\" height=\"6.6\" fill=\"#ae531f\"/>", "<rect x=\"539.7\" y=\"116.7\" width=\"6.6\" height=\"6.6\" fill=\"#ae531f\"/>", "<rect x=\"603.7\" y=\"81.7\" width=\"6.6\" height=\"6.6\" fill=\"#ae531f\"/>", "</g>", "</svg>"];
  return elements.join('');
}

function pacingIntervals7801() {
  const width = 700;
  const frame = ['<svg xmlns="http://www.w3.org/2000/svg" width="700" height="286" viewBox="0 0 700 286"><title>Timing of pacing and sensed atrial activation</title>', '<rect width="700" height="286" fill="white"/><g fill="#203543" font-family="Arial,sans-serif" font-size="15">', '<text x="350" y="28" text-anchor="middle" font-size="20">One paced cycle</text>'];
  const x = time => 138 + time * 0.88;
  const rows = [{
    label: 'Ventricular output',
    y: 79,
    times: [0, 550],
    color: '#236187'
  }, {
    label: 'Atrial activation',
    y: 124,
    times: [250],
    color: '#86441f'
  }, {
    label: 'Atrial output',
    y: 166,
    times: [350],
    color: '#236187'
  }];
  for (const row of rows) {
    frame.push('<text x="128" y="' + (row.y + 4) + '" text-anchor="end">' + row.label + '</text>');
    frame.push('<path d="M138 ' + row.y + 'H648" stroke="#9daeb6"/>');
    for (const time of row.times) {
      frame.push('<path d="M' + x(time) + ' ' + (row.y - 12) + 'v24" stroke="' + row.color + '" stroke-width="4"/>');
    }
  }
  const spans = [[0, 250, 'J'], [250, 350, 'K'], [350, 550, 'L']];
  for (const [start, end, letter] of spans) {
    frame.push('<path d="M' + x(start) + ' 196v7H' + x(end) + 'v-7" fill="none" stroke="#526675"/>');
    frame.push('<text x="' + x((start + end) / 2) + '" y="223" text-anchor="middle">' + letter + '</text>');
  }
  for (const time of [0, 250, 350, 550]) {
    frame.push('<text x="' + x(time) + '" y="251" text-anchor="middle">' + time + '</text>');
  }
  frame.push('<text x="' + (width / 2 + 24) + '" y="278" text-anchor="middle">Elapsed time (ms)</text></g></svg>\n');
  return frame.join('');
}

function fattyAcidConversion7804() {
  const elements = ["<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"760\" height=\"360\" viewBox=\"0 0 760 360\">", "<title>Recovery of fatty-acid tracer in the indicated product</title>", "<rect width=\"760\" height=\"360\" fill=\"white\"/>", "<g font-family=\"Arial,sans-serif\" font-size=\"16\" fill=\"#203442\">", "<text x=\"380\" y=\"26\" text-anchor=\"middle\" font-weight=\"bold\" font-size=\"20\">Recovery of fatty-acid tracer in the indicated product</text>", "<rect x=\"223\" y=\"43\" width=\"16\" height=\"14\" fill=\"#326889\"/>", "<text x=\"247\" y=\"56\">Control</text>", "<rect x=\"401\" y=\"43\" width=\"16\" height=\"14\" fill=\"#ad5e36\"/>", "<text x=\"425\" y=\"56\">Patient</text>", "<line x1=\"99\" y1=\"270.0\" x2=\"704\" y2=\"270.0\" stroke=\"#d7e1e5\"/>", "<text x=\"84\" y=\"275.0\" text-anchor=\"end\">0</text>", "<line x1=\"99\" y1=\"234.0\" x2=\"704\" y2=\"234.0\" stroke=\"#d7e1e5\"/>", "<text x=\"84\" y=\"239.0\" text-anchor=\"end\">20</text>", "<line x1=\"99\" y1=\"198.0\" x2=\"704\" y2=\"198.0\" stroke=\"#d7e1e5\"/>", "<text x=\"84\" y=\"203.0\" text-anchor=\"end\">40</text>", "<line x1=\"99\" y1=\"162.0\" x2=\"704\" y2=\"162.0\" stroke=\"#d7e1e5\"/>", "<text x=\"84\" y=\"167.0\" text-anchor=\"end\">60</text>", "<line x1=\"99\" y1=\"126.0\" x2=\"704\" y2=\"126.0\" stroke=\"#d7e1e5\"/>", "<text x=\"84\" y=\"131.0\" text-anchor=\"end\">80</text>", "<line x1=\"99\" y1=\"90.0\" x2=\"704\" y2=\"90.0\" stroke=\"#d7e1e5\"/>", "<text x=\"84\" y=\"95.0\" text-anchor=\"end\">100</text>", "<rect x=\"154\" y=\"126.0\" width=\"36\" height=\"144.0\" fill=\"#326889\"/>", "<text x=\"172\" y=\"121.0\" text-anchor=\"middle\">80</text>", "<rect x=\"196\" y=\"122.4\" width=\"36\" height=\"147.6\" fill=\"#ad5e36\"/>", "<text x=\"214\" y=\"117.4\" text-anchor=\"middle\">82</text>", "<text x=\"193\" y=\"296\" text-anchor=\"middle\">22:5 to 24:5</text>", "<rect x=\"359\" y=\"153.0\" width=\"36\" height=\"117.0\" fill=\"#326889\"/>", "<text x=\"377\" y=\"148.0\" text-anchor=\"middle\">65</text>", "<rect x=\"401\" y=\"154.8\" width=\"36\" height=\"115.2\" fill=\"#ad5e36\"/>", "<text x=\"419\" y=\"149.8\" text-anchor=\"middle\">64</text>", "<text x=\"398\" y=\"296\" text-anchor=\"middle\">24:5 to 24:6</text>", "<rect x=\"564\" y=\"167.39999999999998\" width=\"36\" height=\"102.60000000000001\" fill=\"#326889\"/>", "<text x=\"582\" y=\"162.39999999999998\" text-anchor=\"middle\">57</text>", "<rect x=\"606\" y=\"259.2\" width=\"36\" height=\"10.8\" fill=\"#ad5e36\"/>", "<text x=\"624\" y=\"254.2\" text-anchor=\"middle\">6</text>", "<text x=\"603\" y=\"296\" text-anchor=\"middle\">24:6 to 22:6</text>", "<text x=\"396\" y=\"333\" text-anchor=\"middle\">Labeled substrate to measured product (n-3 fatty acids)</text>", "<text transform=\"translate(23 175) rotate(-90)\" text-anchor=\"middle\">Label recovered (%)</text>", "</g>", "</svg>"];
  return elements.join('');
}

function contextResponses7835() {
  const svg = ['<svg xmlns="http://www.w3.org/2000/svg" width="680" height="292" viewBox="0 0 680 292"><title>Acquisition of differential responding</title><rect width="680" height="292" fill="white"/><g fill="#203543" font-family="Arial,sans-serif" font-size="15">'];
  svg.push('<text x="340" y="25" text-anchor="middle" font-size="19">Anticipatory response to the paired minus unpaired cue</text>');
  svg.push('<path d="M154 45h26" stroke="#236187" stroke-width="3"/><text x="188" y="50">Previously exposed</text><path d="M390 45h26" stroke="#9b5840" stroke-width="3" stroke-dasharray="7 4"/><text x="424" y="50">Comparison</text>');
  const x = block => 109 + 103 * (block - 1);
  const y = value => 228 - 390 * value;
  for (const value of [0, 0.1, 0.2, 0.3, 0.4]) {
    svg.push('<path d="M109 ' + y(value) + 'H624" stroke="#d7dfe2"/><text x="95" y="' + (y(value) + 5) + '" text-anchor="end">' + value.toFixed(1) + '</text>');
  }
  for (let block = 1; block <= 6; block++) svg.push('<text x="' + x(block) + '" y="250" text-anchor="middle">' + block + '</text>');
  svg.push('<text transform="translate(34 154) rotate(-90)" text-anchor="middle">Difference (µS)</text><text x="365" y="280" text-anchor="middle">Conditioning block</text>');
  for (const [values, color, dash] of [[[0.02, 0.07, 0.16, 0.28, 0.32, 0.32], '#236187', ''], [[0.10, 0.23, 0.30, 0.32, 0.32, 0.32], '#9b5840', ' stroke-dasharray="7 4"']]) {
    const points = values.map((value, i) => x(i + 1) + ',' + y(value)).join(' ');
    svg.push('<polyline points="' + points + '" fill="none" stroke="' + color + '" stroke-width="3"' + dash + '/>');
  }
  svg.push('</g></svg>\n');
  return svg.join('');
}

function inertGasDisappearance7845() {
  const elements = ["<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"730\" height=\"355\" viewBox=\"0 0 730 355\">", "<title>Soluble tracer disappearance after mixing</title>", "<rect width=\"730\" height=\"355\" fill=\"white\"/>", "<g font-family=\"Arial,sans-serif\" font-size=\"16\" fill=\"#203442\">", "<text x=\"365\" y=\"28\" text-anchor=\"middle\" font-weight=\"bold\" font-size=\"21\">Soluble tracer disappearance after mixing</text>", "<line x1=\"227\" y1=\"51\" x2=\"257\" y2=\"51\" stroke=\"#326889\" stroke-width=\"3\"/>", "<text x=\"269\" y=\"57\">J</text>", "<line x1=\"409\" y1=\"51\" x2=\"439\" y2=\"51\" stroke=\"#a95532\" stroke-dasharray=\"7 4\" stroke-width=\"3\"/>", "<text x=\"451\" y=\"57\">K</text>", "<line x1=\"122\" y1=\"268\" x2=\"630\" y2=\"268\" stroke=\"#d6dfe2\"/>", "<text x=\"105\" y=\"273\" text-anchor=\"end\">0.00</text>", "<line x1=\"122\" y1=\"232.0\" x2=\"630\" y2=\"232.0\" stroke=\"#d6dfe2\"/>", "<text x=\"105\" y=\"237.0\" text-anchor=\"end\">0.12</text>", "<line x1=\"122\" y1=\"196.0\" x2=\"630\" y2=\"196.0\" stroke=\"#d6dfe2\"/>", "<text x=\"105\" y=\"201.0\" text-anchor=\"end\">0.24</text>", "<line x1=\"122\" y1=\"160.0\" x2=\"630\" y2=\"160.0\" stroke=\"#d6dfe2\"/>", "<text x=\"105\" y=\"165.0\" text-anchor=\"end\">0.36</text>", "<line x1=\"122\" y1=\"124.0\" x2=\"630\" y2=\"124.0\" stroke=\"#d6dfe2\"/>", "<text x=\"105\" y=\"129.0\" text-anchor=\"end\">0.48</text>", "<line x1=\"122\" y1=\"88.0\" x2=\"630\" y2=\"88.0\" stroke=\"#d6dfe2\"/>", "<text x=\"105\" y=\"93.0\" text-anchor=\"end\">0.60</text>", "<text x=\"140\" y=\"293\" text-anchor=\"middle\">0</text>", "<text x=\"295\" y=\"293\" text-anchor=\"middle\">2</text>", "<text x=\"450\" y=\"293\" text-anchor=\"middle\">4</text>", "<text x=\"605\" y=\"293\" text-anchor=\"middle\">6</text>", "<polyline points=\"140,268.0 295,232.0 450,196.0 605,160.0\" fill=\"none\" stroke=\"#326889\" stroke-dasharray=\"none\" stroke-width=\"3.5\"/>", "<circle cx=\"140\" cy=\"268.0\" r=\"4\" fill=\"#326889\"/>", "<circle cx=\"295\" cy=\"232.0\" r=\"4\" fill=\"#326889\"/>", "<circle cx=\"450\" cy=\"196.0\" r=\"4\" fill=\"#326889\"/>", "<circle cx=\"605\" cy=\"160.0\" r=\"4\" fill=\"#326889\"/>", "<text x=\"624\" y=\"165.0\" fill=\"#326889\">0.36</text>", "<polyline points=\"140,268.0 295,214.0 450,160.0 605,106.0\" fill=\"none\" stroke=\"#a95532\" stroke-dasharray=\"7 4\" stroke-width=\"3.5\"/>", "<circle cx=\"140\" cy=\"268.0\" r=\"4\" fill=\"#a95532\"/>", "<circle cx=\"295\" cy=\"214.0\" r=\"4\" fill=\"#a95532\"/>", "<circle cx=\"450\" cy=\"160.0\" r=\"4\" fill=\"#a95532\"/>", "<circle cx=\"605\" cy=\"106.0\" r=\"4\" fill=\"#a95532\"/>", "<text x=\"624\" y=\"111.0\" fill=\"#a95532\">0.54</text>", "<text x=\"380\" y=\"329\" text-anchor=\"middle\">Time after complete mixing (s)</text>", "<text transform=\"translate(29 178) rotate(-90)\" text-anchor=\"middle\">Fall in log concentration</text>", "</g>", "</svg>"];
  return elements.join('');
}

function graftResponse7882() {
  const svg = ['<svg xmlns="http://www.w3.org/2000/svg" width="680" height="320" viewBox="0 0 680 320"><title>Systemic intact PTH during exclusion of graft-arm circulation</title><rect width="680" height="320" fill="white"/><g font-family="Arial,sans-serif" font-size="15" fill="#263743">'];
  const x = t => 110 + 16.8 * (t + 5);
  const y = p => 235 - p * 0.153;
  svg.push('<rect x="' + x(0) + '" y="52" width="' + (x(20) - x(0)) + '" height="183" fill="#e1eef4"/><text x="' + x(10) + '" y="32" text-anchor="middle">Graft-arm circulation excluded</text>');
  for (const value of [0, 300, 600, 900, 1200]) {
    svg.push('<path d="M93 ' + y(value) + 'H635" fill="none" stroke="#c6d2d7"/><text x="83" y="' + (y(value) + 5) + '" text-anchor="end">' + value + '</text>');
  }
  const values = [[-5, 1080], [0, 1080], [4, 690], [8, 410], [12, 270], [20, 190], [25, 820]];
  svg.push('<polyline points="' + values.map(([t, p]) => x(t) + ',' + y(p)).join(' ') + '" fill="none" stroke="#225476" stroke-width="3.5"/>');
  for (const [t, p] of values) svg.push('<circle cx="' + x(t) + '" cy="' + y(p) + '" r="4.5" fill="#225476"/>');
  for (const t of [-5, 0, 5, 10, 15, 20, 25]) svg.push('<text x="' + x(t) + '" y="258" text-anchor="middle">' + t + '</text>');
  svg.push('<text x="360" y="294" text-anchor="middle">Time (minutes)</text><text transform="translate(28 144) rotate(-90)" text-anchor="middle">Systemic PTH (pg/mL)</text></g></svg>\n');
  return svg.join('');
}

function pharyngealRetention7916() {
  const svg = ['<svg xmlns="http://www.w3.org/2000/svg" width="690" height="315" viewBox="0 0 690 315"><title>Residual pharyngeal contrast after three upright swallows</title><rect width="690" height="315" fill="white"/><g font-family="Arial,sans-serif" font-size="15" fill="#263b46">'];
  svg.push('<text x="345" y="26" text-anchor="middle" font-size="19">Residual contrast following each swallow</text><rect x="194" y="42" width="18" height="12" fill="#225879"/><text x="220" y="54">Patient’s left recess</text><rect x="403" y="42" width="18" height="12" fill="#bb7455"/><text x="429" y="54">Patient’s right recess</text>');
  const y = v => 226 - 135 * v / 40;
  for (const v of [0, 10, 20, 30, 40]) svg.push('<path d="M105 ' + y(v) + 'H630" stroke="#d1dbdf"/><text x="92" y="' + (y(v) + 5) + '" text-anchor="end">' + v + '</text>');
  const left = [4, 5, 3],
    right = [31, 35, 33];
  for (let i = 0; i < 3; i++) {
    const x = 176 + 158 * i;
    for (const [value, color, offset] of [[left[i], '#225879', 0], [right[i], '#bb7455', 35]]) svg.push('<rect x="' + (x + offset) + '" y="' + y(value) + '" width="30" height="' + (226 - y(value)) + '" fill="' + color + '"/>');
    svg.push('<text x="' + (x + 32) + '" y="252" text-anchor="middle">Swallow ' + (i + 1) + '</text>');
  }
  svg.push('<text transform="translate(35 160) rotate(-90)" text-anchor="middle">Bolus retained (%)</text></g></svg>\n');
  return svg.join('');
}

function clinicRollout7969() {
  return ["<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"735\" height=\"380\" viewBox=\"0 0 735 380\"><title>Home blood pressure review by clinic rollout date</title><rect width=\"735\" height=\"380\" fill=\"white\"/><g font-family=\"Arial,sans-serif\" fill=\"#203442\">", "<text x=\"368\" y=\"32\" text-anchor=\"middle\" font-weight=\"bold\" font-size=\"21\">Home blood pressure log reviewed at follow-up</text>", "<text x=\"49\" y=\"66\" font-size=\"15\">Eligible visits (%)</text>", "<path d=\"M74 300 H548\" stroke=\"#d8dfe2\" /><text x=\"60\" y=\"305\" text-anchor=\"end\" font-size=\"15\">40</text>", "<path d=\"M74 260 H548\" stroke=\"#d8dfe2\" /><text x=\"60\" y=\"265\" text-anchor=\"end\" font-size=\"15\">45</text>", "<path d=\"M74 220 H548\" stroke=\"#d8dfe2\" /><text x=\"60\" y=\"225\" text-anchor=\"end\" font-size=\"15\">50</text>", "<path d=\"M74 180 H548\" stroke=\"#d8dfe2\" /><text x=\"60\" y=\"185\" text-anchor=\"end\" font-size=\"15\">55</text>", "<path d=\"M74 140 H548\" stroke=\"#d8dfe2\" /><text x=\"60\" y=\"145\" text-anchor=\"end\" font-size=\"15\">60</text>", "<path d=\"M74 100 H548\" stroke=\"#d8dfe2\" /><text x=\"60\" y=\"105\" text-anchor=\"end\" font-size=\"15\">65</text>", "<text x=\"90\" y=\"329\" text-anchor=\"middle\" font-size=\"15\">January</text>", "<text x=\"235\" y=\"329\" text-anchor=\"middle\" font-size=\"15\">February</text>", "<text x=\"380\" y=\"329\" text-anchor=\"middle\" font-size=\"15\">March</text>", "<text x=\"525\" y=\"329\" text-anchor=\"middle\" font-size=\"15\">April</text>", "<polyline points=\"90,268 235,212 380,164 525,108\" fill=\"none\" stroke=\"#00726d\" stroke-width=\"3\"/>", "<g fill=\"#00726d\"><circle cx=\"90\" cy=\"268\" r=\"4\"/><text x=\"90\" y=\"258\" text-anchor=\"middle\" font-size=\"14\" font-weight=\"bold\">44</text></g>", "<g fill=\"#00726d\"><circle cx=\"235\" cy=\"212\" r=\"4\"/><text x=\"235\" y=\"202\" text-anchor=\"middle\" font-size=\"14\" font-weight=\"bold\">51</text></g>", "<g fill=\"#00726d\"><circle cx=\"380\" cy=\"164\" r=\"4\"/><text x=\"380\" y=\"154\" text-anchor=\"middle\" font-size=\"14\" font-weight=\"bold\">57</text></g>", "<g fill=\"#00726d\"><circle cx=\"525\" cy=\"108\" r=\"4\"/><text x=\"525\" y=\"98\" text-anchor=\"middle\" font-size=\"14\" font-weight=\"bold\">64</text></g>", "<text x=\"568\" y=\"112\" font-size=\"16\" fill=\"#00726d\">Starts January 1</text>", "<polyline points=\"90,284 235,260 380,204 525,140\" fill=\"none\" stroke=\"#945018\" stroke-width=\"3\"/>", "<g fill=\"#945018\"><rect x=\"86\" y=\"280\" width=\"8\" height=\"8\"/><text x=\"72\" y=\"284\" text-anchor=\"middle\" font-size=\"14\" font-weight=\"bold\">42</text></g>", "<g fill=\"#945018\"><rect x=\"231\" y=\"256\" width=\"8\" height=\"8\"/><text x=\"235\" y=\"250\" text-anchor=\"middle\" font-size=\"14\" font-weight=\"bold\">45</text></g>", "<g fill=\"#945018\"><rect x=\"376\" y=\"200\" width=\"8\" height=\"8\"/><text x=\"380\" y=\"194\" text-anchor=\"middle\" font-size=\"14\" font-weight=\"bold\">52</text></g>", "<g fill=\"#945018\"><rect x=\"521\" y=\"136\" width=\"8\" height=\"8\"/><text x=\"525\" y=\"130\" text-anchor=\"middle\" font-size=\"14\" font-weight=\"bold\">60</text></g>", "<text x=\"568\" y=\"144\" font-size=\"16\" fill=\"#945018\">Starts March 1</text>", "<polyline points=\"90,292 235,276 380,252 525,236\" fill=\"none\" stroke=\"#4d5a90\" stroke-width=\"3\"/>", "<g fill=\"#4d5a90\"><path d=\"M90 286l5 6 -5 6 -5 -6z\"/><text x=\"90\" y=\"311\" text-anchor=\"middle\" font-size=\"14\" font-weight=\"bold\">41</text></g>", "<g fill=\"#4d5a90\"><path d=\"M235 270l5 6 -5 6 -5 -6z\"/><text x=\"235\" y=\"295\" text-anchor=\"middle\" font-size=\"14\" font-weight=\"bold\">43</text></g>", "<g fill=\"#4d5a90\"><path d=\"M380 246l5 6 -5 6 -5 -6z\"/><text x=\"380\" y=\"271\" text-anchor=\"middle\" font-size=\"14\" font-weight=\"bold\">46</text></g>", "<g fill=\"#4d5a90\"><path d=\"M525 230l5 6 -5 6 -5 -6z\"/><text x=\"525\" y=\"255\" text-anchor=\"middle\" font-size=\"14\" font-weight=\"bold\">48</text></g>", "<text x=\"568\" y=\"240\" font-size=\"16\" fill=\"#4d5a90\">Starts May 1</text>", "<text x=\"305\" y=\"364\" text-anchor=\"middle\" font-size=\"15\">Calendar month of follow-up visits</text></g></svg>"].join('');
}

function ankleTendonMotion8005() {
  return ["<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"728\" height=\"360\" viewBox=\"0 0 728 360\"><title>Retrofibular tendon positions during movement</title><rect width=\"728\" height=\"360\" fill=\"white\"/><g font-family=\"Arial,sans-serif\" fill=\"#233642\">", "<text x=\"364\" y=\"30\" text-anchor=\"middle\" font-size=\"20\" font-weight=\"bold\">Short-axis positions behind the lateral malleolus</text>", "<g transform=\"translate(38 66)\">", "<text x=\"137\" y=\"4\" text-anchor=\"middle\" font-size=\"17\" font-weight=\"bold\">Rest</text>", "<path d=\"M12 173 Q134 217 266 173 L266 218 Q135 249 12 218Z\" fill=\"#ded4bb\" stroke=\"#786f5e\" stroke-width=\"3\"/>", "<path d=\"M12 173 Q24 39 136 37 Q247 37 266 173\" fill=\"none\" stroke=\"#57677b\" stroke-width=\"6\"/>", "<text x=\"136\" y=\"209\" text-anchor=\"middle\" font-size=\"15\">Fibula</text>", "<ellipse cx=\"137\" cy=\"84\" rx=\"46\" ry=\"24\" fill=\"#f4d6b1\" stroke=\"#4c5456\" stroke-width=\"2\"/><text x=\"137\" y=\"90\" text-anchor=\"middle\" font-weight=\"bold\" font-size=\"18\">PL</text>", "<ellipse cx=\"137\" cy=\"145\" rx=\"46\" ry=\"24\" fill=\"#c9e0db\" stroke=\"#4c5456\" stroke-width=\"2\"/><text x=\"137\" y=\"151\" text-anchor=\"middle\" font-weight=\"bold\" font-size=\"18\">PB</text>", "</g>", "<g transform=\"translate(390 66)\">", "<text x=\"137\" y=\"4\" text-anchor=\"middle\" font-size=\"17\" font-weight=\"bold\">Painful click</text>", "<path d=\"M12 173 Q134 217 266 173 L266 218 Q135 249 12 218Z\" fill=\"#ded4bb\" stroke=\"#786f5e\" stroke-width=\"3\"/>", "<path d=\"M12 173 Q24 39 136 37 Q247 37 266 173\" fill=\"none\" stroke=\"#57677b\" stroke-width=\"6\"/>", "<text x=\"136\" y=\"209\" text-anchor=\"middle\" font-size=\"15\">Fibula</text>", "<ellipse cx=\"137\" cy=\"84\" rx=\"46\" ry=\"24\" fill=\"#c9e0db\" stroke=\"#4c5456\" stroke-width=\"2\"/><text x=\"137\" y=\"90\" text-anchor=\"middle\" font-weight=\"bold\" font-size=\"18\">PB</text>", "<ellipse cx=\"137\" cy=\"145\" rx=\"46\" ry=\"24\" fill=\"#f4d6b1\" stroke=\"#4c5456\" stroke-width=\"2\"/><text x=\"137\" y=\"151\" text-anchor=\"middle\" font-weight=\"bold\" font-size=\"18\">PL</text>", "</g>", "<text x=\"365\" y=\"325\" text-anchor=\"middle\" font-size=\"15\">PL = peroneus longus    \u2022    PB = peroneus brevis</text><text x=\"365\" y=\"347\" text-anchor=\"middle\" font-size=\"14\">The curved band above each pair is the superior peroneal retinaculum.</text></g></svg>"].join('');
}

function darkRecovery8021() {
  const y = minutes => 240 - 8 * minutes;
  const svg = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 334" width="640" height="334"><title>Time to detect a dim spot after light exposure</title><rect width="640" height="334" fill="white"/><g font-family="Arial,sans-serif" font-size="15" fill="#222">'];
  for (const value of [0, 5, 10, 15, 20, 25]) {
    svg.push('<path d="M88 ' + y(value) + ' H586" stroke="#d4d4d4"/><text x="78" y="' + (y(value) + 5) + '" text-anchor="end">' + value + '</text>');
  }
  svg.push('<path d="M88 32V240H586" stroke="#222" stroke-width="1.5" fill="none"/>');
  for (const [x, lo, hi, label, visit] of [[225, 7, 10, 'Weaker', 'Before treatment'], [455, 15, 21, 'Stronger', 'Follow-up']]) {
    svg.push('<rect x="' + (x - 38) + '" y="' + y(hi) + '" width="76" height="' + (y(lo) - y(hi)) + '" fill="#dce4e9" stroke="#4d5e68"/>');
    svg.push('<circle cx="' + x + '" cy="' + y(18) + '" r="5.5" fill="#171717"/>');
    svg.push('<text x="' + x + '" y="262" text-anchor="middle">' + label + '</text><text x="' + x + '" y="281" text-anchor="middle" font-size="13">(' + visit + ')</text>');
  }
  svg.push('<g font-size="14"><rect x="148" y="12" width="18" height="12" fill="#dce4e9" stroke="#4d5e68"/><text x="173" y="23">Reference interval</text><circle cx="332" cy="18" r="5" fill="#171717"/><text x="344" y="23">Patient</text></g>');
  svg.push('<text x="340" y="316" text-anchor="middle">Initial light exposure</text><text transform="translate(26 139) rotate(-90)" text-anchor="middle">Recovery time (min)</text></g></svg>\n');
  return svg.join('');
}

export const FIGURES = {
  'q1830-swallow-latencies.svg': swallowLatencies,
  'q281-rhythm-strip.svg': ecgIrregular,
  'q282-pressure-volume.svg': pressureVolume,
  'q284-flow-volume.svg': flowVolume,
  'q285-lung-volumes.svg': lungVolumes,
  'q286-glucose-handling.svg': glucoseTitration,
  'q289-pedigree.svg': pedigreeMalesThroughMothers,
  'q290-oxygen-content.svg': oxygenContent,
  'q294-spinal-cord.svg': spinalCord,
  'q295-audiogram.svg': audiogram,
  'q299-pedigree.svg': pedigreeMaternalLine,
  'q303-manometry.svg': manometry,
  'q306-calcium-pth.svg': calciumPth,
  'q311-dose-response.svg': doseResponse,
  'q312-enzyme-kinetics.svg': doubleReciprocal,
  'q316-survival.svg': survival,
  'q317-forest-plot.svg': forest,
  'q321-pressure-tracings.svg': pressureTracings,
  'q322-membrane-potential.svg': nodalPotentials,
  'q325-acid-base.svg': acidBase,
  'q326-nephron.svg': nephron,
  'q329-renal-clearance.svg': renalClearance,
  'q330-southern-blot.svg': southernBlot,
  'q331-flow-cytometry.svg': flowCytometry,
  'q334-visual-pathway.svg': visualPathway,
  'q335-nerve-stimulation.svg': nerveStimulation,
  'q339-skin-section.svg': skinSection,
  'q342-hepatic-lobule.svg': hepaticLobule,
  'q345-cycle-hormones.svg': cycleHormones,
  'q346-growth-chart.svg': growthChart,
  'q351-northern-blot.svg': northernBlot,
  'q352-plasma-concentration.svg': plasmaConcentration,
  'q356-scatter-plot.svg': scatterPlot,
  'q357-incidence-prevalence.svg': incidencePrevalence,
  'q366-cerebral-arteries.svg': cerebralArteries,
  'q375-cardiac-output.svg': cardiacOutput,
  'q379-forced-expiration.svg': forcedExpiration,
  'q383-biliary-tract.svg': biliaryTract,
  'q387-urine-osmolality.svg': urineOsmolality,
  'q397-roc-curve.svg': rocCurve,
  'q453-electroencephalogram.svg': electroencephalogram,
  'q480-frequency-curve.svg': frequencyCurve,
  'q496-length-tension.svg': lengthTension,
  'q503-tubular-fluid.svg': tubularFluid,
  'q511-insulin-curves.svg': insulinCurves,
  'q516-quantal-dose-response.svg': quantalDoseResponse,
  'q520-epidemic-curve.svg': epidemicCurve,
  'q528-coagulation-cascade.svg': coagulationCascade,
  'q538-brachial-plexus.svg': brachialPlexus,
  'q539-rhythm-strip.svg': ecgLengthening,
  'q540-phonocardiogram.svg': phonocardiogram,
  'q549-bilirubin-pathway.svg': bilirubinPathway,
  'q551-thyroid-follicle.svg': thyroidFollicle,
  'q559-cell-cycle.svg': cellCycle,
  'q560-follow-up.svg': followUp,
  'q578-rhythm-strip.svg': ecgPreexcitation,
  'q581-cardiac-pressures.svg': cardiacCycle,
  'q584-ventilation-response.svg': ventilationResponse,
  'q587-groin-region.svg': groinRegion,
  'q591-steroid-synthesis.svg': steroidSynthesis,
  'q597-infusion-response.svg': infusionResponse,
  'q599-temperature-chart.svg': temperatureChart,
  'q600-targets.svg': targets,
  'q609-lymph-node.svg': lymphNode,
  'q612-dose-concentration.svg': doseConcentration,
  'q617-knee.svg': kneeFront,
  'q620-coronary-arteries.svg': coronaryArteries,
  'q622-lung-pressure-volume.svg': lungPressureVolume,
  'q628-duodenal-infusion.svg': duodenalInfusion,
  'q636-lipid-pathway.svg': lipidPathway,
  'q650-brainstem.svg': brainstemVentral,
  'q651-alveolar-inspired-ratio.svg': alveolarInspiredRatio,
  'q664-axoneme-models.svg': ciliumSections,
  'q676-dna-blot.svg': familyBlot,
  'q687-heparin-response.svg': heparinResponse,
  'q694-vision-grid.svg': monocularGridPerception,
  'q696-calcium.svg': muscleCalcium,
  'q699-rate-response.svg': rateResponse,
  'q700-heart-sounds.svg': apicalSounds,
  'q708-gastric-cell-response.svg': gastricCellResponse,
  'q711-placental-position.svg': placentalPosition,
  'q717-time-course.svg': rasTimeCourse,
  'q721-county-survey.svg': countySurvey,
  'q726-platelet-traces.svg': plateletResponseTraces764,
  'q728-splenic-section.svg': splenicWhitePulp764,
  'q741-atrial-rhythm.svg': flutterRhythmStrip,
  'q745-gas-content.svg': carbonDioxideContent,
  'q752-ovarian-hormones.svg': ovarianSteroidCycle,
  'q758-enzyme-distribution.svg': enzymeDistribution764,
  'q760-trial-estimates.svg': trialMargins764,
  'q773-pressure-traces.svg': bilateralEarAdmittance804,
  'q774-search-page.svg': cancellationResponse804,
  'q775-hand-involvement.svg': handInvolvementMap,
  'q780-atrial-pressures.svg': systolicAtrialPressures,
  'q787-celiac-arteries.svg': celiacArterialMap,
  'q794-sugar-challenges.svg': sugarChallengeCurves,
  'q798-family-tests.svg': familialTestResults,
  'q800-screening-visit.svg': preclinicalIntervals,
  'q807-antibody-curves.svg': pairedProteinResponses844,
  'q810-motor-responses.svg': segmentalMotorResponses844,
  'q819-precordial-leads.svg': precordialConductionTracing,
  'q827-tidal-flow.svg': tidalFlowBreath,
  'q829-mesenteric-interval.svg': mesentericInterval,
  'q839-muscle-response.svg': smoothMuscleResponse,
  'q848-lymphocyte-counts.svg': infantLymphocyteIntervals884,
  'q850-right-eye-map.svg': rightEyeTestMap884,
  'q860-catheter-pressures.svg': catheterPressures884,
  'q865-fluid-distribution.svg': fluidDistribution884,
  'q880-trial-sequences.svg': trialSequencePressures,
  'q885-near-focus.svg': pairedAccommodation924,
  'q890-paired-stimuli.svg': pairedAxonThreshold924,
  'q900-rhythm-sample.svg': independentRhythms924,
  'q902-expired-carbon-dioxide.svg': expiredGasSamples924,
  'q905-volume-measurements-series.svg': openAndSolidBars(gasMeasurements924, '#c0cdd2', '#56778b'),
  'q913-labor-tracings.svg': contractionTracing924,
  'q920-follow-up.svg': recurrenceTimelines924,
  'q926-cell-tracks.svg': leukocyteTracks964,
  'q933-hearing-thresholds.svg': episodicHearing964,
  'q938-distal-tibia.svg': distalTibialSection964,
  'q941-apical-recording.svg': apicalPhonocardiogram964,
  'q951-membrane-vessels.svg': membraneVessels964,
  'q960-study-effects.svg': treatmentEffects964,
  'q969-protein-turnover.svg': plasmaCellTurnover1004,
  'q973-fixation-trials.svg': fixationTrials1004,
  'q979-fiber-force.svg': skeletalFiberTraces1004,
  'q984-diaphragm-traces.svg': sniffDisplacement1004,
  'q985-regional-lung-flow.svg': regionalLungFlows1004,
  'q990-anal-canal.svg': distalCanal1004,
  'q1001-referral-times.svg': referralBoxplots1004,
  'q1005-food-challenges.svg': complementaryFeeding1044,
  'q1009-marrow-populations.svg': marrowPopulations1044,
  'q1018-great-vessels.svg': ventricularOutflow1044,
  'q1022-surface-tension.svg': airspaceSurfaceTension1044,
  'q1025-capillary-course.svg': capillaryCourse1044,
  'q1040-device-differences.svg': deviceDifferences1044,
  'q1050-blink-trials.svg': eyelidResponses1084,
  'q1059-precordial-complexes.svg': precordialComplexes1084,
  'q1065-regional-volume.svg': regionalVolumes1084,
  'q1081-waiting-times.svg': waitingTimeSeries1084,
  'q1087-serum-fractions.svg': serumFractions1124,
  'q1091-fingertip-response.svg': fingertipResponse1124,
  'q1099-segment-filling.svg': segmentFilling1124,
  'q1104-breath-pressures.svg': breathPressures1124,
  'q1105-flank-section.svg': flankSection1124,
  'q1108-postoperative-route.svg': reconstructedGut1124,
  'q1118-segment-transmission.svg': segmentTransmission1124,
  'q1127-binding-isotherms.svg': antibodyBinding1164,
  'q1130-cerebellar-section.svg': cerebellarSection1164,
  'q1141-arterial-sections.svg': arterialSections1164,
  'q1145-chamber-exchange.svg': chamberExchange1164,
  'q1152-pelvic-support.svg': pelvicSupport1164,
  'q1166-plasma-time-course.svg': plasmaTime1204,
  'q1179-interval-recordings.svg': repolarizationIntervals1204,
  'q1181-atrial-pressure.svg': atrialPressure1204,
  'q1212-conditioned-responses.svg': conditionedSoleus1244,
  'q1217-muscle-recording.svg': loadedMuscle1244,
  'q1221-ejection-velocity.svg': jetVelocity1244,
  'q1225-flow-diary.svg': workdayPeakFlow1244,
  'q1247-cellular-content.svg': marrowContent1284,
  'q1253-gaze-recordings.svg': horizontalGaze1284,
  'q1279-expression-results.svg': enzymeActivity1284,
  'q1290-pathway-assays.svg': pathwayLysis1324,
  'q1293-distal-recordings.svg': distalMotor1324,
  'q1302-expiratory-pathway.svg': airwayPressures1324,
  'q1305-capillary-pressures.svg': nephronPressures1324,
  'q1318-plasma-trace.svg': plasmaDisposition1324,
  'q1326-activation-assay.svg': proliferation1364,
  'q1330-retinal-response.svg': rodVoltage1364,
  'q1340-concurrent-recordings.svg': alternatingPressure1364,
  'q1341-flow-network.svg': parallelNetwork1364,
  'q1348-pelvic-veins.svg': pelvicVeins1364,
  'q1358-sequence-map.svg': transcriptJoined1364,
  'q1370-middle-ear-recordings.svg': tympanogram1404,
  'q1380-ventricular-cycle.svg': rectangularCycle1404,
  'q1398-muscle-cell-sampling.svg': activeX1404,
  'q1406-surface-complexes.svg': ligandOccupancy1444,
  'q1411-pulse-recordings.svg': inputResponse1444,
  'q1418-motor-recordings.svg': recruitment1444,
  'q1419-dilution-recordings.svg': firstPass1444,
  'q1422-rhythm-recording.svg': electricalStrip1444,
  'q1425-duct-permeability.svg': ductPermeability1444,
  'q1438-allele-map.svg': haplotypes1444,
  'q1453-event-recording.svg': seizureTrace1484,
  'q1459-meal-response.svg': tracerMeal1484,
  'q1460-ambulatory-segment.svg': hiddenAtrial1484,
  'q1469-meal-tracing.svg': gastricAdaptation1484,
  'q1478-transcript-traces.svg': rnaChase1484,
  'q1480-score-distributions.svg': testRanks1484,
  'q1490-neuromuscular-responses.svg': reflexRecruit1524,
  'q1493-nocturnal-recording.svg': nocturnal1524,
  'q1501-exercise-segment.svg': exerciseRhythm1524,
  'q1509-gastric-blood.svg': gastricBlood1524,
  'q1532-cerebellar-recording.svg': olivaryInput1564,
  'q1534-axonal-cargo.svg': axonPools1564,
  'q1539-platelet-products.svg': plateletProducts1564,
  'q1541-nodal-recordings.svg': nodalJump1564,
  'q1545-inflation-curves.svg': inflation1564,
  'q1559-rate-series.svg': rateSeries1564,
  'q1560-paired-readings.svg': deviceComparison1564,
  'q1572-ear-inputs.svg': earInputs1604,
  'q1573-ventricular-volumes.svg': ventricularVolume1604,
  'q1579-muscle-models.svg': muscleModels1604,
  'q1582-monitoring.svg': fistulaMonitoring1604,
  'q1590-operative-section.svg': operativePlane1604,
  'q1600-prediction-points.svg': prediction1604,
  'q1610-evoked-responses.svg': pairedInputs1644,
  'q1617-lead-strip.svg': atrialStrip1644,
  'q1620-central-pressures.svg': pressurePair1644,
  'q1641-response-pattern.svg': responsePattern1644,
  'q1650-platelet-measurements.svg': immaturePlatelets1684,
  'q1654-target-detection.svg': fields1684,
  'q1660-arterial-timing.svg': arterialTiming1684,
  'q1664-regional-emptying.svg': regionalEmptying1684,
  'q1666-pressure-phases.svg': pressurePhases1684,
  'q1670-evacuation-pressures.svg': outletPressure1684,
  'q1678-paired-transcripts.svg': transcript1684,
  'q1681-visit-scores.svg': visitScores1684,
  'q1693-light-responses.svg': retinalField1724,
  'q1694-volume-response.svg': intracranialCurve1724,
  'q1702-early-pressure.svg': earlyPressure1724,
  'q1704-static-curves.svg': lungLoops1724,
  'q1706-sleep-traces.svg': sleepTraces1724,
  'q1718-metabolite-branches-series.svg': openAndSolidBars(metaboliteBranches1724, '#9aa8b4', '#357396'),
  'q1721-trial-assignment.svg': trialAssignment1724,
  'q1733-synaptic-amplitudes.svg': synapticAmplitudes1764,
  'q1740-reservoir-pressures.svg': arterialRunoff1764,
  'q1746-voiding-traces.svg': voidTraces1764,
  'q1749-lobular-landmarks.svg': lobularMap1764,
  'q1760-window-survival.svg': survivalWindow1764,
  'q1772-spectral-responses.svg': spectralResponses1804,
  'q1773-shortening-trials.svg': spindleTraces1804,
  'q1781-chamber-recordings.svg': captureRecording1804,
  'q1784-expired-nitrogen.svg': nitrogenBoundary1804,
  'q1786-filtration-curves.svg': filtration1804,
  'q1793-apical-events.svg': apicalMilk1804,
  'q1796-patch-recovery.svg': patch1804,
  'q1812-contact-discrimination.svg': contactThreshold1844,
  'q1814-evoked-onsets.svg': evokedOnsets1844,
  'q1821-end-systolic-points.svg': endSystolicPoints1844,
  'q1822-twitch-sequence.svg': twitchSequence1844,
  'q1827-fold-motion.svg': foldMotion1844,
  'q1840-setting-intervals.svg': settingIntervals1844,
  'q1852-cortical-responses.svg': corticalResponses1884,
  'q1858-tendon-recordings.svg': tendonPairs1884,
  'q1860-returning-waves.svg': reflectedWave1884,
  'q1889-vascular-tracking.svg': vascularPools1924,
  'q1893-pointing-errors.svg': prismErrors1924,
  'q1896-diet-response.svg': dietBreakpoint1924,
  'q1900-frontal-records.svg': frontalRecords1924,
  'q1903-postural-capacities.svg': postureCapacity1924,
  'q1906-region-volumes.svg': regionVolumes1924,
  'q1909-two-tension-traces.svg': twoTension1924,
  'q1916-tracer-response.svg': waterLabelFlux1924,
  'q1930-plasma-lipids.svg': lipidComparison1964,
  'q1934-gaze-positions.svg': gazePositions1964,
  'q1937-force-increments.svg': twitchInterpolation1964,
  'q1940-aortic-diastole.svg': assistedAorta1964,
  'q1947-gas-tracing.svg': gasTracing1964,
  'q1959-cell-series.svg': alleleGroups1964,
  'q1960-intervals.svg': equivalenceIntervals1964,
  'q1969-compartment-volumes.svg': bloodCompartments2004,
  'q1971-auditory-operating-points.svg': auditoryCriterion2004,
  'q1987-pleural-curves.svg': pleuralCurves2004,
  'q1992-meal-study.svg': insulinPanels2004,
  'q1999-occupancy.svg': ribosomeDistribution2004,
  'q2007-volumes.svg': volumeDistributions2044,
  'q2012-hearing.svg': hearingThresholds2044,
  'q2017-knee-gaps.svg': kneeSpaces2044,
  'q2019-pressure-pairs.svg': stressPressures2044,
  'q2026-gas-lines.svg': reciprocalLines2044,
  'q2033-hormone-traces.svg': LHSeries2044,
  'q2039-transcript-sites.svg': transcriptSites2044,
  'q2050-nap-trials.svg': napTimeline2084,
  'q2058-pacing.svg': pacingResponse2084,
  'q2061-sodium-pressure.svg': saltResponses2084,
  'q2072-paired-pressures.svg': pairedBladder2084,
  'q2080-discharge-series.svg': dischargeSeries2084,
  'q2091-field-maps.svg': fieldEccentricity2124,
  'q2100-six-beats.svg': peakPressureSixBeats2124,
  'q2120-visit-record.svg': visitTimeline2124,
  'q2125-plaque-readings.svg': plaqueRecovery2164,
  'q2131-evoked-waves.svg': clickTransit2164,
  'q2139-venous-routes.svg': coronaryRoutes2164,
  'q2140-particle-survival.svg': apoBDecay2164,
  'q2154-hepatic-product.svg': hepaticProduct2164,
  'q2156-solute-handling.svg': carnitinePanels2164,
  'q2170-hearing-thresholds.svg': hearing2204,
  'q2172-serial-taps.svg': tapDiary2204,
  'q2175-feeding-study.svg': mealResponse2204,
  'q2191-fluid-series.svg': fluidSeries2191,
  'q2198-three-reactions.svg': purineReactions2198,
  'q2200-observed-durations.svg': observedDurations2200,
  'q2212-eye-positions.svg': eyePositions2244,
  'q2219-regional-shortening.svg': regionalMotion2244,
  'q2225-breath-onset.svg': thresholdBreath2244,
  'q2240-age-composition.svg': ageComposition2244,
  'q2247-two-cell-samples.svg': osmoticResponses2284,
  'q2255-cue-responses.svg': cueStudy2284,
  'q2270-intestinal-reporter-series.svg': openAndSolidBars(intestinalReporter2270, '#365f78', '#a16f44'),
  'q2278-forearm-response.svg': forearmResponses2278,
  'q2295-exercise-drinks.svg': drinkOxidation2324,
  'q2301-arterial-recording.svg': arterialPressure2324,
  'q2332-paired-responses.svg': pairedSynaptic2364,
  'q2336-bending-curves.svg': boneCurves2364,
  'q2345-dwell-sodium.svg': dwellProfiles2364,
  'q2360-retest-changes.svg': retestChanges2360,
  'q2369-cell-lysis.svg': cellLysis2404,
  'q2373-tapping-trials.svg': tapExcursion2404,
  'q2379-coronary-flow.svg': coronaryPhases2404,
  'q2386-study.svg': filling2386,
  'q2392-response.svg': calcium2392,
  'q2416-muscle-stores.svg': glycogenRecovery2444,
  'q2420-pressure-records.svg': chamberTraces2444,
  'q2425-buffer.svg': phosphate2425,
  'q2449-recovered-label.svg': ironRelease2484,
  'q2454-flash-detection.svg': detectionTime2484,
  'q2459-beat-history.svg': beatHistory2484,
  'q2480-models.svg': decision2480,
  'q2487-plasma-cell-mixtures.svg': reciprocalMixtures2524,
  'q2493-target-position.svg': verticalPositions2524,
  'q2496-tissue-distribution.svg': muscleDistribution2524,
  'q2501-regional-length.svg': regionalStrain2524,
  'q2506-exercise.svg': gasExchange2506,
  'q2511-ligand.svg': receptor2511,
  'q2520-ranges.svg': regression2520,
  'q2532-wrist-frequencies.svg': wristFrequency2564,
  'q2534-static-tilt.svg': staticTilt2564,
  'q2538-carpal-intervals.svg': carpalIntervals2564,
  'q2540-venous-waveforms.svg': pulmonaryVeins2564,
  'q2560-observations.svg': leverage2560,
  'q2570-syllable-reports.svg': consonantBoundary2604,
  'q2580-arterial-records.svg': arterialDamping2604,
  'q2583-regional-attenuation.svg': regionalAttenuation2604,
  'q2600-residuals.svg': quantile2600,
  'q2613-localization-performance.svg': binauralTest2644,
  'q2619-internal-nuclei.svg': internalNuclei2644,
  'q2620-simultaneous-pulses.svg': arterialClosure2644,
  'q2622-event-timing.svg': electricalMarks2644,
  'q2626-tidal-traces.svg': pressure2626,
  'q2649-surface-counts.svg': wallCounts2684,
  'q2652-matched-levels.svg': matchedLoudness2684,
  'q2659-regional-flow.svg': regionalDelivery2684,
  'q2689-transcript-map.svg': heavyRNA2724,
  'q2701-outflow-pressures.svg': aorticPressures2724,
  'q2706-index-comparison.svg': albumin2706,
  'q2711-turnover-profiles.svg': turnover2711,
  'q2721-validated-curves.svg': twoCurves2724,
  'q2729-reticulocyte-series.svg': reticRecovery2764,
  'q2733-blink-responses.svg': blinkModulation2764,
  'q2739-flexor-geometry.svg': flexorMotion2764,
  'q2741-return-relations.svg': returnResistance2764,
  'q2748-relaxation-profiles.svg': relaxation2748,
  'q2758-repair-capacity.svg': repair2764,
  'q2761-clinic-rosters.svg': clinics2764,
  'q2768-tagged-cells.svg': storedCells2804,
  'q2770-row-report.svg': rowCue2804,
  'q2779-pressure-traces.svg': mitralEquilibration2804,
  'q2781-femoral-flow.svg': femoralTiming2804,
  'q2786-event-pressures.svg': arouse2786,
  'q2790-concentration-times.svg': duration2790,
  'q2799-protein-pattern-series.svg': openAndSolidBars(choices2804, '#265f79', '#ad7139'),
  'q2809-incubation-time.svg': polymerDelay2844,
  'q2818-reservoir-pressure.svg': stressedVolume2844,
  'q2819-marker-samples.svg': markerVolume2844,
  'q2830-embryo-forms.svg': stages2830,
  'q2846-cell-activities.svg': cellActivity2884,
  'q2853-target-discrimination.svg': targetAccuracy2884,
  'q2860-ventricular-events.svg': ventricularTiming2884,
  'q2862-limb-pressures-series.svg': openAndSolidBars(limbPressure2884, '#7b9dac', '#97714a'),
  'q2863-pericardial-spaces.svg': pericardium2884,
  'q2866-pressure-response.svg': tgf2866,
  'q2869-duct-anatomy.svg': duct2869,
  'q2876-granule-response.svg': cells2884,
  'q2881-cumulative-scores.svg': clinicScore2884,
  'q2892-list-positions.svg': recallPositions2924,
  'q2896-limb-samples-series.svg': openAndSolidBars(legSamples2924, '#456a7d', '#adb8ba'),
  'q2905-arterial-anatomy.svg': vessels2905,
  'q2918-site-occupancy.svg': oxygen2924,
  'q2921-death-counts-series.svg': openAndSolidBars(deaths2924, '#29647b', '#c48c58'),
  'q2930-sound-estimates.svg': soundEstimates2964,
  'q2938-valve-event-times-series.svg': openAndSolidBars(valves, '#295e78', '#a65a2d'),
  'q2953-challenge-series.svg': challenges2953,
  'q2961-follow-up-days.svg': days2964,
  'q2970-contact-time.svg': contact2970,
  'q2977-tendon-loading.svg': tendon,
  'q2981-strain-pressure.svg': pressure,
  'q2991-hormone-course.svg': hormone2991,
  'q2997-outlet-vitamin-recovery-series.svg': openAndSolidBars(vitamins, '#286483', '#a85222'),
  'q3182-light-response.svg': lightTiming3182,
  'q3183-segment-order.svg': segments3183,
  'q3199-calcium-course.svg': reoxygenationCalciumCourse,
  'q3228-protein-response.svg': muscleProteinDoseResponse,
  'q3248-meal-profile.svg': solidBreakfastGlucoseProfile,
  'q3318-exercise-response.svg': anklePressures3318,
  'q3355-respiratory-pressure.svg': respiratoryVentricularPressures,
  'q3380-adaptation.svg': postBleachThresholds,
  'q3419-growth-rates.svg': growthRates3419,
  'q3443-paced-conduction.svg': conductionAtDifferentRates,
  'q3500-visual-fields.svg': quadrantFields3500,
  'q3523-rate-response.svg': ventricularFrequencyResponse,
  'q3564-mesenteric-vessels.svg': mesentericArches3564,
  'q3767-monitor.svg': monitor3767,
  'q3911-portal-profiles.svg': portalInsulinProfiles,
  'q4053-recovery.svg': recovery4053,
  'q4099-horizontal-limits.svg': build4099,
  'q4118-fiber-force.svg': fiberLength4118,
  'q4136-perfusion-visits.svg': build4136,
  'q4138-valve.svg': mitral4138,
  'q4178-clot-initiation.svg': build4178,
  'q4203-action.svg': cortical4203,
  'q4250-esophageal-recovery.svg': build4250,
  'q4294-fat-balance.svg': build4294,
  'q4344-binding-time.svg': build4344,
  'q4359-sensing-marks.svg': sensing4359,
  'q4410-regional-motion.svg': build4410,
  'q4418-latency.svg': latency4418,
  'q4442-estimates.svg': effect4442,
  'q4453-admission-times.svg': build4453,
  'q4462-family.svg': pedigree4462,
  'q4493-local-dose.svg': localSkinDose4493,
  'q4521-water.svg': water4521,
  'q4569-activation.svg': gastricActivation4569,
  'q4578-limb-flow.svg': build4578,
  'q4604-right.svg': right4604,
  'q4612-eye-position.svg': build4612,
  'q4665-dose-cycle.svg': doseCycle4665,
  'q4686-uptake.svg': uptake4686,
  'q4688-regional-flow.svg': build4688,
  'q4699-pressure.svg': pressure4699,
  'q4738-injury-signals.svg': build4738,
  'q4765-water.svg': water4765,
  'q4772-regional-velocity.svg': build4772,
  'q4782-restoring.svg': spring4782,
  'q4822-coronary.svg': pullback4822,
  'q4843-release.svg': release4843,
  'q4855-oxygen-binding.svg': build4855,
  'q4890-saccades.svg': saccades4890,
  'q4902-intervals.svg': rehabilitationIntervals4902,
  'q4927-thrombin-response.svg': build4927,
  'q4941-accelerometry.svg': spectralPower4941,
  'q4957-marrow.svg': marrow4957,
  'q4968-airway-response.svg': build4968,
  'q4984-congestion.svg': congestion4984,
  'q5002-ducts.svg': segmentalDucts5002,
  'q5009-location-error.svg': build5009,
  'q5024-bundles.svg': utricularBundles5024,
  'q5053-flow.svg': build5053,
  'q5083-pressure.svg': handgripPressure5083,
  'q5113-risk.svg': riskGroups5113,
  'q5133-pitch.svg': build5133,
  'q5168-shear.svg': build5168,
  'q5220-pressure.svg': diaphragmPressure5220,
  'q5228-thyroid.svg': thyroidBioassay5228,
  'q5246-washout.svg': build5246,
  'q5268-tracers.svg': tracerRecovery5268,
  'q5278-uptake.svg': macrophageUptake5278,
  'q5293-pressure.svg': build5293,
  'q5323-balance.svg': calciumBalance5323,
  'q5329-rate.svg': build5329,
  'q5372-paired.svg': build5372,
  'q5387-caliber.svg': airwayCaliber5387,
  'q5407-levels.svg': build5407,
  'q5460-record.svg': cancellationRecord5460,
  'q5468-plasma-response.svg': seleniumResponse,
  'q5474-courtyard.svg': build5474,
  'q5499-upright.svg': uprightPressure5499,
  'q5529-chain-sizes.svg': chainSizes,
  'q5581-filling.svg': fillingRecord5581,
  'q5651-profiles.svg': wallProfiles,
  'q5698-field.svg': field5698,
  'q5780-coronary.svg': coronary5780,
  'q5788-pressure.svg': coronaryPullback5788,
  'q5819-retinal.svg': retinal5819,
  'q5856-assay.svg': assay5856,
  'q5922-flow.svg': reactiveFlow5922,
  'q5958-gradient.svg': diastolicGradient5958,
  'q5969-flow.svg': flow5969,
  'q5996-recordings.svg': respiration5996,
  'q6015-positions.svg': positions6015,
  'q6048-exercise.svg': () => exerciseOxygen6048().replace(/\n$/, '') + '\n',
  'q6057-recovery.svg': () => recovery6057().replace(/\n$/, '') + '\n',
  'q6126-drainage.svg': () => portalPlate6126().replace(/\n$/, '') + '\n',
  'q6140-strain.svg': () => valsalva6140().replace(/\n$/, '') + '\n',
  'q6273-masking.svg': () => auditoryMasking6273().replace(/\n$/, '') + '\n',
  'q6298-arch.svg': () => arch6298().replace(/\n$/, '') + '\n',
  'q6310-placental-flow.svg': () => placentalFlow6310().replace(/\n$/, '') + '\n',
  'q6351-uptake.svg': () => exerciseOxygen6351().replace(/\n$/, '') + '\n',
  'q6364-grid.svg': () => field6364().replace(/\n$/, '') + '\n',
  'q6378-thresholds.svg': () => audiogram6378().replace(/\n$/, '') + '\n',
  'q6408-inflow.svg': () => inflow6408().replace(/\n$/, '') + '\n',
  'q6698-growth.svg': () => follicleGrowth6698().replace(/\n$/, '') + '\n',
  'q6764-flow.svg': () => forwardFlow6764().replace(/\n$/, '') + '\n',
  'q6779-speakers.svg': () => rotatingListener6779().replace(/\n$/, '') + '\n',
  'q6809-motion.svg': chestWallMotion6809,
  'q6827-risks.svg': () => recurrenceByRisk6827().replace(/\n$/, '') + '\n',
  'q6829-temperatures.svg': () => temperatureThresholds6829().replace(/\n$/, '') + '\n',
  'q6835-gas.svg': expiredGas6835,
  'q6846-aorta.svg': descendingAorticFlow6846,
  'q6869-reservoir.svg': () => reservoirPressure6869().replace(/\n$/, '') + '\n',
  'q6875-volume.svg': () => diastolicFilling6875().replace(/\n$/, '') + '\n',
  'q6895-lines.svg': tibialGrowthLines6895,
  'q6909-leg-values.svg': exercisePotassium6909,
  'q6937-branches.svg': interruptedArchBranches6937,
  'q6939-standing.svg': standingPressureComparison6939,
  'q6962-thresholds.svg': ventricularCapture6962,
  'q7009-pupil.svg': pupilTrials7009,
  'q7010-pressure.svg': ventricularRelaxation7010,
  'q7049-temperature.svg': () => temperaturesAfterRescue7049().replace(/\n$/, '') + '\n',
  'q7059-flow.svg': () => cervicalFlow7059().replace(/\n$/, '') + '\n',
  'q7068-grip.svg': gripAtWristPositions7068,
  'q7090-expiration.svg': passiveExpiration7090,
  'q7106-family.svg': familyWithChild7110,
  'q7117-volumes.svg': regionalEmptying7117,
  'q7167-flow.svg': expiration7167,
  'q7179-ventilation.svg': pairedDeadSpaceVolumes7179,
  'q7209-flow.svg': venousFlow7209,
  'q7224-progestin.svg': ovarianResponse7224,
  'q7256-trial.svg': treatmentRisks7256,
  'q7276-sampling.svg': hormoneSampling7276,
  'q7287-pressure.svg': maternalPressure7287,
  'q7316-retention.svg': gastricRetention7316,
  'q7348-sampling.svg': urineSodium7348,
  'q7375-field-projections.svg': monocularFields7375,
  'q7384-volume.svg': exerciseVolumes7384,
  'q7427-uptake.svg': oxygenUptake7427,
  'q7471-pathways.svg': repairedVenousPressure7471,
  'q7490-branch.svg': mesentericPressure7490,
  'q7498-latencies.svg': digitalLatencies7498,
  'q7525-solutes.svg': serialSolutes7525,
  'q7542-pressures.svg': voidingPressures7542,
  'q7561-lipids.svg': () => supervisedMenuLipids7561().replace(/\n$/, '') + '\n',
  'q7575-volumes.svg': breathCompartments7575,
  'q7597-ports.svg': () => compartmentPorts7597().replace(/\n$/, '') + '\n',
  'q7638-volumes.svg': () => spirometryEfforts7638().replace(/\n$/, '') + '\n',
  'q7652-history.svg': familialLdlHistory7652,
  'q7667-pressure.svg': () => cystometryPressure7667().replace(/\n$/, '') + '\n',
  'q7687-fixation.svg': fixationRecovery7687,
  'q7738-aim.svg': aimingProbe7738,
  'q7750-series.svg': () => stimulationWashout7750().replace(/\n$/, '') + '\n',
  'q7762-thresholds.svg': () => toneThresholds7762().replace(/\n$/, '') + '\n',
  'q7770-balance.svg': () => withinDayEnergyBalance7770().replace(/\n$/, '') + '\n',
  'q7801-timing.svg': () => pacingIntervals7801().replace(/\n$/, '') + '\n',
  'q7804-conversion.svg': () => fattyAcidConversion7804().replace(/\n$/, '') + '\n',
  'q7835-context.svg': () => contextResponses7835().replace(/\n$/, '') + '\n',
  'q7845-rebreathing.svg': () => inertGasDisappearance7845().replace(/\n$/, '') + '\n',
  'q7882-graft.svg': () => graftResponse7882().replace(/\n$/, '') + '\n',
  'q7916-retention.svg': () => pharyngealRetention7916().replace(/\n$/, '') + '\n',
  'q7969-rollout.svg': clinicRollout7969,
  'q8005-ankle-excursion.svg': ankleTendonMotion8005,
  'q8021-dark-recovery.svg': () => darkRecovery8021().replace(/\n$/, '') + '\n',
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  const stale = [];
  if (!check) mkdirSync(OUT, { recursive: true });
  for (const [name, draw] of Object.entries(FIGURES)) {
    const svg = draw(), file = join(OUT, name);
    if (check) { if (!existsSync(file) || readFileSync(file, 'utf8') !== svg) stale.push(name); }
    else writeFileSync(file, svg);
  }
  if (check && stale.length) { console.error('img/ is out of date with tools/gen-figures.mjs: ' + stale.join(', ')); process.exit(1); }
  console.log(check ? `${Object.keys(FIGURES).length} figures match` : `wrote ${Object.keys(FIGURES).length} figures to img/`);
}
