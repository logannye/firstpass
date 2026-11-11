// Draws every exhibit the bank's figure items show, as SVG, into img/.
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
function axes({ w = 520, h = 360, x, y, xLabel, yLabel, left = 64, right = 24, top = 20, bottom = 54, logX = false, flipY = false, xTickLabels }) {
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
  (y.ticks || []).forEach((v) => {
    out.push(line(left - 5, ty(v), left, ty(v), { w: 1 }));
    out.push(text(left - 9, ty(v) + 4, v, { anchor: 'end' }));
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

// Two slow sinus beats with a long QT interval, an early beat on the T wave,
// then a wide-complex rhythm whose amplitude waxes, wanes and turns about the
// baseline.
function ecgTwisting() {
  const start = 2.42;
  return strip(6, (s) => {
    if (s < start) {
      return complex(s, 0.20, { qt: 0.60, tAmp: 0.34 }) + complex(s, 1.30, { qt: 0.60, tAmp: 0.34 }) +
        bump(s, 2.30, 0.55, 0.03) * (s > 2.16 ? 1 : 0);
    }
    const u = s - start;
    const ramp = Math.min(1, u / 0.25);
    return ramp * 1.15 * Math.sin(2 * Math.PI * 3.9 * u) * Math.sin(Math.PI * (u + 0.42) / 1.45);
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
// The figures, by the item that shows them. The file name says what kind of
// figure it is and never what it shows.
// ---------------------------------------------------------------------------
export const FIGURES = {
  'q281-rhythm-strip.svg': ecgIrregular,
  'q282-pressure-volume.svg': pressureVolume,
  'q283-rhythm-strip.svg': ecgTwisting,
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
