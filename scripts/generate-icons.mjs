import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const iconsDir = path.resolve(__dirname, "../icons");

// 16x16 crisp bitmap of "あ" centered
const GLYPH_A = [
  "......##........",
  "......##........",
  "..############..",
  "..############..",
  "......##........",
  "......##..###...",
  ".....#######....",
  "....###..###....",
  "...###...####...",
  "..###..###.###..",
  "..##..###...##..",
  "..##..##....##..",
  "..###.##...###..",
  "...#####..###...",
  "....###..###....",
  "................",
];

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });

  return Buffer.concat([
    signature,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", compressed),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

function sampleGlyph(u, v) {
  // u, v in [0, 1] inside glyph box
  const gx = u * 16;
  const gy = v * 16;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  if (x0 < 0 || x0 >= 16 || y0 < 0 || y0 >= 16) return 0;
  return GLYPH_A[y0][x0] === "#" ? 1 : 0;
}

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const radius = size * 0.24;
  const pad = size * 0.16;
  const inner = size - pad * 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Rounded rectangle SDF
      const cx = x + 0.5;
      const cy = y + 0.5;
      const dx = Math.max(radius - cx, 0, cx - (size - radius));
      const dy = Math.max(radius - cy, 0, cy - (size - radius));
      const dist = Math.hypot(dx, dy) - radius;
      const bgAlpha = Math.max(0, Math.min(1, 0.5 - dist));

      const idx = (y * size + x) * 4;
      if (bgAlpha <= 0) {
        rgba[idx] = 0;
        rgba[idx + 1] = 0;
        rgba[idx + 2] = 0;
        rgba[idx + 3] = 0;
        continue;
      }

      // Indigo gradient (#6366f1 -> #4338ca)
      const t = (x + y) / (2 * size);
      let r = 99 + (67 - 99) * t;
      let g = 102 + (56 - 102) * t;
      let b = 241 + (202 - 241) * t;

      // 4x4 supersampling for smooth glyph edges
      let glyphCover = 0;
      for (let sy = 0; sy < 4; sy++) {
        for (let sx = 0; sx < 4; sx++) {
          const px = x + (sx + 0.5) / 4;
          const py = y + (sy + 0.5) / 4;
          const u = (px - pad) / inner;
          const v = (py - pad) / inner;
          if (u >= 0 && u < 1 && v >= 0 && v < 1) {
            glyphCover += sampleGlyph(u, v);
          }
        }
      }
      glyphCover /= 16;

      r = r * (1 - glyphCover) + 255 * glyphCover;
      g = g * (1 - glyphCover) + 255 * glyphCover;
      b = b * (1 - glyphCover) + 255 * glyphCover;

      rgba[idx] = Math.round(r);
      rgba[idx + 1] = Math.round(g);
      rgba[idx + 2] = Math.round(b);
      rgba[idx + 3] = Math.round(bgAlpha * 255);
    }
  }

  return encodePNG(size, size, rgba);
}

fs.mkdirSync(iconsDir, { recursive: true });
for (const size of [16, 48, 128]) {
  const png = renderIcon(size);
  fs.writeFileSync(path.join(iconsDir, `icon${size}.png`), png);
}
console.log("Generated icons: icon16.png, icon48.png, icon128.png");
