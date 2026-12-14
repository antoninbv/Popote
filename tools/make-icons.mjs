// Génère les icônes PNG de l'appli (une marmite blanche sur fond terracotta), sans dépendance.
// Usage : node tools/make-icons.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'icons');
const BG = [0xC2, 0x50, 0x2E];
const FG = [0xFF, 0xF8, 0xF0];

// Formes dans un repère 512×512.
function roundRect(x, y, x0, y0, x1, y1, r) {
  const cx = Math.max(x0 + r, Math.min(x, x1 - r));
  const cy = Math.max(y0 + r, Math.min(y, y1 - r));
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r && x >= x0 && x <= x1 && y >= y0 && y <= y1;
}
function circle(x, y, cx, cy, r) {
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}
function pot(x, y) {
  return (
    roundRect(x, y, 150, 250, 362, 380, 46) || // cuve
    roundRect(x, y, 134, 222, 378, 248, 13) || // couvercle
    circle(x, y, 256, 202, 18) || // bouton
    roundRect(x, y, 112, 268, 160, 292, 12) || // anse gauche
    roundRect(x, y, 352, 268, 400, 292, 12) || // anse droite
    roundRect(x, y, 196, 120, 212, 176, 8) || // vapeur
    roundRect(x, y, 248, 104, 264, 170, 8) ||
    roundRect(x, y, 300, 120, 316, 176, 8)
  );
}

function render(size, { rounded }) {
  const px = new Uint8Array(size * size * 4);
  const S = 4; // sur-échantillonnage pour l'anticrénelage
  const k = 512 / size;
  for (let j = 0; j < size; j += 1) {
    for (let i = 0; i < size; i += 1) {
      let bg = 0;
      let fg = 0;
      for (let sy = 0; sy < S; sy += 1) {
        for (let sx = 0; sx < S; sx += 1) {
          const x = (i + (sx + 0.5) / S) * k;
          const y = (j + (sy + 0.5) / S) * k;
          const inside = !rounded || roundRect(x, y, 0, 0, 512, 512, 112);
          if (!inside) continue;
          if (pot(x, y)) fg += 1;
          else bg += 1;
        }
      }
      const n = S * S;
      const a = (bg + fg) / n;
      const o = (j * size + i) * 4;
      if (a === 0) continue;
      const f = fg / (bg + fg);
      for (let c = 0; c < 3; c += 1) px[o + c] = Math.round(BG[c] * (1 - f) + FG[c] * f);
      px[o + 3] = Math.round(a * 255);
    }
  }
  return px;
}

// --- Encodeur PNG minimal
const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (const b of buf) c = CRC[(c ^ b) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // profondeur
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y += 1) {
    raw[y * (size * 4 + 1)] = 0;
    Buffer.from(rgba.buffer, y * size * 4, size * 4).copy(raw, y * (size * 4 + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync(OUT, { recursive: true });
const targets = [
  ['icon-192.png', 192, { rounded: true }],
  ['icon-512.png', 512, { rounded: true }],
  ['maskable-512.png', 512, { rounded: false }],
  ['apple-touch-icon.png', 180, { rounded: false }],
];
for (const [name, size, opts] of targets) {
  writeFileSync(join(OUT, name), png(size, render(size, opts)));
  console.log('écrit', name);
}

writeFileSync(join(OUT, 'icon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<rect width="512" height="512" rx="112" fill="#C2502E"/>
<g fill="#FFF8F0">
<rect x="150" y="250" width="212" height="130" rx="46"/><rect x="134" y="222" width="244" height="26" rx="13"/>
<circle cx="256" cy="202" r="18"/><rect x="112" y="268" width="48" height="24" rx="12"/><rect x="352" y="268" width="48" height="24" rx="12"/>
<rect x="196" y="120" width="16" height="56" rx="8"/><rect x="248" y="104" width="16" height="66" rx="8"/><rect x="300" y="120" width="16" height="56" rx="8"/>
</g></svg>
`);
console.log('écrit icon.svg');
