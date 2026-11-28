#!/usr/bin/env node
/**
 * Generates PWA PNG icons from scratch using only Node's built-in zlib.
 * Draws the Munim mic glyph on a green field. Outputs:
 *   public/icon-192.png, icon-512.png, icon-maskable-512.png, apple-touch-icon.png
 * No external image libraries required.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, '..', 'public');

const GREEN = [0x16, 0xa3, 0x4a];
const WHITE = [0xff, 0xff, 0xff];

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
    }
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(size, pixels) {
  // pixels: Uint8Array RGB of length size*size*3
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  // compression/filter/interlace = 0
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y += 1) {
    raw[y * (size * 3 + 1)] = 0; // filter none
    pixels.copy
      ? pixels.copy(raw, y * (size * 3 + 1) + 1, y * size * 3, (y + 1) * size * 3)
      : raw.set(pixels.subarray(y * size * 3, (y + 1) * size * 3), y * (size * 3 + 1) + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function render(size, scale) {
  const buf = Buffer.alloc(size * size * 3);
  const cx = size / 2;
  const set = (x, y, color) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const idx = (y * size + x) * 3;
    buf[idx] = color[0];
    buf[idx + 1] = color[1];
    buf[idx + 2] = color[2];
  };
  // Background
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) set(x, y, GREEN);
  }
  const s = size * scale;
  const ox = cx - s / 2;
  const oy = cx - s / 2;
  // Mic capsule (rounded rect) in upper-middle.
  const capW = s * 0.26;
  const capH = s * 0.42;
  const capX = cx - capW / 2;
  const capY = oy + s * 0.18;
  const r = capW / 2;
  for (let y = Math.floor(capY); y < capY + capH; y += 1) {
    for (let x = Math.floor(capX); x < capX + capW; x += 1) {
      // rounded ends
      let inside = true;
      if (y < capY + r) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - (capY + r);
        inside = dx * dx + dy * dy <= r * r;
      } else if (y > capY + capH - r) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - (capY + capH - r);
        inside = dx * dx + dy * dy <= r * r;
      }
      if (inside) set(x, y, WHITE);
    }
  }
  // Stand arc (ring segment) below the capsule.
  const arcR = s * 0.2;
  const arcCx = cx;
  const arcCy = capY + capH - r * 0.2;
  const thickness = Math.max(2, s * 0.03);
  for (let y = Math.floor(arcCy - arcR); y < arcCy + arcR; y += 1) {
    for (let x = Math.floor(arcCx - arcR); x < arcCx + arcR; x += 1) {
      const dx = x + 0.5 - arcCx;
      const dy = y + 0.5 - arcCy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dy >= -r * 0.2 && Math.abs(dist - arcR) <= thickness / 2) {
        set(x, y, WHITE);
      }
    }
  }
  // Stem + base.
  const stemW = Math.max(2, s * 0.035);
  const stemTop = arcCy + arcR - thickness;
  const stemBottom = oy + s * 0.86;
  for (let y = Math.floor(stemTop); y < stemBottom; y += 1) {
    for (let x = Math.floor(cx - stemW / 2); x < cx + stemW / 2; x += 1) {
      set(x, y, WHITE);
    }
  }
  const baseW = s * 0.22;
  const baseH = Math.max(2, s * 0.035);
  for (let y = Math.floor(stemBottom - baseH); y < stemBottom; y += 1) {
    for (let x = Math.floor(cx - baseW / 2); x < cx + baseW / 2; x += 1) {
      set(x, y, WHITE);
    }
  }
  return buf;
}

fs.mkdirSync(outDir, { recursive: true });
const outputs = [
  ['icon-192.png', 192, 0.82],
  ['icon-512.png', 512, 0.82],
  ['icon-maskable-512.png', 512, 0.6],
  ['apple-touch-icon.png', 180, 0.8],
];
for (const [name, size, scale] of outputs) {
  const png = encodePng(size, render(size, scale));
  fs.writeFileSync(path.join(outDir, name), png);
  console.log(`Wrote public/${name} (${size}×${size}, ${png.length} bytes)`);
}