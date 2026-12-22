// Run with node brand/build.mjs on macOS (librsvg, Inter and iconutil).
// The website and packaged app share the paths in public/logo.svg.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const logo = readFileSync('public/logo.svg', 'utf8');
const colorsAndShield = logo.match(/<defs>[\s\S]*?<g id="shield"[^>]*>[\s\S]*?<\/g>/)[0];
const svg = (box, content) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${box}">
  <title>Nogoon</title>
  ${colorsAndShield}
  </defs>
  ${content}
</svg>\n`;
const mark = svg('-3 0 104 104', '<use xlink:href="#shield"/>');
const tile = radius => svg('0 0 160 160', `<rect width="160" height="160" rx="${radius}" fill="#0b1429"/>
  <use xlink:href="#shield" x="31" y="29"/>`);
const png = (input, width) => execFileSync('rsvg-convert', ['-w', String(width)], { input });

// Keep the retired license artwork outside the published site.
if (process.argv.includes('--checkout-only')) {
  const checkout = readFileSync('brand/checkout.svg', 'utf8')
    .replace('../public/logo.svg', 'data:image/svg+xml;base64,' + Buffer.from(logo).toString('base64'))
    .replace('../public/shield.svg', 'data:image/svg+xml;base64,' + Buffer.from(mark).toString('base64'));
  writeFileSync('brand/legacy/license-key-buy.png', png(checkout, 800));
  process.exit(0);
}

// Render the same logo locally for the installer and share card.
const cards = [
  ['og-template.html', 'public/og-image.png', 1200],
  ['og-method.html', 'public/og-method.png', 1200],
];
const socialOnly = process.argv.includes('--social-only');
if (!socialOnly) cards.push(['brand/dmg.svg', 'wizard/build/dmg-background.png', 400]);
for (const [source, output, width] of cards) {
  const template = readFileSync(source, 'utf8').match(/<svg\b[\s\S]*<\/svg>/)[0];
  const embedded = template.replace(/(?:\.\.\/)?public\/logo\.svg/, 'data:image/svg+xml;base64,' + Buffer.from(logo).toString('base64'));
  writeFileSync(output, png(embedded, width));
}
if (socialOnly) process.exit(0);

writeFileSync('public/shield.svg', mark);
// The illustration uses a dark keyline on its off-white paper label.
writeFileSync('public/disk-mark.svg', svg('-7 -4 112 112',
  '<use xlink:href="#crest" stroke="#071d3c" stroke-width="8"/><use xlink:href="#shield"/>'));
for (const size of [16, 32]) writeFileSync(`public/favicon-${size}x${size}.png`, png(mark, size));
for (const size of [192, 512]) writeFileSync(`public/icon-${size}.png`, png(tile(34), size));
writeFileSync('public/apple-touch-icon.png', png(tile(0), 180));
writeFileSync('public/shield.png', png(mark, 512));
for (const file of ['logo.svg', 'shield.png']) copyFileSync('public/' + file, 'wizard/src/renderer/' + file);

// ICO stores multiple PNGs with a six-byte header and a directory of 16-byte entries.
const sizes = [16, 24, 32, 48, 64, 128, 256];
const directory = Buffer.alloc(6 + sizes.length * 16);
directory.writeUInt16LE(1, 2);
directory.writeUInt16LE(sizes.length, 4);
let offset = directory.length;
const images = sizes.map((size, index) => {
  const data = png(mark, size);
  const entry = 6 + index * 16;
  directory[entry] = directory[entry + 1] = size % 256;
  directory.writeUInt16LE(1, entry + 4);
  directory.writeUInt16LE(32, entry + 6);
  directory.writeUInt32LE(data.length, entry + 8);
  directory.writeUInt32LE(offset, entry + 12);
  offset += data.length;
  return data;
});
writeFileSync('wizard/build/icon.ico', Buffer.concat([directory, ...images]));

const temp = mkdtempSync(join(tmpdir(), 'nogoon-'));
try {
  const iconset = join(temp, 'Nogoon.iconset');
  mkdirSync(iconset);
  const macTile = tile(36).replace('0 0 160 160', '-18 -18 196 196');
  for (const size of [16, 32, 128, 256, 512]) {
    const file = join(iconset, `icon_${size}x${size}`);
    writeFileSync(file + '.png', png(macTile, size));
    writeFileSync(file + '@2x.png', png(macTile, size * 2));
  }
  execFileSync('iconutil', ['-c', 'icns', iconset, '-o', 'wizard/build/icon.icns']);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
