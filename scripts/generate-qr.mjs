// Generates qr/arrival-qr.svg + qr/arrival-qr.png for the DEPLOYED arrival URL.
//
//   node scripts/generate-qr.mjs https://example.com/arrival/
//
// Run it only after the page is live, so the QR encodes the real address.
// Both files are plain, high-contrast QR codes (dark modules on white) with a
// 4-module quiet zone, which is what phone cameras need.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import qrcode from 'qrcode-generator';

const url = process.argv[2];
if (!url || !/^https?:\/\//i.test(url)) {
  console.error('Usage: node scripts/generate-qr.mjs https://<deployed-arrival-url>');
  process.exit(1);
}

const DARK = 0x17; // #171410 in grayscale
const MARGIN = 4; // quiet zone, in modules
const MIN_PNG_PX = 900;

const qr = qrcode(0, 'M');
qr.addData(url);
qr.make();

const count = qr.getModuleCount();
const total = count + MARGIN * 2;

/* ---------- SVG: one path of dark modules, crisp edges ---------- */
let path = '';
for (let row = 0; row < count; row++) {
  for (let col = 0; col < count; col++) {
    if (qr.isDark(row, col)) path += `M${col + MARGIN} ${row + MARGIN}h1v1h-1z`;
  }
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges" role="img" aria-label="QR code: ${url}">
  <rect width="${total}" height="${total}" fill="#ffffff"/>
  <path d="${path}" fill="#171410"/>
</svg>
`;

/* ---------- PNG: 8-bit grayscale, written by hand (no image deps) ---------- */
const scale = Math.max(4, Math.ceil(MIN_PNG_PX / total));
const size = total * scale;

const raw = Buffer.alloc((size + 1) * size, 0xff);
for (let y = 0; y < size; y++) {
  raw[y * (size + 1)] = 0; // filter type 0 (none)
  const moduleRow = Math.floor(y / scale) - MARGIN;
  for (let x = 0; x < size; x++) {
    if (moduleRow < 0 || moduleRow >= count) continue;
    const moduleCol = Math.floor(x / scale) - MARGIN;
    if (moduleCol < 0 || moduleCol >= count) continue;
    if (qr.isDark(moduleRow, moduleCol)) raw[y * (size + 1) + 1 + x] = DARK;
  }
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(size, 0);
ihdr.writeUInt32BE(size, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 0; // grayscale
ihdr[10] = 0; // deflate
ihdr[11] = 0; // adaptive filtering
ihdr[12] = 0; // no interlace

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(here, '..', 'qr');
mkdirSync(outDir, { recursive: true });
writeFileSync(resolve(outDir, 'arrival-qr.svg'), svg);
writeFileSync(resolve(outDir, 'arrival-qr.png'), png);

console.log(`QR version ${qr.getModuleCount()}×${qr.getModuleCount()} modules (error correction M)`);
console.log(`Encoded: ${url}`);
console.log(`Wrote qr/arrival-qr.svg (vector) and qr/arrival-qr.png (${size}×${size}px)`);
