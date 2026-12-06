// One QR code per suite, for the sign-in cards posted in the rooms.
//
//   node scripts/generate-room-qr.mjs
//
// Each code opens https://oyo.theroyeffect.com/arrival/?room=<suite>, so the
// guest's tap says which suite is signing in rather than "a guest is at the
// front door". Writes qr/rooms/suite-<n>.png (dark on white, 4-module quiet
// zone) and qr/rooms/manifest.json, which scripts/generate-room-cards.py lays
// out four to a page.
//
// The suites come from src/constants/initialRooms.js, so the printed cards can
// never drift from the rooms the dashboard actually operates.
//
// The PNG encoder is the same hand-rolled one as scripts/generate-qr.mjs (no
// image dependencies).

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import qrcode from 'qrcode-generator';
import { initialRooms } from '../src/constants/initialRooms.js';

/** Canonical arrival page; the github.io host 301s here, so print this one. */
const BASE = 'https://oyo.theroyeffect.com/arrival/';

const DARK = 0x17; // #171410 in grayscale
const MARGIN = 4; // quiet zone, in modules
const MIN_PNG_PX = 900;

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

function pngFor(url) {
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();

  const count = qr.getModuleCount();
  const total = count + MARGIN * 2;
  const scale = Math.max(4, Math.ceil(MIN_PNG_PX / total));
  const size = total * scale;

  const raw = Buffer.alloc((size + 1) * size, 0xff);
  for (let y = 0; y < size; y++) {
    raw[y * (size + 1)] = 0; // filter type 0 (none)
    const moduleRow = Math.floor(y / scale) - MARGIN;
    if (moduleRow < 0 || moduleRow >= count) continue;
    for (let x = 0; x < size; x++) {
      const moduleCol = Math.floor(x / scale) - MARGIN;
      if (moduleCol < 0 || moduleCol >= count) continue;
      if (qr.isDark(moduleRow, moduleCol)) raw[y * (size + 1) + 1 + x] = DARK;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 0; // grayscale
  ihdr[10] = 0; // deflate
  ihdr[11] = 0; // adaptive filtering
  ihdr[12] = 0; // no interlace

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(here, '..', 'qr', 'rooms');
mkdirSync(outDir, { recursive: true });

const suites = [...new Set(initialRooms.map((room) => room.id))].sort((a, b) => a - b);
const manifest = [];

for (const suite of suites) {
  const url = `${BASE}?room=${suite}`;
  writeFileSync(resolve(outDir, `suite-${suite}.png`), pngFor(url));
  manifest.push({ suite, url, file: `suite-${suite}.png` });
}

writeFileSync(resolve(outDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);

console.log(`${suites.length} suites: ${suites.join(', ')}`);
console.log(`Encoded: ${BASE}?room=<suite>`);
console.log('Wrote qr/rooms/suite-<n>.png and qr/rooms/manifest.json');
