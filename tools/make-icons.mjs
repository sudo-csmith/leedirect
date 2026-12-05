// make-icons.mjs: draws leedirect's icon (a green "skip forward" mark on a
// dark rounded square). Writes PNG files to extension/icons/ for the browser,
// and installer/leedirect.ico for the Windows installer. Needs only Node.
// Run: node tools/make-icons.mjs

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

// RGBA pixels, top row first.
function draw(size) {
  const SS = 4; // samples per pixel side, for smooth edges
  const px4 = [];
  for (let py = 0; py < size; py++) {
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
      px4.push(mix(0), mix(1), mix(2), Math.round((255 * cover) / n));
    }
  }
  return Buffer.from(px4);
}

function png(size, rgba) {
  const raw = Buffer.alloc(size * (size * 4 + 1)); // each row starts with filter type 0
  for (let y = 0; y < size; y++) rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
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

// A Windows .ico holding 32-bit bitmaps (bottom row first, colour as BGRA,
// then an all-zero transparency mask), the form every Windows tool accepts.
function ico(sizes) {
  const images = sizes.map((size) => {
    const rgba = draw(size);
    const head = Buffer.alloc(40);
    head.writeUInt32LE(40, 0);
    head.writeInt32LE(size, 4);
    head.writeInt32LE(size * 2, 8); // colour rows + mask rows
    head.writeUInt16LE(1, 12);
    head.writeUInt16LE(32, 14);
    const pixels = Buffer.alloc(size * size * 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const from = (y * size + x) * 4, to = ((size - 1 - y) * size + x) * 4;
        pixels[to] = rgba[from + 2];
        pixels[to + 1] = rgba[from + 1];
        pixels[to + 2] = rgba[from];
        pixels[to + 3] = rgba[from + 3];
      }
    }
    const mask = Buffer.alloc((Math.ceil(size / 32) * 4) * size);
    return { size, data: Buffer.concat([head, pixels, mask]) };
  });
  const dir = Buffer.alloc(6 + 16 * images.length);
  dir.writeUInt16LE(1, 2);
  dir.writeUInt16LE(images.length, 4);
  let offset = dir.length;
  images.forEach(({ size, data }, i) => {
    const e = 6 + 16 * i;
    dir[e] = size % 256; // 0 means 256
    dir[e + 1] = size % 256;
    dir.writeUInt16LE(1, e + 4);
    dir.writeUInt16LE(32, e + 6);
    dir.writeUInt32LE(data.length, e + 8);
    dir.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([dir, ...images.map((im) => im.data)]);
}

const icons = new URL('../extension/icons/', import.meta.url);
mkdirSync(icons, { recursive: true });
for (const size of [16, 32, 48, 128]) {
  writeFileSync(new URL(`icon${size}.png`, icons), png(size, draw(size)));
}
const installer = new URL('../installer/', import.meta.url);
mkdirSync(installer, { recursive: true });
writeFileSync(new URL('leedirect.ico', installer), ico([16, 24, 32, 48, 64, 128]));
console.log('Icons written to extension/icons/ and installer/leedirect.ico');
