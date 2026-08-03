// Generates brand PNG icons (no external deps) for the extension.
// Draws a rounded green square with a white download glyph, then encodes PNG.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(__dirname, '../public/icons');

const GREEN = [16, 163, 127];
const WHITE = [255, 255, 255];

function makeIcon(size) {
  const buf = new Uint8Array(size * size * 4); // RGBA, transparent
  const r = size * 0.22; // corner radius
  const inset = 0;

  const setPx = (x, y, [cr, cg, cb], a = 255) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const i = (y * size + x) * 4;
    buf[i] = cr; buf[i + 1] = cg; buf[i + 2] = cb; buf[i + 3] = a;
  };

  // Rounded rectangle background.
  const inCorner = (x, y) => {
    const cx = Math.min(Math.max(x, r), size - 1 - r);
    const cy = Math.min(Math.max(y, r), size - 1 - r);
    const dx = x - cx;
    const dy = y - cy;
    return dx * dx + dy * dy <= r * r;
  };
  for (let y = inset; y < size - inset; y++) {
    for (let x = inset; x < size - inset; x++) {
      if (inCorner(x, y)) setPx(x, y, GREEN, 255);
    }
  }

  // White download glyph: vertical stem, arrow head, base line.
  const cx = size / 2;
  const stemW = Math.max(2, Math.round(size * 0.09));
  const top = size * 0.24;
  const midY = size * 0.56;
  for (let y = top; y <= midY; y++) {
    for (let x = cx - stemW / 2; x <= cx + stemW / 2; x++) setPx(Math.round(x), Math.round(y), WHITE);
  }
  // Arrow head (triangle) pointing down.
  const headW = size * 0.30;
  const headTop = size * 0.46;
  const headBottom = size * 0.66;
  for (let y = headTop; y <= headBottom; y++) {
    const t = (y - headTop) / (headBottom - headTop);
    const half = (headW / 2) * (1 - t);
    for (let x = cx - half; x <= cx + half; x++) setPx(Math.round(x), Math.round(y), WHITE);
  }
  // Base line (tray).
  const baseY = size * 0.74;
  const baseH = Math.max(2, Math.round(size * 0.08));
  const baseW = size * 0.44;
  for (let y = baseY; y < baseY + baseH; y++) {
    for (let x = cx - baseW / 2; x <= cx + baseW / 2; x++) setPx(Math.round(x), Math.round(y), WHITE);
  }
  return buf;
}

/* ----------------------------- PNG encoder ----------------------------- */

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBytes = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBytes, data])), 0);
  return Buffer.concat([len, typeBytes, data, crcBuf]);
}

function encodePng(size, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0; // filter: none
    Buffer.from(rgba.buffer, y * stride, stride).copy(raw, y * (stride + 1) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

mkdirSync(OUT, { recursive: true });
for (const size of [16, 32, 48, 128]) {
  const png = encodePng(size, makeIcon(size));
  writeFileSync(resolve(OUT, `icon-${size}.png`), png);
  console.log(`icons/icon-${size}.png (${png.length} bytes)`);
}
console.log('Icons generated.');
