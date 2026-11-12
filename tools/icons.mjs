// Renders every icon the site needs from the one drawing, app/icon.svg:
//
//   app/favicon.ico      16, 32 and 48 px, for browsers and crawlers that ask
//                        for /favicon.ico by name
//   app/apple-icon.png   180 px, square corners (iOS rounds them itself and
//                        fills any transparency with black)
//   public/icon-192.png  for app/manifest.ts
//   public/icon-512.png
//
//   node tools/icons.mjs
//
// Next finds the two files in app/ by name and writes their <link> tags.
// Re-run this when app/icon.svg changes; test/unit/site-facts.test.mjs fails
// if a file is missing or the wrong size.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { chromium } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const svg = readFileSync(join(root, 'app/icon.svg'), 'utf8');
const square = svg.replace(/ rx="[^"]*"/, '');

const browser = await chromium.launch();
async function png(source, size) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await page.setContent(
    `<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${source}`);
  const shot = await page.screenshot({ type: 'png', omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
  await page.close();
  return shot;
}

// An .ico is a small directory followed by the pictures; a PNG is a valid
// picture in it for every browser that still reads the format.
function ico(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(images.length, 4);
  let offset = 6 + 16 * images.length;
  const entries = images.map(({ size, data }) => {
    const e = Buffer.alloc(16);
    e.writeUInt8(size === 256 ? 0 : size, 0); e.writeUInt8(size === 256 ? 0 : size, 1);
    e.writeUInt8(0, 2); e.writeUInt8(0, 3);
    e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6);
    e.writeUInt32LE(data.length, 8); e.writeUInt32LE(offset, 12);
    offset += data.length;
    return e;
  });
  return Buffer.concat([header, ...entries, ...images.map((i) => i.data)]);
}

try {
  const sizes = [16, 32, 48];
  const images = [];
  for (const size of sizes) images.push({ size, data: await png(svg, size) });
  writeFileSync(join(root, 'app/favicon.ico'), ico(images));
  writeFileSync(join(root, 'app/apple-icon.png'), await png(square, 180));
  mkdirSync(join(root, 'public'), { recursive: true });
  writeFileSync(join(root, 'public/icon-192.png'), await png(svg, 192));
  writeFileSync(join(root, 'public/icon-512.png'), await png(svg, 512));
  console.log('wrote app/favicon.ico, app/apple-icon.png, public/icon-192.png, public/icon-512.png');
} finally {
  await browser.close();
}
