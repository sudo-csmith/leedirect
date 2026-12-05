// pack.mjs: zips the extension folder into dist/leedirect-<version>.zip, the
// form browser web stores accept and a handy download for installing by hand.
// Every file gets the same fixed date, so the zip says nothing about when or
// where it was built, and the same files always give the same zip.
// Needs only Node. Run: node tools/pack.mjs

import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { deflateRawSync, crc32 } from 'node:zlib';

const root = new URL('../extension/', import.meta.url);
const { version } = JSON.parse(readFileSync(new URL('manifest.json', root), 'utf8'));
const DOS_TIME = 0; // 00:00:00
const DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1; // 2026-01-01

// Every file under `dir`, as forward-slash paths, sorted.
function files(dir, prefix = '') {
  return readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : 1))
    .flatMap((e) => (e.isDirectory()
      ? files(new URL(`${e.name}/`, dir), `${prefix}${e.name}/`)
      : [`${prefix}${e.name}`]));
}

const local = [];
const central = [];
let offset = 0;
for (const name of files(root)) {
  const data = readFileSync(new URL(name, root));
  const packed = deflateRawSync(data, { level: 9 });
  const nameBuf = Buffer.from(name, 'utf8');
  const fields = (b, at) => {
    b.writeUInt16LE(20, at); // version needed: 2.0
    b.writeUInt16LE(0x0800, at + 2); // names are UTF-8
    b.writeUInt16LE(8, at + 4); // deflate
    b.writeUInt16LE(DOS_TIME, at + 6);
    b.writeUInt16LE(DOS_DATE, at + 8);
    b.writeUInt32LE(crc32(data), at + 10);
    b.writeUInt32LE(packed.length, at + 14);
    b.writeUInt32LE(data.length, at + 18);
    b.writeUInt16LE(nameBuf.length, at + 22);
  };
  const lh = Buffer.alloc(30);
  lh.writeUInt32LE(0x04034b50, 0);
  fields(lh, 4);
  local.push(lh, nameBuf, packed);

  const ch = Buffer.alloc(46);
  ch.writeUInt32LE(0x02014b50, 0);
  ch.writeUInt16LE(20, 4); // made by: version 2.0, no particular system
  fields(ch, 6);
  ch.writeUInt32LE(offset, 42);
  central.push(ch, nameBuf);
  offset += lh.length + nameBuf.length + packed.length;
}

const cd = Buffer.concat(central);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(central.length / 2, 8);
end.writeUInt16LE(central.length / 2, 10);
end.writeUInt32LE(cd.length, 12);
end.writeUInt32LE(offset, 16);

const dist = new URL('../dist/', import.meta.url);
mkdirSync(dist, { recursive: true });
const out = `leedirect-${version}.zip`;
writeFileSync(new URL(out, dist), Buffer.concat([...local, cd, end]));
console.log(`dist/${out}: ${central.length / 2} files`);
