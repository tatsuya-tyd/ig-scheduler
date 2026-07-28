/**
 * Generates placeholder solid-color PWA icons (no external image deps).
 * Run once via `node scripts/generate-icons.js`; replace the output files
 * in public/icons/ with real branded artwork before shipping.
 */
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

/** Renders a flat background color with a lighter rounded square "camera" glyph, RGBA. */
function renderPixels(size, bg, fg) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  const margin = Math.round(size * 0.28);
  const glyphSize = size - margin * 2;
  const radius = Math.round(glyphSize * 0.22);

  for (let y = 0; y < size; y++) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0; // filter: none
    for (let x = 0; x < size; x++) {
      const inGlyphX = x >= margin && x < size - margin;
      const inGlyphY = y >= margin && y < size - margin;
      const gx = x - margin;
      const gy = y - margin;
      const nearCorner =
        (gx < radius && gy < radius && Math.hypot(radius - gx, radius - gy) > radius) ||
        (gx >= glyphSize - radius && gy < radius && Math.hypot(gx - (glyphSize - radius), radius - gy) > radius) ||
        (gx < radius && gy >= glyphSize - radius && Math.hypot(radius - gx, gy - (glyphSize - radius)) > radius) ||
        (gx >= glyphSize - radius &&
          gy >= glyphSize - radius &&
          Math.hypot(gx - (glyphSize - radius), gy - (glyphSize - radius)) > radius);

      const isGlyph = inGlyphX && inGlyphY && !nearCorner;
      const color = isGlyph ? fg : bg;
      const offset = rowStart + 1 + x * 4;
      raw[offset] = color[0];
      raw[offset + 1] = color[1];
      raw[offset + 2] = color[2];
      raw[offset + 3] = color[3];
    }
  }
  return raw;
}

function buildPng(size, bg, fg) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(size, 0);
  ihdrData.writeUInt32BE(size, 4);
  ihdrData[8] = 8; // bit depth
  ihdrData[9] = 6; // color type RGBA
  ihdrData[10] = 0;
  ihdrData[11] = 0;
  ihdrData[12] = 0;

  const raw = renderPixels(size, bg, fg);
  const idatData = zlib.deflateSync(raw);

  return Buffer.concat([
    signature,
    chunk("IHDR", ihdrData),
    chunk("IDAT", idatData),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const OUT_DIR = path.join(__dirname, "..", "public", "icons");
fs.mkdirSync(OUT_DIR, { recursive: true });

const BG = [17, 17, 17, 255]; // #111111
const FG = [255, 255, 255, 255];

const targets = [
  { file: "icon-192.png", size: 192 },
  { file: "icon-512.png", size: 512 },
  { file: "icon-maskable-512.png", size: 512 },
  { file: "apple-touch-icon.png", size: 180 },
];

for (const t of targets) {
  fs.writeFileSync(path.join(OUT_DIR, t.file), buildPng(t.size, BG, FG));
  console.log(`wrote public/icons/${t.file}`);
}
