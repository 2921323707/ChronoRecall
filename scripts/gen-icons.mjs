import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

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

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function distToClockArc(px, py) {
  const cx = 11.2;
  const cy = 11.2;
  const r = 8.4;
  // Cut out bottom-right quadrant for the magnifying glass
  const angle = Math.atan2(py - cy, px - cx); // -PI..PI, 0 is right (+x), PI/2 is down (+y)
  const startCut = -0.06; // ~ -3.5 deg (just above 3 o'clock)
  const endCut = Math.PI * 0.52; // ~ 93.6 deg (just past 6 o'clock)

  if (angle >= startCut && angle <= endCut) {
    // Distance to the two arc endpoints (round linecap)
    const ex1 = cx + r * Math.cos(startCut);
    const ey1 = cy + r * Math.sin(startCut);
    const ex2 = cx + r * Math.cos(endCut);
    const ey2 = cy + r * Math.sin(endCut);
    return Math.min(Math.hypot(px - ex1, py - ey1), Math.hypot(px - ex2, py - ey2));
  }
  return Math.abs(Math.hypot(px - cx, py - cy) - r);
}

/**
 * Renders the open-source Tabler `clock-search` vector icon onto a 100% transparent RGBA PNG.
 */
function sdfClockSearch(vx, vy) {
  // 1. History clock outer arc
  const dArc = distToClockArc(vx, vy);
  // 2. Clock hands
  const dHand1 = distToSegment(vx, vy, 11.2, 6.6, 11.2, 11.2);
  const dHand2 = distToSegment(vx, vy, 11.2, 11.2, 13.0, 12.6);
  // 3. Search magnifying glass lens
  const dLens = Math.abs(Math.hypot(vx - 17.2, vy - 17.2) - 3.35);
  // 4. Search handle
  const dHandle = distToSegment(vx, vy, 19.65, 19.65, 22.3, 22.3);

  return Math.min(dArc, dHand1, dHand2, dLens, dHandle);
}

function createTransparentSearchPng(size) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  // Crisp Ocean Blue (#136DEC) — zero purple
  const R = 19;
  const G = 109;
  const B = 236;

  // Slightly thicker stroke at 16px so toolbar icon stays ultra-legible
  const halfStroke = size <= 16 ? 1.32 : size <= 32 ? 1.18 : 1.12;
  const samples = 4; // 4x4 supersampling for smooth vector edges

  // For 128px store icon, map artwork into centered 96x96 safe area (16px transparent margin)
  const pad = size === 128 ? 16 : 0;
  const drawSpan = size - pad * 2;

  for (let y = 0; y < size; y++) {
    const rowOffset = y * (size * 4 + 1);
    raw[rowOffset] = 0; // PNG filter: None
    for (let x = 0; x < size; x++) {
      let cov = 0;
      if (x >= pad && x < size - pad && y >= pad && y < size - pad) {
        for (let sy = 0; sy < samples; sy++) {
          for (let sx = 0; sx < samples; sx++) {
            const ux = (((x - pad) + (sx + 0.5) / samples) / drawSpan) * 24;
            const uy = (((y - pad) + (sy + 0.5) / samples) / drawSpan) * 24;
            const d = sdfClockSearch(ux, uy);
            if (d <= halfStroke) cov += 1;
          }
        }
      }
      const alpha = Math.round((cov / (samples * samples)) * 255);
      const px = rowOffset + 1 + x * 4;
      if (alpha === 0) {
        raw[px] = 0;
        raw[px + 1] = 0;
        raw[px + 2] = 0;
        raw[px + 3] = 0; // 100% transparent background
      } else {
        raw[px] = R;
        raw[px + 1] = G;
        raw[px + 2] = B;
        raw[px + 3] = alpha;
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6; // RGBA truecolor + alpha
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

const outDir = path.resolve("public/icons");
fs.mkdirSync(outDir, { recursive: true });
for (const sz of [16, 32, 48, 128]) {
  fs.writeFileSync(path.join(outDir, `icon-${sz}.png`), createTransparentSearchPng(sz));
}
console.log("Generated transparent search icons: 16, 32, 48, 128");
