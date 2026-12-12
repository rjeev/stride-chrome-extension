import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { resolve } from 'node:path';

// Pure Node PNG encoder (no external dependencies) to generate crisp gradient Stride icons
function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function generateStrideIconPng(size) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const center = (size - 1) / 2;
  const radius = size * 0.46;
  const cornerRadius = size * 0.24;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter type 0

    for (let x = 0; x < size; x++) {
      const px = rowStart + 1 + x * 4;

      // Rounded-square SDF for modern macOS/Chrome icon shape
      const qx = Math.abs(x - center) - (radius - cornerRadius);
      const qy = Math.abs(y - center) - (radius - cornerRadius);
      const dist =
        Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) +
        Math.min(Math.max(qx, qy), 0) -
        cornerRadius;

      if (dist > 0.7) {
        raw[px] = 0;
        raw[px + 1] = 0;
        raw[px + 2] = 0;
        raw[px + 3] = 0;
        continue;
      }

      const edgeAlpha = dist > -0.7 ? Math.round(((0.7 - dist) / 1.4) * 255) : 255;

      // Rich twilight-teal to indigo gradient
      const nx = x / size;
      const ny = y / size;
      const t = (nx * 0.55 + ny * 0.45);
      let r = Math.round(16 * (1 - t) + 79 * t);
      let g = Math.round(185 * (1 - t) + 70 * t);
      let b = Math.round(169 * (1 - t) + 229 * t);

      // Glowing white inner Stride ring + upward forward arc
      const dCenter = Math.hypot(x - center, y - center);
      const ringR = size * 0.25;
      const ringThickness = Math.max(1.3, size * 0.065);
      const ringDist = Math.abs(dCenter - ringR);

      // Center focus dot
      const dotR = Math.max(1.1, size * 0.075);

      let whiteMix = 0;
      if (ringDist < ringThickness) {
        whiteMix = Math.max(whiteMix, 1 - ringDist / ringThickness);
      }
      if (dCenter < dotR) {
        whiteMix = Math.max(whiteMix, 1 - Math.max(0, dCenter - dotR * 0.5) / (dotR * 0.5));
      }

      if (whiteMix > 0) {
        const w = Math.min(1, whiteMix * 1.15);
        r = Math.round(r * (1 - w) + 255 * w);
        g = Math.round(g * (1 - w) + 255 * w);
        b = Math.round(b * (1 - w) + 255 * w);
      }

      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
      raw[px + 3] = edgeAlpha;
    }
  }

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

const outDir = resolve(process.cwd(), 'public/icons');
mkdirSync(outDir, { recursive: true });

for (const size of [16, 32, 48, 128]) {
  const png = generateStrideIconPng(size);
  writeFileSync(resolve(outDir, `icon-${size}.png`), png);
}
console.log('Generated Stride PNG icons: 16, 32, 48, 128');
