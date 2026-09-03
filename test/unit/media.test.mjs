import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const media = require('../../js/media.js');

test('safeSrc permits media URLs and relative assets but rejects active schemes', () => {
  assert.equal(media.safeSrc('https://cdn.example.test/scan.jpg'), 'https://cdn.example.test/scan.jpg');
  assert.equal(media.safeSrc('media/scan.jpg'), 'media/scan.jpg');
  assert.equal(media.safeSrc('scan.jpg'), 'scan.jpg');
  assert.match(media.safeSrc('data:image/png;base64,AAAA'), /^data:image\/png/);
  assert.equal(media.safeSrc('javascript:alert(1)'), '');
  assert.equal(media.safeSrc('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(media.safeSrc('data:image/svg+xml,<svg onload=alert(1)>'), '');
  assert.equal(media.safeSrc('//evil.example.test/scan.jpg'), '');
});

test('normalizes a gallery and infers image, audio, and video media', () => {
  const items = media.normalize({ items: [
    { src: 'scan.jpg' },
    { src: 'sound.mp3', transcript: 'Heart sound' },
    { src: 'clip.webm' },
  ] });
  assert.deepEqual(items.map((item) => item.kind), ['image', 'audio', 'video']);
  assert.deepEqual(items.map((item) => item.title), ['Figure 1', 'Figure 2', 'Figure 3']);
  assert.equal(items[1].transcript, 'Heart sound');
});

test('viewer markup includes the captured image controls and accessible gallery tabs', () => {
  const html = media.markup({ items: [
    { src: 'one.png', title: 'Gross image', alt: 'Gross specimen' },
    { src: 'two.png', title: 'Microscopy', alt: 'Microscopic section' },
  ] });
  assert.match(html, /role="dialog"/);
  assert.match(html, /role="tablist"/);
  assert.equal((html.match(/role="tab"/g) || []).length, 2);
  const relationships = [...html.matchAll(
    /role="tab" id="([^"]+-tab-(\d+))" aria-controls="([^"]+-panel-\2)"/g
  )];
  assert.equal(relationships.length, 2, 'each media tab names the panel it controls');
  for (const [, tabId, , panelId] of relationships) {
    assert.match(html, new RegExp(
      'id="' + panelId + '" role="tabpanel" aria-labelledby="' + tabId + '"'
    ));
  }
  assert.match(html, /data-media-action="invert"/);
  assert.match(html, /data-media-action="contrast"/);
  assert.match(html, /data-media-action="zoom"/);
  assert.match(html, /data-media-action="close"/);
});

test('viewer text and attributes are escaped and unsafe sources are dropped', () => {
  const html = media.markup({ items: [
    { src: 'javascript:alert(1)', title: '<script>bad</script>' },
    { src: 'safe.png', title: '<img src=x onerror=alert(1)>', alt: '" onload="bad()' },
  ] });
  assert.ok(!html.includes('javascript:'));
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('<img src=x'));
  assert.ok(!html.includes('" onload="'));
  assert.match(html, /alt="&quot; onload=&quot;bad\(\)"/,
    'attribute-breaking punctuation must remain encoded inside the alt attribute');
});

test('audio and video markup uses native controls and preserves a safe transcript', () => {
  const html = media.markup({ items: [
    { src: 'heart.mp3', transcript: 'Systolic <script>murmur</script>' },
    { src: 'echo.mp4', poster: 'poster.jpg', alt: 'Echocardiogram' },
  ] });
  assert.match(html, /<audio controls/);
  assert.match(html, /<video controls/);
  assert.match(html, /poster="poster.jpg"/);
  assert.ok(!html.includes('<script>'));
  assert.match(html, /&lt;script&gt;/);
});

test('closeActive safely pauses and closes the currently bound media during a screen change', () => {
  let pauses = 0;
  const playback = { pause() { pauses++; } };
  const removed = [];
  const viewer = {
    hidden: false,
    classList: { remove(name) { removed.push(name); } },
  };
  const opener = { hidden: true, focused: false, focus() { opener.focused = true; } };
  const host = {
    isConnected: true,
    querySelector(selector) {
      if (selector === '.s1-media-viewer') return viewer;
      if (selector === '.s1-media-open') return opener;
      return null;
    },
    querySelectorAll(selector) {
      if (selector === 'audio, video') return [playback];
      return [];
    },
    addEventListener() {},
  };

  media.bind(host);
  assert.equal(media.closeActive(), true);
  assert.equal(pauses, 1);
  assert.equal(viewer.hidden, true);
  assert.equal(opener.hidden, false);
  assert.equal(opener.focused, true);
  assert.ok(removed.includes('s1-media-viewer--fullscreen'));
  assert.equal(media.closeActive(), false, 'calling the transition hook with no active gallery is safe');
  assert.equal(pauses, 1, 'an already-cleared gallery is not paused twice');
});
