/**
 * Generates a macOS .iconset (placeholder solid-color glyph, no external
 * image deps) for `iconutil -c icns` to convert into assets/icon.icns.
 * Run via `node assets/generate-icon.js`.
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

/** Rounded-square "calendar/camera" glyph on a flat background, RGBA. */
function renderPixels(size, bg, fg) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  const margin = Math.round(size * 0.24);
  const glyphSize = size - margin * 2;
  const radius = Math.round(glyphSize * 0.22);

  for (let y = 0; y < size; y++) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0;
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
  ihdrData[8] = 8;
  ihdrData[9] = 6;

  const raw = renderPixels(size, bg, fg);
  const idatData = zlib.deflateSync(raw);

  return Buffer.concat([signature, chunk("IHDR", ihdrData), chunk("IDAT", idatData), chunk("IEND", Buffer.alloc(0))]);
}

const ICONSET_DIR = path.join(__dirname, "icon.iconset");
fs.mkdirSync(ICONSET_DIR, { recursive: true });

const BG = [76, 95, 213, 255]; // #4C5FD5 — matches the app's accent color
const FG = [255, 255, 255, 255];

const sizes = [
  { name: "icon_16x16.png", px: 16 },
  { name: "icon_16x16@2x.png", px: 32 },
  { name: "icon_32x32.png", px: 32 },
  { name: "icon_32x32@2x.png", px: 64 },
  { name: "icon_128x128.png", px: 128 },
  { name: "icon_128x128@2x.png", px: 256 },
  { name: "icon_256x256.png", px: 256 },
  { name: "icon_256x256@2x.png", px: 512 },
  { name: "icon_512x512.png", px: 512 },
  { name: "icon_512x512@2x.png", px: 1024 },
];

for (const { name, px } of sizes) {
  fs.writeFileSync(path.join(ICONSET_DIR, name), buildPng(px, BG, FG));
  console.log(`wrote assets/icon.iconset/${name}`);
}
