// make-icons.mjs: draws the extension's icons (a green "skip forward" mark on
// a dark rounded square) and writes them as PNG files to extension/icons/.
// Needs only Node. Run: node tools/make-icons.mjs

import { deflateSync, crc32 } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

const INK = [0x0a, 0x0d, 0x12];
const GREEN = [0x22, 0xc5, 0x5e];

// Shapes on a 128 x 128 grid.
const inRoundedSquare = (x, y, r = 26) => {
  const cx = Math.min(Math.max(x, r), 128 - r);
  const cy = Math.min(Math.max(y, r), 128 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
};
const inTriangle = (x, y, [ax, ay], [bx, by], [cx, cy]) => {
  const s = (px, py, qx, qy, rx, ry) => (px - rx) * (qy - ry) - (qx - rx) * (py - ry);
  const d1 = s(x, y, ax, ay, bx, by);
  const d2 = s(x, y, bx, by, cx, cy);
  const d3 = s(x, y, cx, cy, ax, ay);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
};
// Two arrows and a bar: >>|
const inMark = (x, y) =>
  inTriangle(x, y, [26, 36], [26, 92], [60, 64]) ||
  inTriangle(x, y, [58, 36], [58, 92], [92, 64]) ||
  (x >= 92 && x <= 103 && y >= 36 && y <= 92);

function draw(size) {
  const SS = 4; // samples per pixel side, for smooth edges
  const rows = [];
  for (let py = 0; py < size; py++) {
    const row = [0]; // PNG filter type: none
    for (let px = 0; px < size; px++) {
      let bg = 0, fg = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const x = ((px + (sx + 0.5) / SS) * 128) / size;
          const y = ((py + (sy + 0.5) / SS) * 128) / size;
          if (inRoundedSquare(x, y)) (inMark(x, y) ? fg++ : bg++);
        }
      }
      const n = SS * SS, cover = bg + fg;
      const mix = (i) => (cover ? Math.round((INK[i] * bg + GREEN[i] * fg) / cover) : 0);
      row.push(mix(0), mix(1), mix(2), Math.round((255 * cover) / n));
    }
    rows.push(Buffer.from(row));
  }
  return png(size, Buffer.concat(rows));
}

function png(size, raw) {
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 6, 0, 0, 0], 8); // 8-bit RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', head),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const out = new URL('../extension/icons/', import.meta.url);
mkdirSync(out, { recursive: true });
for (const size of [16, 32, 48, 128]) {
  writeFileSync(new URL(`icon${size}.png`, out), draw(size));
}
console.log('Icons written to extension/icons/');
